/* ============================================================
   PONG — you vs a cold-blooded tracking paddle. First to 7.
   ============================================================ */
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  const W = 560, H = 400, PH = 70, PW = 10;
  const hi = Arcade.hi('pong');   /* best rally */
  const S = Arcade.sfx;

  let state = 'title', paused = false, frame = 0, overT = 0;
  let py, ay, ball, ps, as, rally, serveT, serveDir, winner;

  function resetBall(dir) {
    ball = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
    serveT = 55;
    serveDir = dir;
  }

  function newGame() {
    py = H / 2 - PH / 2;
    ay = H / 2 - PH / 2;
    ps = 0; as = 0; rally = 0;
    winner = null;
    resetBall(Math.random() < 0.5 ? -1 : 1);
    state = 'play';
    S.coin();
  }

  function step() {
    frame++;
    if (paused || state !== 'play') return;

    /* player */
    if (Arcade.down('ArrowUp', 'KeyW')) py -= 6;
    if (Arcade.down('ArrowDown', 'KeyS')) py += 6;
    py = Math.max(6, Math.min(H - PH - 6, py));

    /* serve pause */
    if (serveT > 0) {
      if (--serveT === 0) {
        const a = (Math.random() * 0.6 - 0.3) * Math.PI;
        ball.vx = serveDir * 4.6 * Math.cos(a * 0.5);
        ball.vy = 3 * Math.sin(a);
        if (Math.abs(ball.vy) < 1) ball.vy = ball.vy < 0 ? -1 : 1;
      }
      return;
    }

    /* AI: tracks when the ball approaches, drifts home otherwise */
    const aiSpd = 3.4 + Math.min(2.4, rally * 0.14);
    const target = ball.vx > 0 ? ball.y - PH / 2 : H / 2 - PH / 2;
    const dy = target - ay;
    ay += Math.max(-aiSpd, Math.min(aiSpd, dy));
    ay = Math.max(6, Math.min(H - PH - 6, ay));

    ball.x += ball.vx;
    ball.y += ball.vy;
    if (ball.y < 8) { ball.y = 8; ball.vy = Math.abs(ball.vy); S.bounce(); }
    if (ball.y > H - 8) { ball.y = H - 8; ball.vy = -Math.abs(ball.vy); S.bounce(); }

    /* player paddle (left, x 24..34) */
    if (ball.vx < 0 && ball.x - 5 < 34 && ball.x - 5 > 22 && ball.y > py - 6 && ball.y < py + PH + 6) {
      const rel = Math.max(-1, Math.min(1, (ball.y - (py + PH / 2)) / (PH / 2)));
      const sp = Math.min(11, Math.hypot(ball.vx, ball.vy) + 0.4);
      const ang = rel * 0.95;
      ball.vx = Math.cos(ang) * sp;
      ball.vy = Math.sin(ang) * sp;
      ball.x = 34 + 5;
      rally++;
      hi.set(rally);
      S.pop();
    }
    /* AI paddle (right, x W-34..W-24) */
    if (ball.vx > 0 && ball.x + 5 > W - 34 && ball.x + 5 < W - 22 && ball.y > ay - 6 && ball.y < ay + PH + 6) {
      const rel = Math.max(-1, Math.min(1, (ball.y - (ay + PH / 2)) / (PH / 2)));
      const sp = Math.min(11, Math.hypot(ball.vx, ball.vy) + 0.4);
      ball.vy = rel * sp * 0.8;
      ball.vx = -Math.sqrt(Math.max(4, sp * sp - ball.vy * ball.vy));
      ball.x = W - 34 - 5;
      rally++;
      hi.set(rally);
      S.pop();
    }

    /* scoring */
    if (ball.x < -20) {
      as++;
      rally = 0;
      S.thud();
      if (as >= 7) { winner = 'ai'; state = 'over'; overT = frame; }
      else resetBall(1);
    } else if (ball.x > W + 20) {
      ps++;
      rally = 0;
      S.score();
      if (ps >= 7) { winner = 'you'; state = 'over'; overT = frame; }
      else resetBall(-1);
    }
  }

  cvs.addEventListener('pointermove', (e) => {
    if (py == null) return;
    const r = cvs.getBoundingClientRect();
    const my = ((e.clientY - r.top) / r.height) * H;
    py = Math.max(6, Math.min(H - PH - 6, my - PH / 2));
  });
  addEventListener('keydown', (e) => {
    if (Arcade.startCode(e.code) &&
        (state === 'title' || (state === 'over' && frame - overT > 45))) newGame();
    if (e.code === 'KeyP' && state === 'play') paused = !paused;
  });

  function txt(str, x, y, size, col, align) {
    ctx.font = size + 'px "Press Start 2P", monospace';
    ctx.fillStyle = col;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(str, x, y);
  }

  function draw() {
    ctx.fillStyle = '#06040a';
    ctx.fillRect(0, 0, W, H);

    /* net */
    ctx.fillStyle = '#232a52';
    for (let y = 10; y < H; y += 24) ctx.fillRect(W / 2 - 2, y, 4, 12);

    if (state === 'title') {
      txt('PONG', W / 2, 100, 40, '#ff2d78');
      txt('FIRST TO SEVEN', W / 2, 175, 10, '#8a93c4');
      txt('W S OR MOUSE', W / 2, 220, 10, '#8a93c4');
      txt('PRESS E TO START', W / 2, 290, 13, frame % 60 < 40 ? '#ffd319' : '#4a3d10');
      return;
    }

    /* scores */
    txt(String(ps), W / 2 - 70, 24, 34, '#e8ecff');
    txt(String(as), W / 2 + 70, 24, 34, '#e8ecff');
    txt('RALLY ' + rally, W / 2, 74, 8, '#5d6698');

    /* paddles */
    ctx.fillStyle = '#2de2e6';
    ctx.fillRect(24, py, PW, PH);
    ctx.fillStyle = '#ff2d78';
    ctx.fillRect(W - 34, ay, PW, PH);

    /* ball */
    if (serveT === 0 || frame % 10 < 6) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ball.x - 5, ball.y - 5, 10, 10);
    }

    if (state === 'over') {
      ctx.fillStyle = 'rgba(6,4,10,.75)';
      ctx.fillRect(0, 0, W, H);
      txt(winner === 'you' ? 'YOU WIN!' : 'MACHINE WINS', W / 2, 140, 22, winner === 'you' ? '#3bf862' : '#ff5050');
      txt(ps + ' - ' + as, W / 2, 195, 16, '#fff');
      txt('E TO REMATCH', W / 2, 250, 9, frame % 60 < 40 ? '#7dfcff' : '#28407a');
    }
    if (paused) {
      ctx.fillStyle = 'rgba(6,4,10,.6)';
      ctx.fillRect(0, 0, W, H);
      txt('PAUSED', W / 2, 180, 20, '#fff');
    }
  }

  Arcade.run(step, draw);
})();
