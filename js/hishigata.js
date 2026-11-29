"use strict";

const $ = (id) => document.getElementById(id);
const diagram = $("diagram");
const tool = $("tool");
const constructionCompass = createConstructionCompass(tool);
const action = $("action");
const stepButtons = [...document.querySelectorAll("[data-step]")];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const letters = ["A", "B", "C", "D"];
const sides = ["AB", "BC", "CD", "DA"];
const pairs = [
  { edges: "辺ABと辺CD", angles: "角Aと角C" },
  { edges: "辺BCと辺DA", angles: "角Bと角D" },
];
const paperStart = 204;
const baseAngle = 60;
const sideLength = 134;
const add = ([x, y], [u, v]) => [x + u, y + v];
const subtract = ([x, y], [u, v]) => [x - u, y - v];
const scale = ([x, y], amount) => [x * amount, y * amount];
const polar = (radius, angle) => [
  radius * Math.cos(angle * Math.PI / 180),
  radius * Math.sin(angle * Math.PI / 180),
];
const direction = ([x, y]) => Math.atan2(y, x) * 180 / Math.PI;
const rowY = (index) => 260 + 34 * index;
const at = (points, index) => points[(index + 4) % 4];
const line = ([x1, y1], [x2, y2], cls) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;
const text = ([x, y], value, cls) => `<text x="${x}" y="${y}" class="${cls}">${value}</text>`;
const dot = ([x, y], radius, cls) => `<circle cx="${x}" cy="${y}" r="${radius}" class="${cls}"/>`;

let step = 0;
let unlocked = 0;
let captured = null;
let copies = [];
let checked = 0;
let moving = false;
let tilt = baseAngle;
const narration = window.createGeometryNarration?.("rhombus", instructionClips, "20261129-trim");
rodWorkshop.onNarration((clip) => narration?.play(clip));

function instructionClips() {
  if (step === 0) {
    if (copies.length === sides.length) return "sides-question";
    if (captured) return "sides-ready";
    const currentSide = `sides-align-${sides[copies.length].toLowerCase()}`;
    return copies.length ? currentSide : ["sides-intro", currentSide];
  }
  if (step === 1) return "definition";
  if (step === 2) return checked < 2 ? "opposite-sides-intro" : checked < 4 ? "opposite-angles-intro" : "opposites-done";
  if (step === 3) return ["summary-comparison", "summary-deform"];
  return "rods-intro";
}

function vertices() {
  const center = [240, step === 0 ? 127 : 164];
  const u = polar(sideLength, 0);
  const v = polar(sideLength, -(step === 3 ? tilt : baseAngle));
  const b = subtract(center, scale(add(u, v), .5));
  return [add(b, v), b, add(b, u), add(add(b, u), v)];
}

function arc(center, radius, start, sweep, cls) {
  const a = add(center, polar(radius, start));
  const b = add(center, polar(radius, start + sweep));
  return `<path class="${cls}" d="M${a.join(" ")} A${radius} ${radius} 0 0 ${sweep >= 0 ? 1 : 0} ${b.join(" ")}"/>`;
}

function edgePose(points, index) {
  const a = points[index];
  const b = at(points, index + 1);
  const [origin, target] = a[0] <= b[0] ? [a, b] : [b, a];
  const delta = subtract(target, origin);
  const opening = Math.hypot(...delta);
  const rotation = direction(delta);
  // Put the hinge below the highest edge when there is too little room above it.
  const hinge = add(scale(add(origin, target), .5), polar(Math.sqrt(124 ** 2 - (opening / 2) ** 2), rotation - 90));
  return hinge[1] < 13 ? { origin: target, rotation: rotation + 180, opening } : { origin, rotation, opening };
}

function angleAt(points, index) {
  const center = points[index];
  const start = direction(subtract(at(points, index + 1), center));
  const end = direction(subtract(at(points, index - 1), center));
  const size = Math.round((start - end + 360) % 360);
  return { center, start, size };
}

function angleArt({ center, start, size }, cls, double) {
  return arc(center, 27, start, -size, cls) + (double ? arc(center, 34, start, -size, cls) : "");
}

function parallelArt(a, b, index) {
  const from = a[1] < b[1] || (a[1] === b[1] && a[0] < b[0]) ? a : b;
  const to = from === a ? b : a;
  const dir = direction(subtract(to, from));
  const middle = scale(add(a, b), .5);
  const cls = index % 2 ? " other-pair" : "";
  const arrows = (offset) => {
    const tip = add(middle, polar(offset, dir));
    const left = add(tip, polar(10, dir + 148));
    const right = add(tip, polar(10, dir - 148));
    return `<path class="arrow${cls}" d="M${left.join(" ")} L${tip.join(" ")} L${right.join(" ")}"/>`;
  };
  return line(add(from, polar(-45, dir)), add(to, polar(45, dir)), "stretch" + cls) +
    line(a, b, "selected" + cls) + (index % 2 ? arrows(-5) + arrows(6) : arrows(0));
}

function renderDiagram() {
  if (step === 4) {
    diagram.setAttribute("viewBox", "0 0 480 328");
    $("diagram-title").textContent = "4本の棒をつなぐ台";
    $("figure").innerHTML = "";
    $("notebook").innerHTML = "";
    return;
  }
  $("diagram-title").textContent = step === 0 ? "四角形とくらべるノート" : "調べる四角形";
  const points = vertices();
  const center = scale(add(points[0], points[2]), .5);
  const property = step === 2 && checked > 0 ? checked - 1 : -1;
  const art = [`<polygon points="${points.join(" ")}" class="quad"/>`];
  const angleLabels = [];
  let description = "頂点A、B、C、Dの四角形。";
  if (step === 0) description += `辺の長さを、同じ始点から ${copies.length}本写しました。`;
  if (step === 1) description += "4つの辺に同じしるしがついていて、長さが等しいひし形です。";
  if (property === 0 || property === 1) description += `${pairs[property].edges}は平行です。`;
  if (property >= 2) description += `${pairs[property - 2].angles}はどちらも${angleAt(points, property - 2).size}度です。`;
  if (step === 3) description += `辺ABと辺CD、辺BCと辺DAは平行です。角Aと角Cは${180 - tilt}度、角Bと角Dは${tilt}度です。`;
  $("diagram-description").textContent = description;
  diagram.setAttribute("viewBox", step === 0 ? "0 0 480 390" : "0 0 480 328");
  points.forEach((a, index) => {
    const b = at(points, index + 1);
    if (step === 0 && index === copies.length) art.push(line(a, b, "selected"));
    if (step === 1) {
      const mid = scale(add(a, b), .5);
      const turn = direction(subtract(b, a)) + 90;
      art.push(line(add(mid, polar(-9, turn)), add(mid, polar(9, turn)), "tick"));
    }
    if (property === index % 2 || step === 3) art.push(parallelArt(a, b, index));
    if (property === 2 + index % 2 || step === 3) {
      const model = angleAt(points, index);
      art.push(angleArt(model, index % 2 ? "angle other-pair" : "angle", index % 2));
      angleLabels.push(text(add(a, polar(57, model.start - model.size / 2)), `${model.size}°`, "degree"));
    }
  });
  points.forEach((point, index) => {
    const labelAt = add(point, polar(24, direction(subtract(point, center))));
    art.push(dot(point, 4, "dot"), text(labelAt, letters[index], "vertex-label"));
  });
  $("figure").innerHTML = art.concat(angleLabels).join("");
  $("notebook").innerHTML = step === 0 ? notebookArt() : "";
}

function notebookArt() {
  const art = [
    '<rect x="31" y="218" width="418" height="165" rx="12" class="note-page"/>',
    text([49, 241], "くらべるノート", "note-title"),
    line([paperStart, rowY(0) - 12], [paperStart, rowY(3) + 10], "guide"),
  ];
  sides.forEach((side, index) => {
    const y = rowY(index);
    const start = [paperStart, y];
    art.push(text([181, y], `辺${side}`, "note-edge"), line(start, [413, y], "note-line"), dot(start, 3.5, "note-start"));
    if (index < copies.length) {
      const finish = [paperStart + copies[index], y];
      art.push(line(start, finish, "note-copy"), arc(start, copies[index], -4, 8, "check-mark"));
    }
  });
  if (copies.length === sides.length) {
    const x = paperStart + copies[0];
    art.splice(3, 0, line([x, rowY(0) - 12], [x, rowY(3) + 10], "guide"));
  }
  return art.join("");
}

function say(message = "", error = false) {
  $("feedback").dataset.error = error;
  $("feedback").textContent = message;
}

function render() {
  stepButtons.forEach((button, index) => {
    button.disabled = moving || index > unlocked;
    if (index === step) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  });
  const allCopied = copies.length === sides.length;
  $("choices").hidden = !(step === 0 && allCopied && unlocked < 1);
  $("summary").hidden = step !== 3;
  $("shape-control").hidden = step !== 3;
  $("rod-controls").hidden = step !== 4;
  $("trivia").hidden = step === 0;
  $("topic").textContent = ["コンパス", "四角形の名前", "向かい合う辺と角", "見つけたこと", "組み立て"][step];
  $("lesson-title").textContent = ["4つの辺を くらべよう", "この形を「ひし形」といいます", "ひし形の 特ちょうを 調べよう", "平行四辺形と 同じところ", "4本の棒で 四角形を つくろう"][step];
  if (step === 0) {
    const side = `辺${sides[copies.length]}`;
    $("instruction").textContent = allCopied
      ? "4つの長さを 同じところから 写したよ。ノートのだいだい色のしるしは そろっているかな？"
      : captured
        ? "コンパスのひらきを そのままにして、ノートへ 長さを写そう。"
        : `${side}の 両はしに コンパスの先を 合わせよう。`;
    action.textContent = allCopied ? "形の名前へ" : captured ? `${side}の長さを 写し取る` : `${side}に コンパスを合わせる`;
    action.hidden = allCopied && unlocked < 1;
  } else if (step === 1) {
    $("instruction").innerHTML = "4つの辺の長さが <strong>すべて等しい四角形</strong>を、<strong>ひし形</strong>といいます。";
    action.textContent = "向かい合う辺と角を 調べる";
    action.hidden = false;
  } else if (step === 2) {
    $("instruction").textContent = checked < 2
      ? "向かい合う辺を のばして、2本の線の 向きをくらべよう。"
      : checked < 4
        ? "向かい合う角を 重ねて、大きさをくらべよう。"
        : "2組の辺と 2組の角を 調べたよ。平行四辺形と くらべよう。";
    action.textContent = checked < 2 ? `${pairs[checked].edges}を のばす`
      : checked < 4 ? `${pairs[checked - 2].angles}を 重ねる` : "まとめへ";
    action.hidden = false;
  } else if (step === 3) {
    $("instruction").textContent = "つまみで形を変えても、辺と角の特ちょうは同じかな？";
    $("tilt-value").textContent = `角B ${tilt}°`;
    action.textContent = "4本の棒で つくってみる";
    action.hidden = false;
  } else {
    $("instruction").textContent = "4本とも 同じ長さです。まん中を引いて移動、丸い先を引いて回転。先と先を近づけて、四角形をつくろう。";
    action.textContent = "授業の はじめにもどる";
    action.hidden = false;
  }
  renderDiagram();
  rodWorkshop.show(step === 4);
  constructionCompass.hide();
  tool.innerHTML = step === 0 && captured ? constructionCompass.draw(captured.origin, captured.rotation, captured.opening) : "";
}

function goTo(next) {
  step = next;
  say();
  render();
  narration?.play(instructionClips());
  $("lesson-title").focus({ preventScroll: true });
}

function advance() {
  unlocked = Math.max(unlocked, step + 1);
  goTo(step + 1);
}

function animate(duration, update, complete, hold = 0) {
  if (reduceMotion.matches) {
    update(1);
    complete();
    return;
  }
  moving = true;
  diagram.setAttribute("aria-busy", "true");
  action.setAttribute("aria-disabled", "true");
  stepButtons.forEach((button) => { button.disabled = true; });
  let start;
  function frame(now) {
    start ??= now;
    const progress = Math.min(1, (now - start) / duration);
    update(progress * progress * (3 - 2 * progress));
    if (now - start < duration + hold) {
      requestAnimationFrame(frame);
      return;
    }
    moving = false;
    diagram.removeAttribute("aria-busy");
    action.removeAttribute("aria-disabled");
    complete();
  }
  requestAnimationFrame(frame);
}

function measure() {
  const index = copies.length;
  if (!captured) {
    const pose = edgePose(vertices(), index);
    say("片方の先を 辺のはしに置き、もう片方の先を 反対のはしに合わせます。");
    narration?.play("sides-align");
    animate(570, (t) => {
      const opening = 18 + (pose.opening - 18) * t;
      tool.innerHTML = constructionCompass.draw(pose.origin, pose.rotation, opening);
    }, () => {
      captured = pose;
      say();
      render();
      narration?.play("sides-ready", true);
    });
    return;
  }
  const { origin, rotation, opening } = captured;
  const finish = [paperStart, rowY(index)];
  const turn = ((360 - rotation + 540) % 360) - 180;
  say("コンパスのひらきを 変えずに、ノートの始点に移しています。");
  narration?.play("sides-move");
  animate(820, (t) => {
    const move = Math.min(t / .75, 1);
    const trace = Math.max(0, (t - .75) / .25);
    const position = add(origin, scale(subtract(finish, origin), move));
    const heading = rotation + (turn - 4) * move + 8 * trace;
    const stroke = trace > 0 ? arc(finish, opening, -4, 8 * trace, "check-mark") : "";
    tool.innerHTML = stroke + constructionCompass.draw(position, heading, opening, Math.sin(Math.PI * move));
  }, () => {
    copies.push(opening);
    captured = null;
    say(`${copies.length} / 4 本 写したよ。`);
    render();
    narration?.play(`sides-copied-${copies.length}`, true);
    narration?.play(instructionClips(), true);
    if (!$("choices").hidden) $("equal").focus({ preventScroll: true });
  }, 220);
}

function checkProperty() {
  const index = checked;
  if (index < 2) {
    checked++;
    say(`${pairs[index].edges}は、同じ向きで交わらないから 平行です。`);
    narration?.play(index === 0 ? "opposite-sides-1" : ["opposite-sides-2", "opposite-angles-intro"]);
    render();
    return;
  }
  const pair = index - 2;
  const points = vertices();
  const from = angleAt(points, pair);
  const to = angleAt(points, pair + 2);
  say(`${pairs[pair].angles}を 重ねています。`);
  narration?.play(`opposite-angles-place-${pair+1}`);
  animate(820, (t) => {
    const center = add(from.center, scale(subtract(to.center, from.center), t));
    tool.innerHTML = angleArt(to, "angle", pair === 1) +
      angleArt({ center, start: from.start + t * 180, size: from.size }, "angle angle-moving", pair === 1);
  }, () => {
    checked++;
    say(`ぴったり重なるね。 ${pairs[pair].angles}は、どちらも ${from.size}° です。`);
    narration?.play(`opposite-angles-match-${pair+1}`, true);
    if (checked === 4) narration?.play("opposites-done", true);
    render();
  }, 270);
}

stepButtons.forEach((button) => button.addEventListener("click", () => {
  const next = Number(button.dataset.step);
  if (!moving && next !== step && next <= unlocked) goTo(next);
}));
$("different").addEventListener("click", () => {
  say("緑の線は どれも同じところから 始まっているよ。だいだい色のしるしを たてに見くらべよう。", true);
  narration?.play("sides-retry");
});
$("trivia").querySelector("summary").addEventListener("click", () => {
  if ($("trivia").open) narration?.stop();
  else narration?.play(["trivia-fruit", "trivia-mochi", "trivia-mark", "trivia-makibishi"]);
});
$("equal").addEventListener("click", advance);
$("tilt").addEventListener("input", (event) => {
  tilt = Number(event.target.value);
  $("tilt-value").textContent = `角B ${tilt}°`;
  renderDiagram();
});
action.addEventListener("click", () => {
  if (moving) return;
  if (step === 0 && copies.length < sides.length) measure();
  else if (step === 2 && checked < 4) checkProperty();
  else if (step < 4) advance();
  else {
    unlocked = 0;
    captured = null;
    copies = [];
    checked = 0;
    tilt = baseAngle;
    $("tilt").value = baseAngle;
    rodWorkshop.reset();
    $("trivia").open = false;
    goTo(0);
  }
});
render();
