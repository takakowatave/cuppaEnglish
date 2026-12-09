#!/usr/bin/env python3
"""app/data/phrases.json (export-phrases.mjs で書き出した同梱データ) から qa_audio.py の入力を作る。
使い方: python3 scripts/qa/make_input.py > /tmp/qa-all.json"""
import json, sys
out = []
for p in json.load(open("app/data/phrases.json")):
    for kind, text, f in (("headword", p["phrase"], p.get("headword_audio")), ("example", p.get("example_en"), p.get("example_audio"))):
        if text and f:
            out.append({"id": f"{p['id']}|{kind}", "text": text, "path": "public" + f})
json.dump(out, sys.stdout, ensure_ascii=False, indent=1)
