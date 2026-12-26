#!/usr/bin/env python3
"""同梱音声の「文の途中の不自然な間」を全件測る。

各ファイルで
  1. ffmpeg silencedetect（-40dB・0.08秒以上）で無音区間を取る（頭と末尾の無音は除く）
  2. faster-whisper の単語タイムスタンプで、無音がどの単語と単語の間にあるかを決める
  3. 原稿の該当箇所に句読点（, ; : . ! ? ダッシュ 引用符の切れ目）があれば「句読点の間」、なければ「途中の間」
  4. 単語の中（破裂音の閉鎖など）に落ちた無音は数えない

使い方: python3 qa_gaps.py [--model small.en] [--out scripts/qa/gaps-YYYY-MM-DD.json]
出力: ファイルごとの間の一覧と、閾値ごとの集計
"""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
AUDIO = os.path.join(ROOT, "public", "audio")
PHRASES = os.path.join(ROOT, "app", "data", "phrases.json")


def arg(name, default):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


def silences(path):
    out = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af",
         "silencedetect=noise=-40dB:d=0.08", "-f", "null", "-"],
        capture_output=True, text=True).stderr
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", out)
    dur = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
    st = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", out)]
    en = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", out)]
    res = []
    for i, s in enumerate(st):
        e = en[i] if i < len(en) else dur
        if s < 0.05 or e > dur - 0.05:
            continue
        res.append((s, e))
    return dur, res


def norm(w):
    return re.sub(r"[^a-z0-9']", "", w.lower().replace("’", "'"))


def script_tokens(text):
    """原稿を単語に分け、各単語のあとに句読点の切れ目があるかを持たせる。"""
    toks = []
    for m in re.finditer(r"[A-Za-z0-9'’]+(?:-[A-Za-z0-9'’]+)*", text):
        toks.append([m.group(0), m.end()])
    out = []
    for i, (w, end) in enumerate(toks):
        nxt = toks[i + 1][1] - len(toks[i + 1][0]) if i + 1 < len(toks) else len(text)
        between = text[end:nxt]
        out.append((norm(w), bool(re.search(r"[,;:.!?—–\"“”…()]|\s-\s", between))))
    return out


def align(asr_words, stoks):
    """ASR単語→原稿単語の対応（単純な貪欲一致）。戻り値: asr単語ごとの原稿index or None"""
    idx, j = [], 0
    for w in asr_words:
        n = norm(w)
        found = None
        for k in range(j, min(j + 4, len(stoks))):
            if stoks[k][0] == n or (n and stoks[k][0].startswith(n)) or (stoks[k][0] and n.startswith(stoks[k][0])):
                found = k
                break
        idx.append(found)
        if found is not None:
            j = found + 1
    return idx


def main():
    model_name = arg("--model", "small.en")
    out_path = arg("--out", os.path.join(ROOT, "scripts", "qa", "gaps.json"))
    phrases = json.load(open(PHRASES))
    items = []
    for p in phrases:
        items.append(("headword", p["id"], p["phrase"], p["headword_audio"].split("/")[-1]))
        items.append(("example", p["id"], p["example_en"], p["example_audio"].split("/")[-1]))

    with ThreadPoolExecutor(6) as ex:
        sil = dict(zip([i[3] for i in items], ex.map(lambda i: silences(os.path.join(AUDIO, i[3])), items)))

    from faster_whisper import WhisperModel
    model = WhisperModel(model_name, device="cpu", compute_type="int8")
    results = []
    for n, (kind, pid, text, f) in enumerate(items):
        dur, gaps = sil[f]
        rec = {"kind": kind, "id": pid, "text": text, "file": f, "dur": round(dur, 2), "gaps": []}
        if gaps:
            segs, _ = model.transcribe(os.path.join(AUDIO, f), language="en", word_timestamps=True,
                                       beam_size=5, vad_filter=False, initial_prompt=text)
            words = [w for s in segs for w in (s.words or [])]
            stoks = script_tokens(text)
            amap = align([w.word for w in words], stoks)
            rec["asr"] = " ".join(w.word.strip() for w in words)
            for s, e in gaps:
                mid = (s + e) / 2
                # 無音の中心がどの単語の後ろか
                prev = None
                for wi, w in enumerate(words):
                    if w.end <= mid + 0.02:
                        prev = wi
                inside = any(w.start + 0.03 < mid < w.end - 0.03 for w in words)
                after_word = words[prev].word.strip() if prev is not None else None
                before_word = words[prev + 1].word.strip() if prev is not None and prev + 1 < len(words) else None
                punct = None
                if prev is not None and amap[prev] is not None:
                    punct = stoks[amap[prev]][1]
                if prev is None or prev + 1 >= len(words):
                    where = "edge"
                elif punct:
                    where = "punct"
                elif inside:
                    where = "in_word"
                else:
                    where = "mid"
                rec["gaps"].append({"at": round(s, 3), "len": round(e - s, 3), "where": where,
                                    "after": after_word, "before": before_word})
        results.append(rec)
        if n % 100 == 0:
            print(n, "/", len(items), flush=True)

    summary = {}
    for kind in ("headword", "example"):
        R = [r for r in results if r["kind"] == kind]
        summary[kind] = {"files": len(R)}
        for th in (0.1, 0.15, 0.2, 0.3):
            summary[kind][f"mid>={th}"] = sum(1 for r in R if any(g["where"] == "mid" and g["len"] >= th for g in r["gaps"]))
            summary[kind][f"punct>={th}"] = sum(1 for r in R if any(g["where"] == "punct" and g["len"] >= th for g in r["gaps"]))
    json.dump({"summary": summary, "results": results}, open(out_path, "w"), ensure_ascii=False, indent=1)
    print(json.dumps(summary, indent=1))


if __name__ == "__main__":
    main()
