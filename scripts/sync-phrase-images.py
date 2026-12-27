#!/usr/bin/env python3
# 表現イラスト（/mnt/project-files/cuppa/illustration の index.tsv と png/NN.png）を
# public/phrases/<phrase_id>.jpg (720×720) に取り込み、取り込めた id を app/data/phraseImages.json に書く。
# PhraseDetail はここに載った id だけ画像を出す。
import csv, json, os, sys
from PIL import Image
SRC = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/cuppa/illustration'
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
phrases = json.load(open(os.path.join(root, 'app', 'data', 'phrases.json')))
by_phrase = {p['phrase']: p['id'] for p in phrases}
ids = {p['id'] for p in phrases}
out_json = os.path.join(root, 'app', 'data', 'phraseImages.json')
# 既存の取り込み済み id は残し、今回のぶんを足す
existing = set(json.load(open(out_json))) if os.path.exists(out_json) else set()
dst = os.path.join(root, 'public', 'phrases'); os.makedirs(dst, exist_ok=True)
done, missing = [], []
for row in csv.DictReader(open(os.path.join(SRC, 'index.tsv')), delimiter='\t'):
    pid = row.get('phrase_card_id') if row.get('phrase_card_id') in ids else by_phrase.get(row['phrase'])
    path = os.path.join(SRC, row['file'])
    if not pid or not os.path.exists(path):
        missing.append(row['phrase']); continue
    im = Image.open(path).convert('RGB').resize((720, 720), Image.LANCZOS)
    im.save(os.path.join(dst, pid + '.jpg'), quality=82, optimize=True)
    done.append(pid)
json.dump(sorted(existing | set(done)), open(out_json, 'w'))
print(len(done), 'imported', 'missing:', missing)
