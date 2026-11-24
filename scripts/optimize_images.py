#!/usr/bin/env python3
"""Optimize every raster image shipped in src/resources/images (requirement #4).

For each file the script:
  1. GIF animations  -> downscaled, frame-thinned, shared-palette quantized,
                        duplicate trailing frames removed, LZW-optimized.
  2. PNG stills      -> downscaled to a max width, palette-quantized with
                        dithering, re-encoded with optimize=True.
  3. JPG/WEBP stills -> re-encoded with reduced quality.

Run it after dropping new artwork into src/resources/images:

    python3 scripts/optimize_images.py            # optimize everything
    python3 scripts/optimize_images.py --max-gif-width 800 --gif-fps 15
"""
import argparse
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_DIR = os.path.join(ROOT, 'src', 'resources', 'images')

GIF_MAX_WIDTH = 800        # full-screen gifs are upscaled by the browser
GIF_MAX_FRAMES = 24
GIF_FPS = 15
GIF_COLORS = 64
STILL_MAX_WIDTH = 1600     # backgrounds are rendered cover-fit
STILL_COLORS = 256
JPEG_QUALITY = 82


def thin_frames(frames, max_frames):
    """Keep at most `max_frames` frames by uniform decimation."""
    if len(frames) <= max_frames:
        return frames
    keep = [frames[0]]
    step = len(frames) / max_frames
    idx = step
    while idx < len(frames) - 1:
        keep.append(frames[int(idx)])
        idx += step
    keep.append(frames[-1])
    return keep


def optimize_gif(path, max_width=GIF_MAX_WIDTH, fps=GIF_FPS):
    im = Image.open(path)
    frames = []
    try:
        n = getattr(im, 'n_frames', 1)
        for i in range(n):
            im.seek(i)
            frames.append(im.convert('RGB').copy())
    finally:
        im.close()
    frames = thin_frames(frames, GIF_MAX_FRAMES)

    # downscale if oversized (never upscale)
    if frames[0].width > max_width:
        ratio = max_width / frames[0].width
        size = (max_width, max(1, int(frames[0].height * ratio)))
        frames = [f.resize(size, Image.LANCZOS) for f in frames]

    # one shared palette for all frames -> best inter-frame compression
    sample = Image.new('RGB', (128 * min(len(frames), 8), 128))
    step = max(1, len(frames) // 8)
    for i, src in enumerate(frames[::step]):
        sample.paste(src.resize((128, 128)), (i * 128, 0))
    pal = sample.quantize(colors=GIF_COLORS, method=Image.MEDIANCUT)
    quantized = [f.quantize(palette=pal, dither=Image.FLOYDSTEINBERG) for f in frames]

    quantized[0].save(
        path,
        save_all=True,
        append_images=quantized[1:],
        duration=[int(1000 / fps)] * len(quantized),
        loop=0,
        optimize=True,
        disposal=1,
    )


def optimize_still(path):
    im = Image.open(path)
    fmt = im.format or ''
    # downscale oversized images (never upscale)
    if im.width > STILL_MAX_WIDTH:
        ratio = STILL_MAX_WIDTH / im.width
        im = im.resize((STILL_MAX_WIDTH, max(1, int(im.height * ratio))), Image.LANCZOS)

    if fmt == 'JPEG':
        im.convert('RGB').save(path, quality=JPEG_QUALITY, optimize=True, progressive=True)
    elif fmt == 'WEBP':
        im.save(path, quality=JPEG_QUALITY, method=6)
    else:  # PNG and everything else
        alpha = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
        if alpha:
            im.save(path, optimize=True)
        else:
            im.convert('RGB').quantize(
                colors=STILL_COLORS, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG,
            ).convert('RGB').save(path, optimize=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--max-gif-width', type=int, default=GIF_MAX_WIDTH)
    parser.add_argument('--gif-fps', type=int, default=GIF_FPS)
    args = parser.parse_args()

    if not os.path.isdir(IMG_DIR):
        print(f'no image directory at {IMG_DIR}; nothing to do')
        return

    total_before = total_after = 0
    for name in sorted(os.listdir(IMG_DIR)):
        path = os.path.join(IMG_DIR, name)
        if not os.path.isfile(path):
            continue
        ext = os.path.splitext(name)[1].lower()
        if ext not in ('.gif', '.png', '.jpg', '.jpeg', '.webp'):
            continue
        before = os.path.getsize(path)
        try:
            if ext == '.gif':
                optimize_gif(path, args.max_gif_width, args.gif_fps)
            else:
                optimize_still(path)
        except Exception as exc:  # noqa: BLE001
            print(f'  !! {name}: skipped ({exc})')
            continue
        after = os.path.getsize(path)
        total_before += before
        total_after += after
        saved = (1 - after / before) * 100 if before else 0
        print(f'  {name}: {before / 1024:.0f} KB -> {after / 1024:.0f} KB ({saved:.0f}% saved)')

    if total_before:
        print(
            f'total: {total_before / 1024:.0f} KB -> {total_after / 1024:.0f} KB '
            f'({(1 - total_after / total_before) * 100:.0f}% saved)',
        )


if __name__ == '__main__':
    sys.exit(main())
