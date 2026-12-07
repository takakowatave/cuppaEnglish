#!/usr/bin/env python3
"""音声の機械チェック。入力 JSON [{"id","text","url" or "path"}] を読み、各音声について
  - 書き起こし (faster-whisper, 単語タイムスタンプつき) が元の文と一致するか (語の一致率)
  - 語と語の間の無音 (句読点の位置以外で GAP_MAX 秒を超えるもの)
  - 末尾の切れ (最後の語の終わりから音声の終わりまでが短すぎる / 最後の語が書き起こしに無い)
  - 音割れ (サンプルが 0.99 以上に張り付いている割合)
を測り、合否つきの JSON を出す。
使い方: python3 qa_audio.py input.json report.json [--model small.en]
要: pip install faster-whisper numpy soundfile / ffmpeg
"""
import json, re, subprocess, sys, tempfile, os, urllib.request
import numpy as np

GAP_MAX = 0.30        # 句読点のない語間の無音の上限 (秒)
TAIL_MIN = 0.05       # 最後の語の後に最低限ほしい余白 (秒)
MATCH_MIN = 0.90      # 語の一致率の下限
CLIP_MAX = 0.001      # 音割れサンプルの割合の上限

def norm_words(s):
    s = s.lower().replace("’", "'")
    s = re.sub(r"[^a-z0-9' ]+", " ", s)
    return [w for w in s.split() if w]

def match_ratio(ref, hyp):
    # 語の LCS で一致率
    a, b = ref, hyp
    dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(len(a)):
        for j in range(len(b)):
            dp[i + 1][j + 1] = dp[i][j] + 1 if a[i] == b[j] else max(dp[i][j + 1], dp[i + 1][j])
    return dp[-1][-1] / max(len(a), 1), dp[-1][-1] / max(len(b), 1)

def load_pcm(path):
    out = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(out, dtype=np.float32)

def main():
    inp, outp = sys.argv[1], sys.argv[2]
    model_name = sys.argv[sys.argv.index("--model") + 1] if "--model" in sys.argv else "small.en"
    from faster_whisper import WhisperModel
    model = WhisperModel(model_name, device="cpu", compute_type="int8")
    items = json.load(open(inp))
    tmp = tempfile.mkdtemp()
    report = []
    for it in items:
        path = it.get("path")
        if not path:
            path = os.path.join(tmp, re.sub(r"[^a-zA-Z0-9]+", "_", it["id"]) + ".mp3")
            urllib.request.urlretrieve(it["url"], path)
        pcm = load_pcm(path)
        dur = len(pcm) / 16000
        clip = float(np.mean(np.abs(pcm) >= 0.99)) if len(pcm) else 0.0
        segs, _ = model.transcribe(path, language="en", word_timestamps=True, beam_size=5, vad_filter=False)
        words = [w for s in segs for w in (s.words or [])]
        hyp_text = " ".join(w.word.strip() for w in words)
        ref = norm_words(it["text"])
        hyp = norm_words(hyp_text)
        recall, precision = match_ratio(ref, hyp)
        # 語間の無音 (書き起こしの単語の境目)。直前の語が句読点で終わるなら除外
        gaps = []
        for a, b in zip(words, words[1:]):
            g = b.start - a.end
            if g > GAP_MAX and not re.search(r"[,.;:!?]$", a.word.strip()):
                gaps.append({"after": a.word.strip(), "sec": round(g, 2)})
        tail = dur - words[-1].end if words else 0
        last_ok = bool(ref) and bool(hyp) and hyp[-1] == ref[-1]
        problems = []
        if recall < MATCH_MIN or precision < MATCH_MIN: problems.append("text_mismatch")
        if gaps: problems.append("gap")
        if tail < TAIL_MIN or not last_ok: problems.append("tail_cut")
        if clip > CLIP_MAX: problems.append("clipping")
        report.append({"id": it["id"], "text": it["text"], "heard": hyp_text, "recall": round(recall, 2),
                       "precision": round(precision, 2), "gaps": gaps, "tail": round(tail, 2), "dur": round(dur, 2),
                       "clip": round(clip, 4), "ok": not problems, "problems": problems})
        print(("OK  " if not problems else "NG  ") + it["text"] + ("" if not problems else f"  {problems} heard='{hyp_text}' gaps={gaps}"), flush=True)
    json.dump(report, open(outp, "w"), ensure_ascii=False, indent=1)
    ng = sum(1 for r in report if not r["ok"])
    print(f"合格 {len(report) - ng} / {len(report)}")

if __name__ == "__main__":
    main()
