"use strict";

const $ = (id) => document.getElementById(id);
const letters = ["A", "B", "C", "D"];
const sides = ["AB", "BC", "CD", "DA"];
const figures = [
  { base: 7, side: 5, angle: 65, rotation: 0 },
  { base: 4, side: 7, angle: 115, rotation: -10 },
  { base: 7, side: 4, angle: 90, rotation: 0 },
];
const practice = [
  { base: 8, side: 4, angle: 60, rotation: 0, given: [0, 1, 1], ask: [2, 3, 3] },
  { base: 5, side: 7, angle: 105, rotation: 10, given: [2, 3, 0], ask: [0, 1, 2] },
  { base: 6, side: 5, angle: 75, rotation: -15, given: [0, 3, 2], ask: [2, 1, 0] },
];
const notes = figures.map(() => ({ sides: [false, false], angles: [null, null, null, null] }));
const radians = (deg) => deg * Math.PI / 180;
const add = ([x, y], [u, v]) => [x + u, y + v];
const subtract = ([x, y], [u, v]) => [x - u, y - v];
const scale = ([x, y], k) => [x * k, y * k];
const midpoint = (a, b) => scale(add(a, b), .5);
const polar = (r, deg) => [r * Math.cos(radians(deg)), r * Math.sin(radians(deg))];
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const direction = (v) => Math.atan2(v[1], v[0]) * 180 / Math.PI;
const nearRotation = (from, to) => from + ((to - from + 540) % 360) - 180;
const svgPoint = (p) => p.join(" ");
const clsFor = (i) => i % 2 === 0 ? "pair-a" : "pair-b";
const line = (a, b, cls) => `<line class="${cls}" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;
const label = ([x, y], value, cls) => `<text class="${cls}" x="${x}" y="${y}">${value}</text>`;
const pointAt = (points, index) => points[(index + 4) % 4];
const sideName = (index) => `辺${sides[index]}`;
const angleName = (index) => `角${letters[index]}`;

let mode = "sides";
let shape = 0;
let problem = 0;
let pair = 0;
let corner = 1;
let phase = 0;
let moving = false;
let pending = null;
let practiceDone = false;
let zoomed = false;
let tilt = Number($("tilt").value);

function spec() {
  if (mode === "practice") return practice[problem];
  if (mode === "summary") return { base: 7, side: 5, angle: tilt, rotation: 0 };
  return figures[shape];
}

// The vertex order, polygon fill and two opposing edge pairs follow shikakukei_nakamawake.html.
function vertices({ base, side, angle, rotation }) {
  const u = polar(base * 24, rotation);
  const v = polar(side * 24, rotation - angle);
  const b = subtract([240, 190], scale(add(u, v), .5));
  return [add(b, v), b, add(b, u), add(add(b, u), v)];
}

function interior(points, index) {
  const origin = points[index];
  const a = subtract(pointAt(points, index + 1), origin);
  const b = subtract(pointAt(points, index - 1), origin);
  const cosine = (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b));
  return { start: direction(a), size: Math.round(Math.acos(Math.max(-1, Math.min(1, cosine))) * 180 / Math.PI) };
}

function away(origin, towards, distance) {
  const v = subtract(towards, origin);
  return add(origin, scale(v, distance / Math.hypot(...v)));
}

// SVG arc construction adapted from the model view in compass_pattern.html.
function arc(center, radius, start, degrees, cls) {
  const a = add(center, polar(radius, start));
  const b = add(center, polar(radius, start + degrees));
  return `<path class="${cls}" d="M${svgPoint(a)} A${radius} ${radius} 0 0 ${degrees >= 0 ? 1 : 0} ${svgPoint(b)}"/>`;
}

function renderFigure() {
  const model = spec();
  const points = vertices(model);
  const center = midpoint(points[0], points[2]);
  const annotations = [];
  const fills = `<polygon class="quad" points="${points.map(svgPoint).join(", ")}"/>`;
  const edges = points.map((a, i) => {
    const selected = mode === "sides" && i % 2 === pair;
    const marked = selected || mode === "summary";
    const b = pointAt(points, i + 1);
    if (mode === "summary" || (selected && phase === 2)) {
      const mid = midpoint(a, b);
      const rotation = direction(subtract(b, a));
      const tick = (shift) => {
        const p = add(mid, polar(shift, rotation));
        return line(add(p, polar(6, rotation + 90)), add(p, polar(6, rotation - 90)), `edge ${clsFor(i)}`);
      };
      annotations.push(i % 2 === 0 ? tick(0) : tick(-4) + tick(4));
    }
    return line(a, b, `edge ${marked ? clsFor(i) : ""} ${selected ? "active" : ""}`);
  });
  points.forEach((p, i) => {
    const outward = away(p, center, -21);
    annotations.push(`<circle class="vertex" cx="${p[0]}" cy="${p[1]}" r="3.5"/>`, label(outward, letters[i], "vertex-label"));
    const { start, size } = interior(points, i);
    const angleShown = mode === "summary" ||
      (mode === "practice" && (i === model.given[2] || (practiceDone && i === model.ask[2])));
    if (angleShown) {
      const group = mode === "summary" ? clsFor(i) : "";
      annotations.push(arc(p, 21, start, -size, `arc ${group}`));
      if (mode === "summary" && i % 2) annotations.push(arc(p, 26, start, -size, `arc ${group}`));
      annotations.push(label(add(p, polar(43, start - size / 2)), `${size}°`, "value"));
    }
    if (mode === "practice" && (model.given.slice(0, 2).includes(i) || (practiceDone && model.ask.slice(0, 2).includes(i)))) {
      const mid = midpoint(p, pointAt(points, i + 1));
      annotations.push(label(away(mid, center, -25), `${i % 2 ? model.base : model.side} cm`, "value"));
    }
  });
  $("figure").innerHTML = fills + edges.join("");
  $("annotations").innerHTML = annotations.join("");
}

function compassPose(center, rotation, span) {
  const bend = Math.sqrt(124 ** 2 - (span / 2) ** 2);
  return `<g transform="translate(${svgPoint(center)}) rotate(${rotation})">
    <path d="M0 0 L${span / 2} ${-bend} L${span} 0" fill="none" stroke="#273b43" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M7 -9 L${span / 2} ${-bend} L${span - 7} -9" fill="none" stroke="#007b71" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${span / 2}" cy="${-bend}" r="9" fill="#e2f4ef" stroke="#273b43" stroke-width="3"/>
    <circle r="4" fill="#b9461f"/><circle cx="${span}" r="4" fill="#b9461f"/>
  </g>`;
}

// The semicircle, center mark and graduated ticks follow buildSVGProtractor_S4 in kakudo_gakushu.html.
function buildProtractor() {
  const radius = 94;
  const ticks = [];
  for (let deg = 0; deg <= 180; deg++) {
    const tickLength = deg % 10 === 0 ? 9 : deg % 5 === 0 ? 6 : 3;
    ticks.push(line(polar(radius, -deg), polar(radius - tickLength, -deg), deg % 5 ? "tick minor" : "tick"));
  }
  return `<path d="M-${radius} 0 A${radius} ${radius} 0 0 1 ${radius} 0 v12 h-${2 * radius} Z" class="protractor"/>
    ${line([-radius, 0], [radius, 0], "tick")}
    ${ticks.join("")}
    ${line([-7, 0], [7, 0], "center-mark")}
    ${line([0, -7], [0, 7], "center-mark")}`;
}

const protractor = buildProtractor();

function protractorPose(center, rotation, size) {
  const numbers = [];
  for (let deg = 0; deg <= 180; deg += 10) {
    const p = polar(72, -deg);
    numbers.push(`<g transform="translate(${svgPoint(p)}) rotate(${-rotation})">${label([0, 0], deg, "scale-label")}</g>`);
  }
  const ray = size === undefined ? "" : line([0, 0], polar(94, -size), "reading-ray");
  return `<g transform="translate(${svgPoint(center)}) rotate(${rotation})">${protractor}${ray}${numbers.join("")}</g>`;
}

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

function animate(duration, update, done) {
  if (reduceMotion.matches) {
    update(1);
    done();
    return;
  }
  moving = true;
  $("diagram").setAttribute("aria-busy", "true");
  document.querySelectorAll("#controls button:not([data-method]):not([data-build-reset])").forEach((button) => {
    button.setAttribute("aria-disabled", "true");
  });
  let start;
  function frame(now) {
    start ??= now;
    const progress = Math.min(1, (now - start) / duration);
    update(smooth(progress));
    if (progress < 1) {
      requestAnimationFrame(frame);
      return;
    }
    moving = false;
    $("diagram").removeAttribute("aria-busy");
    document.querySelectorAll('[aria-disabled="true"]').forEach((button) => button.removeAttribute("aria-disabled"));
    done();
    if (pending) {
      const action = pending;
      pending = null;
      action();
    }
  }
  requestAnimationFrame(frame);
}

function say(message = "", error = false) {
  $("feedback").textContent = message;
  $("feedback").dataset.error = error;
}

function edgePose(points, index) {
  const a = pointAt(points, index);
  const b = pointAt(points, index + 1);
  // Keep both displayed arms on the upper side of the segment when possible.
  const leftFirst = a[0] < b[0];
  return { origin: leftFirst ? a : b, rotation: direction(leftFirst ? subtract(b, a) : subtract(a, b)) };
}

function renderTool() {
  const points = vertices(spec());
  let art = "";
  if (mode === "sides" && phase > 0) {
    const at = edgePose(points, pair + (phase === 2 ? 2 : 0));
    art = compassPose(at.origin, at.rotation, spec()[pair === 0 ? "side" : "base"] * 24);
  }
  if (mode === "angles" && phase > 0) {
    const { start, size } = interior(points, corner);
    art = protractorPose(points[corner], start, size);
  }
  $("tool").innerHTML = art;
  const zoom = $("zoom-scale");
  if (zoom && zoomed) {
    const bounds = $("tool").getBBox();
    const x = bounds.x + bounds.width / 2 - 112;
    const y = bounds.y + bounds.height / 2 - 95;
    $("diagram").setAttribute("viewBox", `${x} ${y} 224 190`);
  } else if (mode === "summary" || mode === "practice") {
    $("diagram").setAttribute("viewBox", "55 50 370 280");
  } else {
    $("diagram").setAttribute("viewBox", "0 0 480 380");
  }
  if (zoom) {
    zoom.setAttribute("aria-pressed", zoomed);
    zoom.textContent = zoomed ? "図全体にもどす" : "目もりを拡大";
  }
}

function compassAction() {
  if (phase === 2) {
    phase = 0;
    updatePanel();
    $("main-action").focus();
    return;
  }
  if (moving) return;
  const points = vertices(spec());
  const initial = edgePose(points, pair);
  const span = spec()[pair === 0 ? "side" : "base"] * 24;
  const compare = phase === 1;
  const result = compare ? edgePose(points, pair + 2) : initial;
  say(compare ? "コンパスのひらきをそのままにして、向かいの辺へ。" : "コンパスの両方の先を、辺のはしに合わせています。");
  animate(compare ? 820 : 650, (t) => {
    const origin = compare ? [mix(initial.origin[0], result.origin[0], t), mix(initial.origin[1], result.origin[1], t)] : result.origin;
    const rotation = mix(initial.rotation, result.rotation, t);
    const opening = compare ? span : mix(18, span, t);
    $("tool").innerHTML = compassPose(origin, rotation, opening);
    if (compare && t > .05 && t < .95) {
      $("tool").insertAdjacentHTML("afterbegin", arc(result.origin, span, result.rotation - 16, 32, "transfer-arc"));
    }
  }, () => {
    phase++;
    if (compare) notes[shape].sides[pair] = true;
    updatePanel(compare ? "両方の先がぴったり！ 2つの辺は同じ長さです。" : "このひらきを変えずに、向かいの辺へ動かそう。");
    $("main-action").focus({ preventScroll: true });
  });
}

function angleAction() {
  if (moving || phase) return;
  const points = vertices(spec());
  const vertex = points[corner];
  const { start, size } = interior(points, corner);
  const turn = nearRotation(0, start);
  say("分度器の中心を頂点に、0°の線を角の辺に合わせています。");
  animate(720, (t) => {
    const p = [mix(240, vertex[0], t), mix(220, vertex[1], t)];
    $("tool").innerHTML = protractorPose(p, turn * t);
  }, () => {
    phase = 1;
    zoomed = matchMedia("(max-width: 480px)").matches;
    updatePanel("0°から、青い線と重なるところまで目もりを読もう。");
    $("angle-answer").focus({ preventScroll: true });
  });
}

function recordList(title, rows) {
  return `<div class="record"><h3>${title}</h3><ul>${rows.map(([key, value]) =>
    `<li><span>${key}</span><output>${value}</output></li>`).join("")}</ul></div>`;
}

function choice(text, data, value, selected) {
  return `<button type="button" data-${data}="${value}" aria-pressed="${selected}">${text}</button>`;
}

function nextButton(text, target) {
  return `<button class="primary" type="button" data-next="${target}">${text}</button>`;
}

function inputRow(id, title, unit, max) {
  return `<div class="answer-row"><label for="${id}">${title}</label>
    <input id="${id}" name="${id}" type="number" min="1" max="${max}" inputmode="numeric" required>
    <span aria-hidden="true">${unit}</span></div>`;
}

function updatePanel(message = "") {
  if (mode !== "angles" || phase === 0) zoomed = false;
  document.querySelectorAll("[data-mode]").forEach((b) => {
    if (b.dataset.mode === mode) b.setAttribute("aria-current", "step");
    else b.removeAttribute("aria-current");
  });
  $("shapes").hidden = mode !== "sides" && mode !== "angles";
  $("problems").hidden = mode !== "practice";
  $("build-examples").hidden = mode !== "build";
  $("deform").hidden = mode !== "summary";
  $("diagram-heading").textContent = mode === "build" ? "作図ノート" : "調べる図形";
  if (mode === "build") {
    construction.render(message);
    return;
  }
  $("diagram").setAttribute("aria-label", "頂点A、B、C、Dの平行四辺形");
  document.querySelectorAll("[data-shape], [data-problem]").forEach((b) => {
    b.setAttribute("aria-pressed", Number(b.dataset.shape ?? b.dataset.problem) === (b.hasAttribute("data-shape") ? shape : problem));
  });
  const note = notes[shape];
  let title, instruction, tool, controls = "", record = "", next = "";
  if (mode === "sides") {
    tool = "コンパス";
    title = "向かい合う辺の長さは？";
    instruction = "辺の組をえらび、長さをコンパスで写し取ってくらべよう。";
    const captions = ["コンパスをひらく", "向かいの辺に移す", "もう一度くらべる"];
    controls = `<div class="choices" role="group" aria-label="くらべる辺の組">${[0, 1].map((i) =>
      choice(`${sides[i]} と ${sides[i + 2]}`, "pair", i, i === pair)).join("")}
      </div><button type="button" class="primary" id="main-action">${captions[phase]}</button>`;
    record = recordList("辺の記録", note.sides.map((found, i) =>
      [`${sideName(i)} と ${sideName(i + 2)}`, found ? "同じ長さ" : "—"]));
    if (note.sides.every(Boolean)) next = nextButton("角もはかる", "angles");
  } else if (mode === "angles") {
    tool = "分度器";
    title = "向かい合う角の大きさは？";
    instruction = "角をえらび、分度器を合わせて大きさを読み取ろう。";
    controls = `<div class="choices" role="group" aria-label="はかる角">${letters.map((_, i) =>
      choice(angleName(i), "corner", i, i === corner)).join("")}</div>`;
    controls += phase ? `<form class="answer-form" id="angle-form">
      ${inputRow("angle-answer", `${angleName(corner)}（度）`, "°", 179)}
      <div class="answer-actions"><button class="primary">記録する</button>
      <button type="button" id="zoom-scale">目もりを拡大</button></div>
      </form>` : '<button type="button" class="primary" id="main-action">分度器を合わせる</button>';
    record = recordList("角の記録", [0, 2, 1, 3].map((i) =>
      [angleName(i), note.angles[i] === null ? "—" : `${note.angles[i]}°`]));
    if (note.angles.every((value) => value !== null)) next = nextButton("わかったことを見る", "summary");
  } else if (mode === "summary") {
    tool = "調べたこと";
    title = "向かい合うところに注目";
    instruction = "図の下のつまみで形を変えると、辺の長さや角の大きさはどうなるかな？";
    controls = `<ul class="summary-list">
      <li><strong>向かい合う辺は同じ長さ。</strong> 辺ABと辺CD、辺BCと辺DAがそれぞれ等しい。</li>
      <li><strong>向かい合う角は同じ大きさ。</strong> 角Aと角C、角Bと角Dがそれぞれ等しい。</li>
      </ul>`;
    next = nextButton("性質を使って作図する", "build");
  } else {
    const { ask } = spec();
    tool = `練習 ${problem + 1} / ${practice.length}`;
    title = "かくれた長さと角度";
    instruction = "図に書いてある長さや角度を手がかりに、3つの答えを入れよう。";
    controls = `<form class="answer-form" id="practice-form">
      ${inputRow("length-1", `${sideName(ask[0])}（cm）`, "cm", 99)}
      ${inputRow("length-2", `${sideName(ask[1])}（cm）`, "cm", 99)}
      ${inputRow("practice-angle", `${angleName(ask[2])}（度）`, "°", 179)}
      <button class="primary">答え合わせ</button>
      </form>`;
  }
  $("tool-name").textContent = tool;
  $("panel-title").textContent = title;
  $("instruction").textContent = instruction;
  $("controls").innerHTML = controls;
  $("record").innerHTML = record;
  $("next").innerHTML = next;
  say(message);
  renderFigure();
  renderTool();
}

function changeMode(target, focusHeading = false) {
  if (target === mode) return;
  mode = target;
  phase = 0;
  practiceDone = false;
  updatePanel();
  if (focusHeading) {
    $("panel-title").tabIndex = -1;
    $("panel-title").focus();
  }
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (mode === "build" && construction.click(button)) return;
  const { mode: target, shape: newShape, problem: newProblem, pair: newPair, corner: newCorner, next } = button.dataset;
  if (moving) {
    if (target && target !== mode) pending = () => changeMode(target);
    if (newShape !== undefined && Number(newShape) !== shape) pending = () => {
      shape = Number(newShape);
      phase = 0;
      updatePanel();
    };
    return;
  }
  if (target || next) {
    changeMode(target || next, Boolean(next));
  } else if (newShape !== undefined && Number(newShape) !== shape) {
    shape = Number(newShape);
    phase = 0;
    updatePanel();
  } else if (newProblem !== undefined && Number(newProblem) !== problem) {
    problem = Number(newProblem);
    practiceDone = false;
    updatePanel();
  } else if (newPair !== undefined && Number(newPair) !== pair) {
    pair = Number(newPair);
    phase = 0;
    updatePanel();
    $("controls").querySelector(`[data-pair="${pair}"]`).focus();
  } else if (newCorner !== undefined && Number(newCorner) !== corner) {
    corner = Number(newCorner);
    phase = 0;
    updatePanel();
    $("controls").querySelector(`[data-corner="${corner}"]`).focus();
  } else if (button.id === "main-action") {
    if (mode === "sides") compassAction();
    if (mode === "angles") angleAction();
  } else if (button.id === "zoom-scale") {
    zoomed = !zoomed;
    renderTool();
  }
});

document.addEventListener("submit", (event) => {
  event.preventDefault();
  const model = spec();
  const points = vertices(model);
  if (event.target.id === "angle-form") {
    const answer = $("angle-answer");
    const { size } = interior(points, corner);
    if (answer.valueAsNumber !== size) {
      say("青い線が指す目もりを、0°の側から数えてみよう。10°ごとに数字があるよ。", true);
      answer.focus();
      return;
    }
    notes[shape].angles[corner] = size;
    const opposite = (corner + 2) % 4;
    const match = notes[shape].angles[opposite] === size;
    updatePanel(match ? `${angleName(corner)}と${angleName(opposite)}は、どちらも${size}°！` : `${angleName(corner)}は${size}°。記録に書きこみました。`);
    $("angle-answer").value = size;
    $("controls").querySelector(`[data-corner="${corner}"]`).focus({ preventScroll: true });
  }
  if (event.target.id === "practice-form") {
    const { ask } = model;
    const fields = ["length-1", "length-2", "practice-angle"].map($);
    const expected = [model[ask[0] % 2 ? "base" : "side"], model[ask[1] % 2 ? "base" : "side"], interior(points, ask[2]).size];
    const wrong = fields.findIndex((input, i) => input.valueAsNumber !== expected[i]);
    practiceDone = wrong === -1;
    renderFigure();
    if (practiceDone) {
      say("3つとも正解！ 向かい合う辺や角の数字がぴったりそろったね。");
      return;
    }
    const name = wrong === 2 ? angleName(ask[2]) : sideName(ask[wrong]);
    say(`${name}の向かいにある${wrong === 2 ? "角" : "辺"}を見つけて、もう一度考えよう。`, true);
    fields[wrong].focus();
  }
});

$("tilt").addEventListener("input", (event) => {
  tilt = Number(event.target.value);
  renderFigure();
});

updatePanel();
