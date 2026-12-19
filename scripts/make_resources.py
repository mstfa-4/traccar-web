#!/usr/bin/env python3
"""Create the missing binary resources (alarm.mp3, logo.png, direction.svg,
background.svg, engine.svg) so the web app builds standalone."""
import os
import subprocess
import wave
import struct
import math

# مسیر پروژه نسبت به محل همین اسکریپت (scripts/..) تا در هر محیط کاری کار کند
WEB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(WEB, 'src', 'resources')
IMG = os.path.join(RES, 'images', 'data')
os.makedirs(IMG, exist_ok=True)

# ------------------------------------------------ direction.svg (course arrow)
direction = '''<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
  <path fill="#3d3d3d" stroke="#ffffff" stroke-width="1" stroke-linejoin="round"
        d="M12 2.5 L18.5 21 L12 16.6 L5.5 21 Z"/>
</svg>
'''
with open(os.path.join(RES, 'images', 'direction.svg'), 'w') as fh:
    fh.write(direction)

# ------------------------------------------------ background.svg (category circle)
background = '''<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
  <circle cx="20" cy="20" r="18" fill="#ffffff" stroke="#000000" stroke-opacity="0.25" stroke-width="2"/>
</svg>
'''
with open(os.path.join(RES, 'images', 'background.svg'), 'w') as fh:
    fh.write(background)

# ------------------------------------------------ engine.svg (status icon)
engine = '''<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
  <path fill="#5a5a5a" d="M7 4h4v2h3l2 2h2V6h2v5h-2l-2-2h-1.6l3.1 3H21v6h-3l-2 2H9v-3H7v3H3v-7h2V9h4V4z"/>
</svg>
'''
with open(os.path.join(IMG, 'engine.svg'), 'w') as fh:
    fh.write(engine)

# ------------------------------------------------ logo.png
SVG_LOGO = '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">\n  <defs>\n    <clipPath id="frame">\n      <rect x="15" y="15" width="226" height="226" rx="56"/>\n    </clipPath>\n  </defs>\n  <g clip-path="url(#frame)">\n    <rect x="15" y="15" width="226" height="226" fill="#0d9488"/>\n    <rect x="15" y="15" width="226" height="103" fill="#0ea5e9"/>\n  </g>\n  <circle cx="128" cy="107.5" r="41" fill="#ffffff"/>\n  <circle cx="128" cy="107.5" r="18.5" fill="#0d9488"/>\n  <path d="M106.5 126.4 L149.5 126.4 L128 165.5 Z" fill="#ffffff"/>\n</svg>\n'

from PIL import Image, ImageDraw

def make_logo(size):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    m = size * 0.06
    r = size * 0.22
    d.rounded_rectangle([m, m, size - m, size - m], radius=r, fill=(13, 148, 136))
    d.rounded_rectangle([m, m, size - m, size * 0.45], radius=r, fill=(14, 165, 233))
    cx, cy = size / 2, size * 0.42
    pr = size * 0.16
    d.ellipse([cx - pr, cy - pr, cx + pr, cy + pr], fill=(255, 255, 255))
    d.ellipse([cx - pr * 0.45, cy - pr * 0.45, cx + pr * 0.45, cy + pr * 0.45], fill=(13, 148, 136))
    d.polygon(
        [(cx - pr * 0.52, cy + pr * 0.62), (cx + pr * 0.52, cy + pr * 0.62), (cx, cy + pr * 1.75)],
        fill=(255, 255, 255),
    )
    return img

make_logo(256).save(os.path.join(RES, 'images', 'logo.png'))
# logo.svg (همان طرح برای src/login/LogoImage.jsx)
with open(os.path.join(RES, 'images', 'logo.svg'), 'w') as fh:
    fh.write(SVG_LOGO)
print('wrote logo.png, svgs')

# ------------------------------------------------ alarm.mp3 (two-tone beep)
wav_path = '/tmp/alarm.wav'
sample_rate = 44100
duration = 0.9
frames = bytearray()
t_total = 0.0
step = 1.0 / sample_rate
while t_total < duration:
    seg = int(t_total * 4) % 2  # alternate 880/1320 every 0.25s
    freq = 880 if seg == 0 else 1320
    amp = 12000
    env = min(1.0, (t_total % 0.25) * 40, (0.25 - (t_total % 0.25)) * 40)
    v = int(amp * env * math.sin(2 * math.pi * freq * t_total))
    frames += struct.pack('<hh', v, v)
    t_total += step
with wave.open(wav_path, 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(sample_rate)
    w.writeframes(bytes(frames))

mp3_path = os.path.join(RES, 'alarm.mp3')
try:
    subprocess.run(
        ['ffmpeg', '-y', '-loglevel', 'error', '-i', wav_path, '-codec:a', 'libmp3lame',
         '-b:a', '96k', mp3_path],
        check=True,
    )
    print('wrote alarm.mp3 via ffmpeg')
except (FileNotFoundError, subprocess.CalledProcessError):
    # fallback: WAV payload with mp3 extension still plays in browsers (content sniffing)
    import shutil
    shutil.copy2(wav_path, mp3_path)
    print('wrote alarm.mp3 (wav fallback)')

print(os.path.getsize(mp3_path), 'bytes alarm')
