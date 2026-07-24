/* ============================================================
   ASTEROIDS — vector rocks, inertia, screen wrap, hyperspace.
   ============================================================ */
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  const W = 560, H = 560;
  const hi = Arcade.hi('asteroids');
  const S = Arcade.sfx;

  const SIZES = { 3: { r: 44, pts: 20 }, 2: { r: 24, pts: 50 }, 1: { r: 12, pts: 100 } };

  let state = 'title', paused = false, frame = 0;
  let ship, rocks, bullets, debris, pops;
  let score, lives, wave, respawnT, waveT, nextLife, overT = 0;

  const wrap = (o, m) => {
    if (o.x < -m) o.x = W + m; else if (o.x > W + m) o.x = -m;
    if (o.y < -m) o.y = H + m; else if (o.y > H + m) o.y = -m;
  };

  function makeRock(size, x, y) {
    const sp = (0.5 + Math.random() * 0.9) * (4 - size) * 0.75;
    const a = Math.random() * Math.PI * 2;
    const verts = [];
    const n = 10 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) verts.push(0.68 + Math.random() * 0.44);
    return {
      size, r: SIZES[size].r,
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      rot: Math.random() * 6, rotV: (Math.random() - 0.5) * 0.03,
      verts,
    };
  }

  function spawnWave() {
    rocks = [];
    const n = 3 + wave;
    for (let i = 0; i < n; i++) {
      let x, y;
      do {
        x = Math.random() * W; y = Math.random() * H;
      } while (ship && Math.hypot(x - ship.x, y - ship.y) < 160);
      rocks.push(makeRock(3, x, y));
    }
  }

  function resetShip() {
    ship = { x: W / 2, y: H / 2, a: -Math.PI / 2, vx: 0, vy: 0, inv: 120, dead: false };
  }

  function newGame() {
    score = 0; lives = 3; wave = 0; nextLife = 10000;
    bullets = []; debris = []; pops = [];
    resetShip();
    spawnWave();
    respawnT = 0; waveT = 0;
    state = 'play';
    S.coin();
  }

  function addScore(n) {
    score += n; hi.set(score);
    if (score >= nextLife) { lives++; nextLife += 10000; S.level(); }
  }

  function explodeShip() {
    ship.dead = true;
    respawnT = 110;
    lives--;
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      debris.push({
        x: ship.x, y: ship.y,
        vx: Math.cos(a) * (0.5 + Math.random() * 1.5) + ship.vx * 0.3,
        vy: Math.sin(a) * (0.5 + Math.random() * 1.5) + ship.vy * 0.3,
        a: Math.random() * 6, av: (Math.random() - 0.5) * 0.2,
        len: 6 + Math.random() * 10, t: 90,
      });
    }
    S.explode();
  }

  function breakRock(rock, idx) {
    addScore(SIZES[rock.size].pts);
    pops.push({ x: rock.x, y: rock.y, txt: String(SIZES[rock.size].pts), t: 40 });
    rocks.splice(idx, 1);
    if (rock.size > 1) {
      rocks.push(makeRock(rock.size - 1, rock.x, rock.y));
      rocks.push(makeRock(rock.size - 1, rock.x, rock.y));
    }
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2;
      debris.push({
        x: rock.x, y: rock.y,
        vx: Math.cos(a) * 2, vy: Math.sin(a) * 2,
        a: 0, av: 0, len: 2, t: 24,
      });
    }
    S.boom();
  }

  function hyperspace() {
    ship.x = 40 + Math.random() * (W - 80);
    ship.y = 40 + Math.random() * (H - 80);
    ship.vx = 0; ship.vy = 0;
    ship.inv = 40;
    S.power();
    if (Math.random() < 0.08) explodeShip();   /* the classic gamble */
  }

  function step() {
    frame++;
    if (paused || state !== 'play') return;

    /* ----- ship ----- */
    if (!ship.dead) {
      if (Arcade.down('ArrowLeft', 'KeyA')) ship.a -= 0.075;
      if (Arcade.down('ArrowRight', 'KeyD')) ship.a += 0.075;
      if (Arcade.down('ArrowUp', 'KeyW')) {
        ship.vx += Math.cos(ship.a) * 0.11;
        ship.vy += Math.sin(ship.a) * 0.11;
        if (frame % 5 === 0) S.tick(65);
      }
      if (Arcade.down('ArrowDown', 'KeyS')) { ship.vx *= 0.96; ship.vy *= 0.96; }   /* brake */
      ship.vx *= 0.995; ship.vy *= 0.995;
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > 7) { ship.vx *= 7 / sp; ship.vy *= 7 / sp; }
      ship.x += ship.vx; ship.y += ship.vy;
      wrap(ship, 14);
      if (ship.inv > 0) ship.inv--;
    } else if (respawnT > 0) {
      if (--respawnT === 0) {
        if (lives < 0) { state = 'over'; overT = frame; hi.set(score); }
        else if (!rocks.some((r) => Math.hypot(r.x - W / 2, r.y - H / 2) < 130)) resetShip();
        else respawnT = 30;   /* wait for a safe opening */
      }
    }

    /* ----- bullets ----- */
    for (const b of bullets) {
      b.x += b.vx; b.y += b.vy; b.t--;
      wrap(b, 2);
    }
    bullets = bullets.filter((b) => b.t > 0);

    /* ----- rocks ----- */
    for (const r of rocks) {
      r.x += r.vx; r.y += r.vy; r.rot += r.rotV;
      wrap(r, r.r);
    }

    /* bullet vs rock */
    outer:
    for (let bi = bullets.length - 1; bi >= 0; bi--) {
      for (let ri = rocks.length - 1; ri >= 0; ri--) {
        const r = rocks[ri], b = bullets[bi];
        if (Math.hypot(b.x - r.x, b.y - r.y) < r.r * 0.92) {
          bullets.splice(bi, 1);
          breakRock(r, ri);
          continue outer;
        }
      }
    }

    /* ship vs rock */
    if (!ship.dead && ship.inv <= 0) {
      for (const r of rocks) {
        if (Math.hypot(ship.x - r.x, ship.y - r.y) < r.r * 0.85 + 9) { explodeShip(); break; }
      }
    }

    /* ----- debris & pops ----- */
    for (const d of debris) { d.x += d.vx; d.y += d.vy; d.a += d.av; d.t--; }
    debris = debris.filter((d) => d.t > 0);
    for (const p of pops) { p.y -= 0.6; p.t--; }
    pops = pops.filter((p) => p.t > 0);

    /* ----- wave clear ----- */
    if (rocks.length === 0) {
      if (waveT === 0) waveT = 100;
      else if (--waveT === 0) {
        wave++;
        spawnWave();
        S.level();
      }
    }
  }

  addEventListener('keydown', (e) => {
    if (Arcade.startCode(e.code) &&
        (state === 'title' || (state === 'over' && frame - overT > 45))) { newGame(); return; }
    if (e.code === 'KeyP' && state === 'play') { paused = !paused; return; }
    if (state !== 'play' || paused || !ship || ship.dead) return;
    if ((e.code === 'KeyE' || e.code === 'KeyX' || e.code === 'Space') && bullets.length < 4) {
      bullets.push({
        x: ship.x + Math.cos(ship.a) * 12,
        y: ship.y + Math.sin(ship.a) * 12,
        vx: ship.vx + Math.cos(ship.a) * 7.2,
        vy: ship.vy + Math.sin(ship.a) * 7.2,
        t: 55,
      });
      S.laser();
    }
    if (e.code === 'KeyQ' || e.code === 'KeyZ') hyperspace();
  });

  /* ---------- draw ---------- */
  function txt(str, x, y, size, col, align) {
    ctx.font = size + 'px "Press Start 2P", monospace';
    ctx.fillStyle = col;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(str, x, y);
  }

  function drawShipShape(x, y, a, ghost) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.strokeStyle = ghost ? 'rgba(154,216,255,.4)' : '#e8f4ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-10, -9);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-10, 9);
    ctx.closePath();
    ctx.stroke();
    if (Arcade.down('ArrowUp', 'KeyW') && frame % 4 < 2 && !ghost) {
      ctx.strokeStyle = '#ffd319';
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-16, 0);
      ctx.lineTo(-8, 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw() {
    ctx.fillStyle = '#020309';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      const sx = (i * 131 + 7) % W, sy = (i * 83 + 41) % H;
      ctx.fillStyle = i % 4 ? '#0e1626' : '#233a5e';
      ctx.fillRect(sx, sy, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
    }

    ctx.shadowColor = '#9ad8ff';
    ctx.shadowBlur = 8;

    if (state === 'title') {
      ctx.shadowBlur = 0;
      txt('ASTEROIDS', W / 2, 150, 34, '#9ad8ff');
      txt('THRUST HAS CONSEQUENCES', W / 2, 215, 9, '#8a93c4');
      txt('A D TURN   W THRUST   S BRAKE', W / 2, 300, 10, '#8a93c4');
      txt('E FIRE   Q HYPERSPACE', W / 2, 326, 10, '#8a93c4');
      txt('PRESS E TO START', W / 2, 420, 14, frame % 60 < 40 ? '#ffd319' : '#4a3d10');
      return;
    }

    /* rocks */
    ctx.strokeStyle = '#c9d8e8';
    ctx.lineWidth = 2;
    for (const r of rocks) {
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.rot);
      ctx.beginPath();
      for (let i = 0; i <= r.verts.length; i++) {
        const idx = i % r.verts.length;
        const a = (idx / r.verts.length) * Math.PI * 2;
        const rad = r.r * r.verts[idx];
        const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    /* ship */
    if (!ship.dead && !(ship.inv > 0 && frame % 8 < 4)) drawShipShape(ship.x, ship.y, ship.a);

    /* bullets */
    ctx.fillStyle = '#ffffff';
    for (const b of bullets) ctx.fillRect(b.x - 1.5, b.y - 1.5, 3, 3);

    /* debris */
    for (const d of debris) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.a);
      ctx.globalAlpha = Math.min(1, d.t / 40);
      ctx.strokeStyle = '#c9d8e8';
      ctx.beginPath();
      ctx.moveTo(-d.len / 2, 0);
      ctx.lineTo(d.len / 2, 0);
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    ctx.shadowBlur = 0;
    for (const p of pops) txt(p.txt, p.x, p.y, 9, '#ffd319');

    /* HUD */
    txt('SCORE ' + score, 12, 12, 10, '#fff', 'left');
    txt('WAVE ' + (wave + 1), W - 12, 12, 10, '#7dfcff', 'right');
    for (let i = 0; i < Math.max(0, lives); i++) drawShipShape(24 + i * 22, 46, -Math.PI / 2, true);

    if (rocks.length === 0 && state === 'play') txt('WAVE CLEAR', W / 2, H / 2 - 20, 18, '#9ad8ff');

    if (state === 'over') {
      ctx.fillStyle = 'rgba(2,3,9,.75)';
      ctx.fillRect(0, 0, W, H);
      txt('GAME OVER', W / 2, 220, 24, '#ff5050');
      txt('SCORE ' + score, W / 2, 272, 11, '#fff');
      txt('HI ' + hi.get(), W / 2, 296, 11, '#ffd319');
      txt('E TO RETRY', W / 2, 344, 9, frame % 60 < 40 ? '#7dfcff' : '#28407a');
    }
    if (paused) {
      ctx.fillStyle = 'rgba(2,3,9,.6)';
      ctx.fillRect(0, 0, W, H);
      txt('PAUSED', W / 2, 260, 20, '#fff');
    }
  }

  Arcade.run(step, draw);
})();
