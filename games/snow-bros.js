/* ============================================================
   SNOW BROS — fan-made tribute to the 1990 Toaplan classic.
   Snow enemies solid, kick the ball, chain the whole floor.
   ============================================================ */
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  const T = 32, COLS = 16, ROWS = 17, W = COLS * T, H = ROWS * T;
  const G = 0.5, JUMP = -10.9, RUN = 2.7, ROLLV = 6.5;
  const hi = Arcade.hi('snowbros');
  const S = Arcade.sfx;

  /* '#' solid · '=' one-way platform · 'E' enemy spawn · 'P' player spawn */
  const MAPS = [
    [
      '################',
      '#..............#',
      '#..............#',
      '#.E..........E.#',
      '#=====....=====#',
      '#..............#',
      '#......EE......#',
      '#...========...#',
      '#..............#',
      '#.E..........E.#',
      '#====......====#',
      '#..............#',
      '#......E.......#',
      '#...========...#',
      '#..............#',
      '#......P.......#',
      '################',
    ],
    [
      '################',
      '#..............#',
      '#.....E..E.....#',
      '#....======....#',
      '#..............#',
      '#.E..........E.#',
      '#===........===#',
      '#..............#',
      '#.....E..E.....#',
      '#...========...#',
      '#..............#',
      '#E............E#',
      '#=====....=====#',
      '#..............#',
      '#..........E...#',
      '#......P.......#',
      '################',
    ],
    [
      '################',
      '#..............#',
      '#.E....==....E.#',
      '#====......====#',
      '#..............#',
      '#......EE......#',
      '#....======....#',
      '#..............#',
      '#.E..........E.#',
      '#===..====..===#',
      '#..............#',
      '#....E....E....#',
      '#..====..====..#',
      '#..............#',
      '#E............E#',
      '#.......P......#',
      '################',
    ],
    [
      '################',
      '#E............E#',
      '#=====....=====#',
      '#..............#',
      '#....E....E....#',
      '#...==....==...#',
      '#..............#',
      '#.E....==....E.#',
      '#===........===#',
      '#......EE......#',
      '#....======....#',
      '#..............#',
      '#E............E#',
      '#==....==....==#',
      '#..............#',
      '#.......P......#',
      '################',
    ],
    [
      '################',
      '#..............#',
      '#.E.E......E.E.#',
      '#====......====#',
      '#......==......#',
      '#..............#',
      '#..E........E..#',
      '#..====..====..#',
      '#..............#',
      '#......EE......#',
      '#.....====.....#',
      '#..............#',
      '#.E..........E.#',
      '#===..====..===#',
      '#...E..........#',
      '#.......P......#',
      '################',
    ],
  ];

  let state = 'title';          // title | play | clear | dead | over
  let map = [], level = 0, score = 0, lives = 3;
  let player, spawn = { x: 240, y: 448 };
  let enemies = [], shots = [], pops = [], parts = [];
  let clearT = 0, deadT = 0, shake = 0, frame = 0, paused = false, overT = 0;
  let pushSnapshot = 0, pushKills = 0;

  /* decorative snowfall */
  const flakes = [];
  for (let i = 0; i < 42; i++) {
    flakes.push({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 1.8, v: 0.3 + Math.random() * 0.7, p: Math.random() * 9 });
  }

  const solid = (c, r) => c < 0 || c >= COLS || r < 0 || r >= ROWS || map[r][c] === '#';
  const plat = (c, r) => r >= 0 && r < ROWS && c >= 0 && c < COLS && map[r][c] === '=';
  const cx = (e) => e.x + e.w / 2;
  const overlap = (a, b, pad) =>
    a.x < b.x + b.w + (pad || 0) && a.x + a.w > b.x - (pad || 0) &&
    a.y < b.y + b.h + (pad || 0) && a.y + a.h > b.y - (pad || 0);

  function newEnemy(c, r, spd) {
    return {
      x: c * T + 5, y: (r + 1) * T - 24, w: 22, h: 24,
      vx: 0, vy: 0, dir: Math.random() < 0.5 ? -1 : 1, grounded: false,
      spd, state: 'walk', snow: 0, snowDecay: 0, stun: 0, angry: false,
      ballT: 0, rollDir: 1, rollT: 0, bounces: 0, chain: 0,
      turnCd: 0, thinkCd: 60 + Math.random() * 120, spin: 0,
    };
  }

  function loadLevel(i) {
    const raw = MAPS[i % MAPS.length];
    const spd = 0.72 + 0.11 * i;
    enemies = []; shots = []; pops = []; parts = [];
    map = raw.map((s) => s.replace(/[EP]/g, '.'));
    raw.forEach((row, r) => {
      for (let c = 0; c < COLS; c++) {
        if (row[c] === 'E') enemies.push(newEnemy(c, r, spd));
        if (row[c] === 'P') spawn = { x: c * T + 6, y: (r + 1) * T - 26 };
      }
    });
    resetPlayer(150);
    pushSnapshot = 0;
  }

  function resetPlayer(inv) {
    player = {
      x: spawn.x, y: spawn.y, w: 20, h: 26,
      vx: 0, vy: 0, dir: 1, grounded: false, inv: inv || 0,
      cd: 0, jumpHeld: false, walk: 0,
    };
  }

  function newGame() {
    score = 0; lives = 3; level = 0;
    loadLevel(0);
    state = 'play';
  }

  /* ---------- tile collisions ---------- */
  function collideX(e) {
    e.x += e.vx;
    let hitWall = false;
    const top = Math.floor(e.y / T), bot = Math.floor((e.y + e.h - 1) / T);
    if (e.vx > 0) {
      const c = Math.floor((e.x + e.w) / T);
      for (let r = top; r <= bot; r++) if (solid(c, r)) { e.x = c * T - e.w - 0.01; hitWall = true; break; }
    } else if (e.vx < 0) {
      const c = Math.floor(e.x / T);
      for (let r = top; r <= bot; r++) if (solid(c, r)) { e.x = (c + 1) * T + 0.01; hitWall = true; break; }
    }
    return hitWall;
  }
  function collideY(e) {
    const prevBottom = e.y + e.h;
    e.y += e.vy;
    e.grounded = false;
    const left = Math.floor(e.x / T), right = Math.floor((e.x + e.w - 1) / T);
    if (e.vy >= 0) {
      const r = Math.floor((e.y + e.h) / T);
      for (let c = left; c <= right; c++) {
        if (solid(c, r) || (plat(c, r) && prevBottom <= r * T + 0.5)) {
          e.y = r * T - e.h; e.vy = 0; e.grounded = true; break;
        }
      }
    } else {
      const r = Math.floor(e.y / T);
      for (let c = left; c <= right; c++) if (solid(c, r)) { e.y = (r + 1) * T + 0.01; e.vy = 0; break; }
    }
  }
  const ledgeAhead = (e) => {
    const c = Math.floor((e.dir > 0 ? e.x + e.w + 2 : e.x - 2) / T);
    const r = Math.floor((e.y + e.h + 2) / T);
    return !solid(c, r) && !plat(c, r);
  };

  /* ---------- scoring helpers ---------- */
  function pop(x, y, txt, col) { pops.push({ x, y, txt, col: col || '#ffd319', t: 44 }); }
  function addScore(n) { score += n; hi.set(score); }
  function burst(x, y, n, col) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 3;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, r: 2 + Math.random() * 3, t: 30, col });
    }
  }

  function toBall(e) {
    e.state = 'ball';
    const midx = cx(e), boty = e.y + e.h;
    e.w = 28; e.h = 28;
    e.x = midx - 14; e.y = boty - 28;
    e.ballT = 480;
    e.vx = 0;
    S.power();
  }

  function startRoll(e, dir, chain) {
    e.state = 'roll';
    e.rollDir = dir || 1;
    e.rollT = 360;
    e.bounces = 0;
    e.chain = chain || 0;
    S.score();
  }

  function rollKill(roll, victim) {
    roll.chain++;
    pushKills++;
    const val = [100, 200, 400, 800][Math.min(3, roll.chain - 1)];
    addScore(val);
    pop(cx(victim), victim.y, String(val));
    victim.state = 'dying';
    victim.vy = -8;
    victim.vx = (Math.random() < 0.5 ? -1 : 1) * 2.5;
    S.boom();
    shake = 6;
  }

  function shatter(e) {
    burst(cx(e), e.y + e.h / 2, 10, '#ffffff');
    rollKill(e, e);          // the enemy inside the ball goes with it
    e.state = 'dying';       // rollKill set dying; keep flying bits
    S.explode();
  }

  const aliveCount = () => enemies.filter((e) => e.state !== 'dying' && e.state !== 'gone').length;

  /* ---------- per-frame update ---------- */
  function step() {
    frame++;
    for (const f of flakes) {
      f.y += f.v; f.x += Math.sin((frame + f.p * 60) / 60) * 0.3;
      if (f.y > H) { f.y = -4; f.x = Math.random() * W; }
    }
    if (paused || state === 'title' || state === 'over') return;

    if (shake > 0) shake--;

    /* ----- player ----- */
    if (state === 'play' || state === 'clear') {
      const p = player;
      if (p.inv > 0) p.inv--;
      if (p.cd > 0) p.cd--;
      p.vx = 0;
      if (Arcade.down('ArrowLeft', 'KeyA')) { p.vx = -RUN; p.dir = -1; p.walk++; }
      else if (Arcade.down('ArrowRight', 'KeyD')) { p.vx = RUN; p.dir = 1; p.walk++; }
      const jumpKey = Arcade.down('KeyZ', 'ArrowUp', 'KeyW');
      if (jumpKey && !p.jumpHeld && p.grounded) { p.vy = JUMP; S.jump(); }
      p.jumpHeld = jumpKey;
      if (Arcade.down('KeyE', 'KeyX', 'Space') && p.cd <= 0 && state === 'play') {
        p.cd = 11;
        shots.push({ x: p.dir > 0 ? p.x + p.w : p.x - 10, y: p.y + 6, w: 10, h: 10, vx: 6.6 * p.dir, vy: 0, t: 0 });
        S.shoot();
      }
      p.vy = Math.min(p.vy + G, 12);
      collideX(p);
      collideY(p);
    }

    /* ----- shots ----- */
    for (const s of shots) {
      s.t++;
      if (s.t > 13) s.vy += 0.35;
      s.x += s.vx; s.y += s.vy;
      if (solid(Math.floor((s.x + 5) / T), Math.floor((s.y + 5) / T))) s.t = 99;
    }
    shots = shots.filter((s) => s.t < 32);

    /* ----- enemies ----- */
    for (const e of enemies) {
      if (e.state === 'gone') continue;

      if (e.state === 'dying') {
        e.vy += G; e.x += e.vx; e.y += e.vy; e.spin += 0.3;
        if (e.y > H + 60) e.state = 'gone';
        continue;
      }

      if (e.state === 'walk') {
        if (e.snow > 0 && --e.snowDecay <= 0) { e.snow--; e.snowDecay = 140; }
        if (e.stun > 0) { e.stun--; }
        else {
          if (e.turnCd > 0) e.turnCd--;
          if (--e.thinkCd <= 0) {
            e.thinkCd = 100 + Math.random() * 140;
            if (Math.random() < 0.7) e.dir = player.x > e.x ? 1 : -1;
          }
          if (e.grounded && e.turnCd <= 0 && ledgeAhead(e)) {
            e.turnCd = 30;                       /* decide once per ledge: turn or walk off */
            if (Math.random() < 0.45) e.dir *= -1;
          }
          if (e.grounded && player.y + player.h < e.y - 6 && Math.random() < 0.008) e.vy = JUMP * 0.97;
          e.vx = e.dir * e.spd * (1 - e.snow * 0.25) * (e.angry ? 1.65 : 1);
          if (collideX(e)) { e.dir *= -1; }
        }
        e.vy = Math.min(e.vy + G, 12);
        collideY(e);

        /* shots hitting this enemy */
        for (const s of shots) {
          if (s.t < 32 && overlap(s, e, 2)) {
            s.t = 99;
            e.snow++; e.stun = 22; e.snowDecay = 150;
            addScore(10);
            burst(s.x + 5, s.y + 5, 4, '#eaf6ff');
            S.hit();
            if (e.snow >= 3) toBall(e);
          }
        }

        /* touching the player hurts (only un-snowed enemies) */
        if (state === 'play' && e.snow === 0 && player.inv <= 0 && overlap(e, player, -3)) killPlayer();
      }

      else if (e.state === 'ball') {
        e.ballT--;
        e.vy = Math.min(e.vy + G, 12);
        collideY(e);
        if (e.ballT <= 0) {
          /* shakes free, angrier than before */
          e.state = 'walk';
          const midx = cx(e), boty = e.y + e.h;
          e.w = 22; e.h = 24; e.x = midx - 11; e.y = boty - 24;
          e.snow = 0; e.snowDecay = 0; e.angry = true; e.stun = 10;
          S.thud();
        } else if (state === 'play' && overlap(e, player, 2)) {
          /* player kicks the ball */
          if (pushSnapshot === 0) { pushSnapshot = aliveCount(); pushKills = 0; }
          const dir = cx(e) >= cx(player) ? 1 : -1;
          startRoll(e, dir, 0);
        }
      }

      else if (e.state === 'roll') {
        e.rollT--;
        e.vx = e.rollDir * ROLLV;
        if (collideX(e)) {
          e.rollDir *= -1; e.bounces++; e.vy = -4.2;
          S.bounce(); shake = Math.max(shake, 3);
        }
        e.vy = Math.min(e.vy + G, 12);
        collideY(e);
        e.spin += e.rollDir * 0.35;

        for (const o of enemies) {
          if (o === e || o.state === 'dying' || o.state === 'gone') continue;
          if (o.state === 'walk' && overlap(e, o)) rollKill(e, o);
          else if (o.state === 'ball' && overlap(e, o)) startRoll(o, e.rollDir, e.chain);
        }
        if (e.bounces >= 4 || e.rollT <= 0) shatter(e);
      }
    }
    enemies = enemies.filter((e) => e.state !== 'gone');

    /* PERFECT bonus: one push wiped the whole floor */
    if (pushSnapshot > 0 && !enemies.some((e) => e.state === 'roll')) {
      if (aliveCount() === 0 && pushKills >= pushSnapshot && pushSnapshot >= 3) {
        addScore(5000);
        pop(W / 2, H / 2 - 40, 'PERFECT! 5000', '#7dfcff');
        S.coin();
      }
      pushSnapshot = 0;
    }

    /* ----- particles & popups ----- */
    for (const q of parts) { q.vy += 0.25; q.x += q.vx; q.y += q.vy; q.t--; }
    parts = parts.filter((q) => q.t > 0);
    for (const q of pops) { q.y -= 0.8; q.t--; }
    pops = pops.filter((q) => q.t > 0);

    /* ----- state transitions ----- */
    if (state === 'play' && aliveCount() === 0 && enemies.length === 0) {
      state = 'clear'; clearT = 140;
      addScore(500);
      S.level();
    } else if (state === 'clear') {
      if (--clearT <= 0) { level++; loadLevel(level); state = 'play'; }
    } else if (state === 'dead') {
      player.vy += G; player.y += player.vy; player.spinT = (player.spinT || 0) + 0.25;
      if (--deadT <= 0) {
        if (lives < 0) { state = 'over'; overT = frame; hi.set(score); }
        else { resetPlayer(160); state = 'play'; }
      }
    }
  }

  function killPlayer() {
    lives--;
    state = 'dead';
    deadT = 80;
    player.vy = -9;
    S.die();
    shake = 8;
  }

  /* ---------- input: start / pause ---------- */
  addEventListener('keydown', (e) => {
    if (Arcade.startCode(e.code) &&
        (state === 'title' || (state === 'over' && frame - overT > 45))) newGame();
    if (e.code === 'KeyP' && (state === 'play' || state === 'clear')) paused = !paused;
  });

  /* ---------- drawing ---------- */
  function txt(str, x, y, size, col, align) {
    ctx.font = size + 'px "Press Start 2P", monospace';
    ctx.fillStyle = col;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(str, x, y);
  }

  function drawTiles() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = map[r][c];
        const x = c * T, y = r * T;
        if (ch === '#') {
          ctx.fillStyle = '#2d3c85';
          ctx.fillRect(x, y, T, T);
          ctx.fillStyle = '#5f77d9';
          ctx.fillRect(x, y, T, 4);
          ctx.fillStyle = '#1d2a63';
          ctx.fillRect(x, y + T - 4, T, 4);
          ctx.fillRect(x + T - 3, y, 3, T);
        } else if (ch === '=') {
          ctx.fillStyle = '#79c7f2';
          ctx.fillRect(x, y, T, 12);
          ctx.fillStyle = '#d9f2ff';
          ctx.fillRect(x, y, T, 3);
          ctx.fillStyle = '#3c76b8';
          ctx.fillRect(x, y + 9, T, 3);
        }
      }
    }
  }

  function drawPlayer(p) {
    if (p.inv > 0 && frame % 6 < 3 && state === 'play') return;
    const x = cx(p), y = p.y;
    ctx.save();
    if (state === 'dead') {
      ctx.translate(x, y + 13);
      ctx.rotate(player.spinT || 0);
      ctx.translate(-x, -(y + 13));
    }
    const moving = Math.abs(p.vx) > 0.1 && p.grounded;
    const step = moving ? Math.sin(p.walk * 0.5) * 3 : 0;
    /* feet */
    ctx.fillStyle = '#1e4fa8';
    ctx.beginPath(); ctx.ellipse(x - 5, y + 24 + Math.max(0, step), 4, 3, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 5, y + 24 + Math.max(0, -step), 4, 3, 0, 0, 7); ctx.fill();
    /* body & head */
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y + 17, 9.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y + 7, 7.5, 0, 7); ctx.fill();
    /* beanie */
    ctx.fillStyle = '#2de2e6';
    ctx.beginPath(); ctx.arc(x, y + 5, 7.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y - 3, 2.5, 0, 7); ctx.fill();
    /* scarf */
    ctx.fillStyle = '#2de2e6';
    ctx.fillRect(x - 7, y + 12, 14, 3);
    /* face */
    ctx.fillStyle = '#12143a';
    ctx.fillRect(x - 3 + p.dir * 2, y + 6, 2, 3);
    ctx.fillRect(x + 2 + p.dir * 2, y + 6, 2, 3);
    ctx.fillStyle = '#ff9db4';
    ctx.fillRect(x - 6 + p.dir * 2, y + 9, 2, 2);
    ctx.fillRect(x + 4 + p.dir * 2, y + 9, 2, 2);
    ctx.restore();
  }

  function drawEnemy(e) {
    const x = cx(e);
    if (e.state === 'ball' || e.state === 'roll') {
      const y = e.y + e.h / 2;
      const wob = e.state === 'ball' && e.ballT < 120 ? (frame % 4 < 2 ? 1.6 : -1.6) : 0;
      ctx.save();
      ctx.translate(x + wob, y);
      if (e.state === 'roll') ctx.rotate(e.spin);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.fill();
      ctx.fillStyle = '#cfe8fa';
      ctx.beginPath(); ctx.arc(3, 4, 9, 0, 7); ctx.fill();
      ctx.strokeStyle = '#9fc8e8';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 10, 0.4, 2.1); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 6, 3.5, 5.2); ctx.stroke();
      /* eyes peeking out */
      ctx.fillStyle = '#123';
      ctx.fillRect(-5, -4, 3, 4); ctx.fillRect(2, -4, 3, 4);
      ctx.restore();
      if (e.state === 'roll') {
        ctx.strokeStyle = 'rgba(255,255,255,.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - e.rollDir * 16, e.y + 6); ctx.lineTo(x - e.rollDir * 28, e.y + 6);
        ctx.moveTo(x - e.rollDir * 16, e.y + 18); ctx.lineTo(x - e.rollDir * 32, e.y + 18);
        ctx.stroke();
      }
      return;
    }
    const y = e.y;
    ctx.save();
    if (e.state === 'dying') {
      ctx.translate(x, y + 12); ctx.rotate(e.spin); ctx.translate(-x, -(y + 12));
    }
    const col = e.angry ? '#ff5050' : '#58e05a';
    const dark = e.angry ? '#b71c3c' : '#1f8f45';
    const moving = e.state === 'walk' && e.stun <= 0;
    const step = moving ? Math.sin(frame * 0.4 + e.x) * 2.5 : 0;
    /* feet */
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(x - 5, y + 22 + Math.max(0, step), 4.5, 3, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 5, y + 22 + Math.max(0, -step), 4.5, 3, 0, 0, 7); ctx.fill();
    /* body */
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(x, y + 12, 11, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - 11, y + 12, 22, 9);
    /* horns */
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(x - 8, y + 3); ctx.lineTo(x - 11, y - 4); ctx.lineTo(x - 4, y + 1); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 8, y + 3); ctx.lineTo(x + 11, y - 4); ctx.lineTo(x + 4, y + 1); ctx.fill();
    /* eyes */
    const look = player && player.x > e.x ? 1 : -1;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x - 4, y + 9, 3.4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 4, y + 9, 3.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#12143a';
    ctx.fillRect(x - 5 + look * 2, y + 8, 2, 3);
    ctx.fillRect(x + 3 + look * 2, y + 8, 2, 3);
    if (e.angry) {
      ctx.strokeStyle = '#601020'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 8, y + 3); ctx.lineTo(x - 2, y + 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 8, y + 3); ctx.lineTo(x + 2, y + 6); ctx.stroke();
    }
    /* snow build-up */
    if (e.snow >= 1) {
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.beginPath(); ctx.ellipse(x, y + 20, 12, 6, 0, 0, 7); ctx.fill();
    }
    if (e.snow >= 2) {
      ctx.fillStyle = 'rgba(240,250,255,.95)';
      ctx.beginPath(); ctx.ellipse(x, y + 15, 12.5, 9, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x - 8, y + 8, 4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 8, y + 8, 4, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  function draw() {
    /* background */
    const grd = ctx.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#0a1030');
    grd.addColorStop(1, '#1b2a55');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (const f of flakes) { ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); }

    if (state === 'title') {
      drawTitle();
      ctx.restore();
      return;
    }

    drawTiles();
    for (const s of shots) {
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.beginPath(); ctx.arc(s.x + 5, s.y + 5, 5, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(190,230,255,.7)';
      ctx.beginPath(); ctx.arc(s.x + 5 - s.vx, s.y + 5, 3, 0, 7); ctx.fill();
    }
    for (const e of enemies) drawEnemy(e);
    if (state !== 'over') drawPlayer(player);
    for (const q of parts) {
      ctx.globalAlpha = q.t / 30;
      ctx.fillStyle = q.col;
      ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    for (const q of pops) txt(q.txt, q.x, q.y, 10, q.col);

    /* HUD over the top wall */
    ctx.fillStyle = 'rgba(6,8,24,.55)';
    ctx.fillRect(0, 0, W, 30);
    txt('SCORE ' + score, 10, 9, 10, '#ffffff', 'left');
    txt('LV ' + (level + 1), W / 2, 9, 10, '#7dfcff');
    txt('⛄x' + Math.max(0, lives), W - 10, 9, 10, '#ffd319', 'right');

    if (state === 'clear') {
      txt('STAGE CLEAR!', W / 2, H / 2 - 30, 22, '#7dfcff');
      txt('GET READY...', W / 2, H / 2 + 8, 10, '#ffffff');
    }
    if (state === 'over') {
      ctx.fillStyle = 'rgba(4,6,20,.72)';
      ctx.fillRect(0, 0, W, H);
      txt('GAME OVER', W / 2, H / 2 - 60, 26, '#ff5050');
      txt('SCORE ' + score, W / 2, H / 2 - 10, 12, '#ffffff');
      txt('HI ' + hi.get(), W / 2, H / 2 + 16, 12, '#ffd319');
      txt('E TO RETRY', W / 2, H / 2 + 60, 10, frame % 60 < 40 ? '#7dfcff' : '#28407a');
    }
    if (paused) {
      ctx.fillStyle = 'rgba(4,6,20,.6)';
      ctx.fillRect(0, 0, W, H);
      txt('PAUSED', W / 2, H / 2 - 10, 20, '#ffffff');
    }
    ctx.restore();
  }

  function drawTitle() {
    txt('SNOW', W / 2, 96, 44, '#eaf6ff');
    txt('BROS', W / 2, 152, 44, '#2de2e6');
    txt('a fan-made tribute', W / 2, 216, 9, '#8a93c4');
    txt('to the 1990 arcade classic', W / 2, 236, 9, '#8a93c4');
    /* little scene */
    const y = 330;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(W / 2 - 90, y, 14, 0, 7); ctx.fill();
    ctx.fillStyle = '#cfe8fa';
    ctx.beginPath(); ctx.arc(W / 2 - 87, y + 4, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#123';
    ctx.fillRect(W / 2 - 95, y - 4, 3, 4); ctx.fillRect(W / 2 - 88, y - 4, 3, 4);
    txt('SNOW x3  =  BALL', W / 2 + 30, y - 6, 10, '#ffffff');
    txt('KICK BALL = STRIKE!', W / 2 + 30, y + 18, 10, '#7dfcff');
    txt('A D RUN   W JUMP   E SNOW', W / 2, 420, 10, '#8a93c4');
    txt('PRESS E TO START', W / 2, 470, 14, frame % 60 < 40 ? '#ffd319' : '#4a3d10');
  }

  Arcade.run(step, draw);
})();
