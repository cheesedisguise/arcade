/* ============================================================
   FLAPPY — one button, endless neon pipes.
   ============================================================ */
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  const W = 420, H = 560, GROUND = 500;
  const BX = 110, R = 11, PIPE_W = 64;
  const hi = Arcade.hi('flappy');
  const S = Arcade.sfx;

  let state = 'title', frame = 0, overT = 0;
  let bird, pipes, score, spawnT, wing;

  function newGame() {
    bird = { y: 240, vy: 0 };
    pipes = [];
    score = 0;
    spawnT = 40;
    wing = 0;
    state = 'play';
  }

  function flap() {
    if (state === 'over') { if (frame - overT <= 45) return; newGame(); }
    else if (state === 'title') newGame();
    else if (state === 'dead') return;
    bird.vy = -6.7;
    wing = 8;
    S.jump();
  }

  function die() {
    state = 'dead';
    bird.vy = Math.max(bird.vy, 2);
    S.thud();
    S.die();
    hi.set(score);
  }

  function step() {
    frame++;
    if (state === 'title') return;

    /* bird physics run in play + dead */
    bird.vy = Math.min(bird.vy + 0.38, 10);
    bird.y += bird.vy;
    if (wing > 0) wing--;

    if (state === 'dead') {
      if (bird.y > GROUND - R) { bird.y = GROUND - R; state = 'over'; overT = frame; }
      return;
    }
    if (state !== 'play') return;

    if (bird.y < R) { bird.y = R; bird.vy = 0; }
    if (bird.y > GROUND - R) { bird.y = GROUND - R; die(); return; }

    /* pipes */
    if (--spawnT <= 0) {
      spawnT = 85;
      const gap = Math.max(118, 160 - score * 1.2);
      const gy = 90 + Math.random() * (GROUND - 180 - gap);
      pipes.push({ x: W + 10, gy, gap, passed: false });
    }
    for (const p of pipes) {
      p.x -= 2.4;
      if (!p.passed && p.x + PIPE_W < BX - R) {
        p.passed = true;
        score++;
        hi.set(score);
        if (score % 10 === 0) S.coin(); else S.score();
      }
      /* collision */
      if (BX + R > p.x + 4 && BX - R < p.x + PIPE_W - 4) {
        if (bird.y - R < p.gy || bird.y + R > p.gy + p.gap) { die(); return; }
      }
    }
    pipes = pipes.filter((p) => p.x > -80);
  }

  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (['KeyE', 'KeyW', 'Space', 'ArrowUp', 'KeyX', 'KeyZ', 'Enter'].includes(e.code)) flap();
  });
  cvs.addEventListener('pointerdown', flap);

  /* ---------- draw ---------- */
  function txt(str, x, y, size, col, align) {
    ctx.font = size + 'px "Press Start 2P", monospace';
    ctx.fillStyle = col;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(str, x, y);
  }

  function drawBird(x, y, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill();
    /* wing */
    ctx.fillStyle = '#e6b800';
    ctx.beginPath();
    ctx.ellipse(-3, wing > 4 ? -2 : 3, 6, 4, wing > 4 ? -0.6 : 0.4, 0, 7);
    ctx.fill();
    /* eye */
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(4, -4, 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#12143a';
    ctx.beginPath(); ctx.arc(5.5, -4, 2, 0, 7); ctx.fill();
    /* beak */
    ctx.fillStyle = '#ff8a00';
    ctx.beginPath();
    ctx.moveTo(9, 0); ctx.lineTo(16, 2); ctx.lineTo(9, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function draw() {
    ctx.fillStyle = '#060814';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i % 3 ? '#11162e' : '#20294f';
      ctx.fillRect((i * 97 + 23) % W, (i * 61 + 7) % GROUND, 2, 2);
    }

    /* pipes */
    for (const p of pipes || []) {
      ctx.fillStyle = '#2a9d4a';
      ctx.fillRect(p.x, 0, PIPE_W, p.gy);
      ctx.fillRect(p.x, p.gy + p.gap, PIPE_W, GROUND - p.gy - p.gap);
      ctx.fillStyle = '#3bf862';
      ctx.fillRect(p.x, p.gy - 22, PIPE_W, 22);
      ctx.fillRect(p.x, p.gy + p.gap, PIPE_W, 22);
      ctx.fillStyle = 'rgba(255,255,255,.25)';
      ctx.fillRect(p.x + 5, 0, 6, p.gy - 22);
      ctx.fillRect(p.x + 5, p.gy + p.gap + 22, 6, GROUND - p.gy - p.gap - 22);
    }

    /* ground */
    ctx.fillStyle = '#1a133a';
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = '#2a1f5e';
    const sc = (frame * 2.4) % 24;
    for (let x = -24; x < W; x += 24) ctx.fillRect(x - sc, GROUND, 12, 5);

    if (state === 'title') {
      drawBird(W / 2, 230 + Math.sin(frame / 18) * 8, 0);
      txt('FLAPPY', W / 2, 120, 34, '#ffe14d');
      txt('E OR CLICK TO FLAP', W / 2, 300, 10, '#8a93c4');
      txt('FLAP TO START', W / 2, 360, 12, frame % 60 < 40 ? '#ffd319' : '#4a3d10');
      return;
    }

    const rot = Math.max(-0.5, Math.min(1.25, bird.vy * 0.09));
    drawBird(BX, bird.y, rot);

    txt(String(score), W / 2, 40, 30, '#ffffff');

    if (state === 'over') {
      ctx.fillStyle = 'rgba(6,8,20,.75)';
      ctx.fillRect(50, 170, W - 100, 210);
      ctx.strokeStyle = '#ffe14d';
      ctx.strokeRect(50.5, 170.5, W - 101, 210);
      txt('GAME OVER', W / 2, 192, 16, '#ff5050');
      txt('SCORE ' + score, W / 2, 236, 11, '#fff');
      txt('BEST ' + hi.get(), W / 2, 262, 11, '#ffd319');
      const rank = score >= 50 ? 'LEGEND!' : score >= 25 ? 'GREAT!' : score >= 10 ? 'NICE!' : 'KEEP FLAPPING';
      txt(rank, W / 2, 296, 10, '#7dfcff');
      txt('FLAP TO RETRY', W / 2, 336, 9, frame % 60 < 40 ? '#7dfcff' : '#28407a');
    }
  }

  Arcade.run(step, draw);
})();
