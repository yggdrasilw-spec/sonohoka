from array import array
from pathlib import Path
import json
from random import Random
import sys
import wave

root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / ".build"
rate = 16000
phrases = [
    "丸を三つずつ分けました。全部でいくつありますか？",
    "十二個です。三つずつ四つのグループにしました。",
    "十二個ですね。その考えを図で説明できますか？",
    "どうして四つのグループになったのかな？",
    "丸を一つずつ箱に入れたら、四つの箱ができました。",
    "グループにしたところを、順番に見てみましょう。",
]
utterances = []
for index in range(len(phrases)):
    with wave.open(str(root / f"utterance-{index}.wav"), "rb") as reader:
        assert (reader.getframerate(), reader.getnchannels(), reader.getsampwidth()) == (rate, 1, 2)
        utterances.append(array("h", reader.readframes(reader.getnframes())))

def fixture(name, duration, count):
    output = array("h", [0]) * (duration * rate)
    spoken = []
    for index in range(count):
        start = (1 + index * 9) * rate
        line = index % len(phrases)
        audio = utterances[line]
        assert start + len(audio) < len(output)
        output[start:start + len(audio)] = audio
        spoken.append({"start": start / rate, "end": (start + len(audio)) / rate, "text": phrases[line]})
    with wave.open(str(root / name), "wb") as writer:
        writer.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        writer.writeframes(output.tobytes())
    return spoken

mapping = {
    "mock-lesson-180.wav": fixture("mock-lesson-180.wav", 180, 18),
    "mock-lesson-300.wav": fixture("mock-lesson-300.wav", 300, 32),
}
fixture("reject-short.wav", 12, 1)
fixture("reject-long.wav", 301, 1)
(root / "fixture-timestamps.json").write_text(json.dumps(mapping, ensure_ascii=False, indent=2), encoding="utf-8")

if (root / "independent-0.wav").exists():
    independent = json.loads(Path(__file__).with_name("independent-fixture.json").read_text(encoding="utf-8"))
    random = Random(471)
    track = array("h", (random.randrange(-12, 13) for _ in range(180 * rate)))
    reference = []
    for i, (onset, text, pattern) in enumerate(independent):
        with wave.open(str(root / f"independent-{i}.wav"), "rb") as reader:
            assert (reader.getframerate(), reader.getnchannels(), reader.getsampwidth()) == (rate, 1, 2)
            samples = array("h", reader.readframes(reader.getnframes()))
        start = round(onset * rate)
        end = start + len(samples)
        assert end < len(track)
        for offset, sample in enumerate(samples):
            track[start + offset] = max(-32768, min(32767, track[start + offset] + sample))
        reference.append({"start": onset, "end": end / rate, "text": text, "pattern": pattern})
    with wave.open(str(root / "mock-lesson-independent.wav"), "wb") as writer:
        writer.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        writer.writeframes(track.tobytes())
    mapping["mock-lesson-independent.wav"] = reference
    (root / "fixture-timestamps.json").write_text(json.dumps(mapping, ensure_ascii=False, indent=2), encoding="utf-8")
