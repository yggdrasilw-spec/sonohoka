(() => {
  const find = id => document.getElementById(id);
  const screen = find('screen-names');
  const panel = find('name-trapezoid-info');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 5;
  let frame = 0;
  let wasVisible = false;

  const mouth = find('podium-mouth');
  const waves = Array.from(find('podium-waves').children);
  const torso = find('step-torso');
  const arm = find('step-arm');
  const leg = find('step-leg');
  const support = find('step-support');
  const shoe = find('step-shoe');
  const body = find('pudding-body');
  const caramel = find('pudding-caramel');
  const top = find('pudding-top');
  const shine = find('pudding-shine');
  const plate = find('pudding-plate');
  const shadow = find('pudding-shadow');
  const outline = find('pudding-outline');

  function eased(progress) {
    const t = Math.max(0, Math.min(1, progress));
    return t * t * (3 - 2 * t);
  }

  const mix = (from, to, t) => from + (to - from) * t;

  function drawSpeaker(time, still) {
    const phrases = [[.32, 1.3], [1.51, 2.7], [2.95, 4.18]];
    const phrase = phrases.find(([start, end]) => time >= start && time < end);
    const strength = phrase
      ? eased((time - phrase[0]) * 6) * eased((phrase[1] - time) * 6)
      : 0;
    const syllable = Math.abs(Math.sin(time * 21) * Math.cos(time * 9.1));
    mouth.setAttribute('ry', (still ? 2.5 : .72 + strength * (.65 + 2.2 * syllable)).toFixed(2));
    waves.forEach((wave, index) => {
      const pulse = .48 + .52 * Math.sin(time * 10 - index * .9) ** 2;
      wave.setAttribute('opacity', (still ? 1 - index * .2 : strength * pulse).toFixed(2));
    });
  }

  // Time, hip, knee, ankle and foot tilt. The back foot stays on the floor.
  const stepPoses = [
    [0, [62, 75], [67, 94], [68, 114], 0],
    [.58, [61, 78], [68, 96], [68, 114], 0],
    [1.22, [66, 74], [83, 81], [86, 101], 12],
    [1.96, [72, 70], [96, 69], [109, 82], -13],
    [2.54, [79, 71], [101, 72], [122, 85], 0],
    [3.12, [87, 69], [105, 72], [122, 85], 0]
  ];

  function drawStep(time) {
    const index = stepPoses.findIndex(([at]) => time < at);
    const last = stepPoses.length - 1;
    const from = stepPoses[index < 0 ? last : index - 1];
    const to = stepPoses[index < 0 ? last : index];
    const t = index < 0 ? 1 : eased((time - from[0]) / (to[0] - from[0]));
    const point = part => from[part].map((coordinate, axis) => mix(coordinate, to[part][axis], t));
    const [hipX, hipY] = point(1), [kneeX, kneeY] = point(2), [footX, footY] = point(3);
    const lean = (hipX - 62) * .2;
    support.setAttribute('d', `M${hipX - 3} ${hipY} ${mix(50, 65, eased(time / 3.1))} 96 45 115`);
    leg.setAttribute('d', `M${hipX} ${hipY} ${kneeX} ${kneeY} ${footX} ${footY}`);
    shoe.setAttribute('transform', `translate(${footX} ${footY}) rotate(${mix(from[4], to[4], t)})`);
    torso.setAttribute('transform', `translate(${hipX - 62} ${hipY - 75}) rotate(${lean} 62 75)`);
    arm.setAttribute('transform', `rotate(${-lean * 2} 63 56)`);
  }

  function drawPudding(time) {
    const slope = 1 - eased((time - .75) / 2.85);
    const upperY = mix(44, 53, slope);
    const bottomY = mix(114, 108, slope);
    const rimDepth = slope * 14;
    const lowerCurveY = bottomY + rimDepth;
    body.setAttribute('d', `M62 ${upperY} H138 L160 ${bottomY} C134 ${lowerCurveY} 66 ${lowerCurveY} 40 ${bottomY} Z`);
    const glazeY = upperY + 8;
    caramel.setAttribute('d', `M62 ${upperY} C81 ${upperY + rimDepth} 119 ${upperY + rimDepth} 138 ${upperY}
      L141 ${glazeY} C120 ${glazeY + rimDepth} 80 ${glazeY + rimDepth} 59 ${glazeY} Z`);
    top.setAttribute('cy', upperY);
    top.setAttribute('ry', rimDepth);
    top.setAttribute('opacity', Math.min(1, slope * 5));
    shine.setAttribute('cy', upperY - rimDepth * .23);
    shine.setAttribute('ry', rimDepth * .33);
    shine.setAttribute('opacity', slope * .52);
    plate.setAttribute('cy', mix(118, 114, slope));
    plate.setAttribute('ry', mix(3.5, 17, slope));
    shadow.setAttribute('ry', mix(3, 8, slope));
    outline.setAttribute('d', `M62 ${upperY} H138 L160 ${bottomY} H40 Z`);
    outline.setAttribute('opacity', eased((time - 3.6) / .46));
  }

  function draw(time, still = false) {
    drawSpeaker(time, still);
    drawStep(time);
    drawPudding(time);
  }

  function replay() {
    cancelAnimationFrame(frame);
    if (reducedMotion.matches) {
      draw(duration, true);
      return;
    }
    draw(0);
    const started = performance.now();
    function tick(now) {
      const elapsed = Math.max(0, Math.min(duration, (now - started) / 1000));
      draw(elapsed);
      if (elapsed < duration) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  function updateVisibility() {
    const visible = !screen.classList.contains('hidden') && !panel.hidden;
    if (visible && !wasVisible) replay();
    if (!visible) cancelAnimationFrame(frame);
    wasVisible = visible;
  }

  find('replay-trapezoid-scenes').addEventListener('click', replay);
  reducedMotion.addEventListener('change', () => {
    if (wasVisible) replay();
  });
  const observer = new MutationObserver(updateVisibility);
  observer.observe(screen, { attributeFilter: ['class'] });
  observer.observe(panel, { attributeFilter: ['hidden'] });
  draw(reducedMotion.matches ? duration : 0, reducedMotion.matches);
  updateVisibility();
})();
