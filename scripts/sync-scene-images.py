#!/usr/bin/env python3
# /mnt/project-files/cuppa/scenes/<slug>.png をアプリの public/scenes/<slug>.jpg (800×600) に取り込み、
# 取り込めたスラッグを app/data/sceneImages.json に書く。lib/scenes.ts はここに載った分だけ画像を出す。
import json, os, sys
from PIL import Image
SRC = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/cuppa/scenes'
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
dst = os.path.join(root, 'public', 'scenes'); os.makedirs(dst, exist_ok=True)
done = []
for f in sorted(os.listdir(SRC)):
    slug, ext = os.path.splitext(f)
    if ext.lower() not in ('.png', '.jpg', '.jpeg'): continue
    im = Image.open(os.path.join(SRC, f)).convert('RGB').resize((800, 600), Image.LANCZOS)
    im.save(os.path.join(dst, slug + '.jpg'), quality=85, optimize=True)
    done.append(slug)
json.dump(done, open(os.path.join(root, 'app', 'data', 'sceneImages.json'), 'w'))
print(done)
