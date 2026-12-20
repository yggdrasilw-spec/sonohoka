from pathlib import Path
import json
import sys
import wave

import numpy as np
import pyopenjtalk

duration = float(sys.argv[1])
rate = int(sys.argv[2])
name = sys.argv[3]
lines = [
    (2.0, "十二個の赤いカードを、いくつのグループに分けますか。", 1.05, 0.64),
    (12.2, "三つのグループに分けました。", 0.94, 0.43),
    (20.5, "分け方を図にかいて説明してください。", 1.14, 0.51),
    (duration / 2 + 0.2, "青い色鉛筆を、四本ずつ並べましょう。", 0.97, 0.58),
]
if duration >= 2600:
    lines.append((2580.11, "黄色い折り紙で、星を作りましょう。", 1.02, 0.55))
if duration < 50:
    lines = lines[:3]
tail = ("最後の答えは、ひまわり。", 1.04, 0.61)
def synth(text, speed, amp):
    voice, source_rate = pyopenjtalk.tts(text, speed=speed)
    body = np.flatnonzero(abs(voice) >= 160)
    voice = voice[max(0, body[0]-480):min(len(voice), body[-1]+480)]
    return np.array(np.interp(np.arange(0, len(voice), source_rate/rate), np.arange(len(voice)), voice) * amp, dtype="<i2")

records = [(round(when * rate), text, synth(text, speed, amp)) for when, text, speed, amp in lines]
last = synth(*tail)
records.append((round((duration - 0.28) * rate) - len(last), tail[0], last))
records.sort(key=lambda row: row[0])
frame = 0
metadata = []
with wave.open(name, "wb") as out:
    out.setparams((1, 2, rate, 0, "NONE", "not compressed"))
    def gap(frames):
        assert frames >= 0
        while frames:
            block = min(frames, rate)
            out.writeframesraw(bytes(block * 2))
            frames -= block
    for start, text, pcm in records:
        gap(start - frame)
        out.writeframesraw(pcm.tobytes())
        metadata.append([start/rate, (start + len(pcm))/rate, text])
        frame = start + len(pcm)
    gap(round(duration * rate) - frame)
Path(name + ".json").write_text(json.dumps(metadata, ensure_ascii=False, indent=2))
