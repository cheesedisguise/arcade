/* ============================================================
   CENTIPEDE — winding worm, mushroom field, one nasty spider.
   Every segment you pop becomes another mushroom.
   ============================================================ */
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  const W = 480, H = 600, CELL = 20, COLS = 24;
  const ZONE = 480;                       /* player zone starts here */
  const hi = Arcade.hi('centipede');
  const S = Arcade.sfx;

  let state = 'title', paused = false, frame = 0, overT = 0;
  let player, segs, shrooms, bullet, spider, spiderT;
  let score, lives, wave, spd, pops;

  const key = (c, r) => r * COLS + c;
  const cellOf = (x, y) => ({ c: Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL))), r: Math.max(0, Math.min(29, Math.floor(y / CELL))) });

  function seedShrooms() {
    shrooms = new Map();
    let n = 0;
    while (n < 42) {
      const c = Math.floor(Math.random() * COLS);
      const r = 1 + Math.floor(Math.random() * 21);
      if (!shrooms.has(key(c, r))) { shrooms.set(key(c, r), 3); n++; }
    }
  }

  function spawnWave() {
    segs = [];
    for (let i = 0; i < 12; i++) {
      segs.push({ x: 250 - i * 20, y: 10, dir: 1, dropRem: 0, vert: 1 });
    }
    spd = Math.min(3.4, 2 + wave * 0.16);
  }

  function newGame() {
    score = 0; lives = 3; wave = 0;
    player = { x: 240, y: 560, inv: 0, cd: 0 };
    seedShrooms();
    spawnWave();
    bullet = null; spider = null; spiderT = 420;
    pops = [];
    state = 'play';
    S.coin();
  }

  function addScore(n) { score += n; hi.set(score); }
  function pop(x, y, txt) { pops.push({ x, y, txt, t: 40 }); }

  function isHead(s) {
    return !segs.some((o) => o !== s &&
      Math.abs(o.y - s.y) < 12 &&
      (o.x - s.x) * s.dir > 0 && (o.x - s.x) * s.dir < 26);
  }

  function killPlayer() {
    lives--;
    S.die();
    if (lives < 0) { state = 'over'; overT = frame; hi.set(score); return; }
    player.x = 240; player.y = 560; player.inv = 110;
  }

  function step() {
    frame++;
    if (paused || state !== 'play') return;

    /* ----- player ----- */
    if (player.inv > 0) player.inv--;
    if (player.cd > 0) player.cd--;
    if (Arcade.down('ArrowLeft', 'KeyA')) player.x -= 3;
    if (Arcade.down('ArrowRight', 'KeyD')) player.x += 3;
    if (Arcade.down('ArrowUp', 'KeyW')) player.y -= 3;
    if (Arcade.down('ArrowDown', 'KeyS')) player.y += 3;
    player.x = Math.max(10, Math.min(W - 10, player.x));
    player.y = Math.max(ZONE + 8, Math.min(H - 12, player.y));
    if (Arcade.down('KeyE', 'KeyX', 'Space') && !bullet && player.cd <= 0) {
      bullet = { x: player.x, y: player.y - 10 };
      player.cd = 5;
      S.shoot();
    }

    /* ----- bullet ----- */
    if (bullet) {
      bullet.y -= 11;
      if (bullet.y < -8) bullet = null;
      else {
        const { c, r } = cellOf(bullet.x, bullet.y);
        const k = key(c, r);
        if (shrooms.has(k)) {
          const hp = shrooms.get(k) - 1;
          if (hp <= 0) { shrooms.delete(k); addScore(5); } else shrooms.set(k, hp);
          bullet = null;
          S.thud();
        }
      }
    }
    if (bullet) {
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        if (Math.abs(s.x - bullet.x) < 11 && Math.abs(s.y - bullet.y) < 11) {
          const head = isHead(s);
          const val = head ? 100 : 10;
          addScore(val);
          pop(s.x, s.y, String(val));
          const { c, r } = cellOf(s.x, s.y);
          shrooms.set(key(c, r), 3);
          segs.splice(i, 1);
          bullet = null;
          S.hit();
          break;
        }
      }
    }
    if (bullet && spider && Math.abs(spider.x - bullet.x) < 15 && Math.abs(spider.y - bullet.y) < 14) {
      addScore(300);
      pop(spider.x, spider.y, '300');
      spider = null;
      bullet = null;
      S.boom();
    }

    /* ----- centipede ----- */
    for (const s of segs) {
      if (s.dropRem > 0) {
        s.y += s.vert * 2.5;
        s.dropRem -= 2.5;
        if (s.dropRem <= 0) {
          s.y = Math.round((s.y - 10) / CELL) * CELL + 10;
          if (s.y >= H - 15) s.vert = -1;
          else if (s.vert === -1 && s.y <= ZONE + 10) s.vert = 1;
        }
        continue;
      }
      const nx = s.x + s.dir * spd;
      const edge = nx + s.dir * 8;
      let blocked = edge < 2 || edge > W - 2;
      if (!blocked) {
        const { c, r } = cellOf(edge, s.y);
        blocked = shrooms.has(key(c, r));
      }
      if (blocked) {
        s.dir *= -1;
        s.dropRem = CELL;
      } else {
        s.x = nx;
      }
      /* reaches the player */
      if (player.inv <= 0 && Math.abs(s.x - player.x) < 15 && Math.abs(s.y - player.y) < 15) {
        killPlayer();
        return;
      }
    }

    /* ----- spider ----- */
    if (!spider && --spiderT <= 0) {
      const side = Math.random() < 0.5 ? -1 : 1;
      spider = {
        x: side < 0 ? W + 14 : -14,
        vx: side * (1.5 + wave * 0.1),
        y: 500, ty: 500, ret: 0,
      };
      spiderT = 480 + Math.random() * 300;
    }
    if (spider) {
      spider.x += spider.vx;
      if (--spider.ret <= 0) { spider.ty = 400 + Math.random() * 180; spider.ret = 26; }
      spider.y += Math.max(-2.4, Math.min(2.4, spider.ty - spider.y));
      const { c, r } = cellOf(spider.x, spider.y);
      shrooms.delete(key(c, r));                     /* spiders snack on mushrooms */
      if (player.inv <= 0 && Math.abs(spider.x - player.x) < 15 && Math.abs(spider.y - player.y) < 14) {
        spider = null;
        killPlayer();
        return;
      }
      if (spider && (spider.x < -20 || spider.x > W + 20)) spider = null;
    }

    for (const p of pops) { p.y -= 0.7; p.t--; }
    pops = pops.filter((p) => p.t > 0);

    /* ----- wave clear ----- */
    if (!segs.length) {
      wave++;
      addScore(200);
      spawnWave();
      S.level();
    }
  }

  addEventListener('keydown', (e) => {
    if (Arcade.startCode(e.code) &&
        (state === 'title' || (state === 'over' && frame - overT > 45))) newGame();
    if (e.code === 'KeyP' && state === 'play') paused = !paused;
  });

  /* ---------- draw ---------- */
  function txt(str, x, y, size, col, align) {
    ctx.font = size + 'px "Press Start 2P", monospace';
    ctx.fillStyle = col;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(str, x, y);
  }

  function drawShroom(c, r, hp) {
    const x = c * CELL + 10, y = r * CELL + 10;
    const rad = 5 + hp * 1.4;
    ctx.fillStyle = '#7a4dff';
    ctx.fillRect(x - 2.5, y, 5, 7);
    ctx.fillStyle = hp === 3 ? '#52ffa8' : hp === 2 ? '#3cc57e' : '#2a8f5a';
    ctx.beginPath();
    ctx.arc(x, y, rad, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.fillRect(x - rad + 2, y - 4, 2.5, 2.5);
  }

  function drawSeg(s, head) {
    ctx.fillStyle = head ? '#a7ff5e' : '#52ffa8';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 9, 0, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,60,30,.45)';
    ctx.beginPath();
    ctx.arc(s.x - s.dir * 3, s.y + 2, 5.5, 0, 7);
    ctx.fill();
    /* legs */
    ctx.strokeStyle = '#2a8f5a';
    ctx.lineWidth = 2;
    const w = Math.sin(frame * 0.5 + s.x * 0.3) * 3;
    ctx.beginPath();
    ctx.moveTo(s.x - 4, s.y + 8); ctx.lineTo(s.x - 6, s.y + 12 + w);
    ctx.moveTo(s.x + 4, s.y + 8); ctx.lineTo(s.x + 6, s.y + 12 - w);
    ctx.stroke();
    if (head) {
      ctx.fillStyle = '#12143a';
      ctx.fillRect(s.x + s.dir * 3 - 1.5, s.y - 4, 3, 3);
      ctx.fillRect(s.x + s.dir * 6 - 1.5, s.y - 1, 3, 3);
    }
  }

  function draw() {
    ctx.fillStyle = '#040a06';
    ctx.fillRect(0, 0, W, H);
    /* player zone tint */
    ctx.fillStyle = 'rgba(82,255,168,.04)';
    ctx.fillRect(0, ZONE, W, H - ZONE);

    if (state === 'title') {
      txt('CENTIPEDE', W / 2, 150, 30, '#52ffa8');
      txt('POP THE WORM SEGMENT', W / 2, 215, 9, '#8a93c4');
      txt('BY SEGMENT BY SEGMENT', W / 2, 237, 9, '#8a93c4');
      for (let i = 0; i < 8; i++) drawSeg({ x: W / 2 - 84 + i * 24, y: 310, dir: 1 }, i === 7);
      txt('WASD MOVE · E FIRE', W / 2, 380, 10, '#8a93c4');
      txt('PRESS E TO START', W / 2, 450, 13, frame % 60 < 40 ? '#ffd319' : '#4a3d10');
      return;
    }

    for (const [k, hp] of shrooms) drawShroom(k % COLS, Math.floor(k / COLS), hp);

    if (bullet) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bullet.x - 1.5, bullet.y - 6, 3, 10);
    }

    for (const s of segs) drawSeg(s, isHead(s));

    if (spider) {
      ctx.fillStyle = '#b026ff';
      ctx.beginPath();
      ctx.ellipse(spider.x, spider.y, 11, 8, 0, 0, 7);
      ctx.fill();
      ctx.strokeStyle = '#7a1ab3';
      ctx.lineWidth = 2;
      const lw = Math.sin(frame * 0.6) * 3;
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(spider.x + sgn * 8, spider.y - 3); ctx.lineTo(spider.x + sgn * 16, spider.y - 9 + lw);
        ctx.moveTo(spider.x + sgn * 9, spider.y);     ctx.lineTo(spider.x + sgn * 17, spider.y + lw);
        ctx.moveTo(spider.x + sgn * 8, spider.y + 3); ctx.lineTo(spider.x + sgn * 15, spider.y + 9 - lw);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd319';
      ctx.fillRect(spider.x - 4, spider.y - 3, 2.5, 2.5);
      ctx.fillRect(spider.x + 1.5, spider.y - 3, 2.5, 2.5);
    }

    /* player */
    if (!(player.inv > 0 && frame % 6 < 3)) {
      ctx.fillStyle = '#2de2e6';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - 10);
      ctx.lineTo(player.x + 8, player.y + 8);
      ctx.lineTo(player.x - 8, player.y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f7f82';
      ctx.fillRect(player.x - 8, player.y + 6, 16, 4);
    }

    for (const p of pops) txt(p.txt, p.x, p.y, 8, '#ffd319');

    txt('SCORE ' + score, 8, 6, 9, '#fff', 'left');
    txt('WAVE ' + (wave + 1), W / 2, 6, 9, '#7dfcff');
    txt('♥'.repeat(Math.max(0, lives)), W - 8, 6, 9, '#ff2d78', 'right');

    if (state === 'over') {
      ctx.fillStyle = 'rgba(4,10,6,.78)';
      ctx.fillRect(0, 0, W, H);
      txt('GAME OVER', W / 2, 230, 24, '#ff5050');
      txt('SCORE ' + score, W / 2, 284, 11, '#fff');
      txt('HI ' + hi.get(), W / 2, 308, 11, '#ffd319');
      txt('E TO RETRY', W / 2, 356, 9, frame % 60 < 40 ? '#7dfcff' : '#28407a');
    }
    if (paused) {
      ctx.fillStyle = 'rgba(4,10,6,.6)';
      ctx.fillRect(0, 0, W, H);
      txt('PAUSED', W / 2, 280, 20, '#fff');
    }
  }

  Arcade.run(step, draw);
})();
