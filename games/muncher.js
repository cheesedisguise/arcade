/* ============================================================
   MUNCHER — a maze-chase tribute. Original maze, four ghost
   personalities (chaser / ambusher / flanker / dawdler).
   ============================================================ */
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  const T = 24, GW = 19, GH = 21;
  const W = GW * T, BOARD_Y = 26;
  const hi = Arcade.hi('muncher');
  const S = Arcade.sfx;

  /* '#' wall · '.' pellet path · 'o' power pellet · 'T' tunnel mouth
     '=' ghost door · 'G' ghost house · 'P' player spawn            */
  const RAW = [
    '###################',
    '#........#........#',
    '#o##.###.#.###.##o#',
    '#.................#',
    '#.##.#.#####.#.##.#',
    '#....#...#...#....#',
    '####.###.#.###.####',
    '####.#.......#.####',
    '####.#.##=##.#.####',
    'T....#.#GGG#.#....T',
    '####.#.#####.#.####',
    '####.#.......#.####',
    '####.#.#####.#.####',
    '#........#........#',
    '#.##.###.#.###.##.#',
    '#o.#.....P.....#.o#',
    '##.#.#.#####.#.#.##',
    '#....#...#...#....#',
    '#.######.#.######.#',
    '#.................#',
    '###################',
  ];
  const DIRS = [{ x: 0, y: -1 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 0 }];
  const at = (c, r) => (r >= 0 && r < GH && c >= 0 && c < GW ? RAW[r][c] : '#');
  const cxOf = (c) => c * T + T / 2;
  const cyOf = (r) => r * T + T / 2;

  function walkable(c, r, ghost, eyes) {
    const ch = at(c, r);
    if (ch === '#') return false;
    if (ch === '=') return !!eyes || !!ghost;      /* door: ghosts only */
    if (ch === 'G') return !!ghost || !!eyes;
    return true;
  }

  let pel = [], dots = 0, totalDots = 0;
  function buildPellets() {
    pel = RAW.map((row) => row.split('').map(() => 0));
    dots = 0;
    for (let r = 0; r < GH; r++) {
      for (let c = 0; c < GW; c++) {
        const ch = RAW[r][c];
        if (ch === '.' || ch === 'P') { pel[r][c] = 1; dots++; }
        if (ch === 'o') { pel[r][c] = 2; dots++; }
      }
    }
    totalDots = dots;
  }

  /* BFS next-direction (used by eaten ghost eyes heading home) */
  function bfsDir(fc, fr, tc, tr) {
    if (fc === tc && fr === tr) return null;
    const prev = new Map();
    const key = (c, r) => c + r * GW;
    const q = [[fc, fr]];
    prev.set(key(fc, fr), null);
    while (q.length) {
      const [c, r] = q.shift();
      if (c === tc && r === tr) {
        let k = key(c, r), path = [];
        while (prev.get(k) !== null) { path.push(k); k = prev.get(k); }
        const first = path[path.length - 1];
        return { x: (first % GW) - fc, y: Math.floor(first / GW) - fr };
      }
      for (const d of DIRS) {
        const nc = c + d.x, nr = r + d.y;
        if (walkable(nc, nr, true, true) && !prev.has(key(nc, nr))) {
          prev.set(key(nc, nr), key(c, r));
          q.push([nc, nr]);
        }
      }
    }
    return null;
  }

  /* ---------- entities ---------- */
  const GHOSTS = [
    { name: 'RUSTY', col: '#fd3b3b', home: { c: 9, r: 7 },  corner: { c: 17, r: 1 },  release: 0 },
    { name: 'ROSY',  col: '#ffb8ff', home: { c: 8, r: 9 },  corner: { c: 1, r: 1 },   release: 140 },
    { name: 'MISTY', col: '#33ffff', home: { c: 9, r: 9 },  corner: { c: 17, r: 19 }, release: 420 },
    { name: 'POKEY', col: '#ffb852', home: { c: 10, r: 9 }, corner: { c: 1, r: 19 },  release: 700 },
  ];

  let state = 'title';  // title | ready | play | dying | flash | over
  let pac, ghosts, score, lives, level, frame = 0, paused = false;
  let modeT, chase, frightT, eatChain, readyT, dieT, flashT, extraGiven;
  let fruit = null, fruitPop = null, overT = 0;

  function resetActors() {
    pac = { x: cxOf(9), y: cyOf(15), dir: { x: 0, y: 0 }, want: { x: -1, y: 0 }, spd: Math.min(2.4, 2 + level * 0.05), mouth: 0 };
    ghosts = GHOSTS.map((g, i) => ({
      ...g,
      x: cxOf(g.home.c), y: cyOf(g.home.r),
      dir: i === 0 ? { x: -1, y: 0 } : { x: 0, y: -1 },
      st: i === 0 ? 'free' : 'house',
      relT: Math.max(0, g.release - level * 60),
      fright: false, rev: false, bob: Math.random() * 6,
    }));
    modeT = 420; chase = false; frightT = 0; eatChain = 0;
  }

  function newGame() {
    score = 0; lives = 3; level = 0; extraGiven = false;
    buildPellets();
    fruit = null; fruitPop = null;
    resetActors();
    state = 'ready'; readyT = 90;
    S.coin();
  }

  function addScore(n) {
    score += n; hi.set(score);
    if (!extraGiven && score >= 10000) { extraGiven = true; lives++; S.level(); }
  }

  /* ---------- movement helpers ---------- */
  const nearCenter = (e) => {
    const tc = Math.floor(e.x / T), tr = Math.floor(e.y / T);
    return Math.abs(e.x - cxOf(tc)) <= e.spd / 2 + 0.01 && Math.abs(e.y - cyOf(tr)) <= e.spd / 2 + 0.01;
  };
  const snap = (e) => {
    e.x = cxOf(Math.floor(e.x / T));
    e.y = cyOf(Math.floor(e.y / T));
  };
  const tileOf = (e) => ({ c: Math.floor(e.x / T), r: Math.floor(e.y / T) });
  function wrap(e) {
    if (e.x < -T / 2) e.x = W + T / 2;
    else if (e.x > W + T / 2) e.x = -T / 2;
  }

  /* ---------- ghost brain ---------- */
  function ghostTarget(g, i) {
    if (!chase) return g.corner;
    const pt = tileOf(pac);
    if (i === 0) return pt;                                        /* chaser */
    if (i === 1) return { c: pt.c + pac.dir.x * 4, r: pt.r + pac.dir.y * 4 };  /* ambusher */
    if (i === 2) {                                                 /* flanker */
      const b = tileOf(ghosts[0]);
      const ax = pt.c + pac.dir.x * 2, ay = pt.r + pac.dir.y * 2;
      return { c: ax * 2 - b.c, r: ay * 2 - b.r };
    }
    const d2 = (pt.c - tileOf(g).c) ** 2 + (pt.r - tileOf(g).r) ** 2;   /* dawdler */
    return d2 > 64 ? pt : g.corner;
  }

  function ghostSpeed(g) {
    const t = tileOf(g);
    if (g.st === 'eyes') return 4;
    let s = Math.min(2.3, 1.82 + level * 0.06);
    if (g.fright) s = 1.15;
    if (t.r === 9 && (t.c < 3 || t.c > 15)) s *= 0.6;   /* tunnel crawl */
    return s;
  }

  function ghostDecide(g, i) {
    if (g.st === 'house') {
      g.y = cyOf(9) + Math.sin((frame + g.bob * 30) / 14) * 3;
      if (g.relT-- <= 0) { g.st = 'exit'; g.x = cxOf(Math.floor(g.x / T)); }
      return;
    }
    if (g.st === 'exit') {
      const dx = cxOf(9) - g.x;
      if (Math.abs(dx) > 1) { g.x += Math.sign(dx) * Math.min(1.6, Math.abs(dx)); return; }
      g.x = cxOf(9);
      g.y -= 1.6;
      if (g.y <= cyOf(7)) { g.y = cyOf(7); g.st = 'free'; g.dir = { x: -1, y: 0 }; }
      return;
    }

    const { c, r } = tileOf(g);
    if (c < 0 || c >= GW) return;                 /* mid-tunnel: keep going */
    if (!nearCenter(g)) return;

    snap(g);
    if (g.st === 'eyes') {
      if (c === 9 && r === 7) { g.st = 'enter'; return; }
      const d = bfsDir(c, r, 9, 7);
      if (d) g.dir = d;
      return;
    }

    /* free ghost at an intersection */
    if (g.rev) {
      g.rev = false;
      const back = { x: -g.dir.x, y: -g.dir.y };
      const bc = c + back.x, br = r + back.y;
      if (walkable(bc, br, true)) { g.dir = back; return; }
    }
    const opts = DIRS.filter((d) => {
      if (d.x === -g.dir.x && d.y === -g.dir.y && (g.dir.x || g.dir.y)) return false;
      const nc = c + d.x, nr = r + d.y;
      if (at(nc, nr) === '=' && d.y === 1) return false;     /* never re-enter door */
      if (at(nc, nr) === 'G') return false;
      return walkable(nc, nr, true) || (r === 9 && (nc < 0 || nc >= GW));
    });
    if (!opts.length) { g.dir = { x: -g.dir.x, y: -g.dir.y }; return; }
    if (g.fright) { g.dir = opts[Math.floor(Math.random() * opts.length)]; return; }
    const tgt = ghostTarget(g, i);
    let best = opts[0], bd = Infinity;
    for (const d of opts) {
      const dd = (c + d.x - tgt.c) ** 2 + (r + d.y - tgt.r) ** 2;
      if (dd < bd) { bd = dd; best = d; }
    }
    g.dir = best;
  }

  /* ---------- update ---------- */
  function step() {
    frame++;
    if (paused || state === 'title' || state === 'over') return;

    if (state === 'ready') { if (--readyT <= 0) state = 'play'; return; }
    if (state === 'dying') {
      if (--dieT <= 0) {
        if (lives <= 0) { state = 'over'; overT = frame; hi.set(score); }
        else { resetActors(); state = 'ready'; readyT = 80; }
      }
      return;
    }
    if (state === 'flash') {
      if (--flashT <= 0) {
        level++;
        buildPellets();
        fruit = null; fruitPop = null;
        resetActors();
        state = 'ready'; readyT = 80;
      }
      return;
    }

    if (fruit && --fruit.t <= 0) fruit = null;
    if (fruitPop && --fruitPop.t <= 0) fruitPop = null;

    /* mode clock */
    if (frightT > 0) {
      if (--frightT === 0) { ghosts.forEach((g) => (g.fright = false)); eatChain = 0; }
    } else if (--modeT <= 0) {
      chase = !chase;
      modeT = chase ? 1200 : 380;
      ghosts.forEach((g) => { if (g.st === 'free') g.rev = true; });
    }

    /* ----- pac ----- */
    pac.mouth += 0.22;
    if (nearCenter(pac)) {
      const { c, r } = tileOf(pac);
      if (c >= 0 && c < GW) {
        snap(pac);
        /* eat */
        if (pel[r][c]) {
          if (pel[r][c] === 2) {
            frightT = Math.max(180, 480 - level * 60);
            eatChain = 0;
            ghosts.forEach((g) => { if (g.st === 'free') { g.fright = true; g.rev = true; } });
            addScore(50);
            S.power();
          } else {
            addScore(10);
            if (dots % 2 === 0) S.eat();
          }
          pel[r][c] = 0;
          if (--dots === 0) { state = 'flash'; flashT = 120; S.level(); return; }
          if (totalDots - dots === 70) fruit = { c: 9, r: 11, t: 600 };
        }
        /* bonus cherry */
        if (fruit && c === fruit.c && r === fruit.r) {
          addScore(100);
          fruitPop = { x: cxOf(c), y: cyOf(r), t: 60 };
          fruit = null;
          S.coin();
        }
        /* steer */
        const w = pac.want;
        if ((w.x || w.y) && walkable(c + w.x, r + w.y, false)) pac.dir = { ...w };
        if (!walkable(c + pac.dir.x, r + pac.dir.y, false)) pac.dir = { x: 0, y: 0 };
      }
    }
    pac.x += pac.dir.x * pac.spd;
    pac.y += pac.dir.y * pac.spd;
    wrap(pac);

    /* ----- ghosts ----- */
    ghosts.forEach((g, i) => {
      if (g.st === 'house' || g.st === 'exit') { ghostDecide(g, i); return; }
      if (g.st === 'enter') {
        g.y += 1.6;
        if (g.y >= cyOf(9)) { g.y = cyOf(9); g.st = 'house'; g.relT = 40; g.fright = false; }
        return;
      }
      ghostDecide(g, i);
      const s = ghostSpeed(g);
      g.x += g.dir.x * s;
      g.y += g.dir.y * s;
      wrap(g);
    });

    /* ----- collisions ----- */
    for (const g of ghosts) {
      if (g.st === 'eyes' || g.st === 'enter' || g.st === 'house') continue;
      const dx = g.x - pac.x, dy = g.y - pac.y;
      if (dx * dx + dy * dy < 13 * 13) {
        if (g.fright) {
          const val = 200 << eatChain;
          eatChain = Math.min(3, eatChain + 1);
          addScore(val);
          g.st = 'eyes'; g.fright = false;
          S.score();
        } else {
          lives--;
          state = 'dying'; dieT = 90;
          S.die();
          return;
        }
      }
    }
  }

  /* ---------- input ---------- */
  addEventListener('keydown', (e) => {
    const map = {
      ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 },
    };
    if (map[e.code] && pac) pac.want = map[e.code];
    if (Arcade.startCode(e.code) &&
        (state === 'title' || (state === 'over' && frame - overT > 45))) newGame();
    if (e.code === 'KeyP' && (state === 'play' || state === 'ready')) paused = !paused;
  });

  /* ---------- draw ---------- */
  function txt(str, x, y, size, col, align) {
    ctx.font = size + 'px "Press Start 2P", monospace';
    ctx.fillStyle = col;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(str, x, y);
  }

  function drawMaze(bright) {
    for (let r = 0; r < GH; r++) {
      for (let c = 0; c < GW; c++) {
        const ch = RAW[r][c];
        const x = c * T, y = r * T + BOARD_Y;
        if (ch === '#') {
          ctx.fillStyle = bright ? '#3d4dff' : '#10165e';
          ctx.fillRect(x + 1, y + 1, T - 2, T - 2);
          ctx.strokeStyle = bright ? '#aab4ff' : '#2f3cc9';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 3.5, y + 3.5, T - 7, T - 7);
        } else if (ch === '=') {
          ctx.fillStyle = '#ff9ad5';
          ctx.fillRect(x + 2, y + T / 2 - 2, T - 4, 4);
        }
        const p = pel[r] && pel[r][c];
        if (p === 1) {
          ctx.fillStyle = '#ffd9a0';
          ctx.fillRect(x + T / 2 - 2, y + T / 2 - 2, 4, 4);
        } else if (p === 2) {
          ctx.fillStyle = '#ffd9a0';
          ctx.beginPath();
          ctx.arc(x + T / 2, y + T / 2, 6 + Math.sin(frame / 6) * 1.5, 0, 7);
          ctx.fill();
        }
      }
    }
  }

  function drawPac(x, y, deadPhase) {
    const ang = deadPhase != null
      ? Math.min(Math.PI, deadPhase * Math.PI)
      : Math.abs(Math.sin(pac.mouth)) * 0.55 + 0.05;
    let rot = 0;
    if (pac.dir.x === -1) rot = Math.PI;
    else if (pac.dir.y === -1) rot = -Math.PI / 2;
    else if (pac.dir.y === 1) rot = Math.PI / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = '#ffd319';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 11, ang, Math.PI * 2 - ang);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawGhost(g) {
    const x = g.x, y = g.y + BOARD_Y;
    const eyesOnly = g.st === 'eyes';
    if (!eyesOnly) {
      let col = g.col;
      if (g.fright) col = frightT < 120 && frame % 20 < 10 ? '#f2f2ff' : '#2130ff';
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y - 1, 11, Math.PI, 0);
      ctx.lineTo(x + 11, y + 10);
      for (let i = 2; i >= 0; i--) {
        const sx = x - 11 + i * 7.33;
        ctx.arc(sx + 3.66, y + 10, 3.66, 0, Math.PI, false);
      }
      ctx.closePath();
      ctx.fill();
    }
    /* eyes */
    const lx = g.dir.x * 2.4, ly = g.dir.y * 2.4;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(x - 4 + lx, y - 3 + ly, 3.4, 4.2, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 4 + lx, y - 3 + ly, 3.4, 4.2, 0, 0, 7); ctx.fill();
    if (g.fright && !eyesOnly) {
      ctx.fillStyle = '#f2b6c1';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const zx = x - 7 + i * 2.8;
        ctx.rect(zx, y + 4 + (i % 2 ? -1.5 : 0), 2.2, 2.2);
      }
      ctx.fill();
    } else {
      ctx.fillStyle = '#1b2bd8';
      ctx.beginPath(); ctx.arc(x - 4 + lx * 1.6, y - 3 + ly * 1.6, 1.8, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 4 + lx * 1.6, y - 3 + ly * 1.6, 1.8, 0, 7); ctx.fill();
    }
  }

  function draw() {
    ctx.fillStyle = '#03041a';
    ctx.fillRect(0, 0, cvs.width, cvs.height);

    if (state === 'title') {
      txt('MUNCHER', W / 2, 130, 34, '#ffd319');
      txt('EAT THE MAZE', W / 2, 190, 10, '#8a93c4');
      txt('OUTSMART FOUR GHOSTS', W / 2, 214, 10, '#8a93c4');
      GHOSTS.forEach((g, i) => {
        drawGhost({ x: W / 2 - 78 + i * 52, y: 244, dir: { x: 0, y: 0 }, col: g.col, st: 'free', fright: false });
        txt(g.name, W / 2 - 78 + i * 52, 292, 6, g.col);
      });
      txt('WASD OR ARROWS TO STEER', W / 2, 380, 9, '#8a93c4');
      txt('PRESS E TO START', W / 2, 430, 13, frame % 60 < 40 ? '#ffd319' : '#4a3d10');
      return;
    }

    drawMaze(state === 'flash' && Math.floor(flashT / 12) % 2 === 0);

    if (fruit && state !== 'flash') {
      const fx = cxOf(fruit.c), fy = cyOf(fruit.r) + BOARD_Y;
      ctx.fillStyle = '#ff2d3e';
      ctx.beginPath(); ctx.arc(fx - 4, fy + 3, 5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(fx + 4, fy + 4, 5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#3bf862';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(fx - 3, fy - 1); ctx.quadraticCurveTo(fx + 2, fy - 9, fx + 7, fy - 7); ctx.stroke();
    }
    if (fruitPop) txt('100', fruitPop.x, fruitPop.y + BOARD_Y - 16, 9, '#ff9ad5');

    if (state !== 'flash') {
      for (const g of ghosts) if (!(state === 'dying' && dieT < 60)) drawGhost(g);
      if (state === 'dying') drawPac(pac.x, pac.y + BOARD_Y, 1 - dieT / 90);
      else drawPac(pac.x, pac.y + BOARD_Y);
    }

    /* HUD */
    txt('SCORE ' + score, 8, 8, 9, '#fff', 'left');
    txt('LEVEL ' + (level + 1), W - 8, 8, 9, '#7dfcff', 'right');
    for (let i = 0; i < Math.max(0, lives - 1); i++) {
      ctx.fillStyle = '#ffd319';
      ctx.beginPath();
      ctx.moveTo(16 + i * 24, cvs.height - 12);
      ctx.arc(16 + i * 24, cvs.height - 12, 8, 0.5, Math.PI * 2 - 0.5);
      ctx.closePath();
      ctx.fill();
    }
    txt('LV' + (level + 1), W - 10, cvs.height - 18, 8, '#5d6698', 'right');

    if (state === 'ready') txt('READY!', W / 2, BOARD_Y + 11 * T - 6, 12, '#ffd319');
    if (state === 'over') {
      ctx.fillStyle = 'rgba(3,4,26,.75)';
      ctx.fillRect(0, 0, cvs.width, cvs.height);
      txt('GAME OVER', W / 2, 220, 22, '#fd3b3b');
      txt('SCORE ' + score, W / 2, 270, 11, '#fff');
      txt('HI ' + hi.get(), W / 2, 294, 11, '#ffd319');
      txt('E TO RETRY', W / 2, 340, 9, frame % 60 < 40 ? '#7dfcff' : '#28407a');
    }
    if (paused) {
      ctx.fillStyle = 'rgba(3,4,26,.6)';
      ctx.fillRect(0, 0, cvs.width, cvs.height);
      txt('PAUSED', W / 2, 260, 18, '#fff');
    }
  }

  Arcade.run(step, draw);
})();
