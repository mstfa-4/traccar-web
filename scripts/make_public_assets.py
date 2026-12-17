#!/usr/bin/env python3
"""Create the missing public/ web assets: favicon, PWA icons, manifest,
local UI fonts (Vazirmatn) and styles.css — all served locally."""
import os
import shutil
from PIL import Image, ImageDraw

WEB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(WEB, 'public')
os.makedirs(PUB, exist_ok=True)
os.makedirs(os.path.join(PUB, 'fonts-ui'), exist_ok=True)

# ------------------------------------------------ local Vazirmatn UI fonts
src_fonts = os.path.join(WEB, 'node_modules', 'vazirmatn', 'fonts', 'webfonts')
for weight in ('Regular', 'Medium', 'SemiBold', 'Bold'):
    shutil.copy2(
        os.path.join(src_fonts, f'Vazirmatn-{weight}.woff2'),
        os.path.join(PUB, 'fonts-ui', f'Vazirmatn-{weight}.woff2'),
    )
print('copied vazirmatn woff2 files')

# ------------------------------------------------ styles.css
styles = """/* استایل‌های پایه پلتفرم — تمام منابع لوکال هستند */
@font-face {
  font-family: Vazirmatn;
  src: url('fonts-ui/Vazirmatn-Regular.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: Vazirmatn;
  src: url('fonts-ui/Vazirmatn-Medium.woff2') format('woff2');
  font-weight: 500;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: Vazirmatn;
  src: url('fonts-ui/Vazirmatn-SemiBold.woff2') format('woff2');
  font-weight: 600;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: Vazirmatn;
  src: url('fonts-ui/Vazirmatn-Bold.woff2') format('woff2');
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}

html, body {
  margin: 0;
  padding: 0;
  font-family: Vazirmatn, Roboto, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif;
}

* {
  -webkit-tap-highlight-color: transparent;
}
"""
with open(os.path.join(PUB, 'styles.css'), 'w') as fh:
    fh.write(styles)
print('wrote styles.css')

# ------------------------------------------------ icons
def make_icon(size):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    m = size * 0.06
    # rounded square background with gradient-ish two-tone
    r = size * 0.22
    d.rounded_rectangle([m, m, size - m, size - m], radius=r, fill=(13, 148, 136))
    d.rounded_rectangle([m, m, size - m, size * 0.45], radius=r, fill=(14, 165, 233))
    # map pin
    cx, cy = size / 2, size * 0.42
    pr = size * 0.16
    d.ellipse([cx - pr, cy - pr, cx + pr, cy + pr], fill=(255, 255, 255))
    d.ellipse([cx - pr * 0.45, cy - pr * 0.45, cx + pr * 0.45, cy + pr * 0.45], fill=(13, 148, 136))
    d.polygon(
        [(cx - pr * 0.52, cy + pr * 0.62), (cx + pr * 0.52, cy + pr * 0.62), (cx, cy + pr * 1.75)],
        fill=(255, 255, 255),
    )
    # location dot trail
    for i, fy in enumerate((0.78, 0.86)):
        dr = size * 0.030 * (1 + i)
        d.ellipse(
            [size * 0.5 - dr, size * fy - dr, size * 0.5 + dr, size * fy + dr],
            fill=(255, 255, 255, 200 - i * 60),
        )
    return img

make_icon(512).save(os.path.join(PUB, 'pwa-512x512.png'))
make_icon(192).save(os.path.join(PUB, 'pwa-192x192.png'))
make_icon(64).save(os.path.join(PUB, 'pwa-64x64.png'))
make_icon(180).save(os.path.join(PUB, 'apple-touch-icon-180x180.png'))
make_icon(256).save(os.path.join(PUB, 'logo.png'))
ico = make_icon(64)
img32 = make_icon(32)
ico.save(os.path.join(PUB, 'favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48)])
print('wrote icons')

# ------------------------------------------------ manifest
manifest = {
    "short_name": "${title}",
    "name": "${description}",
    "theme_color": "${colorPrimary}",
    "start_url": ".",
    "display": "standalone",
    "dir": "rtl",
    "lang": "fa",
    "icons": [
        {"src": "pwa-64x64.png", "sizes": "64x64", "type": "image/png"},
        {"src": "pwa-192x192.png", "sizes": "192x192", "type": "image/png"},
        {"src": "pwa-512x512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"},
    ],
}
import json
with open(os.path.join(PUB, 'manifest.webmanifest'), 'w') as fh:
    json.dump(manifest, fh, ensure_ascii=False, indent=2)
print('wrote manifest.webmanifest')
