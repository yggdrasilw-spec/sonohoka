(() => {
  const screen = document.getElementById('screen-names');
  const find = id => document.getElementById(id);
  const board = find('name-board');
  const rotor = find('name-board-rotor');
  const result = find('name-result');
  const railY = [154, 286];
  const railX = Array.from({ length: 13 }, (_, index) => 40 + index * 30);
  const red = '#dc2626';
  const blue = '#1d4ed8';
  const ink = '#475569';
  const base = [127, 289];
  const initialParallelogram = { angle: 58, side: 105, width: 156, rotation: 0, dragMode: 'angle' };
  const trapezoid = { rows: [[], []], rotation: 0, focus: [0, 0] };
  const parallelogram = { ...initialParallelogram };
  let study = 'trapezoid';
  let drag = null;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const line = ([x1, y1], [x2, y2], color, width, extra = '') =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${extra}/>`;

  function markedEdge(start, end, color, marks) {
    let drawing = line(start, end, color, 5);
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
    const offset = marks === 2 ? 'translate(-5 0)' : '';
    const arrow = '<path d="M-4 -6 2 0 -4 6"/>';
    if (marks) {
      drawing += `<g transform="translate(${(start[0] + end[0]) / 2} ${(start[1] + end[1]) / 2}) rotate(${angle})"
        fill="none" stroke="${color}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
        <g transform="${offset}">${arrow}</g>${marks === 2 ? `<g transform="translate(5 0)">${arrow}</g>` : ''}</g>`;
    }
    return drawing;
  }

  function quadrilateral([a, b, c, d], bothParallel) {
    return `<polygon points="${[a, b, c, d].map(point => point.join(',')).join(' ')}" fill="#ede9fe" fill-opacity=".85"/>`
      + markedEdge(a, b, red, 1)
      + markedEdge(d, c, red, 1)
      + markedEdge(a, d, bothParallel ? blue : ink, bothParallel ? 2 : 0)
      + markedEdge(b, c, bothParallel ? blue : ink, bothParallel ? 2 : 0);
  }

  function trapezoidDrawing() {
    const [top, bottom] = trapezoid.rows;
    const complete = top.length === 2 && bottom.length === 2;
    const bothParallel = complete && top[1] - top[0] === bottom[1] - bottom[0];
    let drawing = railY.map(y => line([25, y], [415, y], '#94a3b8', 2, 'stroke-dasharray="5 5"')).join('');

    if (complete) {
      drawing += quadrilateral([
        [railX[top[0]], railY[0]], [railX[top[1]], railY[0]],
        [railX[bottom[1]], railY[1]], [railX[bottom[0]], railY[1]]
      ], bothParallel);
    } else {
      trapezoid.rows.forEach(([left, right], row) => {
        if (right !== undefined) drawing += markedEdge([railX[left], railY[row]], [railX[right], railY[row]], red, 1);
      });
    }

    railY.forEach((y, row) => railX.forEach((x, index) => {
      const selected = trapezoid.rows[row].includes(index);
      const focused = trapezoid.focus[0] === row && trapezoid.focus[1] === index;
      drawing += `<g role="button" tabindex="${focused ? 0 : -1}" data-row="${row}" data-point="${index}"
        aria-label="${row === 0 ? '１本目' : '２本目'}の直線の ${index + 1}番目の点" aria-pressed="${selected}" transform="translate(${x} ${y})">
        <rect x="-15" y="-24" width="30" height="48" fill="transparent"/>
        <circle class="shape-focus-ring" r="12" fill="none" stroke="none" stroke-width="2"/>
        <circle r="${selected ? 7 : 4.5}" fill="${selected ? red : '#f8fafc'}" stroke="${selected ? 'white' : ink}" stroke-width="2"/>
      </g>`;
    }));

    const message = bothParallel
      ? '赤い辺が平行だから台形の条件を満たすよ。青い辺も平行だから、平行四辺形でもあるね。なかまわけでは「２組」の箱。'
      : complete ? '赤い２辺が平行。平行な組が１組あるから、台形だね！'
        : `１本目は ${top.length} / 2 点、２本目は ${bottom.length} / 2 点`;
    return { drawing, message };
  }

  function parallelogramDrawing() {
    const { angle, width, side, dragMode } = parallelogram;
    const radians = angle * Math.PI / 180;
    const dx = Math.cos(radians) * side;
    const dy = -Math.sin(radians) * side;
    const b = [base[0] + width, base[1]];
    const c = [b[0] + dx, b[1] + dy];
    const d = [base[0] + dx, base[1] + dy];
    const handle = ([x, y], name, label, color) =>
      `<g data-handle="${name}" role="button" tabindex="0" aria-label="${label}" transform="translate(${x} ${y})">
        <circle r="25" fill="transparent"/>
        <circle class="shape-focus-ring" r="17" fill="none" stroke="none" stroke-width="3"/>
        <circle r="12" fill="white" stroke="${color}" stroke-width="3"/>
        <circle r="4" fill="${color}"/>
      </g>`;
    let drawing = quadrilateral([base, b, c, d], true);
    for (const [x, y] of [base, b, c]) {
      drawing += `<circle cx="${x}" cy="${y}" r="5" fill="${ink}"/>`;
    }
    drawing += handle(d, 'side', '動かす頂点。矢印キーでも動かせます', '#6d28d9');
    if (dragMode === 'length') drawing += handle(b, 'base', '下の辺の長さ。左右の矢印キーでも変えられます', red);
    return { drawing, message: '赤い辺どうしも、青い辺どうしも平行。いつでも平行四辺形だね！' };
  }

  function render(focusSelector = '') {
    const isTrapezoid = study === 'trapezoid';
    const { drawing, message } = isTrapezoid ? trapezoidDrawing() : parallelogramDrawing();
    const rotation = isTrapezoid ? trapezoid.rotation : parallelogram.rotation;
    rotor.setAttribute('transform', `rotate(${rotation} 220 220)`);
    rotor.innerHTML = drawing;
    if (result.textContent !== message) result.textContent = message;
    if (focusSelector) rotor.querySelector(focusSelector)?.focus({ preventScroll: true });
  }

  function selectStudy(next) {
    study = next;
    const isTrapezoid = next === 'trapezoid';
    find('name-trapezoid-info').hidden = !isTrapezoid;
    find('name-trapezoid-tools').hidden = !isTrapezoid;
    find('name-parallelogram-info').hidden = isTrapezoid;
    find('name-parallelogram-tools').hidden = isTrapezoid;
    find('name-practice-title').textContent = isTrapezoid ? '４つの点で 四角形を 作ろう' : '頂点を 動かそう';
    setDragMode(parallelogram.dragMode);
  }

  function setDragMode(mode) {
    parallelogram.dragMode = mode;
    for (const button of screen.querySelectorAll('[data-drag-mode]')) {
      button.setAttribute('aria-pressed', button.dataset.dragMode === mode);
    }
    for (const button of screen.querySelectorAll('[data-study]')) {
      button.setAttribute('aria-pressed', button.dataset.study === study);
    }
    find('name-instruction').textContent = study === 'trapezoid'
      ? '平行な２本の直線から、点を２つずつ選ぼう。選んだ点はもう一度押すと外せるよ。'
      : mode === 'angle' ? 'むらさきの点を動かそう。辺の長さはそのままだよ。'
        : 'むらさきの点で横の辺、赤い点で下の辺の長さを変えよう。';
    render();
  }

  function selectRailPoint(row, index) {
    const points = trapezoid.rows[row];
    const selected = points.indexOf(index);
    trapezoid.focus = [row, index];
    if (selected >= 0) points.splice(selected, 1);
    else if (points.length < 2) points.push(index);
    else {
      result.textContent = 'この直線は２点選んだよ。点を変えるときは、選んだ点を１つ外そう。';
      renderPointFocus(row, index);
      return;
    }
    points.sort((a, b) => a - b);
    render(`[data-row="${row}"][data-point="${index}"]`);
  }

  function renderPointFocus(row, index) {
    trapezoid.focus = [row, index];
    rotor.querySelector('[tabindex="0"]').setAttribute('tabindex', '-1');
    const point = rotor.querySelector(`[data-row="${row}"][data-point="${index}"]`);
    point.setAttribute('tabindex', '0');
    point.focus({ preventScroll: true });
  }

  function rotate(degrees) {
    const shape = study === 'trapezoid' ? trapezoid : parallelogram;
    shape.rotation = (shape.rotation + degrees) % 360;
    render();
  }

  board.addEventListener('click', event => {
    const point = event.target.closest('[data-point]');
    if (point) selectRailPoint(Number(point.dataset.row), Number(point.dataset.point));
  });

  board.addEventListener('keydown', event => {
    const point = event.target.closest('[data-point]');
    const handle = event.target.closest('[data-handle]');
    const { key } = event;
    if (point && (key === 'Enter' || key === ' ')) {
      event.preventDefault();
      selectRailPoint(Number(point.dataset.row), Number(point.dataset.point));
    } else if (point && key.startsWith('Arrow')) {
      event.preventDefault();
      const row = Number(point.dataset.row);
      const index = Number(point.dataset.point);
      if (key === 'ArrowUp' || key === 'ArrowDown') renderPointFocus(1 - row, index);
      else renderPointFocus(row, clamp(index + (key === 'ArrowRight' ? 1 : -1), 0, railX.length - 1));
    } else if (handle && key.startsWith('Arrow')) {
      event.preventDefault();
      const name = handle.dataset.handle;
      const direction = key === 'ArrowRight' || key === 'ArrowUp' ? 1 : -1;
      if (name === 'base') parallelogram.width = clamp(parallelogram.width + direction * 5, 85, 184);
      else if (parallelogram.dragMode === 'length' && (key === 'ArrowUp' || key === 'ArrowDown')) {
        parallelogram.side = clamp(parallelogram.side + direction * 5, 52, 116);
      } else parallelogram.angle = clamp(parallelogram.angle - direction * 4, 25, 155);
      render(`[data-handle="${name}"]`);
    }
  });

  board.addEventListener('pointerdown', event => {
    const handle = event.target.closest('[data-handle]');
    if (!handle || event.button !== 0 || drag) return;
    drag = { id: event.pointerId, name: handle.dataset.handle };
    board.setPointerCapture(event.pointerId);
  });
  board.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(rotor.getScreenCTM().inverse());
    const dx = x - base[0], dy = base[1] - y;
    if (drag.name === 'base') parallelogram.width = clamp(dx, 85, 184);
    else {
      if (Math.hypot(dx, dy) < 4) return;
      parallelogram.angle = clamp(Math.atan2(Math.max(0, dy), dx) * 180 / Math.PI, 25, 155);
      if (parallelogram.dragMode === 'length') parallelogram.side = clamp(Math.hypot(dx, dy), 52, 116);
    }
    render();
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    board.addEventListener(name, event => {
      if (drag?.id === event.pointerId) drag = null;
    });
  }

  for (const button of screen.querySelectorAll('[data-study]')) {
    button.addEventListener('click', () => selectStudy(button.dataset.study));
  }
  for (const button of screen.querySelectorAll('[data-drag-mode]')) {
    button.addEventListener('click', () => setDragMode(button.dataset.dragMode));
  }
  find('name-turn').addEventListener('click', () => rotate(90));
  find('name-flip').addEventListener('click', () => rotate(180));
  find('name-offset').addEventListener('click', () => {
    trapezoid.rows = [[9, 12], [0, 5]];
    render();
  });
  find('name-equal').addEventListener('click', () => {
    trapezoid.rows = [[4, 10], [2, 8]];
    render();
  });
  find('name-reset').addEventListener('click', () => {
    if (study === 'trapezoid') Object.assign(trapezoid, { rows: [[], []], rotation: 0, focus: [0, 0] });
    else Object.assign(parallelogram, initialParallelogram);
    setDragMode(parallelogram.dragMode);
  });
  selectStudy(study);
})();
