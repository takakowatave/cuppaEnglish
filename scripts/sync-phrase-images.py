#!/usr/bin/env python3
# 表現イラストをアプリに取り込む。
# 正本は project files の cuppa/illustration/conversation/assign.tsv（phrase_card_id, phrase, file, kind）。
# file は /mnt/project-files/cuppa/ からの相対パス。kind=reuse は別の表現と同じ絵を使い回す。
# 画像は 1 ファイル 1 枚だけ public/phrases/<key>.jpg (720×720) に置き、
# app/data/phraseImages.json に { 表現id: key } を書く。使い回しは同じ key を指すので容量は増えない。
# assign.tsv にない表現（職場デッキなど）で前に取り込んだ絵は、そのまま残す。
import csv, json, os, sys
from PIL import Image
BASE = '/mnt/project-files/cuppa'
ASSIGN = sys.argv[1] if len(sys.argv) > 1 else os.path.join(BASE, 'illustration/conversation/assign.tsv')
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
dst = os.path.join(root, 'public', 'phrases'); os.makedirs(dst, exist_ok=True)
out_json = os.path.join(root, 'app', 'data', 'phraseImages.json')
phrase_ids = {p['id'] for p in json.load(open(os.path.join(root, 'app', 'data', 'phrases.json')))}

old = json.load(open(out_json)) if os.path.exists(out_json) else {}
if isinstance(old, list):  # 旧形式（取り込み済み id の配列、ファイル名は id）
    old = {i: i for i in old}

all_rows = [r for r in csv.DictReader(open(ASSIGN), delimiter='\t') if r['phrase_card_id'] in phrase_ids]
in_assign = {r['phrase_card_id'] for r in all_rows}
rows = [r for r in all_rows if os.path.exists(os.path.join(BASE, r['file']))]
by_file = {}
for r in rows:
    by_file.setdefault(r['file'], []).append(r)

# 対応表にある表現は対応表だけで決める（まだ描けていない行は絵なし）。前の割り当ては key の再利用にだけ使う
prev = {k: v for k, v in old.items() if k in phrase_ids and os.path.exists(os.path.join(dst, v + '.jpg'))}
mapping = {k: v for k, v in prev.items() if k not in in_assign}
imported = 0
for f, rs in by_file.items():
    # 既にこの絵を取り込んだ表現があればその key を使う。なければ専用(own)の表現の id で取り込む
    key = next((prev[r['phrase_card_id']] for r in rs if r['kind'] == 'own' and r['phrase_card_id'] in prev), None)
    if key is None:
        key = next((r['phrase_card_id'] for r in rs if r['kind'] == 'own'), rs[0]['phrase_card_id'])
        im = Image.open(os.path.join(BASE, f)).convert('RGB').resize((720, 720), Image.LANCZOS)
        im.save(os.path.join(dst, key + '.jpg'), quality=82, optimize=True)
        imported += 1
    for r in rs:
        mapping[r['phrase_card_id']] = key

json.dump(dict(sorted(mapping.items())), open(out_json, 'w'))
used = set(mapping.values())
orphans = [f for f in os.listdir(dst) if f.endswith('.jpg') and f[:-4] not in used]
print(f'{len(mapping)} phrases -> {len(used)} images ({imported} newly imported); unused jpg: {orphans}')
