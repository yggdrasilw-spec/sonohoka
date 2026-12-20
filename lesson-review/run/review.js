const stageLabels = ["発問", "応答", "拾い方"];
const roleLabels = ["先生", "児童", "先生"];
const gradeValues = new Map();
let candidates = [];
let candidateIndex = 0;
let turns = [];
let transcriptEdit = 0;
let confirmed = false;
let decided = false;
let noteUrl;

function resetContext() {
  gradeValues.clear();
  for (const id of ["phase", "goal", "criterion", "grade-1", "grade-2", "grade-3"]) $(id).value = "";
  $("grade").replaceChildren(new Option("共通・未指定", "shared"));
  $("grade").value = "shared";
}

function updateGradeLabels() {
  const current = $("grade").value;
  $("grade").replaceChildren(new Option("共通・未指定", "shared"));
  for (const id of ["grade-1", "grade-2", "grade-3"]) {
    if ($(id).value.trim()) $("grade").append(new Option($(id).value.trim(), id));
  }
  $("grade").value = [...$("grade").options].some(option => option.value === current) ? current : "shared";
  loadGrade();
}

function loadGrade() {
  const values = gradeValues.get($("grade").value) ?? { goal: "", criterion: "" };
  $("goal").value = values.goal;
  $("criterion").value = values.criterion;
  invalidate();
}

for (const id of ["grade-1", "grade-2", "grade-3"]) $(id).addEventListener("input", updateGradeLabels);
$("grade").addEventListener("change", loadGrade);
for (const id of ["goal", "criterion"]) {
  $(id).addEventListener("input", () => {
    gradeValues.set($("grade").value, { goal: $("goal").value, criterion: $("criterion").value });
    invalidate();
  });
}
for (const id of ["phase", "question-type", "uptake", "response-point"]) {
  $(id).addEventListener("input", invalidate);
}

function resetNote() {
  confirmed = false;
  decided = false;
  if (noteUrl) URL.revokeObjectURL(noteUrl);
  noteUrl = null;
  $("note").value = "";
  $("anonymous").checked = false;
  $("save").disabled = true;
  status("save-status", "");
  display("note-panel", false);
}
function resetReview() {
  candidates = [];
  turns = [];
  $("turns").replaceChildren();
  for (const id of ["question-type", "uptake", "response-point"]) $(id).value = "";
  $("confirm").disabled = true;
  status("result-status", "");
  resetNote();
}

function canConfirm() {
  return Boolean(
    turns.length === 3 &&
    turns.every((turn, index) => turn.role === roleLabels[index] && turn.listened && !turn.issue &&
      (turn.precision !== "range" || turn.corrected) &&
      turn.text.trim() && Number.isFinite(turn.start) && Number.isFinite(turn.end) &&
      turn.start >= state.clip.start - .001 && turn.end <= state.clip.end + .001 && turn.end > turn.start &&
      (!index || turn.start >= turns[index - 1].end - .001)) &&
    $("phase").value && $("goal").value.trim() && $("criterion").value.trim() &&
    $("question-type").value && $("uptake").value && $("uptake").value !== "不明" &&
    $("response-point").value.trim()
  );
}

function invalidate() {
  if (confirmed || decided) resetNote();
  $("confirm").disabled = !canConfirm();
}

function bindField(parent, id, title, element) {
  const label = document.createElement("label");
  label.htmlFor = id;
  label.textContent = title;
  element.id = id;
  element.autocomplete = "off";
  element.spellcheck = false;
  parent.append(label, element);
  return element;
}

function button(label, callback) {
  const element = document.createElement("button");
  element.type = "button";
  element.className = "quiet";
  element.textContent = label;
  element.addEventListener("click", callback);
  return element;
}

function editTurn(index, change) {
  Object.assign(turns[index], change, { listened: false });
  invalidate();
}

function segmentTime(segment) {
  const label = segment.precision === "speech" ? "発話の目安" : "要確認";
  return clock(segment.start) + "〜" + clock(Math.ceil(segment.end)) + "（" + label + "）";
}

function sourceTurn(source) {
  const segment = state.segments[source];
  const factor = segment?.precision === "range" ? 1 : 10;
  const start = segment ? Math.max(state.clip.start, Math.floor(segment.start * factor) / factor) : NaN;
  const end = segment ? Math.min(state.clip.end, Math.ceil(segment.end * factor) / factor) : NaN;
  return { source, text: segment?.text ?? "", start, end,
    role: "", issue: "", listened: false, precision: segment?.precision ?? "manual", corrected: false };
}

function setTurns(indices) {
  turns = stageLabels.map((_, index) => {
    const source = indices[index];
    return sourceTurn(source);
  });
  for (const id of ["question-type", "uptake", "response-point"]) $(id).value = "";
  invalidate();
  renderTurns();
}

function replaceTurn(index, source) {
  editTurn(index, sourceTurn(source));
  renderTurns();
  $("source-" + index).focus();
}

function renderTurns() {
  $("turns").replaceChildren();
  for (const [index, turn] of turns.entries()) {
    const card = document.createElement("section");
    card.className = "turn";
    const heading = document.createElement("h3");
    heading.textContent = stageLabels[index];
    card.append(heading);

    const sources = document.createElement("select");
    sources.append(new Option("手入力", "-1"));
    for (const [position, segment] of state.segments.entries()) {
      sources.append(new Option(segmentTime(segment) + "  " + segment.text.slice(0, 64), position));
    }
    sources.value = String(turn.source ?? -1);
    sources.addEventListener("change", () => replaceTurn(index, Number(sources.value)));
    bindField(card, "source-" + index, "字幕区間", sources);

    const text = document.createElement("textarea");
    text.rows = 2;
    text.maxLength = 500;
    text.value = turn.text;
    text.addEventListener("input", () => {
      turn.text = text.value;
      invalidate();
    });
    bindField(card, "caption-" + index, "字幕の修正", text);
    const times = document.createElement("div");
    times.className = "cols";
    card.append(times);
    for (const [key, label] of [["start", "開始（秒）"], ["end", "終了（秒）"]]) {
      const wrapper = document.createElement("div");
      const input = document.createElement("input");
      input.type = "number";
      input.step = "0.001";
      input.min = state.clip.start;
      input.max = state.clip.end;
      input.value = Number.isFinite(turn[key]) ? String(turn[key]) : "";
      input.addEventListener("input", () => {
        editTurn(index, { [key]: input.valueAsNumber, corrected: true });
        listened.textContent = "原音未確認";
      });
      times.append(wrapper);
      bindField(wrapper, key + "-" + index, label, input);
    }
    const listened = document.createElement("p");
    listened.textContent = turn.listened ? "原音確認済み" : "原音未確認";
    listened.setAttribute("role", "status");
    const playback = button("この区間の原音を再生", async () => {
      if (!Number.isFinite(turn.start) || !Number.isFinite(turn.end) || turn.start < state.clip.start - .001 ||
          turn.end > state.clip.end + .001 || turn.end <= turn.start) {
        listened.textContent = "範囲内の開始・終了を指定してください。";
        return;
      }
      try {
        await playRange(turn.start, turn.end);
        if (turns[index] !== turn) return;
        turn.listened = true;
        listened.textContent = "原音を再生しました";
        invalidate();
      } catch {
        if (turns[index] === turn) listened.textContent = "再生できませんでした。";
      }
    });
    card.append(playback, listened);
    if (turn.precision !== "manual") {
      const hint = document.createElement("p");
      hint.textContent = turn.precision === "range"
        ? "原音を前後込みで聞き、発問の位置に合わせて開始か終了を修正してください。"
        : "表示は発話区間の目安です。原音を聞き、必要なら開始と終了を修正してください。";
      card.append(hint);
    }
    const role = document.createElement("select");
    role.append(...["未確認", "先生", "児童", "不明"].map((label, i) => new Option(label, i ? label : "")));
    role.value = turn.role;
    role.addEventListener("change", () => { turn.role = role.value; invalidate(); });
    bindField(card, "role-" + index, "聞いて確認した役割", role);

    const issue = document.createElement("select");
    issue.append(...["なし", "発話の重なり", "聞き取れない"].map((label, i) => new Option(label, i ? label : "")));
    issue.value = turn.issue;
    issue.addEventListener("change", () => { turn.issue = issue.value; invalidate(); });
    bindField(card, "issue-" + index, "保留する理由", issue);

    if (turn.source >= 0) {
      const edits = document.createElement("div");
      edits.className = "actions";
      edits.append(button("字幕を分割", () => splitSource(index, text.selectionStart)),
        button("次の字幕と結合", () => mergeSource(index)));
      card.append(edits);
    }
    $("turns").append(card);
  }
}

function splitSource(index, caret) {
  const turn = turns[index];
  if (!(turn.end - turn.start >= .002 && caret > 0 && caret < turn.text.length)) {
    status("result-status", "字幕の分割したい位置にカーソルを置き、開始と終了を確認してください。");
    return;
  }
  const middle = seconds((turn.start + turn.end) / 2);
  if (middle <= turn.start || middle >= turn.end) return;
  const source = state.segments[turn.source];
  const first = { id: source.id, sourceIds: source.sourceIds, text: turn.text.slice(0, caret).trim(), start: turn.start, end: middle, boundary: true, precision: "range" };
  const second = { id: source.id + "-split-" + ++transcriptEdit, sourceIds: source.sourceIds, text: turn.text.slice(caret).trim(), start: middle, end: turn.end, boundary: true, precision: "range" };
  if (!first.text || !second.text) return;
  // Replacement goes at the end to preserve the other displayed source indices.
  state.segments.splice(turn.source, 1, first);
  state.segments.push(second);
  cueBoard.render();
  replaceTurn(index, turn.source);
  status("result-status", "字幕を分割しました。もう一方も字幕区間から選べます。");
}

function mergeSource(index) {
  const turn = turns[index];
  const next = state.segments.filter(segment => segment.start >= turn.end - .001).sort((a, b) => a.start - b.start)[0];
  if (!next) {
    status("result-status", "後ろに結合できる字幕がありません。");
    return;
  }
  const source = state.segments[turn.source];
  state.segments[turn.source] = { ...source, text: turn.text.trim() + " " + next.text,
    start: turn.start, end: next.end, boundary: true, precision: "range",
    sourceIds: [...new Set([...(source.sourceIds ?? [source.id]), ...(next.sourceIds ?? [next.id])])] };
  cueBoard.render();
  replaceTurn(index, turn.source);
  status("result-status", "字幕を結合しました。他の欄では元の区間も選べます。");
}

function showCandidate(index) {
  candidateIndex = index;
  const indices = candidates[index] ?? [];
  status("result-status", candidates.length && index >= 0 ? "候補 " + (index + 1) + " / " + candidates.length :
    "字幕を順に選ぶか、時間と聞き取った言葉を入力してください。");
  $("previous").disabled = index <= 0;
  $("next").disabled = !candidates.length || index >= candidates.length - 1;
  setTurns(indices);
}

function openReview() {
  candidates = state.segments.flatMap((segment, index) => {
    const clauses = segment.text.match(/[^。！？!?]+[。！？!?]*/g) ?? [segment.text];
    const queries = clauses.filter(clause =>
      /[？?]|いくつ|どうして|なぜ|ほかに|他に|でしょうか|ますか|かな[。！!\s]*$|教えて/.test(clause));
    if (!queries.length) return [];
    // A long passage or multiple questions is a starting region for manual review.
    if (queries.length > 1 || segment.precision === "range") {
      segment.precision = "range";
      return [[index]];
    }
    const following = state.segments.slice(index + 1, index + 3);
    const distinct = following.length === 2 && following[0].start >= segment.end - .05 &&
      following[1].start >= following[0].end - .05;
    return [distinct ? [index, index + 1, index + 2] : [index]];
  });
  display("review", true);
  showCandidate(candidates.length ? 0 : -1);
  $("review-title").focus();
}

$("previous").addEventListener("click", () => showCandidate(candidateIndex - 1));
$("next").addEventListener("click", () => showCandidate(candidateIndex + 1));
$("manual").addEventListener("click", () => showCandidate(-1));

$("confirm").addEventListener("click", () => {
  if (!canConfirm()) return;
  const suggestions = {
    "復唱": "その考えを図や式でどう表せる？",
    "言い換え": "今の説明と同じところを、図や式の中で指せる？",
    "理由を掘る": "別の方法でも、同じ理由で説明できる？",
    "他の考えにつなぐ": "二つの考え方の共通点をどう説明できる？",
    "次へ進む": "次に進む前に、その方法を選んだ理由を一つ説明できる？"
  };
  confirmed = true;
  $("note").value = suggestions[$("uptake").value];
  $("decide").disabled = false;
  display("note-panel", true);
  $("note").focus();
});

$("note").addEventListener("input", () => {
  decided = false;
  $("anonymous").checked = false;
  $("save").disabled = true;
  $("decide").disabled = !confirmed || !$("note").value.trim();
  status("save-status", "");
});

$("decide").addEventListener("click", () => {
  if (!confirmed || !$("note").value.trim()) return;
  decided = true;
  $("save").disabled = !$("anonymous").checked;
  status("save-status", "改善メモを決定しました。");
});

$("anonymous").addEventListener("change", () => {
  $("save").disabled = !decided || !$("anonymous").checked;
});

$("save").addEventListener("click", () => {
  if (!decided || !$("anonymous").checked) return;
  if (noteUrl) URL.revokeObjectURL(noteUrl);
  const url = URL.createObjectURL(new Blob([$("note").value.trim() + "\n"], { type: "text/plain;charset=utf-8" }));
  noteUrl = url;
  const link = document.createElement("a");
  link.href = url;
  link.download = "lesson-review-note.txt";
  link.click();
  setTimeout(() => {
    if (noteUrl !== url) return;
    URL.revokeObjectURL(url);
    noteUrl = null;
  }, 2000);
  status("save-status", "ダウンロードを開始しました。保存先はブラウザーで確認してください。");
});
