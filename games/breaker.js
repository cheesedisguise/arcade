/* ============================================================
   BREAKER — brick-smasher with capsules: wide, multiball,
   slow-mo and extra lives. Angle control on the paddle.
   ============================================================ */
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  const W = 480, H = 600;
  const hi = Arcade.hi('breaker');
  const S = Arcade.sfx;

  const ROWS = 7, COLS = 10, BW = 44, BH = 18, TOP = 78, GAP = 2;
  const ROWCOL = ['#ff2d78', '#ff8a00', '#ffd319', '#3bf862', '#2de2e6', '#4f7cff', '#b026ff'];

  let state = 'title', paused = false, frame = 0;
  let paddle, balls, bricks, caps, pops;
  let score, lives, level, baseSpd, wideT, overT = 0;

  function buildBricks() {
    bricks = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        bricks.push({
          x: 10 + c * (BW + GAP),
          y: TOP + r * (BH + GAP),
          hp: r < 2 ? 2 : 1,
          row: r,
        });
      }
    }
  }

  function serveBall() {
    balls = [{ x: paddle.x + paddle.w / 2, y: 540, vx: 0, vy: 0, stuck: true }];
  }

  function newGame() {
    score = 0; lives = 3; level = 0;
    baseSpd = 4.3; wideT = 0;
    paddle = { x: W / 2 - 44, w: 88 };
    buildBricks();
    caps = []; pops = [];
    serveBall();
    state = 'play';
    S.coin();
  }

  function addScore(n) { score += n; hi.set(score); }

  function launch() {
    for (const b of balls) {
      if (b.stuck) {
        b.stuck = false;
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.7;
        b.vx = Math.cos(a) * baseSpd;
        b.vy = Math.sin(a) * baseSpd;
        S.pop();
      }
    }
  }

  function dropCap(x, y) {
    const roll = Math.random();
    let type;
    if (roll < 0.40) type = 'W';
    else if (roll < 0.68) type = 'M';
    else if (roll < 0.92) type = 'S';
    else type = '+';
    caps.push({ x, y, type });
  }

  function applyCap(t) {
    addScore(50);
    if (t === 'W') { wideT = 720; S.power(); }
    else if (t === 'M') {
      const spawned = [];
      for (const b of balls) {
        if (balls.length + spawned.length >= 6) break;
        if (b.stuck) continue;
        const sp = Math.hypot(b.vx, b.vy) || baseSpd;
        const a = Math.atan2(b.vy, b.vx);
        spawned.push({ x: b.x, y: b.y, vx: Math.cos(a + 0.5) * sp, vy: Math.sin(a + 0.5) * sp, stuck: false });
        spawned.push({ x: b.x, y: b.y, vx: Math.cos(a - 0.5) * sp, vy: Math.sin(a - 0.5) * sp, stuck: false });
      }
      balls.push(...spawned.slice(0, Math.max(0, 6 - balls.length)));
      S.level();
    }
    else if (t === 'S') {
      for (const b of balls) {
        const sp = Math.hypot(b.vx, b.vy);
        if (sp > 3.2) { b.vx *= 3.2 / sp; b.vy *= 3.2 / sp; }
      }
      S.power();
    }
    else if (t === '+') { lives = Math.min(6, lives + 1); S.coin(); }
  }

  function step() {
    frame++;
    if (paused || state !== 'play') return;

    /* paddle */
    const pw = wideT > 0 ? 128 : 88;
    if (wideT > 0) wideT--;
    paddle.w = pw;
    if (Arcade.down('ArrowLeft', 'KeyA')) paddle.x -= 7;
    if (Arcade.down('ArrowRight', 'KeyD')) paddle.x += 7;
    paddle.x = Math.max(4, Math.min(W - 4 - paddle.w, paddle.x));

    /* balls */
    for (const b of balls) {
      if (b.stuck) { b.x = paddle.x + paddle.w / 2; b.y = 540; continue; }
      b.x += b.vx;
      b.y += b.vy;
      if (b.x < 10) { b.x = 10; b.vx = Math.abs(b.vx); S.bounce(); }
      if (b.x > W - 10) { b.x = W - 10; b.vx = -Math.abs(b.vx); S.bounce(); }
      if (b.y < 44) { b.y = 44; b.vy = Math.abs(b.vy); S.bounce(); }

      /* paddle */
      if (b.vy > 0 && b.y > 552 && b.y < 566 && b.x > paddle.x - 6 && b.x < paddle.x + paddle.w + 6) {
        const rel = Math.max(-1, Math.min(1, (b.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2)));
        const sp = Math.min(8.5, Math.hypot(b.vx, b.vy) + 0.12);
        const ang = -Math.PI / 2 + rel * 1.05;
        b.vx = Math.cos(ang) * sp;
        b.vy = Math.sin(ang) * sp;
        b.y = 552;
        S.bounce();
      }

      /* bricks */
      for (let i = bricks.length - 1; i >= 0; i--) {
        const k = bricks[i];
        const nx = Math.max(k.x, Math.min(b.x, k.x + BW));
        const ny = Math.max(k.y, Math.min(b.y, k.y + BH));
        const dx = b.x - nx, dy = b.y - ny;
        if (dx * dx + dy * dy > 36) continue;
        /* bounce off the shallower penetration axis */
        if (Math.abs(dx) > Math.abs(dy)) b.vx = dx > 0 ? Math.abs(b.vx) : -Math.abs(b.vx);
        else b.vy = dy > 0 ? Math.abs(b.vy) : -Math.abs(b.vy);
        k.hp--;
        if (k.hp <= 0) {
          addScore((ROWS - k.row) * 10);
          pops.push({ x: k.x + BW / 2, y: k.y, txt: String((ROWS - k.row) * 10), t: 30 });
          if (Math.random() < 0.13) dropCap(k.x + BW / 2, k.y + BH / 2);
          bricks.splice(i, 1);
          S.hit();
        } else {
          S.thud();
        }
        break;
      }
    }
    balls = balls.filter((b) => b.y < H + 12);
    if (!balls.length) {
      lives--;
      S.die();
      if (lives < 0) { state = 'over'; overT = frame; hi.set(score); return; }
      serveBall();
    }

    /* capsules */
    for (const c of caps) {
      c.y += 2.3;
      if (c.y > 548 && c.y < 574 && c.x > paddle.x - 8 && c.x < paddle.x + paddle.w + 8) {
        applyCap(c.type);
        c.dead = true;
      }
    }
    caps = caps.filter((c) => !c.dead && c.y < H + 14);

    for (const p of pops) { p.y -= 0.7; p.t--; }
    pops = pops.filter((p) => p.t > 0);

    /* level clear */
    if (!bricks.length) {
      level++;
      baseSpd = Math.min(7, 4.3 + level * 0.4);
      buildBricks();
      caps = [];
      serveBall();
      addScore(250);
      S.level();
    }
  }

  /* mouse / touch-drag control */
  cvs.addEventListener('pointermove', (e) => {
    if (!paddle) return;
    const r = cvs.getBoundingClientRect();
    const mx = ((e.clientX - r.left) / r.width) * W;
    paddle.x = Math.max(4, Math.min(W - 4 - paddle.w, mx - paddle.w / 2));
  });
  cvs.addEventListener('pointerdown', () => {
    if (state === 'title' || state === 'over') newGame();
    else launch();
  });
  addEventListener('keydown', (e) => {
    if (Arcade.startCode(e.code) &&
        (state === 'title' || (state === 'over' && frame - overT > 45))) { newGame(); return; }
    if (e.code === 'KeyP' && state === 'play') { paused = !paused; return; }
    if ((e.code === 'KeyE' || e.code === 'KeyX' || e.code === 'Space') && state === 'play' && !paused) launch();
  });

  /* ---------- draw ---------- */
  function txt(str, x, y, size, col, align) {
    ctx.font = size + 'px "Press Start 2P", monospace';
    ctx.fillStyle = col;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(str, x, y);
  }

  function draw() {
    ctx.fillStyle = '#070510';
    ctx.fillRect(0, 0, W, H);

    if (state === 'title') {
      txt('BREAKER', W / 2, 160, 36, '#ff8a00');
      txt('SMASH EVERY BRICK', W / 2, 230, 10, '#8a93c4');
      const caps2 = [['W', 'WIDE', '#3bf862'], ['M', 'MULTI', '#ffd319'], ['S', 'SLOW', '#2de2e6'], ['+', 'LIFE', '#ff2d78']];
      caps2.forEach(([t, name, col], i) => {
        const x = W / 2 - 150 + i * 80;
        ctx.fillStyle = col;
        ctx.fillRect(x, 300, 30, 16);
        txt(t, x + 15, 303, 10, '#000');
        txt(name, x + 15, 328, 7, col);
      });
      txt('PRESS E TO START', W / 2, 420, 13, frame % 60 < 40 ? '#ffd319' : '#4a3d10');
      return;
    }

    /* walls */
    ctx.fillStyle = '#1a1230';
    ctx.fillRect(0, 40, W, 4);

    /* bricks */
    for (const k of bricks) {
      const col = ROWCOL[k.row];
      ctx.fillStyle = col;
      ctx.globalAlpha = k.hp === 2 ? 1 : k.row < 2 ? 0.55 : 1;
      ctx.fillRect(k.x, k.y, BW, BH);
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,255,255,.3)';
      ctx.fillRect(k.x, k.y, BW, 3);
      ctx.fillStyle = 'rgba(0,0,0,.3)';
      ctx.fillRect(k.x, k.y + BH - 3, BW, 3);
    }

    /* paddle */
    ctx.fillStyle = '#ff8a00';
    ctx.fillRect(paddle.x, 556, paddle.w, 12);
    ctx.fillStyle = '#ffd9a8';
    ctx.fillRect(paddle.x, 556, paddle.w, 3);
    ctx.fillStyle = '#2de2e6';
    ctx.fillRect(paddle.x - 2, 556, 6, 12);
    ctx.fillRect(paddle.x + paddle.w - 4, 556, 6, 12);

    /* balls */
    for (const b of balls) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 6, 0, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.beginPath();
      ctx.arc(b.x - b.vx, b.y - b.vy, 4, 0, 7);
      ctx.fill();
    }

    /* capsules */
    for (const c of caps) {
      const col = { W: '#3bf862', M: '#ffd319', S: '#2de2e6', '+': '#ff2d78' }[c.type];
      ctx.fillStyle = col;
      ctx.fillRect(c.x - 15, c.y - 8, 30, 16);
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.fillRect(c.x - 15, c.y - 8, 30, 4);
      txt(c.type, c.x, c.y - 5, 10, '#000');
    }

    for (const p of pops) txt(p.txt, p.x, p.y, 8, '#ffd319');

    /* HUD */
    txt('SCORE ' + score, 10, 12, 10, '#fff', 'left');
    txt('LV ' + (level + 1), W / 2, 12, 10, '#7dfcff');
    txt('♥'.repeat(Math.max(0, lives)), W - 10, 12, 10, '#ff2d78', 'right');

    if (balls.some((b) => b.stuck)) txt('E TO LAUNCH', W / 2, 500, 9, frame % 60 < 40 ? '#ffd319' : '#4a3d10');

    if (state === 'over') {
      ctx.fillStyle = 'rgba(7,5,16,.78)';
      ctx.fillRect(0, 0, W, H);
      txt('GAME OVER', W / 2, 240, 24, '#ff5050');
      txt('SCORE ' + score, W / 2, 292, 11, '#fff');
      txt('HI ' + hi.get(), W / 2, 316, 11, '#ffd319');
      txt('E TO RETRY', W / 2, 364, 9, frame % 60 < 40 ? '#7dfcff' : '#28407a');
    }
    if (paused) {
      ctx.fillStyle = 'rgba(7,5,16,.6)';
      ctx.fillRect(0, 0, W, H);
      txt('PAUSED', W / 2, 280, 20, '#fff');
    }
  }

  Arcade.run(step, draw);
})();
