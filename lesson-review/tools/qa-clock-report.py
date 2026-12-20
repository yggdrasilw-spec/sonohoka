"""Summarize synthetic packet telemetry. Reads metadata only, never PCM."""
import argparse
from collections import defaultdict
import csv
import json
from math import floor
from pathlib import Path
from statistics import median

parser = argparse.ArgumentParser()
parser.add_argument("trace", type=Path)
parser.add_argument("--csv", type=Path, help="Write all correction events on the input timestamp axis")
options = parser.parse_args()
trace = json.loads(options.trace.read_text())
packets = trace["packets"]
if not packets:
    raise SystemExit("No packet observations")
first_wall, first_timestamp, rate, *_ = packets[0]
cursor = 0
legacy_stopped = False
events = []
exact_gaps = {round(gap["from"] * 16000): gap for gap in trace.get("gaps", [])}
for i, (wall, timestamp, packet_rate, frames, discarded, samples, marked) in enumerate(packets):
    if rate != packet_rate:
        raise SystemExit("The input sample rate changed within this trace")
    position = (timestamp - first_timestamp) / 1e6
    legacy_delta = floor(position * rate + .5) - cursor
    legacy_stopped = legacy_stopped or abs(legacy_delta) > rate / 4
    legacy_correcting = not legacy_stopped and abs(legacy_delta) > rate * .004
    old_gap = max(0, legacy_delta) if legacy_correcting else 0
    old_overlap = min(frames, max(0, -legacy_delta)) if legacy_correcting else 0
    if not legacy_stopped:
        cursor += old_gap + frames - old_overlap
    prev = packets[i - 1] if i else None
    step = (timestamp - prev[1]) / 1e6 - prev[3] / rate if prev else 0
    actual_gap = max(0, samples - (prev[5] if prev else 0) - floor(frames * 16000 / rate + .5)) if marked else 0
    terminal = bool(i == len(packets) - 1 and prev and samples == prev[5] and abs(step) > .25)
    if not (old_gap or old_overlap or marked or terminal):
        continue
    if discarded:
        signal = "browser_queue_discard"
    elif position < .25:
        signal = "startup_window"
    elif abs(step) <= .004:
        signal = "cumulative_phase"
    elif i + 1 < len(packets) and abs((packets[i + 1][1] - timestamp) / 1e6 - frames / rate + step) < .002:
        signal = "immediate_timestamp_reversal"
    elif step > .004:
        signal = "input_timestamp_jump_unconfirmed"
    else:
        signal = "input_timestamp_overlap_unconfirmed"
    before = prev[5] if prev else 0
    audio_start = before / 16000
    exact = exact_gaps.get(before) if marked or terminal else None
    if exact is not None:
        actual_gap = round(exact["to"] * 16000) - before
    events.append({
        "input_seconds": round(position, 6), "arrival_seconds": round((wall - first_wall) / 1000, 6),
        "signal": signal, "packet_step_ms": round(step * 1000, 4), "reported_discards": discarded,
        "recording_gap_from_seconds": round(audio_start, 6) if marked or terminal else None,
        "recording_gap_to_seconds": round(audio_start + actual_gap / 16000, 6) if marked or terminal else None,
        "legacy_padding_ms": round(old_gap * 1000 / rate, 4),
        "legacy_overlap_ms": round(old_overlap * 1000 / rate, 4),
        "current_padding_ms": round(actual_gap / 16, 4), "current_marked": marked or terminal, "recording_stopped_here": terminal
    })

totals = defaultdict(lambda: [0, 0.0, 0.0, 0.0])
by_window = defaultdict(lambda: [0, 0.0, 0.0, 0.0])
for event in events:
    for row in [totals[event["signal"]], by_window[str(300 * floor(event["input_seconds"] / 300))]]:
        row[0] += 1
        for i, name in enumerate(["legacy_padding_ms", "legacy_overlap_ms", "current_padding_ms"], 1):
            row[i] = round(row[i] + event[name], 3)

def offset(packet):
    return packet[0] - first_wall - (packet[1] - first_timestamp) / 1000

n = min(50, len(packets))
print(json.dumps({
    "packets": len(packets),
    "inputSpanSeconds": (packets[-1][1] - first_timestamp) / 1e6 + packets[-1][3] / rate,
    "firstPacketDeliveryMs": first_wall - trace["started"] if trace.get("started") is not None else None,
    "lastPacketToStopMs": trace["stopped"] - packets[-1][0] if trace.get("stopped") is not None else None,
    "medianArrivalMinusInputClockChangeMs": median(map(offset, packets[-n:])) - median(map(offset, packets[:n])),
    "reportedRestoredGapSeconds": trace.get("gapSeconds"),
    "reportedGapCount": trace.get("gapCount"),
    "columns": ["correction_events", "legacy_padding_ms", "legacy_overlap_ms", "current_padding_ms"],
    "by_signal": dict(totals), "by_five_minute_start": dict(by_window),
    "largest_current": sorted(events, key=lambda e: e["current_padding_ms"], reverse=True)[:8]
}, indent=2))
if options.csv:
    with options.csv.open("w", encoding="utf-8", newline="") as output:
        if events:
            writer = csv.DictWriter(output, fieldnames=events[0].keys())
            writer.writeheader()
            writer.writerows(events)
