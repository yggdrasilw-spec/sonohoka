function cueStamp(time) {
  const tenth = Math.floor(Math.max(0, time) * 10);
  return clock(tenth / 10) + "." + tenth % 10;
}

function cueTerms(text) {
  return [...new Set(text.split(/[,、，\n]+/u).map(term => term.trim().normalize("NFKC").toLowerCase()).filter(Boolean))];
}

function cueCandidateRows(rows, terms) {
  if (!terms.length) return [];
  return rows.filter(row => {
    const text = row.text.normalize("NFKC").toLowerCase();
    return terms.some(term => text.includes(term));
  });
}

function cueRowAt(rows, time) {
  return rows.findLast(row => row.start <= time && time < row.end);
}

function transcriptSnapshots(segments, revision) {
  const original = segments.map((segment, index) => Object.freeze({
    ...segment, id: "transcript-" + revision + "-" + index
  }));
  return {
    original: Object.freeze(original),
    review: original.map(segment => ({ ...segment, sourceIds: [segment.id] }))
  };
}

function setupLessonCues() {
  const fields = $("cue-fields");
  const liveList = $("cue-live-points");
  const transcript = $("cue-transcript");
  const priorities = $("cue-priorities");
  const inputs = Array.from({ length: 3 }, (_, index) => {
    const row = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = "重点 " + (index + 1);
    row.append(legend);
    const append = (name, title, options) => {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.id = "cue-" + name + "-" + index;
      label.htmlFor = input.id;
      label.textContent = title;
      Object.assign(input, { autocomplete: "off", spellcheck: false }, options);
      row.append(label, input);
      return input;
    };
    const title = append("title", "気を付けること", { maxLength: 60 });
    const words = append("words", "関連語句（任意、読点で区切る）", { maxLength: 100 });
    const minutes = append("minute", "合図を出す経過分（任意、0〜45）", {
      type: "number", min: "0", max: "45", step: "any", inputMode: "decimal"
    });
    fields.append(row);
    return { title, words, minutes };
  });
  let draft = null;
  let take = null;
  let rows = [];
  let rowNodes = new Map();
  let current = null;

  function plan() {
    return inputs.flatMap((field, index) => {
      const title = field.title.value.trim();
      return title ? [{
        index, title, terms: cueTerms(field.words.value),
        due: field.minutes.validity.valid && Number.isFinite(field.minutes.valueAsNumber)
          ? field.minutes.valueAsNumber * 60 : null
      }] : [];
    });
  }

  function action(text, run) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "quiet";
    button.textContent = text;
    button.addEventListener("click", run);
    return button;
  }

  function updateLive() {
    const showing = !$("teacher-view").hidden && groupRecorder.recording && Boolean(draft?.points.length);
    display("cue-live", showing);
    display("teacher-work", !showing);
    fields.disabled = groupRecorder.busy;
    if (showing) tick(groupRecorder.elapsed);
  }

  function tick(time) {
    if ($("teacher-view").hidden || $("cue-live").hidden || !draft) return;
    const stamp = clock(time);
    if ($("cue-live-time").textContent !== stamp) status("cue-live-time", stamp);
    const due = draft.points.filter(point => point.due !== null && time >= point.due && !draft.reminded.has(point.index));
    if (due.length) {
      for (const point of due) draft.reminded.add(point.index);
      status("cue-live-status", "経過の合図　" + due.map(point => point.title).join("、"));
    }
  }

  function begin() {
    draft = { points: plan(), marks: [], reminded: new Set() };
    status("cue-live-status", "");
    status("cue-mark-status", "");
    status("cue-live-time", "00:00");
    liveList.replaceChildren();
    for (const point of draft.points) {
      const item = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = point.title;
      const mark = action("ここを記録", () => {
        if (!groupRecorder.recording || $("teacher-view").hidden) return;
        const time = groupRecorder.elapsed;
        draft.marks.push({ index: point.index, time });
        status("cue-mark-status", cueStamp(time) + "　" + point.title + "を記録しました。");
      });
      mark.setAttribute("aria-label", "ここを記録：" + point.title);
      item.append(title, mark);
      liveList.append(item);
    }
  }

  function jump(from, until) {
    if (!state.wave || state.busy) return;
    const duration = state.wave.duration;
    const start = Math.min(Math.max(0, from), Math.max(0, duration - 1 / SAMPLE_RATE));
    const finish = Math.min(duration, Math.max(start + 1 / SAMPLE_RATE, until));
    status("cue-selected", "選択 " + cueStamp(start) + " 〜 " + cueStamp(finish));
    void recordedPlayer.play(start, finish).catch(() => {
      status("recorded-status", "原音を再生できませんでした。");
    });
  }

  function positionChanged(time) {
    if (!rows.length) return;
    const next = cueRowAt(rows, time) ?? null;
    if (next === current) return;
    rowNodes.get(current)?.removeAttribute("aria-current");
    current = next;
    const item = rowNodes.get(next);
    status("cue-current", next ? "対応する行 " + cueStamp(next.start) + " 〜 " + cueStamp(next.end) : "この位置に対応する文字起こしの行はありません。");
    if (!item) return;
    item.setAttribute("aria-current", "true");
    if (!transcript.clientHeight) return;
    const visible = transcript.getBoundingClientRect();
    const bounds = item.getBoundingClientRect();
    if (bounds.top < visible.top || bounds.bottom > visible.bottom) {
      transcript.scrollTop += bounds.top - visible.top;
    }
  }

  function render() {
    rows = [...state.segments].sort((a, b) => a.start - b.start);
    rowNodes = new Map();
    current = undefined;
    transcript.replaceChildren();
    priorities.replaceChildren();
    display("cue-review", Boolean(state.wave));
    display("cue-transcript", Boolean(rows.length));
    status("cue-current", rows.length ? "" : "文字起こしはまだありません。");
    for (const row of rows) {
      const item = document.createElement("li");
      const time = action(cueStamp(row.start) + " 〜 " + cueStamp(row.end), () => jump(row.start, row.end));
      const caption = document.createElement("span");
      caption.textContent = row.text;
      item.append(time, caption);
      rowNodes.set(row, item);
      transcript.append(item);
    }
    display("cue-priorities", Boolean(take?.points.length));
    display("cue-candidate-hint", Boolean(take?.points.length));
    for (const point of take?.points ?? []) {
      const item = document.createElement("li");
      const heading = document.createElement("h4");
      heading.textContent = point.title;
      item.append(heading);
      const list = document.createElement("ul");
      for (const mark of take.marks.filter(mark => mark.index === point.index)) {
        const row = document.createElement("li");
        row.append(action("記録 " + cueStamp(mark.time), () => jump(Math.max(0, mark.time - 1), mark.time + 3)));
        const match = cueRowAt(rows, mark.time);
        if (match) {
          const caption = document.createElement("span");
          caption.textContent = match.text;
          row.append(caption);
        }
        list.append(row);
      }
      const matches = cueCandidateRows(rows, point.terms);
      for (const match of matches) {
        const row = document.createElement("li");
        row.append(action("候補 " + cueStamp(match.start), () => jump(match.start, match.end)));
        const caption = document.createElement("span");
        caption.textContent = match.text;
        row.append(caption);
        list.append(row);
      }
      if (point.terms.length && !matches.length) {
        const row = document.createElement("li");
        row.textContent = "候補なし";
        list.append(row);
      }
      if (list.childElementCount) item.append(list);
      priorities.append(item);
    }
    if (rows.length) positionChanged(recordedPlayer.currentTime);
  }

  const qualityPanel = $("recording-quality");
  const qualityList = $("quality-list");
  let qualityMarks = [];
  let qualityTake = null;
  let qualityShown = 0;

  function showQualityMarks() {
    for (const mark of qualityMarks.slice(qualityShown, qualityShown + 20)) {
      const reason = mark.quiet && mark.clipped ? "音が小さい・音割れの疑い"
        : mark.clipped ? "音割れの疑い" : "音が小さい";
      const row = document.createElement("li");
      const title = "要確認 " + cueStamp(mark.start) + " 〜 " + cueStamp(mark.end) + "　" + reason;
      row.append(action(title, () => jump(mark.start - 0.4, mark.end + 0.4)));
      qualityList.append(row);
      qualityShown++;
    }
    display("quality-more", qualityShown < qualityMarks.length);
  }

  function resetQuality() {
    qualityPanel.open = false;
    qualityTake = null;
    qualityMarks = [];
    qualityShown = 0;
    qualityList.replaceChildren();
    status("quality-status", "");
    display("quality-more", false);
  }

  qualityPanel.addEventListener("toggle", async () => {
    const wave = state.wave;
    if (!qualityPanel.open || !wave || qualityTake) return;
    qualityTake = wave;
    status("quality-status", "録音の音量を確認しています。");
    const active = () => qualityTake === wave && state.wave === wave;
    const marks = await recordingQuality(wave, active);
    if (!active()) return;
    qualityMarks = marks;
    status("quality-status", marks.length ? "要確認 " + marks.length + "か所。時刻を押すと原音を聞けます。" : "要確認の候補はありません。");
    showQualityMarks();
  });
  $("quality-more").addEventListener("click", () => {
    const nextIndex = qualityShown;
    showQualityMarks();
    qualityList.children[nextIndex]?.querySelector("button").focus();
  });

  $("cue-stop").addEventListener("click", () => groupRecorder.stop());

  return {
    get hasLive() { return groupRecorder.recording && Boolean(draft?.points.length); },
    updateLive, tick, begin, render, positionChanged,
    useTake(wave, recordedHere) {
      resetQuality();
      const source = recordedHere && draft ? draft : { points: plan(), marks: [] };
      take = {
        points: source.points,
        marks: source.marks.map(mark => ({ ...mark, time: Math.min(mark.time, wave.duration) }))
      };
      draft = null;
      status("cue-selected", "");
      render();
    },
    clearTake() {
      resetQuality();
      take = null;
      status("cue-selected", "");
      render();
    },
    abortDraft() {
      if (!draft) return;
      draft = null;
      liveList.replaceChildren();
      status("cue-live-status", "");
      status("cue-mark-status", "");
    },
    reset() {
      this.abortDraft();
      for (const { title, words, minutes } of inputs) title.value = words.value = minutes.value = "";
    }
  };
}
