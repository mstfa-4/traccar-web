#!/usr/bin/env python3
"""Generate the platform loading animations and login backgrounds for the
Traccar web client (Persian fleet-tracking theme).

Outputs (src/resources/images):
  loading-windows.gif        1280x720 animated splash   (desktop)
  loading-mobile.gif          720x1280 animated splash   (mobile)
  login-bg-windows.png      1920x1080 static background (desktop)
  login-bg-mobile.png        1080x1920 static background (mobile)
  login-sidebar-bg-windows.gif 600x1280 subtle animated sidebar background
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src', 'resources', 'images')
os.makedirs(OUT, exist_ok=True)

random.seed(42)

# ---------------------------------------------------------------- helpers


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))


def vertical_gradient(size, top, bottom):
    w, h = size
    img = Image.new('RGB', (w, h))
    px = img.load()
    for y in range(h):
        c = lerp(top, bottom, y / max(1, h - 1))
        for x in range(w):
            px[x, y] = c
    return img


def radial_glow(size, center, radius, color, peak=110):
    """Return an RGBA layer with a soft radial glow."""
    w, h = size
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    px = layer.load()
    cx, cy = center
    for y in range(h):
        for x in range(w):
            d = math.hypot(x - cx, y - cy) / radius
            if d < 1.0:
                a = int(peak * (1.0 - d) ** 2)
                px[x, y] = (*color, a)
    return layer


def draw_grid(img, alpha=16, step=64):
    overlay = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    w, h = img.size
    for x in range(0, w, step):
        d.line([(x, 0), (x, h)], fill=(255, 255, 255, alpha), width=1)
    for y in range(0, h, step):
        d.line([(0, y), (w, y)], fill=(255, 255, 255, alpha), width=1)
    img.alpha_composite(overlay)


def make_map_routes(w, h):
    """Static decorative map: dashed routes, city dots, pins."""
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    roads = [
        [(0, int(h * 0.62)), (int(w * 0.22), int(h * 0.55)), (int(w * 0.44), int(h * 0.66)),
         (int(w * 0.66), int(h * 0.5)), (int(w * 0.85), int(h * 0.58)), (w, int(h * 0.52))],
        [(int(w * 0.1), h), (int(w * 0.18), int(h * 0.72)), (int(w * 0.32), int(h * 0.6)),
         (int(w * 0.5), int(h * 0.66)), (int(w * 0.72), int(h * 0.44)), (int(w * 0.9), int(h * 0.3))],
        [(0, int(h * 0.3)), (int(w * 0.3), int(h * 0.34)), (int(w * 0.55), int(h * 0.22)),
         (w, int(h * 0.26))],
    ]
    for pts in roads:
        d.line(pts, fill=(120, 200, 255, 36), width=max(2, w // 320), joint='curve')
    cities = [(0.16, 0.55), (0.44, 0.66), (0.66, 0.5), (0.85, 0.58), (0.32, 0.61), (0.72, 0.44),
              (0.55, 0.22), (0.18, 0.72)]
    for fx, fy in cities:
        cx, cy = int(w * fx), int(h * fy)
        r = max(3, w // 180)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(150, 220, 255, 90))
    return layer


def draw_pin(d, cx, cy, s, pulse=1.0, color=(34, 197, 233)):
    """Teardrop map pin, s = base radius, pulse scales it."""
    r = s * pulse
    head_r = r * 0.52
    d.ellipse([cx - head_r, cy - r * 2.0 - head_r, cx + head_r, cy - r * 2.0 + head_r],
              fill=(*color, 255))
    d.ellipse([cx - head_r * 0.42, cy - r * 2.0 - head_r * 0.42,
               cx + head_r * 0.42, cy - r * 2.0 + head_r * 0.42],
              fill=(8, 25, 45, 255))
    d.polygon([(cx - r * 0.42, cy - r * 1.72), (cx + r * 0.42, cy - r * 1.72), (cx, cy)],
              fill=(*color, 255))


def radar_sweep(size, center, radius, angle, alpha=70):
    w, h = size
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    cx, cy = center
    for i in range(24):
        a = angle - i * 1.6
        fade = int(alpha * (1 - i / 24))
        x2 = cx + radius * math.cos(math.radians(a))
        y2 = cy + radius * math.sin(math.radians(a))
        d.line([(cx, cy), (x2, y2)], fill=(56, 189, 248, fade), width=max(2, radius // 90))
    d.ellipse([cx - radius, cy - radius, cx + radius, cy + radius],
              outline=(56, 189, 248, alpha), width=max(2, radius // 110))
    d.ellipse([cx - radius * 0.55, cy - radius * 0.55, cx + radius * 0.55, cy + radius * 0.55],
              outline=(56, 189, 248, int(alpha * 0.7)), width=max(1, radius // 140))
    d.ellipse([cx - radius * 0.22, cy - radius * 0.22, cx + radius * 0.22, cy + radius * 0.22],
              outline=(56, 189, 248, int(alpha * 0.5)), width=max(1, radius // 170))
    return layer


def spinner(d, cx, cy, r, frac, width, color=(56, 189, 248, 255), track=(255, 255, 255, 40)):
    d.arc([cx - r, cy - r, cx + r, cy + r], 0, 360, fill=track, width=width)
    start = -90
    end = start + 360 * frac
    d.arc([cx - r, cy - r, cx + r, cy + r], start, end, fill=color, width=width)


# ---------------------------------------------------------------- loading gif

TOP = (11, 18, 32)
BOTTOM = (19, 34, 58)


def loading_frames(w, h, frames=30):
    base = vertical_gradient((w, h), TOP, BOTTOM).convert('RGBA')
    base.alpha_composite(make_map_routes(w, h))
    draw_grid(base, alpha=10, step=max(48, w // 16))
    glow = radial_glow((w, h), (w // 2, int(h * 0.44)), int(min(w, h) * 0.55), (14, 116, 144), 80)
    base.alpha_composite(glow)

    cx, cy = w // 2, int(h * 0.38)
    radar_r = int(min(w, h) * 0.27)

    out = []
    for f in range(frames):
        t = f / frames
        frame = base.copy()
        d = ImageDraw.Draw(frame)
        frame.alpha_composite(radar_sweep((w, h), (cx, cy), radar_r, t * 360))
        d = ImageDraw.Draw(frame)
        pulse = 1.0 + 0.10 * math.sin(t * 2 * math.pi)
        draw_pin(d, cx, cy, s=radar_r * 0.24, pulse=pulse)
        sr = radar_r * 0.34
        sy = cy + radar_r * 1.18
        spinner(d, cx, sy, sr, (t * 1.6) % 1.0, width=max(5, int(sr * 0.16)))
        dot_y = sy + sr + int(h * 0.05)
        dot_r = max(4, w // 240)
        for i in range(3):
            on = int(t * 3) % 3 == i
            c = (56, 189, 248, 255) if on else (255, 255, 255, 60)
            dx = cx + (i - 1) * dot_r * 4
            d.ellipse([dx - dot_r, dot_y - dot_r, dx + dot_r, dot_y + dot_r], fill=c)
        out.append(frame)
    return out


def save_gif(frames, path, fps=20, max_colors=96, scale=1.0):
    """Optimized animated GIF: shared palette across frames + downscaled size.

    A single adaptive palette is derived from a sampling of all frames so that
    per-frame palettes do not break inter-frame LZW compression.
    """
    if scale != 1.0:
        size = (max(1, int(frames[0].width * scale)), max(1, int(frames[0].height * scale)))
        frames = [f.resize(size, Image.LANCZOS) for f in frames]

    # build one shared palette from a downscaled montage of every 4th frame
    sample = Image.new('RGB', (128 * len(frames[::4]), 128))
    for i, im in enumerate(frames[::4]):
        sample.paste(im.convert('RGB').resize((128, 128)), (i * 128, 0))
    pal_img = sample.quantize(colors=max_colors, method=Image.MEDIANCUT)

    quantized = [im.convert('RGB').imconvert(pal_img) if hasattr(im, 'imconvert')
                 else im.convert('RGB').quantize(palette=pal_img, dither=Image.FLOYDSTEINBERG)
                 for im in frames]
    durations = [int(1000 / fps)] * len(frames)
    quantized[0].save(
        path,
        save_all=True,
        append_images=quantized[1:],
        duration=durations,
        loop=0,
        optimize=True,
        disposal=1,
    )


# ---------------------------------------------------------------- backgrounds


def make_background(w, h, mobile=False):
    img = vertical_gradient((w, h), TOP, BOTTOM).convert('RGBA')
    img.alpha_composite(make_map_routes(w, h))
    draw_grid(img, alpha=9, step=max(48, w // 16))
    cx = int(w * 0.3) if mobile else int(w * 0.68)
    glow1 = radial_glow((w, h), (cx, int(h * 0.3)), int(min(w, h) * 0.6), (14, 116, 144), 70)
    glow2 = radial_glow((w, h), (w - cx, int(h * 0.75)), int(min(w, h) * 0.5), (67, 56, 202), 55)
    img.alpha_composite(glow1)
    img.alpha_composite(glow2)
    d = ImageDraw.Draw(img)
    if mobile:
        draw_pin(d, int(w * 0.68), int(h * 0.24), s=w * 0.055)
        draw_pin(d, int(w * 0.3), int(h * 0.68), s=w * 0.04, color=(129, 140, 248))
    else:
        draw_pin(d, int(w * 0.2), int(h * 0.7), s=w * 0.030)
        draw_pin(d, int(w * 0.62), int(h * 0.34), s=w * 0.036, color=(129, 140, 248))
    return img.convert('RGB')


# ---------------------------------------------------------------- sidebar gif


def sidebar_frames(w, h, frames=40):
    base = vertical_gradient((w, h), (13, 24, 42), (23, 42, 72)).convert('RGBA')
    base.alpha_composite(make_map_routes(w, h))
    draw_grid(base, alpha=8, step=max(40, w // 10))

    dots = [(random.uniform(0.1, 0.9), random.uniform(0.05, 0.95), random.uniform(0.4, 1.0))
            for _ in range(14)]

    out = []
    for f in range(frames):
        t = f / frames
        frame = base.copy()
        d = ImageDraw.Draw(frame)
        for fx, fy, sp in dots:
            y = ((fy + t * 0.06 * sp) % 1.0) * h
            x = fx * w + math.sin((t + fy) * 2 * math.pi) * w * 0.03
            r = max(2, int(w * 0.012 * sp))
            a = int(120 + 90 * math.sin((t * 2 + sp * 6) * math.pi))
            d.ellipse([x - r, y - r, x + r, y + r], fill=(56, 189, 248, max(30, min(220, a))))
        band_x = (t * 1.6 % 1.0) * (w + 160) - 80
        band = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        bd = ImageDraw.Draw(band)
        for off, alpha in ((0, 30), (60, 18), (120, 9)):
            bd.line([(band_x - off, 0), (band_x - off - 90, h)],
                    fill=(56, 189, 248, alpha), width=34)
        frame.alpha_composite(band)
        out.append(frame)
    return out


# ---------------------------------------------------------------- build all

if __name__ == '__main__':
    print('building loading-windows.gif ...')
    frames = loading_frames(800, 450, frames=20)
    save_gif(frames, f'{OUT}/loading-windows.gif', fps=15, max_colors=64)

    print('building loading-mobile.gif ...')
    frames = loading_frames(480, 854, frames=20)
    save_gif(frames, f'{OUT}/loading-mobile.gif', fps=15, max_colors=64)

    print('building login-sidebar-bg-windows.gif ...')
    frames = sidebar_frames(400, 854, frames=16)
    save_gif(frames, f'{OUT}/login-sidebar-bg-windows.gif', fps=10, max_colors=48)

    print('building login-bg-windows.png ...')
    make_background(1600, 900).quantize(colors=256, method=Image.MEDIANCUT,
                                        dither=Image.FLOYDSTEINBERG).convert('RGB').save(
        f'{OUT}/login-bg-windows.png', optimize=True)

    print('building login-bg-mobile.png ...')
    make_background(900, 1600, mobile=True).quantize(colors=256, method=Image.MEDIANCUT,
                                                     dither=Image.FLOYDSTEINBERG).convert('RGB').save(
        f'{OUT}/login-bg-mobile.png', optimize=True)

    print('optimizing logo.png ...')
    logo_path = f'{OUT}/logo.png'
    logo = Image.open(logo_path).convert('RGBA')
    max_w = 480
    if logo.width > max_w:
        ratio = max_w / logo.width
        logo = logo.resize((max_w, int(logo.height * ratio)), Image.LANCZOS)
    logo.convert('P', palette=Image.ADAPTIVE, colors=256).save(logo_path, optimize=True)

    for f in sorted(os.listdir(OUT)):
        p = os.path.join(OUT, f)
        if os.path.isfile(p):
            print(f'{f}: {os.path.getsize(p) / 1024:.0f} KB')
