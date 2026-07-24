/* ============================================================
   HOPPER — road, river, lily pads. Logs carry, turtles dive,
   trucks do not brake for amphibians.
   ============================================================ */
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  const T = 40, W = 520, OY = 40;   /* 13 cols x 13 rows */
  const hi = Arcade.hi('hopper');
  const S = Arcade.sfx;
  const mmod = (a, m) => ((a % m) + m) % m;

  /* rows: 0 homes · 1-5 river · 6 median · 7-11 road · 12 start */
  const LANES = [
    { row: 1, kind: 'log',    d: 1,  spd: 1.5, len: 3, gap: 3.0, col: '#8a5a2b' },
    { row: 2, kind: 'turtle', d: -1, spd: 1.0, len: 3, gap: 2.6, phase: 0 },
    { row: 3, kind: 'log',    d: 1,  spd: 2.1, len: 4, gap: 3.4, col: '#7a4d20' },
    { row: 4, kind: 'turtle', d: -1, spd: 1.3, len: 2, gap: 2.4, phase: 2.5 },
    { row: 5, kind: 'log',    d: 1,  spd: 1.1, len: 3, gap: 2.8, col: '#96662f' },
    { row: 7, kind: 'car',    d: 1,  spd: 1.3, len: 1, gap: 3.2, col: '#ffd319' },
    { row: 8, kind: 'car',    d: -1, spd: 2.3, len: 1, gap: 4.4, col: '#ff2d78' },
    { row: 9, kind: 'truck',  d: 1,  spd: 1.0, len: 2, gap: 4.0, col: '#9aa4c4' },
    { row: 10, kind: 'car',   d: -1, spd: 1.7, len: 1, gap: 3.6, col: '#2de2e6' },
    { row: 11, kind: 'car',   d: 1,  spd: 1.2, len: 1, gap: 3.0, col: '#ff8a00' },
  ];
  const SLOTS = [52, 156, 260, 364, 468];

  let state = 'title', paused = false, frame = 0, overT = 0;
  let frog, lanes, homes, score, lives, level, timer, progress, dieT, dieAt, hopT;

  function resetLanes() {
    lanes = LANES.map((l) => ({ ...l, off: Math.random() * 500, mul: 1 + level * 0.12 }));
  }
  function resetFrog() {
    frog = { x: W / 2, row: 12 };
    progress = 12;
    timer = 1800;
    hopT = 0;
  }
  function newGame() {
    score = 0; lives = 3; level = 0;
    homes = [false, false, false, false, false];
    resetLanes();
    resetFrog();
    dieT = 0;
    state = 'play';
    S.coin();
  }
  function addScore(n) { score += n; hi.set(score); }

  function laneItems(l) {
    const period = (l.len + l.gap) * T;
    const n = Math.ceil((W + period * 2) / period);
    const total = n * period;
    const items = [];
    for (let i = 0; i < n; i++) {
      items.push(mmod(i * period + l.off, total) - period);
    }
    return items;
  }
  const laneAt = (row) => lanes.find((l) => l.row === row);
  const turtlesDown = (l) => {
    const t = ((frame / 60) + l.phase) % 6;
    return t > 4.4;                       /* dive window */
  };
  const turtlesWarn = (l) => {
    const t = ((frame / 60) + l.phase) % 6;
    return t > 3.7 && t <= 4.4;
  };

  function die() {
    dieT = 50;
    dieAt = { x: frog.x, row: frog.row };
    lives--;
    S.die();
  }

  function step() {
    frame++;
    if (paused || state !== 'play') return;

    for (const l of lanes) l.off += l.d * l.spd * l.mul;

    if (dieT > 0) {
      if (--dieT === 0) {
        if (lives < 0) { state = 'over'; overT = frame; hi.set(score); return; }
        resetFrog();
      }
      return;
    }
    if (hopT > 0) hopT--;

    if (--timer <= 0) { die(); return; }

    const row = frog.row;
    if (row >= 1 && row <= 5) {
      const l = laneAt(row);
      let carried = false;
      if (!(l.kind === 'turtle' && turtlesDown(l))) {
        for (const x of laneItems(l)) {
          if (frog.x > x + 3 && frog.x < x + l.len * T - 3) {
            frog.x += l.d * l.spd * l.mul;
            carried = true;
            break;
          }
        }
      }
      if (!carried) { die(); return; }
      if (frog.x < 12 || frog.x > W - 12) { die(); return; }
    } else if (row >= 7 && row <= 11) {
      const l = laneAt(row);
      for (const x of laneItems(l)) {
        if (frog.x + 13 > x + 4 && frog.x - 13 < x + l.len * T - 4) { die(); return; }
      }
    } else if (row === 0) {
      let landed = -1;
      SLOTS.forEach((sx, i) => {
        if (Math.abs(frog.x - sx) < 26 && !homes[i]) landed = i;
      });
      if (landed >= 0) {
        homes[landed] = true;
        addScore(200 + Math.floor(timer / 60) * 2);
        S.coin();
        if (homes.every(Boolean)) {
          addScore(1000);
          level++;
          homes = [false, false, false, false, false];
          resetLanes();
          S.level();
        }
        resetFrog();
      } else {
        die();
      }
    }
  }

  addEventListener('keydown', (e) => {
    if (Arcade.startCode(e.code) &&
        (state === 'title' || (state === 'over' && frame - overT > 45))) { newGame(); return; }
    if (e.code === 'KeyP' && state === 'play') { paused = !paused; return; }
    if (state !== 'play' || paused || dieT > 0 || e.repeat) return;
    let hopped = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      if (frog.row > 0) { frog.row--; hopped = true; }
      if (frog.row < progress) { progress = frog.row; addScore(10); }
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      if (frog.row < 12) { frog.row++; hopped = true; }
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      if (frog.x > 40) { frog.x -= T; hopped = true; }
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      if (frog.x < W - 40) { frog.x += T; hopped = true; }
    }
    if (hopped) { hopT = 7; S.pop(); }
  });

  /* ---------- draw ---------- */
  function txt(str, x, y, size, col, align) {
    ctx.font = size + 'px "Press Start 2P", monospace';
    ctx.fillStyle = col;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(str, x, y);
  }
  const rowY = (r) => OY + r * T;

  function drawFrogShape(x, y, squash, dead) {
    ctx.save();
    ctx.translate(x, y);
    if (squash) ctx.scale(1.15, 0.85);
    /* legs */
    ctx.fillStyle = dead ? '#5b7a52' : '#1f9e58';
    ctx.beginPath(); ctx.ellipse(-12, 6, 6, 9, 0.6, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(12, 6, 6, 9, -0.6, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-11, -7, 5, 7, -0.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(11, -7, 5, 7, 0.5, 0, 7); ctx.fill();
    /* body */
    ctx.fillStyle = dead ? '#6f8f66' : '#3bf862';
    ctx.beginPath(); ctx.ellipse(0, 0, 11, 13, 0, 0, 7); ctx.fill();
    /* eyes */
    ctx.fillStyle = '#eaffea';
    ctx.beginPath(); ctx.arc(-5, -10, 3.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(5, -10, 3.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#0c1606';
    if (dead) {
      txt('x', -5, -13, 7, '#0c1606');
      txt('x', 5, -13, 7, '#0c1606');
    } else {
      ctx.fillRect(-6, -11, 2.5, 2.5);
      ctx.fillRect(4, -11, 2.5, 2.5);
    }
    ctx.restore();
  }

  function draw() {
    /* zones */
    ctx.fillStyle = '#123312';
    ctx.fillRect(0, rowY(0), W, T);                    /* home bank */
    ctx.fillStyle = '#0a2b66';
    ctx.fillRect(0, rowY(1), W, T * 5);                /* river */
    ctx.fillStyle = '#1c4d1a';
    ctx.fillRect(0, rowY(6), W, T);                    /* median */
    ctx.fillStyle = '#15161d';
    ctx.fillRect(0, rowY(7), W, T * 5);                /* road */
    ctx.fillStyle = '#1c4d1a';
    ctx.fillRect(0, rowY(12), W, T);                   /* start */

    /* river shimmer */
    ctx.strokeStyle = 'rgba(122,180,255,.14)';
    ctx.lineWidth = 2;
    for (let r = 1; r <= 5; r++) {
      const y = rowY(r) + 20 + Math.sin(frame / 30 + r) * 4;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 20) {
        ctx.lineTo(x, y + Math.sin((x + frame * (r % 2 ? 1 : -1)) / 30) * 3);
      }
      ctx.stroke();
    }
    /* grass texture */
    ctx.fillStyle = 'rgba(80,200,90,.18)';
    for (let i = 0; i < 40; i++) {
      ctx.fillRect((i * 53) % W, rowY(6) + (i * 17) % 34 + 3, 3, 3);
      ctx.fillRect((i * 71 + 20) % W, rowY(12) + (i * 13) % 34 + 3, 3, 3);
    }
    /* road lane dashes */
    ctx.fillStyle = '#3a3d52';
    for (let r = 8; r <= 11; r++) {
      for (let x = 0; x < W; x += 40) ctx.fillRect(x + ((frame / 4) % 40), rowY(r) - 1, 18, 2);
    }

    /* home slots */
    SLOTS.forEach((sx, i) => {
      ctx.fillStyle = '#0a2b66';
      ctx.fillRect(sx - 34, rowY(0) + 2, 68, T - 4);
      ctx.fillStyle = '#2e8f3c';
      ctx.beginPath();
      ctx.arc(sx, rowY(0) + T / 2, 17, 0.3, Math.PI * 2 - 0.3);
      ctx.lineTo(sx, rowY(0) + T / 2);
      ctx.fill();
      if (homes && homes[i]) drawFrogShape(sx, rowY(0) + T / 2, false, false);
    });

    if (state !== 'title' && lanes) {
      /* lane items */
      for (const l of lanes) {
        const y = rowY(l.row) + T / 2;
        for (const x of laneItems(l)) {
          if (l.kind === 'log') {
            ctx.fillStyle = l.col;
            const lw = l.len * T - 6;
            ctx.beginPath();
            ctx.arc(x + 14, y, 14, Math.PI / 2, -Math.PI / 2);
            ctx.arc(x + lw - 14, y, 14, -Math.PI / 2, Math.PI / 2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = 'rgba(255,235,190,.25)';
            ctx.fillRect(x + 10, y - 10, l.len * T - 26, 5);
            ctx.strokeStyle = 'rgba(60,30,5,.5)';
            ctx.beginPath(); ctx.arc(x + 14, y, 6, 0, 7); ctx.stroke();
          } else if (l.kind === 'turtle') {
            const down = turtlesDown(l), warn = turtlesWarn(l);
            for (let i = 0; i < l.len; i++) {
              const tx = x + i * T + T / 2;
              if (down) {
                ctx.strokeStyle = 'rgba(160,220,255,.3)';
                ctx.beginPath(); ctx.arc(tx, y, 10 + (frame % 20) / 2, 0, 7); ctx.stroke();
                continue;
              }
              ctx.fillStyle = warn && frame % 14 < 7 ? '#1a5e38' : '#2e8f3c';
              ctx.beginPath(); ctx.arc(tx, y, 15, 0, 7); ctx.fill();
              ctx.fillStyle = '#215e2b';
              ctx.beginPath(); ctx.arc(tx, y, 9, 0, 7); ctx.fill();
              ctx.fillStyle = '#77c98a';
              ctx.beginPath(); ctx.arc(tx - l.d * 13, y, 4, 0, 7); ctx.fill();
            }
          } else {
            /* car / truck */
            const cw = l.len * T - 14, y0 = y - 13;
            ctx.fillStyle = l.col;
            ctx.beginPath();
            const rr = 6, rx = x + 4, ry = y0, rwq = cw, rh = 26;
            ctx.moveTo(rx + rr, ry);
            ctx.arcTo(rx + rwq, ry, rx + rwq, ry + rh, rr);
            ctx.arcTo(rx + rwq, ry + rh, rx, ry + rh, rr);
            ctx.arcTo(rx, ry + rh, rx, ry, rr);
            ctx.arcTo(rx, ry, rx + rwq, ry, rr);
            ctx.fill();
            ctx.fillStyle = 'rgba(10,15,35,.8)';
            if (l.kind === 'truck') ctx.fillRect(rx + (l.d > 0 ? rwq - 26 : 6), ry + 4, 20, 18);
            else ctx.fillRect(rx + rwq / 2 - 8, ry + 4, 16, 18);
            ctx.fillStyle = '#fff8c9';
            const hx = l.d > 0 ? rx + rwq - 3 : rx;
            ctx.fillRect(hx, ry + 3, 3, 5);
            ctx.fillRect(hx, ry + 18, 3, 5);
          }
        }
      }

      /* frog */
      if (dieT > 0) drawFrogShape(dieAt.x, rowY(dieAt.row) + T / 2, false, true);
      else if (state === 'play') drawFrogShape(frog.x, rowY(frog.row) + T / 2, hopT > 3, false);
    }

    /* HUD */
    ctx.fillStyle = '#03070a';
    ctx.fillRect(0, 0, W, OY - 2);
    txt('SCORE ' + (state === 'title' ? 0 : score), 10, 8, 9, '#fff', 'left');
    txt('LV ' + (state === 'title' ? 1 : level + 1), W / 2 + 60, 8, 9, '#7dfcff');
    for (let i = 0; i < (state === 'title' ? 3 : Math.max(0, lives)); i++) {
      ctx.fillStyle = '#3bf862';
      ctx.beginPath(); ctx.ellipse(W - 16 - i * 22, 16, 7, 8, 0, 0, 7); ctx.fill();
    }
    /* timer bar */
    if (state === 'play') {
      const w = 140 * (timer / 1800);
      ctx.fillStyle = timer < 400 && frame % 20 < 10 ? '#ff2d3e' : '#10e0a0';
      ctx.fillRect(180, 12, w, 8);
      ctx.strokeStyle = '#2a335f';
      ctx.strokeRect(180.5, 12.5, 140, 8);
    }

    if (state === 'title') {
      overlay();
      txt('HOPPER', W / 2, 170, 36, '#10e0a0');
      txt('TRAFFIC. RIVER. GLORY.', W / 2, 240, 10, '#8a93c4');
      txt('WASD OR ARROWS TO HOP', W / 2, 300, 10, '#8a93c4');
      txt('PRESS E TO START', W / 2, 370, 13, frame % 60 < 40 ? '#ffd319' : '#4a3d10');
    } else if (state === 'over') {
      overlay();
      txt('GAME OVER', W / 2, 210, 24, '#ff5050');
      txt('SCORE ' + score, W / 2, 262, 11, '#fff');
      txt('HI ' + hi.get(), W / 2, 286, 11, '#ffd319');
      txt('E TO RETRY', W / 2, 334, 9, frame % 60 < 40 ? '#7dfcff' : '#28407a');
    } else if (paused) {
      overlay();
      txt('PAUSED', W / 2, 260, 20, '#fff');
    }
  }
  function overlay() {
    ctx.fillStyle = 'rgba(3,7,10,.75)';
    ctx.fillRect(0, 0, W, cvs.height);
  }

  Arcade.run(step, draw);
})();
