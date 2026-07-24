/* ============================================================
   MISSILES — six cities, one battery, a sky full of warheads.
   Detonate counter-blasts in their path.
   ============================================================ */
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  const W = 560, H = 560, GY = 520;
  const CITY_X = [70, 150, 230, 330, 410, 490];
  const BAT_X = 280;
  const hi = Arcade.hi('missiles');
  const S = Arcade.sfx;

  let state = 'title', paused = false, frame = 0, overT = 0;
  let cross, cities, ammo, wave, score;
  let enemies, counters, booms, pops, queue, spawnT, tallyT, tally;

  function newWave() {
    queue = 8 + wave * 3;
    spawnT = 30;
    ammo = 26;
    enemies = []; counters = []; booms = [];
  }

  function newGame() {
    score = 0; wave = 0; tallyT = 0;
    cities = [true, true, true, true, true, true];
    cross = { x: 280, y: 280 };
    pops = [];
    newWave();
    state = 'play';
    S.coin();
  }

  function addScore(n) { score += n; hi.set(score); }
  function pop(x, y, txt, col) { pops.push({ x, y, txt, col: col || '#ffd319', t: 46 }); }

  function spawnEnemy(x0, y0) {
    const targets = [];
    cities.forEach((alive, i) => { if (alive) targets.push(CITY_X[i]); });
    targets.push(BAT_X);
    const tx = targets[Math.floor(Math.random() * targets.length)];
    const x = x0 != null ? x0 : Math.random() * W;
    const y = y0 != null ? y0 : -6;
    const d = Math.hypot(tx - x, GY - y);
    const spd = 0.55 + wave * 0.09;
    enemies.push({ x0: x, y0: y, x, y, vx: ((tx - x) / d) * spd, vy: ((GY - y) / d) * spd, tx });
  }

  function boom(x, y, big) {
    booms.push({ x, y, r: 2, phase: 0, hold: big ? 16 : 9, max: big ? 52 : 44 });
  }

  function fire(tx, ty) {
    if (state !== 'play' || paused || tallyT > 0) return;
    if (ammo <= 0) { S.thud(); return; }
    ammo--;
    ty = Math.min(ty, GY - 40);
    counters.push({ x: BAT_X, y: GY - 26, tx, ty });
    S.laser();
  }

  function step() {
    frame++;
    if (paused || state === 'title' || state === 'over') return;

    /* keyboard crosshair */
    if (Arcade.down('ArrowLeft', 'KeyA')) cross.x -= 6;
    if (Arcade.down('ArrowRight', 'KeyD')) cross.x += 6;
    if (Arcade.down('ArrowUp', 'KeyW')) cross.y -= 6;
    if (Arcade.down('ArrowDown', 'KeyS')) cross.y += 6;
    cross.x = Math.max(10, Math.min(W - 10, cross.x));
    cross.y = Math.max(40, Math.min(GY - 45, cross.y));

    /* wave tally pause */
    if (tallyT > 0) {
      if (--tallyT === 0) {
        if (!cities.some(Boolean)) { state = 'over'; overT = frame; hi.set(score); return; }
        wave++;
        newWave();
      }
      return;
    }

    /* spawns */
    if (queue > 0 && --spawnT <= 0) {
      spawnT = Math.max(20, 55 - wave * 3);
      spawnEnemy();
      queue--;
    }
    /* mid-air splits */
    if (enemies.length < 14) {
      for (const e of [...enemies]) {
        if (e.y > 140 && e.y < 320 && Math.random() < 0.0025 + wave * 0.0004) {
          spawnEnemy(e.x, e.y);
        }
      }
    }

    /* enemy heads */
    for (const e of enemies) {
      e.x += e.vx;
      e.y += e.vy;
      if (e.y >= GY - 6) {
        e.dead = true;
        boom(e.x, GY - 8, true);
        S.explode();
        const ci = CITY_X.findIndex((cx) => Math.abs(cx - e.tx) < 2);
        if (ci >= 0 && cities[ci] && Math.abs(e.x - CITY_X[ci]) < 30) cities[ci] = false;
        else if (Math.abs(e.x - BAT_X) < 30 && ammo > 0) { ammo = 0; pop(BAT_X, GY - 60, 'AMMO OUT', '#ff5050'); }
      }
    }
    enemies = enemies.filter((e) => !e.dead);

    /* counter missiles */
    for (const c of counters) {
      const d = Math.hypot(c.tx - c.x, c.ty - c.y);
      if (d < 10) { c.dead = true; boom(c.tx, c.ty, false); S.boom(); continue; }
      c.x += ((c.tx - c.x) / d) * 9;
      c.y += ((c.ty - c.y) / d) * 9;
    }
    counters = counters.filter((c) => !c.dead);

    /* explosions grow, hold, shrink — and vaporize warheads */
    for (const b of booms) {
      if (b.phase === 0) { b.r += 2.6; if (b.r >= b.max) b.phase = 1; }
      else if (b.phase === 1) { if (--b.hold <= 0) b.phase = 2; }
      else { b.r -= 2.8; if (b.r <= 0) b.dead = true; }
      for (const e of enemies) {
        if (!e.dead && Math.hypot(e.x - b.x, e.y - b.y) < b.r) {
          e.dead = true;
          const val = 25 * Math.min(6, wave + 1);
          addScore(val);
          pop(e.x, e.y, String(val));
          boom(e.x, e.y, false);
          S.hit();
        }
      }
    }
    enemies = enemies.filter((e) => !e.dead);
    booms = booms.filter((b) => !b.dead);

    for (const p of pops) { p.y -= 0.6; p.t--; }
    pops = pops.filter((p) => p.t > 0);

    /* wave end */
    if (queue === 0 && !enemies.length && !counters.length && !booms.length) {
      tally = { ammo: ammo * 5, cities: cities.filter(Boolean).length * 100 };
      addScore(tally.ammo + tally.cities);
      tallyT = 150;
      if (cities.some(Boolean)) S.level();
    }
  }

  /* ---------- input ---------- */
  cvs.addEventListener('pointermove', (e) => {
    if (!cross) return;
    const r = cvs.getBoundingClientRect();
    cross.x = Math.max(10, Math.min(W - 10, ((e.clientX - r.left) / r.width) * W));
    cross.y = Math.max(40, Math.min(GY - 45, ((e.clientY - r.top) / r.height) * H));
  });
  cvs.addEventListener('pointerdown', (e) => {
    if (state === 'title' || (state === 'over' && frame - overT > 45)) { newGame(); return; }
    const r = cvs.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    cross.x = Math.max(10, Math.min(W - 10, x));
    cross.y = Math.max(40, Math.min(GY - 45, y));
    fire(cross.x, cross.y);
  });
  addEventListener('keydown', (e) => {
    if (Arcade.startCode(e.code) && (state === 'title' || (state === 'over' && frame - overT > 45))) {
      if (state !== 'play') { newGame(); return; }
    }
    if (e.code === 'KeyP' && state === 'play') { paused = !paused; return; }
    if ((e.code === 'KeyE' || e.code === 'KeyX' || e.code === 'Space') && state === 'play' && !paused) {
      fire(cross.x, cross.y);
    }
  });

  /* ---------- draw ---------- */
  function txt(str, x, y, size, col, align) {
    ctx.font = size + 'px "Press Start 2P", monospace';
    ctx.fillStyle = col;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(str, x, y);
  }

  function drawCity(x, alive) {
    if (!alive) {
      ctx.fillStyle = '#3a2430';
      ctx.fillRect(x - 20, GY - 8, 40, 8);
      ctx.fillStyle = '#241820';
      ctx.fillRect(x - 12, GY - 12, 8, 4);
      ctx.fillRect(x + 4, GY - 11, 6, 3);
      return;
    }
    ctx.fillStyle = '#2de2e6';
    ctx.fillRect(x - 20, GY - 10, 40, 10);
    ctx.fillRect(x - 16, GY - 18, 7, 8);
    ctx.fillRect(x - 6, GY - 24, 8, 14);
    ctx.fillRect(x + 6, GY - 15, 9, 5);
    ctx.fillStyle = '#0b6d70';
    ctx.fillRect(x - 4, GY - 21, 2, 2);
    ctx.fillRect(x, GY - 17, 2, 2);
  }

  function draw() {
    ctx.fillStyle = '#050308';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = i % 3 ? '#131022' : '#241d3f';
      ctx.fillRect((i * 109 + 31) % W, (i * 67 + 11) % (GY - 40), 2, 2);
    }

    if (state === 'title') {
      txt('MISSILES', W / 2, 140, 34, '#ff5050');
      txt('SIX CITIES. ONE BATTERY.', W / 2, 210, 9, '#8a93c4');
      txt('DETONATE BLASTS IN THEIR PATH', W / 2, 232, 9, '#8a93c4');
      txt('MOUSE AIM + CLICK', W / 2, 300, 10, '#8a93c4');
      txt('OR WASD + E', W / 2, 326, 10, '#8a93c4');
      txt('PRESS E TO START', W / 2, 420, 13, frame % 60 < 40 ? '#ffd319' : '#4a3d10');
      return;
    }

    /* incoming trails */
    for (const e of enemies) {
      ctx.strokeStyle = 'rgba(255,80,80,.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(e.x0, e.y0);
      ctx.lineTo(e.x, e.y);
      ctx.stroke();
      ctx.fillStyle = frame % 6 < 3 ? '#ffffff' : '#ffd319';
      ctx.fillRect(e.x - 2, e.y - 2, 4, 4);
    }
    /* counter trails */
    for (const c of counters) {
      ctx.strokeStyle = 'rgba(45,226,230,.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(BAT_X, GY - 26);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(c.x - 2, c.y - 2, 4, 4);
      /* target marker */
      ctx.strokeStyle = 'rgba(45,226,230,.6)';
      ctx.beginPath();
      ctx.moveTo(c.tx - 5, c.ty); ctx.lineTo(c.tx + 5, c.ty);
      ctx.moveTo(c.tx, c.ty - 5); ctx.lineTo(c.tx, c.ty + 5);
      ctx.stroke();
    }
    /* explosions */
    for (const b of booms) {
      const cols = ['#ffffff', '#ffd319', '#ff8a00', '#ff5050'];
      ctx.fillStyle = cols[(frame >> 2) % 4];
      ctx.beginPath();
      ctx.arc(b.x, b.y, Math.max(1, b.r), 0, 7);
      ctx.fill();
    }

    /* ground */
    ctx.fillStyle = '#1a103a';
    ctx.fillRect(0, GY, W, H - GY);
    ctx.fillStyle = '#38206b';
    ctx.fillRect(0, GY, W, 3);

    for (let i = 0; i < 6; i++) drawCity(CITY_X[i], cities[i]);

    /* battery */
    ctx.fillStyle = '#553a8f';
    ctx.beginPath();
    ctx.moveTo(BAT_X - 30, GY);
    ctx.lineTo(BAT_X, GY - 26);
    ctx.lineTo(BAT_X + 30, GY);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < Math.min(13, Math.ceil(ammo / 2)); i++) {
      ctx.fillStyle = '#ffd319';
      ctx.fillRect(BAT_X - 26 + i * 4.2, GY - 6 - (i % 2) * 4, 2.5, 5);
    }

    /* crosshair */
    ctx.strokeStyle = '#2de2e6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cross.x - 10, cross.y); ctx.lineTo(cross.x - 3, cross.y);
    ctx.moveTo(cross.x + 3, cross.y); ctx.lineTo(cross.x + 10, cross.y);
    ctx.moveTo(cross.x, cross.y - 10); ctx.lineTo(cross.x, cross.y - 3);
    ctx.moveTo(cross.x, cross.y + 3); ctx.lineTo(cross.x, cross.y + 10);
    ctx.stroke();

    for (const p of pops) txt(p.txt, p.x, p.y, 8, p.col);

    txt('SCORE ' + score, 10, 10, 9, '#fff', 'left');
    txt('WAVE ' + (wave + 1), W / 2, 10, 9, '#7dfcff');
    txt('AMMO ' + ammo, W - 10, 10, 9, ammo > 6 ? '#ffd319' : '#ff5050', 'right');

    if (tallyT > 0 && state === 'play') {
      ctx.fillStyle = 'rgba(5,3,8,.7)';
      ctx.fillRect(90, 200, W - 180, 130);
      txt('WAVE CLEAR', W / 2, 218, 14, '#52ffa8');
      txt('AMMO BONUS  ' + tally.ammo, W / 2, 254, 9, '#ffd319');
      txt('CITY BONUS  ' + tally.cities, W / 2, 278, 9, '#2de2e6');
    }

    if (state === 'over') {
      ctx.fillStyle = 'rgba(5,3,8,.8)';
      ctx.fillRect(0, 0, W, H);
      txt('THE END', W / 2, 210, 26, '#ff5050');
      txt('ALL CITIES LOST', W / 2, 262, 9, '#8a93c4');
      txt('SCORE ' + score, W / 2, 292, 11, '#fff');
      txt('HI ' + hi.get(), W / 2, 316, 11, '#ffd319');
      txt('E TO RETRY', W / 2, 364, 9, frame % 60 < 40 ? '#7dfcff' : '#28407a');
    }
    if (paused) {
      ctx.fillStyle = 'rgba(5,3,8,.6)';
      ctx.fillRect(0, 0, W, H);
      txt('PAUSED', W / 2, 260, 20, '#fff');
    }
  }

  Arcade.run(step, draw);
})();
