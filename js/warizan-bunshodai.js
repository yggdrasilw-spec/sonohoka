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
    "リボン": "ribbon", "いす": "chair", "えんぴつ": "pencil", "色えんぴつ": "colored-pencil", "花": "flower",
    "どんぐり": "acorn", "クッキー": "cookie", "おり紙": "paper", "あめ": "candy",
  };
  const storyPlaces = {
    "ふでばこ": "pencil-case", "花びん": "vase",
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
  const newStoryRecordings = new Set(["ask-chairs-group", "ask-chairs-share", "ask-ribbon-group", "ask-ribbon-share", "ask-share-child", "ask-share-pieces", "ask-share-sheets", "chairs-group-each", "chairs-share-same", "child-label", "cm-total-10-cont", "cm-total-12-cont", "cm-total-14-cont", "cm-total-15-cont", "cm-total-18-cont", "cm-total-2-cont", "cm-total-20-cont", "cm-total-21-cont", "cm-total-24-cont", "cm-total-27-cont", "cm-total-3-cont", "cm-total-30-cont", "cm-total-32-cont", "cm-total-35-cont", "cm-total-36-cont", "cm-total-4-cont", "cm-total-42-cont", "cm-total-45-cont", "cm-total-48-cont", "cm-total-5-cont", "cm-total-54-cont", "cm-total-56-cont", "cm-total-6-cont", "cm-total-63-cont", "cm-total-7-cont", "cm-total-72-cont", "cm-total-9-cont", "hon-2-cont", "hon-3-cont", "hon-4-cont", "hon-5-cont", "hon-6-cont", "hon-7-cont", "hon-8-cont", "hon-9-cont", "kyaku-2-cont", "kyaku-3-cont", "kyaku-4-cont", "kyaku-5-cont", "kyaku-6-cont", "kyaku-7-cont", "kyaku-8-cont", "kyaku-9-cont", "kyaku-total-10-cont", "kyaku-total-12-cont", "kyaku-total-14-cont", "kyaku-total-15-cont", "kyaku-total-20-cont", "kyaku-total-21-cont", "kyaku-total-24-cont", "kyaku-total-27-cont", "kyaku-total-30-cont", "kyaku-total-32-cont", "kyaku-total-35-cont", "kyaku-total-36-cont", "kyaku-total-42-cont", "kyaku-total-45-cont", "kyaku-total-54-cont", "kyaku-total-56-cont", "kyaku-total-6-cont", "kyaku-total-63-cont", "kyaku-total-72-cont", "nin-2-cont", "nin-3-cont", "nin-4-cont", "nin-5-cont", "nin-6-cont", "nin-7-cont", "nin-8-cont", "nin-9-cont", "ribbon-group-each", "ribbon-share-same", "row-2-cont", "row-3-cont", "row-4-cont", "row-6-cont", "row-7-cont", "row-8-cont", "row-9-cont", "story-chair", "story-ribbon", "tsu-2-cont", "tsu-3-cont", "tsu-4-cont", "tsu-5-cont", "tsu-6-cont", "tsu-7-cont", "tsu-8-cont", "tsu-9-cont"]);
  const reviewedStoryJoins = new Set([1, 2, 6, 7, 8, 11, 12]);
  const pronunciationRepairs = {"cm-total-28-cont": "cm-total-28-v2", "cm-total-8-cont": "cm-total-8-v2", "hon-total-18-cont": "hon-total-18-v2"};
  const reviewedLongQuestions = new Set(["pencil-group", "pencil-share", "ribbon-cm"]);
  const supplementalRecordings = new Set(["ask-group-box-v2", "ask-share-long", "box-group-long-2", "box-group-long-3", "box-group-long-4", "box-group-long-5", "box-group-long-6", "box-group-long-7", "box-group-long-8", "box-group-long-9", "box-share-long-2", "box-share-long-3", "box-share-long-4", "box-share-long-5", "box-share-long-6", "box-share-long-7", "box-share-long-8", "box-share-long-9", "cm-total-28-v2", "cm-total-8-v2", "hon-total-10-cont", "hon-total-12-cont", "hon-total-14-cont", "hon-total-15-cont", "hon-total-18-v2", "hon-total-20-cont", "hon-total-21-cont", "hon-total-24-cont", "hon-total-27-cont", "hon-total-30-cont", "hon-total-32-cont", "hon-total-35-cont", "hon-total-36-cont", "hon-total-42-cont", "hon-total-45-cont", "hon-total-54-cont", "hon-total-56-cont", "hon-total-63-cont", "hon-total-72-cont", "story-pencil"]);
  function approvedStory(key) {
    if (pronunciationRepairs[key] || supplementalRecordings.has(key)) return true;
    if (/^(tsu|nin|hon|cm|kyaku|row|ribbon|chairs)-|^(story-(pencil|colored-pencil|flower|ribbon|chair)|pencil-case-(label|group)|vase-(label|group)|ask-share-long|ask-(ribbon|chairs)-(share|group))$/.test(key)) {
      return newStoryRecordings.has(key);
    }
    return true;
  }

  const reviewedWholeOpenings = new Set(["chair-group", "chair-share", "colored-pencil-group", "colored-pencil-share", "flower-group", "flower-share"]);
  const wholeOpeningClips = new Set(["ask-group-pencil-case-v2", "ask-group-vase-v2", "chairs-group-line-2", "chairs-group-line-3", "chairs-group-line-4", "chairs-group-line-5", "chairs-group-line-6", "chairs-group-line-7", "chairs-group-line-8", "chairs-group-line-9", "chairs-share-line-2", "chairs-share-line-3", "chairs-share-line-4", "chairs-share-line-5", "chairs-share-line-6", "chairs-share-line-7", "chairs-share-line-8", "chairs-share-line-9", "opening-chair-10", "opening-chair-12", "opening-chair-14", "opening-chair-15", "opening-chair-18", "opening-chair-20", "opening-chair-21", "opening-chair-24", "opening-chair-27", "opening-chair-28", "opening-chair-30", "opening-chair-32", "opening-chair-35", "opening-chair-36", "opening-chair-42", "opening-chair-45", "opening-chair-48", "opening-chair-54", "opening-chair-56", "opening-chair-6", "opening-chair-63", "opening-chair-72", "opening-chair-8", "opening-colored-pencil-10", "opening-colored-pencil-12", "opening-colored-pencil-14", "opening-colored-pencil-15", "opening-colored-pencil-18", "opening-colored-pencil-20", "opening-colored-pencil-21", "opening-colored-pencil-24", "opening-colored-pencil-27", "opening-colored-pencil-28", "opening-colored-pencil-30", "opening-colored-pencil-32", "opening-colored-pencil-35", "opening-colored-pencil-36", "opening-colored-pencil-42", "opening-colored-pencil-45", "opening-colored-pencil-48", "opening-colored-pencil-54", "opening-colored-pencil-56", "opening-colored-pencil-6", "opening-colored-pencil-63", "opening-colored-pencil-72", "opening-colored-pencil-8", "opening-flower-10", "opening-flower-12", "opening-flower-14", "opening-flower-15", "opening-flower-18", "opening-flower-20", "opening-flower-21", "opening-flower-24", "opening-flower-27", "opening-flower-28", "opening-flower-30", "opening-flower-32", "opening-flower-35", "opening-flower-36", "opening-flower-42", "opening-flower-45", "opening-flower-48", "opening-flower-54", "opening-flower-56", "opening-flower-6", "opening-flower-63", "opening-flower-72", "opening-flower-8", "pencil-case-group-long-2", "pencil-case-group-long-3", "pencil-case-group-long-4", "pencil-case-group-long-5", "pencil-case-group-long-6", "pencil-case-group-long-7", "pencil-case-group-long-8", "pencil-case-group-long-9", "pencil-case-share-long-2", "pencil-case-share-long-3", "pencil-case-share-long-4", "pencil-case-share-long-5", "pencil-case-share-long-6", "pencil-case-share-long-7", "pencil-case-share-long-8", "pencil-case-share-long-9", "vase-group-long-2", "vase-group-long-3", "vase-group-long-4", "vase-group-long-5", "vase-group-long-6", "vase-group-long-7", "vase-group-long-8", "vase-group-long-9", "vase-share-long-2", "vase-share-long-3", "vase-share-long-4", "vase-share-long-5", "vase-share-long-6", "vase-share-long-7", "vase-share-long-8", "vase-share-long-9"]);
  function longObjectRecordingIds(item,place,kind,total,divisor) {
    const conditions = {
      "box-group":"pencil-group","box-share":"pencil-share",
      "pencil-case-group":"colored-pencil-group","vase-share":"flower-share",
    };
    const verified = conditions[place+"-"+kind];
    const route = item+"-"+kind;
    const opening = "opening-"+item+"-"+total;
    const pencilOpening = total===48 ? "opening-pencil-48-clear" : opening;
    if (item === "pencil" && {"28": ["group", "share"], "48": ["share", "group"]}[total]?.includes(kind)) {
      const instruction = "box-"+kind+"-long-"+divisor;
      const question = kind==="share" ? "ask-share-long" : "ask-group-box-v2";
      if (supplementalRecordings.has(instruction) && supplementalRecordings.has(question)) {
        return [[pencilOpening],[instruction],[question]];
      }
    }
    if (reviewedWholeOpenings.has(route)) {
      const instructions = place+"-"+kind+"-long-"+divisor;
      const question = kind==="share" ? "ask-share-long" : "ask-group-"+place+"-v2";
      if (wholeOpeningClips.has(opening) && wholeOpeningClips.has(instructions)
          && (kind==="share" || wholeOpeningClips.has(question))) {
        return [[opening],[instructions],[question]];
      }
    }
    if (!reviewedLongQuestions.has(verified)) return null;
    const count = total < 10 ? "hon-"+total+"-cont" : "hon-total-"+total+"-cont";
    const instruction = place+"-"+kind+"-long-"+divisor;
    const answer = kind==="share" ? "ask-share-long" : "ask-group-"+place+"-v2";
    const sentences = [["story-"+item,count,"story-exists"],[instruction],[answer]];
    return supplementalRecordings.has(instruction) && supplementalRecordings.has(answer)
      && sentences.flat().every(approvedStory) ? sentences : null;
  }

  function storyRecordingIds(question) {
    const {scene, kind, total, divisor} = question;
    const item = storyScenes[scene.item], place = storyPlaces[scene.place];
    if (item === "ribbon" || item === "chair") {
      const ribbon = item === "ribbon";
      const label = ribbon ? "ribbon" : "chairs";
      const mainUnit = ribbon ? "cm" : "kyaku";
      const share = kind === "share";
      const review = ribbon ? (share ? 7 : 8) : (share ? 11 : 12);
      if (!reviewedStoryJoins.has(review)) return null;
      const divisorId = (share ? ribbon ? "hon" : "row" : ribbon ? "cm-total" : "kyaku") + "-" + divisor + "-cont";
      const sentences = [["story-" + item,mainUnit + "-total-" + total + "-cont","story-exists"],
        [divisorId,label + (share ? "-share-same" : "-group-each")],
        ["ask-" + label + (share ? "-share" : "-group")]];
      if (item === "chair" && reviewedWholeOpenings.has(item+"-"+kind)) {
        const opening = "opening-chair-"+total;
        const instruction = "chairs-"+kind+"-line-"+divisor;
        if (wholeOpeningClips.has(opening) && (wholeOpeningClips.has(instruction) || divisor!==5 || !share)) {
          sentences[0] = [opening];
          if (wholeOpeningClips.has(instruction)) sentences[1] = [instruction];
        }
      }
      return sentences.flat().every(key=>wholeOpeningClips.has(key) || approvedStory(key)) ? sentences : null;
    }
    if (scene.unit === "本") return longObjectRecordingIds(item,place,kind,total,divisor);
    const unit = {"こ":"ko","まい":"mai"}[scene.unit];
    if (!item || !place || !unit) return null;
    const first = ["story-" + item, unit + "-" + total, "story-exists"];
    let sentences;
    if (kind === "share") {
      if (place === "child" && !reviewedStoryJoins.has(2)) return null;
      if (scene.counter === "つ" && !reviewedStoryJoins.has(1)) return null;
      const counter = {"こ":"ko","まい":"mai","つ":"tsu","人":"nin"}[scene.counter];
      if (!counter) return null;
      const quantity = counter + "-" + divisor + (counter === "tsu" || counter === "nin" ? "-cont" : "");
      const last = place === "plate" || place === "cup" || place === "child" ? "ask-share-" + place :
        {ko:"ask-share-pieces",mai:"ask-share-sheets",hon:"ask-share-long"}[unit];
      sentences = [first, [place + "-label", quantity, "share-same"], [last]];
    } else {
      const prompt = place === "child" ? ["ask-group-children"] :
        place === "plate" ? ["ask-group-plate"] : [place + "-label", "ask-group-containers"];
      const quantity = unit + "-" + divisor;
      sentences = [first, [place + "-group", quantity, "group-each"], prompt];
    }
    const instruction = place+"-"+kind+"-line-"+divisor;
    if (reviewedContainerInstructions.has(instruction) || additionalContainerInstructions.has(instruction)) {
      sentences[1] = [instruction];
      const exact = exactContainerPrompts[place+"-"+kind];
      if (exact) sentences[2] = [exact];
    }
    return sentences.flat().every(approvedStory) ? sentences : null;
  }

  const reviewedContainerInstructions = new Set(["envelope-share-line-2", "envelope-share-line-3", "envelope-share-line-4", "envelope-share-line-5", "envelope-share-line-6", "envelope-share-line-7", "envelope-share-line-8", "envelope-share-line-9", "file-share-line-2", "file-share-line-3", "file-share-line-4", "file-share-line-5", "file-share-line-6", "file-share-line-7", "file-share-line-8", "file-share-line-9", "plate-group-line-2", "plate-group-line-3", "plate-group-line-4", "plate-group-line-5", "plate-group-line-6", "plate-group-line-7", "plate-group-line-8", "plate-group-line-9"]);
  const additionalContainerInstructions = new Set(["cup-group-line-2", "cup-group-line-3", "cup-group-line-4", "cup-group-line-5", "cup-group-line-6", "cup-group-line-7", "cup-group-line-8", "cup-group-line-9", "cup-share-line-3", "cup-share-line-4", "cup-share-line-5", "cup-share-line-6", "cup-share-line-7", "cup-share-line-8", "cup-share-line-9", "envelope-group-line-2", "envelope-group-line-3", "envelope-group-line-4", "envelope-group-line-6", "envelope-group-line-7", "envelope-group-line-8", "envelope-group-line-9", "file-group-line-2", "file-group-line-3", "file-group-line-4", "file-group-line-5", "file-group-line-6", "file-group-line-7", "file-group-line-8", "file-group-line-9", "plate-share-line-3", "plate-share-line-4", "plate-share-line-5", "plate-share-line-6", "plate-share-line-7", "plate-share-line-8", "plate-share-line-9"]);
  const exactContainerPrompts = {"plate-share": "ask-share-plate-exact", "cup-group": "ask-group-cup-exact", "cup-share": "ask-share-cup-exact", "envelope-group": "ask-group-envelope-exact", "file-group": "ask-group-file-exact"};
  let readingContext;
  let readingSources = [];
  let readingGeneration = 0;
  const audioBuffers = new Map();

  function storyRecordingUrl(id) {
    return reusedRecordings[id] || "media/warizan-narration/" + (pronunciationRepairs[id] || id) + ".mp3";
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
