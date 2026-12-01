"use strict";

const Sansu3Explanations = (() => {
  const svgNS = "http://www.w3.org/2000/svg";
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const replay = { duration: 850, easing: "ease-in-out" };

  function mount(feedback, steps) {
    const demo = document.createElement("details");
    demo.className = "solution-demo";
    demo.innerHTML = `
      <summary>図をうごかして、解き方を見る</summary>
      <div class="solution-scene"></div>
      <p class="solution-caption" role="status"></p>
      <div class="solution-controls">
        <button type="button" class="btn btn-outline btn-sm">まえ</button>
        <button type="button" class="btn btn-outline btn-sm">もう一度</button>
        <button type="button" class="btn btn-primary btn-sm">つぎ</button>
        <span class="solution-count"></span>
      </div>`;
    const scene = demo.querySelector(".solution-scene");
    const caption = demo.querySelector(".solution-caption");
    const count = demo.querySelector(".solution-count");
    const [back, again, next] = demo.querySelectorAll("button");
    let index = 0;

    function render() {
      const step = steps[index];
      scene.innerHTML = step.svg;
      caption.textContent = step.caption;
      count.textContent = `${index + 1} / ${steps.length}`;
      back.disabled = index === 0;
      next.disabled = index === steps.length - 1;
      const figure = scene.querySelector("svg");
      if (!figure.hasAttribute("role")) {
        figure.setAttribute("role", "img");
        figure.setAttribute("aria-label", step.caption);
      }
      step.setup?.(figure);
      if (!reducedMotion.matches) step.play?.(figure);
    }
    demo.addEventListener("toggle", () => {
      if (demo.open) render();
      else scene.replaceChildren();
    });
    back.addEventListener("click", () => {
      index--;
      render();
      if (back.disabled) again.focus();
    });
    again.addEventListener("click", render);
    next.addEventListener("click", () => {
      index++;
      render();
      if (next.disabled) again.focus();
    });
    feedback.append(demo);
  }

  function drawLine(line) {
    const length = line.getTotalLength();
    line.animate([
      { strokeDasharray: `${length} ${length}`, strokeDashoffset: length },
      { strokeDasharray: `${length} ${length}`, strokeDashoffset: 0 }
    ], replay);
  }

  function numberLine(svg, start, ticks, x0, gap) {
    const format = n => n.toLocaleString("ja-JP");
    function mark(count) {
      const end = x0 + count * gap;
      return svg.replace("</svg>", `
        <path data-count-line d="M ${x0} 63 V 68 H ${end} V 63" fill="none" stroke="#1d4ed8" stroke-width="3"/>
        </svg>`);
    }
    return [
      { svg: mark(10), caption: `${format(start)}から${format(start + 10000)}までが10めもりなので、1めもりは 1,000 です。` },
      { svg: mark(ticks), caption: `赤い矢印までは ${ticks}めもり。1,000ずつ ${ticks}こ分進むので、${format(start)} ＋ ${format(ticks * 1000)} ＝ ${format(start + ticks * 1000)} です。`,
        play: figure => drawLine(figure.querySelector("[data-count-line]")) }
    ];
  }

  // 「かけ算を わけよう」と同じ配列を分ける考え方で、問題のドットを動かす。
  function array(svg, first, second, groups, answer, vertical = false) {
    const [leftX, leftY, rightX, rightY] = vertical ? [0, -5, 0, 5] : [-6, 0, 6, 0];
    const split = figure => {
      for (const [i, part] of [...figure.querySelectorAll("[data-array-part]")].entries()) {
        const x = i === 0 ? leftX : rightX;
        const y = i === 0 ? leftY : rightY;
        part.animate([{ transform: `translate(${-x}px, ${-y}px)` }, { transform: "none" }], replay);
      }
      figure.querySelector("[data-array-cut]").animate([{ opacity: 0 }, { opacity: 1 }], replay);
    };
    return [
      { svg, setup(figure) {
          figure.querySelector("[data-array-cut]").setAttribute("visibility", "hidden");
          figure.querySelectorAll("[data-array-part]").forEach((part, i) => {
            part.setAttribute("transform", i === 0 ? `translate(${-leftX} ${-leftY})` : `translate(${-rightX} ${-rightY})`);
          });
        },
        caption: `ドットは、1つ分が${first + second}こで、${groups}つ分あります。` },
      { svg, play: split,
        caption: `1つ分を ${first}こ と ${second}こ に分けます。どちらも ${groups}つ分です。` },
      { svg, caption: `${first} × ${groups} ＋ ${second} × ${groups} ＝ ${(first + second) * groups}。□に入る数は ${answer} です。` }
    ];
  }

  // 「割り算の意味説明アニメ」の、同じ個数ずつ入れ、あまりを別に置く場面。
  function division(total, perGroup, { extra = false, group = "組", item = "こ", explanation = "" } = {}) {
    const full = Math.floor(total / perGroup);
    const left = total % perGroup;
    const ungrouped = Array.from({ length: total }, (_, i) => [24 + i % 15 * 20, 35 + Math.floor(i / 15) * 19]);
    function figure(grouped, includeExtra = false) {
      const plates = full + Number(includeExtra);
      const positions = grouped ? ungrouped.map((start, i) => {
        if (!includeExtra && i >= full * perGroup) {
          return [27 + (i - full * perGroup) * 13, 42 + Math.ceil(plates / 4) * 48];
        }
        const plate = Math.floor(i / perGroup);
        const spot = i % perGroup;
        return [24 + plate % 4 * 82 + spot % 5 * 12, 35 + Math.floor(plate / 4) * 48 + Math.floor(spot / 5) * 12];
      }) : ungrouped;
      const dishes = Array.from({ length: plates }, (_, i) =>
        `<rect x="${14 + i % 4 * 82}" y="${24 + Math.floor(i / 4) * 48}" width="70" height="34" rx="8"
          fill="${i === full ? "#fff3cd" : "#eff6ff"}" stroke="${i === full ? "#965505" : "#355f9b"}"/>`
      ).join("");
      const dots = positions.map(([x, y], i) => `<circle data-division-dot cx="${x}" cy="${y}" r="4.5"
        fill="${grouped && i >= full * perGroup ? "#9a4b09" : "#245aaa"}"/>`).join("");
      const title = grouped ? `${full}${group}に分けた図${left ? "とあまり" : ""}` : `全部で${total}${item}`;
      const height = Math.max(145, Math.ceil(plates / 4) * 48 + 61);
      return `<svg viewBox="0 0 340 ${height}" role="img" aria-label="${title}">
        ${grouped ? dishes : ""}${dots}
      </svg>`;
    }
    const steps = [
      { svg: figure(false), caption: `全部で ${total}${item} あります。` },
      { svg: figure(true),
        caption: `${perGroup}${item}ずつ分けると ${full}${group}${left ? `できて、${left}${item}あまります` : "でき、あまりはありません"}。`,
        play(svg) {
          svg.querySelectorAll("[data-division-dot]").forEach((dot, i) => {
            const [x, y] = ungrouped[i];
            dot.animate([{ transform: `translate(${x - dot.cx.baseVal.value}px,${y - dot.cy.baseVal.value}px)` },
              { transform: "none" }], replay);
          });
        } }
    ];
    if (left) {
      steps.push({ svg: figure(true, extra),
        caption: explanation || (extra ? `あまりも入れるので、もう1${group}。合わせて ${full + 1}${group} です。`
          : `あまりは ${perGroup}${item}に足りないので、${full}${group} です。`),
        play(svg) {
          if (!extra) return;
          const last = [...svg.querySelectorAll("rect")].at(-1);
          last.animate([{ opacity: 0 }, { opacity: 1 }], replay);
          svg.querySelectorAll("[data-division-dot]").forEach((dot, i) => {
            if (i < full * perGroup) return;
            const x = 27 + (i - full * perGroup) * 13;
            const y = 42 + Math.ceil(full / 4) * 48;
            dot.animate([{ transform: `translate(${x - dot.cx.baseVal.value}px,${y - dot.cy.baseVal.value}px)` },
              { transform: "none" }], replay);
          });
        } });
    }
    return steps;
  }

  function clock(renderClock, start, elapsed, findEnd = false) {
    const time = minutes => `${Math.floor(minutes / 60)}時${String(minutes % 60).padStart(2, "0")}分`;
    const svg = minutes => `<div style="--solution-width:174px">${renderClock(Math.floor(minutes / 60), minutes % 60, 174)}</div>`;
    const toHour = Math.min((60 - start % 60) % 60 || 60, elapsed);
    const middle = start + toHour, end = start + elapsed;
    const result = findEnd ? `終わる時刻は 午前${time(end)} です。` : `かかった時間は ${elapsed}分 です。`;
    const advance = (target, duration, caption) => ({
      svg: svg(target), caption,
      play(figure) {
        for (const [hand, degrees] of [[figure.querySelector('[data-clock-hand="hour"]'), duration / 2],
          [figure.querySelector('[data-clock-hand="minute"]'), duration * 6]]) {
          hand.animate([{ transform: `rotate(${-degrees}deg)`, transformOrigin: "70px 70px" },
            { transform: "rotate(0deg)", transformOrigin: "70px 70px" }], replay);
        }
      }
    });
    return [
      { svg: svg(start), caption: `はじめは 午前${time(start)} です。` },
      advance(middle, toHour, `${toHour}分進むと、午前${time(middle)}。${middle === end ? result : ""}`),
      ...(middle === end ? [] : [advance(end, end - middle,
        `さらに ${end - middle}分。合わせて ${toHour}＋${end - middle}＝${elapsed}分 進みます。${result}`)])
    ];
  }

  function rotatingCompass(figure, center, radius, start, sweep, animate) {
    if (typeof createConstructionCompass !== "function") return;
    const anchor = document.createElementNS(svgNS, "g");
    anchor.setAttribute("aria-hidden", "true");
    anchor.setAttribute("transform", `translate(${center.join(" ")})`);
    const arm = document.createElementNS(svgNS, "g");
    arm.setAttribute("transform", `rotate(${start + sweep})`);
    anchor.append(arm);
    figure.append(anchor);
    arm.innerHTML = createConstructionCompass(arm).draw([0, 0], 0, radius);
    if (!animate) return;
    const spin = document.createElementNS(svgNS, "animateTransform");
    for (const [key, value] of Object.entries({
      attributeName: "transform", type: "rotate", from: start, to: start + sweep,
      dur: "0.85s", fill: "freeze", begin: "indefinite"
    })) spin.setAttribute(key, value);
    arm.append(spin);
    spin.beginElement();
  }

  function needle(render, pattern) {
    const diagram = render(pattern, true)
      .replaceAll("compass-needle-", "solution-needle-")
      .replace(/viewBox="0 0 (\d+) (\d+)"/, (_, w, h) => `viewBox="-30 -30 ${+w + 60} ${+h + 60}"`);
    const start = Math.atan2(pattern.start[1], pattern.start[0]) * 180 / Math.PI;
    const label = "①②③④"[pattern.centerIndex];
    return [
      { svg: diagram, caption: `${label}から赤いカーブの両はしに線を引くと、縦も横も2マスです。` },
      { svg: diagram, caption: `${label}に針をさし、2マス分の開きを変えずに回すと、赤いカーブがかけます。`,
        setup(figure) {
          const { centerX, centerY, radius } = figure.dataset;
          rotatingCompass(figure, [+centerX, +centerY], +radius, start, 90, !reducedMotion.matches);
        },
        play(figure) {
          drawLine(figure.querySelector(".compass-arc"));
        } }
    ];
  }

  function bar(render, problem, difference) {
    return [
      { svg: render(problem, 0), caption: `0から${problem.scale * 5}までに5めもり。1めもりは ${problem.scale * 5} ÷ 5 ＝ ${problem.scale}${problem.unit} です。` },
      { svg: render(problem, 0), caption: `${difference[0]}と${difference[1]}の棒を見ます。${difference[2]} − ${difference[3]} ＝ ${problem.q2Ans}${problem.unit} のちがいです。` },
      { svg: render(problem, problem.editTargetTicks),
        caption: `${problem.editName}は ${problem.editTargetTicks * problem.scale}${problem.unit}。1めもりが ${problem.scale}${problem.unit} なので、${problem.editTargetTicks}めもりの高さまでのばします。`,
        play(svg) {
          const rect = svg.querySelector("[data-edit-bar]");
          rect.animate([{ transform: "scaleY(0)", transformBox: "fill-box", transformOrigin: "center bottom" },
            { transform: "scaleY(1)", transformBox: "fill-box", transformOrigin: "center bottom" }], replay);
        } }
    ];
  }

  function equalDistance(render, problem) {
    const svg = render(problem, true);
    const answer = problem.targets.find(target => target.ok);
    return [
      { svg, setup: figure => figure.querySelector("[data-distance-circle]").remove(),
        caption: "ひろばに針をさし、鉛筆の先が大木にとどくまで開きます。" },
      { svg, caption: `開きを変えずに円をかきます。大木と同じきょりにあるのは、円の上に重なる「${answer.label}」です。`,
        play: figure => drawLine(figure.querySelector("[data-distance-circle]")) }
    ];
  }

  function route(render, problem) {
    const svg = render(problem, true, true);
    const captions = [
      "アの道の、駅からまがり角までの長さを、直線のスタートにうつします。",
      "アの道の、まがり角から家までの長さを、さっきの線の続きにうつします。",
      "イの道も、駅からまがり角までの長さを、同じスタートにうつします。",
      "イの道の、まがり角から家までの長さをうつします。右のはしをくらべると、アの道が長いです。"
    ];
    return captions.map((caption, i) => ({
      svg, caption,
      setup(figure) {
        figure.querySelectorAll("[data-route-piece]").forEach(piece => {
          if (+piece.getAttribute("data-route-piece") > i + 1) piece.remove();
        });
        const points = i < 2 ? problem.pathA : problem.pathB;
        const j = i % 2;
        const active = document.createElementNS(svgNS, "line");
        const [a, b] = points.slice(j, j + 2);
        for (const [key, value] of Object.entries({
          x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: "#faad2d", "stroke-width": 3, "stroke-dasharray": "4 4"
        })) active.setAttribute(key, value);
        figure.append(active);
      },
      play(figure) {
        const segment = figure.querySelector(`line[data-route-piece="${i + 1}"]`);
        const { x1, y1 } = segment;
        rotatingCompass(figure, [x1.baseVal.value, y1.baseVal.value], segment.getTotalLength(), 24, -24, true);
        drawLine(segment);
      }
    }));
  }

  return { mount, numberLine, array, division, clock, needle, bar, equalDistance, route };
})();
