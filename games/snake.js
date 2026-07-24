/* ============================================================
   SNAKE — grid classic with speed-ups and timed bonus apples.
   ============================================================ */
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  const CELL = 20, GW = 24, GH = 24, OY = 40;
  const hi = Arcade.hi('snake');
  const S = Arcade.sfx;

  let snake, dir, nextDir, food, bonus, grow, eaten;
  let score, tickMax, tick, state = 'title', paused = false, frame = 0, flash = 0, overT = 0;

  function freeCell() {
    let c;
    do {
      c = { x: Math.floor(Math.random() * GW), y: Math.floor(Math.random() * GH) };
    } while (
      snake.some((s) => s.x === c.x && s.y === c.y) ||
      (food && food.x === c.x && food.y === c.y)
    );
    return c;
  }

  function newGame() {
    snake = [{ x: 11, y: 12 }, { x: 10, y: 12 }, { x: 9, y: 12 }];
    dir = { x: 1, y: 0 };
    nextDir = dir;
    grow = 0; eaten = 0; score = 0;
    tickMax = 8; tick = 0;
    bonus = null;
    food = freeCell();
    state = 'play';
    S.coin();
  }

  function step() {
    frame++;
    if (paused || state !== 'play') return;
    if (flash > 0) flash--;
    if (bonus && --bonus.t <= 0) bonus = null;
    if (++tick < tickMax) return;
    tick = 0;

    dir = nextDir;
    const h = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (h.x < 0 || h.y < 0 || h.x >= GW || h.y >= GH ||
        snake.some((s) => s.x === h.x && s.y === h.y)) {
      state = 'over';
      overT = frame;
      hi.set(score);
      S.die();
      return;
    }
    snake.unshift(h);

    if (h.x === food.x && h.y === food.y) {
      score += 10; hi.set(score);
      grow += 2;
      flash = 5;
      eaten++;
      S.eat();
      if (eaten % 5 === 0 && tickMax > 4) { tickMax--; S.level(); }
      if (eaten % 5 === 0) bonus = { ...freeCell(), t: 300 };
      food = freeCell();
    }
    if (bonus && h.x === bonus.x && h.y === bonus.y) {
      score += 50; hi.set(score);
      grow += 1;
      bonus = null;
      S.coin();
    }

    if (grow > 0) grow--;
    else snake.pop();
  }

  addEventListener('keydown', (e) => {
    const d = {
      ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 },
    }[e.code];
    if (d && state === 'play' && !(d.x === -dir.x && d.y === -dir.y)) nextDir = d;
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
    ctx.fillStyle = '#050a06';
    ctx.fillRect(0, 0, cvs.width, cvs.height);

    /* board */
    for (let r = 0; r < GH; r++) {
      for (let c = 0; c < GW; c++) {
        ctx.fillStyle = (r + c) % 2 ? '#07110a' : '#081408';
        ctx.fillRect(c * CELL, OY + r * CELL, CELL, CELL);
      }
    }
    ctx.strokeStyle = '#1c3a20';
    ctx.strokeRect(0.5, OY + 0.5, GW * CELL - 1, GH * CELL - 1);

    if (state !== 'title' && snake) {
      /* food */
      ctx.fillStyle = '#ff2d3e';
      ctx.beginPath();
      ctx.arc(food.x * CELL + 10, OY + food.y * CELL + 11, 7 + Math.sin(frame / 8), 0, 7);
      ctx.fill();
      ctx.fillStyle = '#3bf862';
      ctx.fillRect(food.x * CELL + 9, OY + food.y * CELL + 1, 3, 5);

      if (bonus) {
        const blink = bonus.t < 90 && frame % 12 < 6;
        if (!blink) {
          ctx.fillStyle = '#ffd319';
          ctx.beginPath();
          ctx.arc(bonus.x * CELL + 10, OY + bonus.y * CELL + 11, 8 + Math.sin(frame / 5), 0, 7);
          ctx.fill();
          txt('50', bonus.x * CELL + 10, OY + bonus.y * CELL + 5, 7, '#5a4a00');
        }
      }

      /* snake */
      snake.forEach((s, i) => {
        const t = i / snake.length;
        const g = Math.floor(230 - t * 130);
        ctx.fillStyle = i === 0 ? '#d9ff4d' : 'rgb(' + Math.floor(110 - t * 60) + ',' + g + ',60)';
        const pad = i === 0 ? 1 : 2;
        ctx.beginPath();
        const rx = s.x * CELL + pad, ry = OY + s.y * CELL + pad, rw = CELL - pad * 2, rr = 5;
        ctx.moveTo(rx + rr, ry);
        ctx.arcTo(rx + rw, ry, rx + rw, ry + rw, rr);
        ctx.arcTo(rx + rw, ry + rw, rx, ry + rw, rr);
        ctx.arcTo(rx, ry + rw, rx, ry, rr);
        ctx.arcTo(rx, ry, rx + rw, ry, rr);
        ctx.fill();
        if (i === 0) {
          ctx.fillStyle = '#0c1606';
          const ex = s.x * CELL + 10 + dir.x * 4, ey = OY + s.y * CELL + 10 + dir.y * 4;
          const px = dir.y !== 0 ? 5 : 0, py = dir.x !== 0 ? 5 : 0;
          ctx.fillRect(ex - px - 1.5, ey - py - 1.5, 3, 3);
          ctx.fillRect(ex + px - 1.5, ey + py - 1.5, 3, 3);
        }
      });
    }

    /* HUD */
    ctx.fillStyle = '#03070a';
    ctx.fillRect(0, 0, cvs.width, OY - 2);
    txt('SCORE ' + (state === 'title' ? 0 : score), 10, 14, 10, flash > 0 ? '#d9ff4d' : '#fff', 'left');
    txt('SPEED ' + (state === 'title' ? 1 : 9 - tickMax), cvs.width - 10, 14, 10, '#a3e635', 'right');

    if (state === 'title') {
      overlay();
      txt('SNAKE', cvs.width / 2, 180, 36, '#a3e635');
      txt('EAT · GROW · DON\'T BITE', cvs.width / 2, 250, 10, '#8a93c4');
      txt('PRESS E TO START', cvs.width / 2, 320, 13, frame % 60 < 40 ? '#ffd319' : '#4a3d10');
    } else if (state === 'over') {
      overlay();
      txt('GAME OVER', cvs.width / 2, 190, 24, '#ff5050');
      txt('SCORE ' + score, cvs.width / 2, 245, 11, '#fff');
      txt('HI ' + hi.get(), cvs.width / 2, 269, 11, '#ffd319');
      txt('LENGTH ' + snake.length, cvs.width / 2, 293, 11, '#a3e635');
      txt('E TO RETRY', cvs.width / 2, 340, 9, frame % 60 < 40 ? '#7dfcff' : '#28407a');
    } else if (paused) {
      overlay();
      txt('PAUSED', cvs.width / 2, 250, 20, '#fff');
    }
  }
  function overlay() {
    ctx.fillStyle = 'rgba(3,7,10,.75)';
    ctx.fillRect(0, 0, cvs.width, cvs.height);
  }

  Arcade.run(step, draw);
})();
