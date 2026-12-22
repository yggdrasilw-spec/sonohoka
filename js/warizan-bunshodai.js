"use strict";

const element = id => document.getElementById(id);
const inputs = [element("dividend"), element("divisor"), element("quotient")];
const modeButtons = [...document.querySelectorAll("[data-mode]")];
const roundSize = 6;
const svgNamespace = "http://www.w3.org/2000/svg";
const noSpeech = !(window.speechSynthesis && window.SpeechSynthesisUtterance);
const scenes = [
  { item: "いちご", unit: "こ", place: "おさら", counter: "まい", label: "さら" },
  { item: "カード", unit: "まい", place: "ふくろ", counter: "つ", label: "ふくろ" },
  { item: "えんぴつ", unit: "本", place: "はこ", counter: "つ", label: "はこ" },
  { item: "ビー玉", unit: "こ", place: "カップ", counter: "こ", label: "カップ" },
  { item: "シール", unit: "まい", place: "ふうとう", counter: "つ", label: "ふうとう" },
  { item: "花", unit: "本", place: "花びん", counter: "つ", label: "花びん" },
  { item: "どんぐり", unit: "こ", place: "かご", counter: "つ", label: "かご" },
  { item: "クッキー", unit: "まい", place: "はこ", counter: "つ", label: "はこ" },
  { item: "色えんぴつ", unit: "本", place: "ふでばこ", counter: "つ", label: "ふでばこ" },
  { item: "おり紙", unit: "まい", place: "ファイル", counter: "つ", label: "ファイル" },
  { item: "あめ", unit: "こ", place: "子ども", counter: "人", label: "子ども",
    groupQuestion: "何人に 分けられますか。", groupResult: count => `${count}人に 分けられます。` },
  { item: "リボン", unit: "cm", place: "リボン", counter: "本", label: "リボン",
    shareLine: ["", "に 同じ長さで 切り分けます。"],
    groupLine: ["", "ずつ 切ります。"],
    groupQuestion: "何本に 切れますか。", groupResult: count => `${count}本に 切れます。` },
  { item: "いす", unit: "きゃく", place: "れつ", counter: "れつ", label: "れつ",
    shareLine: ["", "に 同じ数ずつ ならべます。"],
    groupLine: ["", "ずつ 1れつに ならべます。"],
    groupQuestion: "何れつに なりますか。", groupResult: count => `${count}れつに なります。` },
];
const facts = [
  [2, 3], [2, 4], [2, 5], [2, 7], [2, 9], [3, 4], [3, 5], [3, 6], [3, 7],
  [3, 8], [3, 9], [4, 5], [4, 7], [4, 8], [4, 9], [5, 6], [5, 7], [5, 9],
  [6, 7], [6, 8], [6, 9], [7, 8], [7, 9], [8, 9],
];
let mode = "mixed";
let round = [];
let index = 0;
let hintLevel = 0;
let incorrect = 0;
let cleared = false;
let independent = 0;
let assisted = 0;
let activeIndex = 0;
let previousFirst = "";

function shuffled(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

function buildRound(previous) {
  const orderedFacts = shuffled(facts).map(pair => shuffled(pair));
  const first = orderedFacts.findIndex(pair => pair.join(":") !== previous);
  [orderedFacts[0], orderedFacts[first]] = [orderedFacts[first], orderedFacts[0]];
  const quizScenes = shuffled(scenes);
  const mixedKinds = shuffled(["share", "group", "share", "group", "share", "group"]);
  return orderedFacts.slice(0, roundSize).map(([divisor, quotient], index) => ({
    kind: mode === "mixed" ? mixedKinds[index] : mode,
    scene: quizScenes[index], divisor, quotient, total: divisor * quotient,
  }));
}

function questionText(question) {
  const { scene, kind, total, divisor } = question;
  const totalText = `${total}${scene.unit}`;
  const partText = kind === "share" ? `${divisor}${scene.counter}` : `${divisor}${scene.unit}`;
  const first = [`${scene.item}が `, totalText, " あります。"];
  if (kind === "share") {
    const [before, after] = scene.shareLine ?? [`${scene.place} `, "に 同じ数ずつ 分けます。"];
    return [first, [before, partText, after],
      [`1${scene.counter}分は 何${scene.unit}ですか。`]];
  }
  const [before, after] = scene.groupLine ?? [`${scene.place}に `, "ずつ 分けます。"];
  return [first, [before, partText, after],
    [scene.groupQuestion ?? `${scene.place}は 何${scene.counter} いりますか。`]];
}

function paintStory(question, highlight) {
  element("problem").replaceChildren(...questionText(question).map(parts => {
    const line = document.createElement("span");
    line.className = "story-line";
    if (highlight && parts.length === 3) {
      const marked = document.createElement("mark");
      marked.textContent = parts[1];
      line.append(parts[0], marked, parts[2]);
    } else {
      line.textContent = parts.join("");
    }
    return line;
  }));
}

  const storyScenes = {
    "いちご": "strawberry", "カード": "card", "ビー玉": "marble", "シール": "sticker",
    "どんぐり": "acorn", "クッキー": "cookie", "おり紙": "paper", "あめ": "candy",
  };
  const storyPlaces = {
    "おさら": "plate", "ふくろ": "bag", "カップ": "cup", "ふうとう": "envelope",
    "かご": "basket", "はこ": "box", "ファイル": "file", "子ども": "child",
  };
  const reusedRecordings = {
    "ko-5": "media/tanni-lessons/length-q2-choice-1.mp3",
    "ko-10": "media/tanni-lessons/length-q1-choice-1.mp3",
    "mai-10": "media/tanni-lessons/weight-q1-choice-1.mp3",
  };
  const clauseGap = .075;
  const sentenceGap = .24;
  function storyRecordingIds(question) {
    const {scene, kind, total, divisor} = question;
    const item = storyScenes[scene.item], place = storyPlaces[scene.place];
    const unit = scene.unit === "こ" ? "ko" : scene.unit === "まい" ? "mai" : null;
    if (!item || !place || !unit) return null;
    const first = ["story-" + item, unit + "-" + total, "story-exists"];
    if (kind === "share") {
      if (place !== "plate" && place !== "cup") return null;
      const counter = place === "plate" ? "mai" : "ko";
      return [first, [place + "-label", counter + "-" + divisor, "share-same"], ["ask-share-" + place]];
    }
    const prompt = place === "child" ? ["ask-group-children"] :
      place === "plate" ? ["ask-group-plate"] : [place + "-label", "ask-group-containers"];
    return [first, [place + "-group", unit + "-" + divisor, "group-each"], prompt];
  }

  let readingContext;
  let readingSources = [];
  let readingGeneration = 0;
  const audioBuffers = new Map();

  function storyRecordingUrl(id) {
    return reusedRecordings[id] || "media/warizan-narration/" + id + ".mp3";
  }

  async function loadReadingBuffer(id, context) {
    if (!audioBuffers.has(id)) {
      const request = fetch(storyRecordingUrl(id)).then(response => {
        if (!response.ok) throw new Error("Missing narration");
        return response.arrayBuffer();
      }).then(bytes => context.decodeAudioData(bytes));
      audioBuffers.set(id, request);
      request.catch(() => audioBuffers.delete(id));
    }
    return audioBuffers.get(id);
  }

  function synthesizeQuestion(question) {
    if (noSpeech) return;
    const text = questionText(question).map(parts => parts.join("")).join(" ");
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "ja-JP";
    speech.rate = .9;
    window.speechSynthesis.speak(speech);
  }

  async function readQuestion(question) {
    stopSpeech();
    const generation = readingGeneration;
    const parts = storyRecordingIds(question);
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!parts || !Audio) {
      synthesizeQuestion(question);
      return;
    }
    try {
      readingContext ||= new Audio();
      await readingContext.resume();
      const sentences = await Promise.all(parts.map(ids =>
        Promise.all(ids.map(id => loadReadingBuffer(id, readingContext)))));
      if (generation !== readingGeneration) return;
      let time = readingContext.currentTime + .045;
      for (const buffers of sentences) {
        for (const buffer of buffers) {
          const source = readingContext.createBufferSource();
          source.buffer = buffer;
          source.connect(readingContext.destination);
          readingSources.push(source);
          source.onended = () => {
            readingSources = readingSources.filter(active => active !== source);
          };
          source.start(time);
          time += buffer.duration + clauseGap;
        }
        time += sentenceGap - clauseGap;
      }
    } catch {
      if (generation === readingGeneration) {
        stopSpeech();
        synthesizeQuestion(question);
      }
    }
  }

function stopSpeech() {
  readingGeneration++;
  for (const source of readingSources) source.stop();
  readingSources = [];
  if (!noSpeech) window.speechSynthesis.cancel();
}

function selectInput(slot, moveFocus = false) {
  activeIndex = slot;
  inputs.forEach((input, index) => input.classList.toggle("active", index === slot));
  if (moveFocus) inputs[slot].focus({ preventScroll: true });
}

function paintProgress() {
  const count = index + Number(cleared);
  element("progress").value = count;
  element("progress-label").textContent = `${count} / ${roundSize}問 正解`;
}

function setFeedback(text = "", success = false) {
  element("feedback").textContent = text;
  element("feedback").classList.toggle("success", success);
}

function showQuestion(moveFocus = true) {
  stopSpeech();
  hintLevel = 0;
  incorrect = 0;
  cleared = false;
  const question = round[index];
  paintStory(question, false);
  element("problem-heading").textContent = `もんだい ${index + 1}`;
  element("unit").textContent = `答えのたんいは「${question.kind === "share" ? question.scene.unit : question.scene.counter}」`;
  element("visual").hidden = true;
  element("hint").hidden = false;
  element("hint").textContent = "ヒント";
  element("check").hidden = false;
  element("next").hidden = true;
  element("keypad").hidden = false;
  inputs.forEach(input => {
    input.value = "";
    input.readOnly = false;
    input.removeAttribute("aria-invalid");
  });
  selectInput(0);
  setFeedback();
  paintProgress();
  if (moveFocus) element("problem-heading").focus({ preventScroll: true });
}

function startRound(nextMode, moveFocus = true) {
  mode = nextMode;
  round = buildRound(previousFirst);
  previousFirst = [round[0].divisor, round[0].quotient].join(":");
  index = 0;
  independent = 0;
  assisted = 0;
  modeButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.mode === mode)));
  element("workspace").hidden = false;
  element("result").hidden = true;
  showQuestion(moveFocus);
}

function dotGroup(label, count, pool, stepFor) {
  const group = document.createElement("div");
  const name = document.createElement("span");
  const dots = document.createElementNS(svgNamespace, "svg");
  const columns = pool ? 14 : 3;
  group.className = pool ? "group pool" : "group";
  name.textContent = label;
  dots.classList.add("dots");
  dots.setAttribute("viewBox", `0 0 ${columns * 10} ${Math.ceil(count / columns) * 10}`);
  for (let index = 0; index < count; index++) {
    const dot = document.createElementNS(svgNamespace, "circle");
    dot.classList.add("dot");
    dot.setAttribute("cx", String((index % columns) * 10 + 5));
    dot.setAttribute("cy", String(Math.floor(index / columns) * 10 + 5));
    dot.setAttribute("r", "3.6");
    if (stepFor) dot.style.setProperty("--step", stepFor(index));
    dots.append(dot);
  }
  group.append(name, dots);
  return group;
}

function paintDiagram(question, finished) {
  const { kind, divisor, quotient, total, scene } = question;
  const diagram = element("diagram");
  const share = kind === "share";
  const groupCount = share ? divisor : quotient;
  const groupSize = share ? quotient : divisor;
  diagram.classList.toggle("reveal", finished);
  diagram.replaceChildren();
  if (finished) {
    for (let group = 0; group < groupCount; group++) {
      const stepFor = dot => share ? dot * groupCount + group : group * groupSize + dot;
      diagram.append(dotGroup(`${scene.label}${group + 1}`, groupSize, false, stepFor));
    }
  } else if (share) {
    diagram.append(dotGroup("のこり", total - divisor, true));
    for (let group = 0; group < divisor; group++) {
      diagram.append(dotGroup(`${scene.label}${group + 1}`, 1, false));
    }
  } else {
    diagram.append(dotGroup("のこり", total - divisor, true));
    diagram.append(dotGroup(`${scene.label}1`, divisor, false));
  }
}

function showHint() {
  const question = round[index];
  const { kind, scene, divisor } = question;
  const share = kind === "share";
  hintLevel = Math.min(2, hintLevel + 1);
  paintStory(question, true);
  element("visual").hidden = false;
  element("visual-heading").textContent = `ヒント ${hintLevel}`;
  const diagram = element("diagram");
  diagram.hidden = hintLevel === 1;
  if (hintLevel === 2) paintDiagram(question, false);
  element("visual-caption").textContent = hintLevel === 1
    ? `ぜんぶの数を先に書こう。${share ? "分ける先の数" : "1つ分の数"}は いくつかな？`
    : share
      ? `${divisor}${scene.counter}に 1${scene.unit}ずつ 分けたところ。ぜんぶ分けると、1${scene.counter}分は いくつかな？`
      : `${divisor}${scene.unit}で ひとまとまり 作ったところ。ぜんぶ分けると、いくつ分 できるかな？`;
  setFeedback(hintLevel === 1 ? "文章の色がついた数に 注目しよう。" : "図のつづきを考えて、式をつくろう。");
  element("hint").textContent = "図のヒントを見る";
  if (hintLevel === 2) {
    selectInput(activeIndex, true);
    element("hint").hidden = true;
  }
}

function showSolution(question) {
  const { kind, scene, divisor, quotient } = question;
  element("visual").hidden = false;
  element("diagram").hidden = false;
  element("visual-heading").textContent = "図でたしかめよう";
  paintDiagram(question, true);
  element("visual-caption").textContent = kind === "share"
    ? `${divisor}${scene.counter}に 同じ数ずつ分けると、1${scene.counter}分は ${quotient}${scene.unit}。`
    : `${divisor}${scene.unit}ずつにすると、${scene.groupResult?.(quotient) ?? `${scene.place}は ${quotient}${scene.counter} いります。`}`;
}

function markWrong(inputIndex, message) {
  incorrect++;
  inputs[inputIndex].setAttribute("aria-invalid", "true");
  setFeedback(message);
  selectInput(inputIndex, true);
  inputs[inputIndex].select();
}

function checkAnswer(event) {
  event.preventDefault();
  if (cleared) return;
  const missing = inputs.findIndex(input => input.value === "");
  if (missing !== -1) {
    setFeedback("式の3つのマスに 数を入れよう。");
    selectInput(missing, true);
    return;
  }
  const question = round[index];
  const [total, divisor, quotient] = inputs.map(input => Number(input.value));
  inputs.forEach(input => input.removeAttribute("aria-invalid"));
  if (total !== question.total) return markWrong(0, "はじめのマスには、ぜんぶの数を入れよう。");
  if (divisor !== question.divisor) {
    const role = question.kind === "share" ? "分ける先の数" : "1つ分の数";
    return markWrong(1, `わる数は、問題に書いてある${role}だよ。`);
  }
  if (quotient !== question.quotient) return markWrong(2, "式のはじめの2つは合っているよ。計算を たしかめよう。");
  cleared = true;
  independent += Number(hintLevel === 0 && incorrect === 0);
  assisted += Number(hintLevel !== 0);
  paintProgress();
  showSolution(question);
  inputs.forEach(input => { input.readOnly = true; input.classList.remove("active"); });
  element("check").hidden = true;
  element("hint").hidden = true;
  element("keypad").hidden = true;
  element("next").hidden = false;
  element("next").textContent = index === roundSize - 1 ? "けっかを見る" : "次のもんだい";
  setFeedback(`せいかい！ ${quotient}${question.kind === "share" ? question.scene.unit : question.scene.counter}。`, true);
  element("next").focus({ preventScroll: true });
}

function nextQuestion() {
  if (!cleared) return;
  if (index < roundSize - 1) {
    index++;
    showQuestion();
    return;
  }
  stopSpeech();
  element("workspace").hidden = true;
  element("result").hidden = false;
  element("independent").textContent = `${independent}問`;
  element("with-hints").textContent = `${assisted}問`;
  element("result-heading").focus();
}

function cleanDigits(value, size) {
  return value.normalize("NFKC").replace(/[^0-9]/g, "").slice(0, size);
}

function updateInput(input, value) {
  input.value = cleanDigits(value, input.maxLength);
  input.removeAttribute("aria-invalid");
}

inputs.forEach((input, slot) => {
  input.addEventListener("focus", () => { if (!cleared) selectInput(slot); });
  input.addEventListener("input", () => updateInput(input, input.value));
  input.addEventListener("keydown", event => {
    if (cleared || event.key !== "Enter" || event.isComposing) return;
    const next = inputs.findIndex((candidate, index) => index > slot && !candidate.value);
    if (!input.value || next === -1) return;
    event.preventDefault();
    selectInput(next, true);
  });
});

element("keypad").addEventListener("click", event => {
  const key = event.target.closest("[data-key]")?.dataset.key;
  if (cleared || !key) return;
  if (key === "advance") {
    selectInput((activeIndex + 1) % inputs.length, true);
    return;
  }
  const input = inputs[activeIndex];
  const { selectionStart: start, selectionEnd: end, value } = input;
  if (key === "erase") {
    const left = start === end ? Math.max(0, start - 1) : start;
    updateInput(input, value.slice(0, left) + value.slice(end));
    input.setSelectionRange(left, left);
    return;
  }
  const replaceFull = value.length === input.maxLength && start === end;
  updateInput(input, replaceFull ? key : value.slice(0, start) + key + value.slice(end));
  const position = replaceFull ? 1 : start + 1;
  input.setSelectionRange(position, position);
  if (input.value.length === input.maxLength && activeIndex < inputs.length - 1) {
    selectInput(activeIndex + 1, true);
  }
});

modeButtons.forEach(button => button.addEventListener("click", () => {
  if (mode !== button.dataset.mode || !element("result").hidden) startRound(button.dataset.mode);
}));
element("hint").addEventListener("click", showHint);
element("answer-form").addEventListener("submit", checkAnswer);
element("next").addEventListener("click", nextQuestion);
element("retry").addEventListener("click", () => startRound(mode));
if (!noSpeech || window.AudioContext || window.webkitAudioContext) {
  element("read").hidden = false;
  element("read").addEventListener("click", () => readQuestion(round[index]));
}
startRound(mode, false);
