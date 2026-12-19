#!/usr/bin/env python3
"""
Generate MapLibre/Mapbox glyph PBF files (SDF encoded) locally, replacing the
external dependency on https://cdn.traccar.com/map/fonts.

Encoding verified against a reference fontnik-produced PBF:
  - glyph edge is at value 0.75 (191/255)
  - distance scale: 8 px per full range (SDF_PX = 8, maplibre shader constant)
  - value = clamp(0.75 + d_in / 8, 0, 1) * 255   (d_in positive inside the glyph)
  - bitmap = (ink_width + 6) x (ink_height + 6)  (3 px border on each side)
  - metrics: left = bitmap_left, top = -bitmap_top, advance = round(adv_x / 64)
  - container: field 1 = fontstack { name=1, range=2, repeated glyph=3 }
    glyph { id=1, bitmap=2, width=3, height=4, left=5 sint, top=6 sint, advance=7 }
"""
import math
import os
import struct
import sys

import freetype
import numpy as np

SDF_PX = 8.0          # distance span for the 0..1 value range (maplibre shader constant)
EDGE = 0.75           # glyph edge value (maplibre shader: (256-64)/256)
BORDER = 3            # px border around ink (maplibre parse_glyph_pbf border)

def varint(n):
    out = bytearray()
    while True:
        b = n & 0x7F
        n >>= 7
        if n:
            out.append(b | 0x80)
        else:
            out.append(b)
            return bytes(out)

def zigzag(n):
    return (n << 1) ^ (n >> 31) if n >= 0 else ((-n) << 1) - 1

def tag(field, wire):
    return varint((field << 3) | wire)

def proto_string(field, s):
    data = s.encode('utf-8')
    return tag(field, 2) + varint(len(data)) + data

def proto_bytes(field, b):
    return tag(field, 2) + varint(len(b)) + b

def proto_varint(field, v):
    return tag(field, 0) + varint(v)

def proto_svarint(field, v):
    return tag(field, 0) + varint(zigzag(v))

def proto_message(field, payload):
    return tag(field, 2) + varint(len(payload)) + payload


def edt_1d(f):
    """Felzenszwalb 1D squared distance transform (in-place style, returns new array)."""
    n = len(f)
    d = np.empty(n, dtype=np.float64)
    v = np.zeros(n, dtype=np.int64)
    z = np.empty(n + 1, dtype=np.float64)
    k = 0
    v[0] = 0
    z[0] = -np.inf
    z[1] = np.inf
    for q in range(1, n):
        s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
        while s <= z[k]:
            k -= 1
            s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
        k += 1
        v[k] = q
        z[k] = s
        z[k + 1] = np.inf
    k = 0
    for q in range(n):
        while z[k + 1] < q:
            k += 1
        d[q] = (q - v[k]) ** 2 + f[v[k]]
    return d

def edt_2d(grid):
    """Exact Euclidean distance transform of a 2D boolean grid (True = 0 distance).
    Returns float array of Euclidean distances."""
    h, w = grid.shape
    INF = 1e12
    f = np.where(grid, 0.0, INF)
    for row in range(h):
        f[row] = edt_1d(f[row])
    out = np.empty_like(f)
    for col in range(w):
        out[:, col] = edt_1d(f[:, col])
    return np.sqrt(out)


class GlyphRenderer:
    def __init__(self, font_path, fallback_path=None):
        self.face = freetype.Face(font_path)
        self.fallback = freetype.Face(fallback_path) if fallback_path else None
        self.size = 24
        self.face.set_char_size(self.size * 64)
        if self.fallback:
            self.fallback.set_char_size(self.size * 64)

    def render(self, cp):
        """Return (coverage 2D uint8, bitmap_left, bitmap_top, advance_px) or None."""
        try:
            self.face.load_char(chr(cp), freetype.FT_LOAD_RENDER)
        except Exception:
            return None
        slot = self.face.glyph
        if slot.bitmap.rows == 0 or slot.bitmap.width == 0:
            # گلیف خالی در فونت اصلی؛ اگر فونت پشتیبان گلیفی دارد از همان استفاده می‌شود
            if self.fallback is not None:
                try:
                    self.fallback.load_char(chr(cp), freetype.FT_LOAD_RENDER)
                except Exception:
                    return None
                slot = self.fallback.glyph
        bmp = slot.bitmap
        rows, width = bmp.rows, bmp.width
        adv = int(round(slot.advance.x / 64.0))
        if rows == 0 or width == 0:
            return (np.zeros((0, 0), dtype=np.uint8), slot.bitmap_left, slot.bitmap_top, adv)
        cov = np.array(bmp.buffer[:rows * width], dtype=np.uint8).reshape(rows, width)
        return (cov, slot.bitmap_left, slot.bitmap_top, adv)

    def sdf(self, cov):
        """Compute SDF bytes from a coverage grid. Returns (bytes, width, height)."""
        h, w = cov.shape
        H, W = h + 2 * BORDER, w + 2 * BORDER
        # binary inside grid padded to the final bitmap size (padding is background)
        inside = np.zeros((H, W), dtype=bool)
        inside[BORDER:BORDER + h, BORDER:BORDER + w] = cov > 127
        # distance from each cell center to nearest cell center of the opposite class
        dist_out = edt_2d(~inside)   # distance to nearest OUTSIDE cell (inside pixels need it)
        dist_in = edt_2d(inside)     # distance to nearest INSIDE cell (outside pixels need it)

        # signed distance, positive inside; adjacent cells (center distance 1.0)
        # sit ~0.5 px from the edge
        d = np.where(inside, dist_out - 0.5, -(dist_in - 0.5))

        # subpixel refinement using the anti-aliasing coverage of the ink area:
        # a partially covered pixel has its edge at (c - 0.5) px from the center
        full = np.zeros((H, W))
        full[BORDER:BORDER + h, BORDER:BORDER + w] = cov / 255.0
        partial = (full > 0.002) & (full < 0.998)
        d[partial] = full[partial] - 0.5

        # encode: value = 0.75 + d_in / 8  (0.75 = glyph edge, 8 px per full range)
        vals = np.clip(EDGE + d / SDF_PX, 0.0, 1.0)
        bits = np.round(vals * 255.0).astype(np.uint8)
        return bits.tobytes(), W, H

    def glyph_pbf(self, cp):
        res = self.render(cp)
        if res is None:
            return None
        cov, left, top, adv = res
        if cov.size == 0:
            width = height = 0
            bitmap = b''
        else:
            bitmap, W, H = self.sdf(cov)
            width, height = W - 2 * BORDER, H - 2 * BORDER
        payload = proto_varint(1, cp)
        if bitmap:
            payload += proto_bytes(2, bitmap)
        payload += proto_varint(3, width)
        payload += proto_varint(4, height)
        payload += proto_svarint(5, left)
        payload += proto_svarint(6, -top)
        payload += proto_varint(7, adv)
        return payload


def generate_stack(renderer, stack_name, out_dir):
    stack_dir = os.path.join(out_dir, stack_name)
    os.makedirs(stack_dir, exist_ok=True)
    cmap = None
    total_glyphs = 0
    total_bytes = 0
    for rng in range(256):
        begin = rng * 256
        end = begin + 255
        parts = []
        for cp in range(begin, end + 1):
            # گلیف فقط وقتی ساخته می‌شود که فونت اصلی یا فونت پشتیبان آن را داشته باشد
            if renderer.face.get_char_index(chr(cp)) == 0 and (
                    renderer.fallback is None
                    or renderer.fallback.get_char_index(chr(cp)) == 0):
                continue
            g = renderer.glyph_pbf(cp)
            if g is not None:
                parts.append(g)
        range_str = f"{begin}-{end}"
        stack_payload = (
            proto_string(1, stack_name)
            + proto_string(2, range_str)
            + b''.join(tag(3, 2) + varint(len(p)) + p for p in parts)
        )
        data = proto_message(1, stack_payload)
        with open(os.path.join(stack_dir, f"{range_str}.pbf"), "wb") as fh:
            fh.write(data)
        total_glyphs += len(parts)
        total_bytes += len(data)
    return total_glyphs, total_bytes


def main():
    # مسیر ریشهٔ اپ: کنارِ همین اسکریپت (scripts/ داخل ریشهٔ اپ وب)
    web_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out_dir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(web_root, "public", "fonts")

    dejavu = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    dejavu_bold = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    vazir = os.path.join(web_root, "node_modules", "vazirmatn", "fonts", "ttf", "Vazirmatn-Regular.ttf")
    vazir_bold = os.path.join(web_root, "node_modules", "vazirmatn", "fonts", "ttf", "Vazirmatn-Bold.ttf")
    vazir_medium = os.path.join(web_root, "node_modules", "vazirmatn", "fonts", "ttf", "Vazirmatn-Medium.ttf")
    for path in (vazir, vazir_bold):
        if not os.path.isfile(path):
            print(f"WARNING: Vazirmatn not found at {path}; falling back to DejaVu only")
            vazir, vazir_bold = dejavu, dejavu_bold
    vazir_medium = vazir_medium if os.path.isfile(vazir_medium) else vazir_bold

    # fontstack name -> فایل فونت اصلی رندر گلیف‌ها
    # فونت اصلی Vazirmatn است: طراحي اخص فارسی با اتصالات و فرم‌های درست حروف
    # (Presentation Forms پوشش کامل دارد) و پوشش کامل لاتین؛ در نتیجه برچسب‌های
    # فارسی نقشه به‌جای گلیف‌های عربی فشردهٔ DejaVu با شکل‌های فارسیِ درست و
    # خوانا رندر می‌شوند — رفع «شکسته و جدا جدا دیده شدن» نوشته‌های فارسی روی
    # نقشه آفلاین. برای کدموینت‌های بسیار نادر که در Vazirmatn نباشند، همان
    # گلیف DejaVu در PBF نوشته می‌شود (پشتیبان گلیف).
    stacks = {
        "Open Sans Regular,Arial Unicode MS Regular": (vazir, dejavu),
        "Noto Sans Regular": (vazir, dejavu),
        "Noto Sans Medium": (vazir_medium, dejavu_bold),
        "Noto Sans Bold": (vazir_bold, dejavu_bold),
        "Noto Sans Italic": (vazir, dejavu),
    }

    for name, (primary, fallback) in stacks.items():
        renderer = GlyphRenderer(primary, fallback)
        n, size = generate_stack(renderer, name, out_dir)
        print(f"stack '{name}': {n} glyphs, {size/1024:.0f} KiB")
        del renderer.face  # free freetype face
        renderer = None

if __name__ == "__main__":
    main()
