"use strict";

const construction = (() => {
  const examples = [
    { base: 6, side: 4, angle: 65, rotation: 0 },
    { base: 5, side: 4, angle: 110, rotation: 0 },
  ];
  const methods = {
    parallel: {
      caption: "三角定規",
      actions: ["点Aを通る平行な直線をひく", "点Cを通る平行な直線をひく"],
      start: "一方の三角定規を押さえ、もう一方をすべらせます。",
      property: "向かい合う辺は平行",
      explanation: "点Aを通る直線を辺BCと平行に、点Cを通る直線を辺BAと平行にひきました。2本の直線が交わる点がDです。",
    },
    compass: {
      caption: "コンパス",
      actions: ["辺BAの長さを点Cからうつす", "辺BCの長さを点Aからうつす"],
      start: "写し取った長さを保ってコンパスを移します。",
      property: "向かい合う辺は同じ長さ",
      explanation: "点Cから辺BAと同じ長さ、点Aから辺BCと同じ長さになるところに弧をかきました。2つの弧が交わる点がDです。",
    },
  };
  const choices = ["向かい合う辺は平行", "向かい合う辺は同じ長さ", "向かい合う角は同じ大きさ"];
  let example = 0;
  let method = "parallel";
  let step = 0;
  let confirmed = new Set();

  function instructionClip() {
    const tool = method === "parallel" ? "ruler" : "compass";
    return ["build-base", "build-protractor", "build-second-side", "build-choose", `build-${tool}-second`,
      `build-${tool}-intersection`, confirmed.has(method) ? `build-${tool}-explain` : "build-property-question"][step];
  }

  const polygon = (points, cls) => `<polygon class="${cls}" points="${points.map(svgPoint).join(", ")}"/>`;
  const dot = (p, cls) => `<circle class="${cls}" cx="${p[0]}" cy="${p[1]}" r="4"/>`;
  const cross = ([x, y], [u, v]) => x * v - y * u;
  const innerProduct = ([x, y], [u, v]) => x * u + y * v;
  const unit = (v) => scale(v, 1 / Math.hypot(...v));
  const mark = (p, i, center, cls = "vertex") =>
    dot(p, cls) + label(away(p, center, -22), letters[i], "vertex-label");

  // Inset the three edge lines and intersect them, as in heikou_sakuzu.html.
  function insetTriangle(points, inset) {
    const sign = Math.sign(cross(subtract(points[1], points[0]), subtract(points[2], points[0])));
    const edges = points.map((point, i) => {
      const vector = subtract(points[(i + 1) % 3], point);
      const [x, y] = unit(vector);
      return { point: add(point, scale([-y, x], inset * sign)), vector };
    });
    return edges.map((current, i) => {
      const previous = edges[(i + 2) % 3];
      const t = cross(subtract(current.point, previous.point), current.vector) / cross(previous.vector, current.vector);
      return add(previous.point, scale(previous.vector, t));
    });
  }

  function triangle(points, appearance) {
    return polygon(points, `ruler ${appearance}`) + polygon(insetTriangle(points, 7), `ruler ${appearance} ruler-hole`);
  }

  function pencil(point, rotation = 0) {
    return `<g transform="translate(${svgPoint(point)}) rotate(${rotation})">
      <path class="tool-pencil" d="M0 0 L-1 -10 L21 -43 L28 -38 L6 -6 Z"/>
      <path d="M0 0 L-1 -10 L6 -6 Z" fill="#524033"/>
    </g>`;
  }

  function parallelSetup(points, index) {
    const [a, b, c, d] = points;
    const target = index === 0 ? a : c;
    const vector = index === 0 ? subtract(c, b) : subtract(a, b);
    const axis = unit(vector);
    const normal = [-axis[1], axis[0]];
    const offset = innerProduct(subtract(target, b), normal);
    const origin = subtract(subtract(target, scale(normal, offset)), scale(axis, 20));
    const end = add(d, scale(axis, 14));
    return { target, origin, offset, end, axis };
  }

  function rulerPose(setup, progress) {
    const { origin, offset, axis } = setup;
    const sign = Math.sign(offset);
    const start = -sign * 11;
    const end = offset + sign * 72;
    const fixed = [[0, start], [0, end], [-79, end]];
    const moving = [[0, 0], [183, 0], [0, 62 * sign]];
    return `<g transform="translate(${svgPoint(origin)}) rotate(${direction(axis)})">
      ${triangle(fixed, "ruler-fixed")}
      <g transform="translate(0 ${offset * progress})">${triangle(moving, "ruler-moving")}</g>
    </g>`;
  }

  function compassSetup(points, index) {
    const [a, b, c, d] = points;
    const sampleEnd = index === 0 ? a : c;
    const center = index === 0 ? c : a;
    const vector = subtract(sampleEnd, b);
    const radius = Math.hypot(...vector);
    const from = direction(vector);
    const aim = direction(subtract(d, center));
    return { origin: b, center, radius, from, aim };
  }

  function compassGuide(setup, fraction = 1) {
    return arc(setup.center, setup.radius, setup.aim - 23, 46 * fraction, "construction-arc");
  }

  function drawnSegment(a, b, fraction, cls = "edge") {
    return line(a, add(a, scale(subtract(b, a), fraction)), cls);
  }

  function draw(animation = null) {
    $("diagram").setAttribute("viewBox", "0 0 480 380");
    constructionCompass.hide();
    const model = examples[example];
    const points = vertices(model);
    const [a, b, c, d] = points;
    const center = midpoint(a, c);
    const progress = animation?.progress ?? 0;
    const stage = animation?.stage;
    const art = [];
    const marks = [];
    let tools = "";

    if (step >= 6) art.push(polygon(points, "quad"));
    if (step >= 1 || stage === 1) {
      const length = step >= 1 ? 1 : progress;
      art.push(drawnSegment(b, c, length));
      marks.push(mark(b, 1, center));
      if (step >= 1) {
        marks.push(mark(c, 2, center));
        marks.push(label(add(midpoint(b, c), [0, 23]), `${model.base} cm`, "value"));
      }
      if (stage === 1) tools = pencil(away(b, c, model.base * 24 * progress));
    }
    if (step >= 2 || stage === 2) {
      const longEdge = direction(subtract(a, b));
      marks.push(arc(b, 28, 0, longEdge, "arc"));
      if (step === 2 || stage === 2) {
        const start = mix(235, b[0], stage === 2 ? progress : 1);
        const top = mix(178, b[1], stage === 2 ? progress : 1);
        tools = protractorPose([start, top], 0, step === 2 ? model.angle : undefined);
        if (step === 2) marks.push(dot(away(b, a, 94), "construction-dot"));
      }
      marks.push(label(add(b, polar(43, -model.angle / 2)), `${model.angle}°`, "value"));
    }
    if (step >= 3 || stage === 3) {
      const length = step >= 3 ? 1 : progress;
      art.push(drawnSegment(b, a, length));
      if (stage === 3) tools = pencil(away(b, a, model.side * 24 * progress));
      if (step >= 3) {
        marks.push(mark(a, 0, center), label(away(midpoint(a, b), center, -24), `${model.side} cm`, "value"));
      }
    }
    for (let i = 0; i < 2; i++) {
      const guideStep = i + 4;
      if (step >= 6 || (step < guideStep && stage !== guideStep)) continue;
      if (method === "parallel") {
        const setup = parallelSetup(points, i);
        if (step >= guideStep) art.push(line(setup.target, setup.end, "construction-guide"));
        if (stage === guideStep) {
          const slide = Math.min(1, progress / .65);
          const trace = Math.max(0, (progress - .65) / .35);
          tools = rulerPose(setup, slide);
          if (trace > 0) {
            art.push(drawnSegment(setup.target, setup.end, trace, "construction-guide"));
            tools += pencil(away(setup.target, setup.end, Math.hypot(...subtract(setup.end, setup.target)) * trace));
          }
        }
      } else {
        const setup = compassSetup(points, i);
        if (step >= guideStep) art.push(compassGuide(setup));
        if (stage === guideStep) {
          const opening = Math.min(1, progress / .28);
          const move = Math.max(0, Math.min(1, (progress - .28) / .37));
          const trace = Math.max(0, (progress - .65) / .35);
          const at = add(setup.origin, scale(subtract(setup.center, setup.origin), move));
          const start = mix(setup.from, nearRotation(setup.from, setup.aim - 23), move);
          tools = constructionCompass.draw(at, start + 46 * trace, mix(16, setup.radius, opening), Math.sin(Math.PI * move));
          if (trace > 0) art.push(compassGuide(setup, trace));
        }
      }
    }
    if (step >= 5) marks.push(mark(d, 3, center, "construction-dot"));
    if (step >= 6 || stage === 6) {
      const length = step >= 6 ? 1 : progress;
      art.push(drawnSegment(a, d, length), drawnSegment(c, d, length));
    }
    $("figure").innerHTML = art.join("");
    $("tool").innerHTML = tools;
    $("annotations").innerHTML = marks.join("");
    $("diagram").setAttribute("aria-label", step >= 5 ? "作図で決めた頂点A、B、C、D" : "平行四辺形を作図している途中の図");
  }

  function render(message = "") {
    const model = examples[example];
    document.querySelectorAll("[data-example]").forEach((b) =>
      b.setAttribute("aria-pressed", Number(b.dataset.example) === example));
    $("tool-name").textContent = `辺BC ${model.base} cm · 辺BA ${model.side} cm · 角B ${model.angle}°`;
    $("panel-title").textContent = step < 3 ? "はじめの2辺をかこう" : "頂点Dを決めよう";
    const prompts = [
      "まず、辺BCをかきます。2つの作図方法は、ここまでは同じです。",
      "分度器の中心を点Bに、0°の線を辺BCに合わせます。",
      "目印と点Bを結ぶ向きに、決まった長さの辺BAをかきます。",
      "点A、B、Cが決まりました。道具をえらび、点Dの見つけ方を調べよう。",
      method === "parallel" ? "次は、点Cを通り、辺BAと平行な直線をひこう。" : "次は、点Aから辺BCの長さと同じところに弧をかこう。",
      method === "parallel" ? "2本の直線の交点がDです。点DをA、Cと結びます。" : "2つの弧の交点がDです。点DをA、Cと結びます。",
      "この方法では、平行四辺形のどんな性質を使って点Dを決めたかな？",
    ];
    $("instruction").textContent = prompts[step];
    const methodButtons = step < 3 ? "" :
      `<div class="choices" role="group" aria-label="作図の方法">${Object.entries(methods).map(([key, data]) =>
        choice(`${data.caption}${confirmed.has(key) ? " ✓" : ""}`, "method", key, key === method)).join("")}</div>`;
    const captions = ["辺BCをかく", "角Bの目印をつける", "辺BAをかく", ...methods[method].actions, "点DをAとCに結ぶ"];
    const quiz = `<div class="choices" role="group" aria-label="使った性質">${choices.map((text, i) =>
      `<button type="button" data-property="${i}">${text}</button>`).join("")}</div>`;
    const confirmOtherMethod = confirmed.size === 1 && confirmed.has(method) ?
      `<button type="button" data-method="${method === "parallel" ? "compass" : "parallel"}">もう一つの方法をためす</button>` : "";
    const action = step < 6 ?
      `<button type="button" class="primary" id="build-action">${captions[step]}</button>` :
      confirmed.has(method) ? `<p><strong>${methods[method].property}。</strong> ${methods[method].explanation}</p>` : quiz;
    $("controls").innerHTML = `${methodButtons}<div class="build-actions">${action}</div>`;
    $("record").innerHTML = confirmed.size === 2 ?
      '<p>同じ点Dを、平行な直線の交点としても、長さをうつした弧の交点としても決められました。</p>' : "";
    $("next").innerHTML = `<div class="build-actions">
      ${confirmOtherMethod}
      ${confirmed.size === 2 ? nextButton("練習する", "practice") : ""}
      ${step > 0 ? '<button type="button" data-build-reset>はじめから</button>' : ""}
      </div>`;
    say(message);
    draw();
  }

  function advance() {
    const stage = step + 1;
    const duration = stage === 4 || stage === 5 ? 1550 : 700;
    const usingTool = stage === 4 || stage === 5;
    if (usingTool) {
      say(methods[method].start);
      narration?.play(method === "parallel" ? "build-ruler-move" : "build-compass-move");
    } else {
      narration?.stop();
    }
    animate(duration, (progress) => draw({ stage, progress }), () => {
      step = stage;
      render();
      narration?.play(instructionClip(), usingTool);
      ($("build-action") || $("controls").querySelector("[data-property]"))?.focus({ preventScroll: true });
    });
  }

  function click(button) {
    const { example: selectedExample, method: selectedMethod, property } = button.dataset;
    if (button.id === "build-action") {
      if (!moving && step < 6) advance();
      return true;
    }
    if (property !== undefined) {
      if (choices[Number(property)] === methods[method].property) {
        confirmed.add(method);
        render("正解！");
        const clips = ["build-correct", instructionClip()];
        if (confirmed.size === 2) clips.push("build-both");
        narration?.play(clips);
        ($("next").querySelector("[data-method], [data-next]") || $("next").querySelector("[data-build-reset]"))?.focus({ preventScroll: true });
      } else {
        say(method === "parallel" ? "三角定規をすべらせたとき、2本の直線の向きはどうなっていたかな？" :
          "コンパスを動かしたとき、ひらきはどうなっていたかな？", true);
        narration?.play(method === "parallel" ? "build-ruler-retry" : "build-compass-retry");
      }
      return true;
    }
    if (selectedExample === undefined && selectedMethod === undefined && !button.hasAttribute("data-build-reset")) return false;
    const apply = () => {
      if (selectedMethod !== undefined) {
        if (selectedMethod === method) return;
        method = selectedMethod;
        step = Math.min(step, 3);
      } else {
        if (selectedExample !== undefined && Number(selectedExample) === example) return;
        if (selectedExample !== undefined) example = Number(selectedExample);
        step = 0;
        confirmed = new Set();
      }
      render();
      narration?.play(instructionClip());
      if (selectedMethod !== undefined) $("controls").querySelector(`[data-method="${method}"]`)?.focus({ preventScroll: true });
      if (button.hasAttribute("data-build-reset")) $("build-action")?.focus({ preventScroll: true });
    };
    if (moving) pending = apply;
    else apply();
    return true;
  }

  return { render, click, instructionClip };
})();
