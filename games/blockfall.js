/* ============================================================
   BLOCKFALL — falling tetromino stacker. 7-bag randomizer,
   ghost piece, soft/hard drops, accelerating gravity.
   ============================================================ */
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  const CW = 10, CH = 20, CELL = 26;
  const BX = 16, BY = 10;                 /* board origin */
  const PX = 300;                         /* panel origin */
  const hi = Arcade.hi('blockfall');
  const S = Arcade.sfx;

  const PIECES = [
    { n: 4, cells: [[0, 1], [1, 1], [2, 1], [3, 1]], col: '#2de2e6' }, /* I */
    { n: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]], col: '#ffd319' }, /* O */
    { n: 3, cells: [[1, 0], [0, 1], [1, 1], [2, 1]], col: '#b026ff' }, /* T */
    { n: 3, cells: [[1, 0], [2, 0], [0, 1], [1, 1]], col: '#3bf862' }, /* S */
    { n: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1]], col: '#ff2d78' }, /* Z */
    { n: 3, cells: [[0, 0], [0, 1], [1, 1], [2, 1]], col: '#4f7cff' }, /* J */
    { n: 3, cells: [[2, 0], [0, 1], [1, 1], [2, 1]], col: '#ff8a00' }, /* L */
  ];
  const SPEEDS = [48, 43, 38, 33, 28, 23, 18, 13, 9, 7, 6, 5, 4, 3];

  let board, cur, nextT, bag = [];
  let held = null, canHold = true;
  let score, lines, level, gravT, state = 'title', paused = false;
  let clearing = [], flashT = 0, frame = 0, overT = 0;
  let lt = 0, rt = 0, dt = 0;

  const rotCW = (cells, n) => cells.map(([x, y]) => [n - 1 - y, x]);
  const rotCCW = (cells, n) => cells.map(([x, y]) => [y, n - 1 - x]);

  function drawBag() {
    if (!bag.length) {
      bag = [0, 1, 2, 3, 4, 5, 6];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
    }
    return bag.pop();
  }

  function fits(cells, x, y) {
    return cells.every(([cx, cy]) => {
      const bx = x + cx, by = y + cy;
      if (bx < 0 || bx >= CW || by >= CH) return false;
      return by < 0 || !board[by][bx];
    });
  }

  function spawn() {
    const t = nextT;
    nextT = drawBag();
    cur = { t, n: PIECES[t].n, cells: PIECES[t].cells.map((c) => [...c]), x: t === 1 ? 4 : 3, y: -1 };
    gravT = 0;
    canHold = true;
    if (!fits(cur.cells, cur.x, cur.y)) {
      state = 'over';
      overT = frame;
      hi.set(score);
      S.die();
    }
  }

  function holdPiece() {
    if (!canHold) return;
    const t = cur.t;
    if (held == null) {
      held = t;
      spawn();
    } else {
      const h = held;
      held = t;
      cur = { t: h, n: PIECES[h].n, cells: PIECES[h].cells.map((c) => [...c]), x: h === 1 ? 4 : 3, y: -1 };
      gravT = 0;
      if (!fits(cur.cells, cur.x, cur.y)) { state = 'over'; overT = frame; hi.set(score); S.die(); return; }
    }
    canHold = false;
    S.pop();
  }

  function newGame() {
    board = Array.from({ length: CH }, () => Array(CW).fill(0));
    score = 0; lines = 0; level = 0;
    held = null;
    bag = [];
    nextT = drawBag();
    clearing = []; flashT = 0;
    spawn();
    state = 'play';
    S.coin();
  }

  function addScore(n) { score += n; hi.set(score); }

  function lock() {
    let dead = false;
    for (const [cx, cy] of cur.cells) {
      const by = cur.y + cy;
      if (by < 0) { dead = true; continue; }
      board[by][cur.x + cx] = cur.t + 1;
    }
    if (dead) { state = 'over'; overT = frame; hi.set(score); S.die(); return; }
    S.thud();
    clearing = [];
    for (let r = 0; r < CH; r++) if (board[r].every((v) => v)) clearing.push(r);
    if (clearing.length) {
      flashT = 16;
      const pts = [0, 100, 300, 500, 800][clearing.length] * (level + 1);
      addScore(pts);
      const before = level;
      lines += clearing.length;
      level = Math.floor(lines / 10);
      if (level > before) S.level(); else S.score();
    } else {
      spawn();
    }
  }

  function tryMove(dx, dy) {
    if (fits(cur.cells, cur.x + dx, cur.y + dy)) { cur.x += dx; cur.y += dy; return true; }
    return false;
  }

  function rotate(ccw) {
    const c = ccw ? rotCCW(cur.cells, cur.n) : rotCW(cur.cells, cur.n);
    for (const dx of [0, -1, 1, -2, 2]) {
      if (fits(c, cur.x + dx, cur.y)) {
        cur.cells = c; cur.x += dx;
        S.pop();
        return;
      }
    }
  }

  function ghostY() {
    let y = cur.y;
    while (fits(cur.cells, cur.x, y + 1)) y++;
    return y;
  }

  function step() {
    frame++;
    if (paused || state !== 'play') return;

    if (flashT > 0) {
      if (--flashT === 0) {
        for (const r of clearing) {
          board.splice(r, 1);
          board.unshift(Array(CW).fill(0));
        }
        clearing = [];
        spawn();
      }
      return;
    }

    /* horizontal with DAS-style repeat */
    if (Arcade.down('ArrowLeft', 'KeyA')) {
      lt++;
      if (lt === 1 || (lt > 10 && lt % 3 === 0)) tryMove(-1, 0);
    } else lt = 0;
    if (Arcade.down('ArrowRight', 'KeyD')) {
      rt++;
      if (rt === 1 || (rt > 10 && rt % 3 === 0)) tryMove(1, 0);
    } else rt = 0;

    /* soft drop */
    if (Arcade.down('ArrowDown', 'KeyS')) {
      dt++;
      if (dt % 2 === 0 && tryMove(0, 1)) { addScore(1); gravT = 0; }
    } else dt = 0;

    /* gravity */
    if (++gravT >= SPEEDS[Math.min(level, SPEEDS.length - 1)]) {
      gravT = 0;
      if (!tryMove(0, 1)) lock();
    }
  }

  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (Arcade.startCode(e.code) &&
        (state === 'title' || (state === 'over' && frame - overT > 45))) { newGame(); return; }
    if (e.code === 'KeyP' && state === 'play') { paused = !paused; return; }
    if (state !== 'play' || paused || flashT > 0) return;
    if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyE' || e.code === 'KeyX') rotate(false);
    else if (e.code === 'KeyQ' || e.code === 'KeyZ') rotate(true);
    else if (e.code === 'KeyC' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') holdPiece();
    else if (e.code === 'Space') {
      let d = 0;
      while (tryMove(0, 1)) d++;
      addScore(d * 2);
      lock();
    }
  });

  /* ---------- draw ---------- */
  function txt(str, x, y, size, col, align) {
    ctx.font = size + 'px "Press Start 2P", monospace';
    ctx.fillStyle = col;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(str, x, y);
  }

  function cell(px, py, col, ghost) {
    const x = BX + px * CELL, y = BY + py * CELL;
    if (ghost) {
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, CELL - 4, CELL - 4);
      ctx.globalAlpha = 1;
      return;
    }
    ctx.fillStyle = col;
    ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.fillRect(x + 1, y + 1, CELL - 2, 4);
    ctx.fillRect(x + 1, y + 1, 4, CELL - 2);
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.fillRect(x + 1, y + CELL - 5, CELL - 2, 4);
    ctx.fillRect(x + CELL - 5, y + 1, 4, CELL - 2);
  }

  function draw() {
    ctx.fillStyle = '#070812';
    ctx.fillRect(0, 0, cvs.width, cvs.height);

    /* board well */
    ctx.fillStyle = '#04050d';
    ctx.fillRect(BX, BY, CW * CELL, CH * CELL);
    ctx.strokeStyle = '#141a3a';
    ctx.lineWidth = 1;
    for (let c = 1; c < CW; c++) {
      ctx.beginPath(); ctx.moveTo(BX + c * CELL + 0.5, BY); ctx.lineTo(BX + c * CELL + 0.5, BY + CH * CELL); ctx.stroke();
    }
    for (let r = 1; r < CH; r++) {
      ctx.beginPath(); ctx.moveTo(BX, BY + r * CELL + 0.5); ctx.lineTo(BX + CW * CELL, BY + r * CELL + 0.5); ctx.stroke();
    }
    ctx.strokeStyle = '#2a335f';
    ctx.lineWidth = 2;
    ctx.strokeRect(BX - 1, BY - 1, CW * CELL + 2, CH * CELL + 2);

    if (state !== 'title' && board) {
      for (let r = 0; r < CH; r++) {
        const flashing = clearing.includes(r) && flashT % 6 < 3;
        for (let c = 0; c < CW; c++) {
          if (board[r][c]) cell(c, r, flashing ? '#ffffff' : PIECES[board[r][c] - 1].col);
        }
      }
      if (state === 'play' && flashT === 0 && cur) {
        const gy = ghostY();
        for (const [cx, cy] of cur.cells) if (gy + cy >= 0) cell(cur.x + cx, gy + cy, PIECES[cur.t].col, true);
        for (const [cx, cy] of cur.cells) if (cur.y + cy >= 0) cell(cur.x + cx, cur.y + cy, PIECES[cur.t].col);
      }
    }

    /* side panel */
    txt('NEXT', PX, 24, 10, '#8a93c4');
    ctx.fillStyle = '#04050d';
    ctx.fillRect(PX, 42, 150, 84);
    ctx.strokeStyle = '#2a335f';
    ctx.strokeRect(PX + 0.5, 42.5, 150, 84);
    if (state !== 'title' && nextT != null) miniPiece(nextT, 42);

    txt('HOLD', PX, 140, 10, '#8a93c4');
    ctx.fillStyle = '#04050d';
    ctx.fillRect(PX, 156, 150, 84);
    ctx.strokeStyle = '#2a335f';
    ctx.strokeRect(PX + 0.5, 156.5, 150, 84);
    if (state !== 'title' && held != null) miniPiece(held, 156);

    txt('SCORE', PX, 262, 10, '#8a93c4');
    txt(String(state === 'title' ? 0 : score), PX, 282, 13, '#ffffff');
    txt('LINES', PX, 316, 10, '#8a93c4');
    txt(String(state === 'title' ? 0 : lines), PX, 336, 13, '#ffffff');
    txt('LEVEL', PX, 370, 10, '#8a93c4');
    txt(String(state === 'title' ? 0 : level + 1), PX, 390, 13, '#b984ff');

    txt('W/E ROTATE · Q CCW', PX, 432, 8, '#3d4677');
    txt('C HOLD', PX, 450, 8, '#3d4677');
    txt('SPACE DROP · P PAUSE', PX, 468, 8, '#3d4677');

    if (state === 'title') {
      overlay();
      txt('BLOCKFALL', cvs.width / 2, 190, 26, '#b984ff', 'center');
      txt('STACK · CLEAR · SURVIVE', cvs.width / 2, 240, 9, '#8a93c4', 'center');
      txt('PRESS E TO START', cvs.width / 2, 300, 12, frame % 60 < 40 ? '#ffd319' : '#4a3d10', 'center');
    } else if (state === 'over') {
      overlay();
      txt('GAME OVER', cvs.width / 2, 200, 22, '#ff2d78', 'center');
      txt('SCORE ' + score, cvs.width / 2, 250, 11, '#fff', 'center');
      txt('LINES ' + lines, cvs.width / 2, 274, 11, '#fff', 'center');
      txt('E TO RETRY', cvs.width / 2, 320, 9, frame % 60 < 40 ? '#7dfcff' : '#28407a', 'center');
    } else if (paused) {
      overlay();
      txt('PAUSED', cvs.width / 2, 250, 20, '#fff', 'center');
    }
  }
  function overlay() {
    ctx.fillStyle = 'rgba(4,5,13,.8)';
    ctx.fillRect(0, 0, cvs.width, cvs.height);
  }
  function miniPiece(t, boxTop) {
    const p = PIECES[t];
    const m = 17;
    const offx = PX + 75 - (p.n * m) / 2, offy = boxTop + 42 - m;
    for (const [cx, cy] of p.cells) {
      ctx.fillStyle = p.col;
      ctx.fillRect(offx + cx * m + 1, offy + cy * m + 1, m - 2, m - 2);
    }
  }

  Arcade.run(step, draw);
})();
