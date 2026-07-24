/* ============================================================
   LANDER — gravity, fuel, and two very small flat spots.
   Green numbers = safe to land. Red = you're a crater.
   ============================================================ */
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  const W = 560, H = 560, SEG = 40, N = W / SEG;   /* 14 segments, 15 points */
  const GRAV = 0.032, THRUST = 0.085;
  const SAFE_VX = 0.8, SAFE_VY = 1.5, SAFE_A = 0.35;
  const hi = Arcade.hi('lander');
  const S = Arcade.sfx;

  let state = 'title', paused = false, frame = 0, overT = 0;
  let hts, pads, ship, fuel, score, lives, level;
  let landT = 0, crashT = 0, debris = [], pops = [];

  function genTerrain() {
    hts = [];
    let h = 360 + Math.random() * 120;
    for (let i = 0; i <= N; i++) {
      hts.push(h);
      h += (Math.random() - 0.48) * 110;
      h = Math.max(300, Math.min(510, h));
    }
    const a = 2 + Math.floor(Math.random() * 4);          /* wide pad: segs a, a+1 */
    hts[a + 1] = hts[a];
    hts[a + 2] = hts[a];
    let b = 8 + Math.floor(Math.random() * 4);            /* narrow pad: seg b */
    if (b <= a + 2) b = a + 4;
    hts[b + 1] = hts[b];
    pads = [
      { i: a, n: 2, mult: 1.5 },
      { i: b, n: 1, mult: 2 },
    ];
  }

  function resetShip() {
    ship = { x: 70, y: 70, vx: 0.7, vy: 0, a: -Math.PI / 2 };
  }

  function newGame() {
    score = 0; lives = 2; level = 0;
    fuel = 650;
    genTerrain();
    resetShip();
    debris = []; pops = [];
    landT = 0; crashT = 0;
    state = 'play';
    S.coin();
  }

  const groundAt = (x) => {
    const xx = ((x % W) + W) % W;
    const i = Math.min(N - 1, Math.floor(xx / SEG));
    const t = (xx - i * SEG) / SEG;
    return hts[i] * (1 - t) + hts[i + 1] * t;
  };
  const padAt = (x) => {
    const xx = ((x % W) + W) % W;
    const i = Math.floor(xx / SEG);
    return pads.find((p) => i >= p.i && i < p.i + p.n) || null;
  };
  const tiltOff = () => {
    const d = Math.atan2(Math.sin(ship.a + Math.PI / 2), Math.cos(ship.a + Math.PI / 2));
    return Math.abs(d);
  };

  function crash() {
    crashT = 100;
    lives--;
    for (let i = 0; i < 8; i++) {
      const an = Math.random() * Math.PI * 2;
      debris.push({
        x: ship.x, y: ship.y,
        vx: Math.cos(an) * (0.6 + Math.random() * 1.6),
        vy: Math.sin(an) * (0.6 + Math.random() * 1.6) - 0.5,
        a: Math.random() * 6, av: (Math.random() - 0.5) * 0.25,
        len: 4 + Math.random() * 9, t: 95,
      });
    }
    S.explode();
    hi.set(score);
  }

  function step() {
    frame++;
    if (paused || state !== 'play') return;

    for (const d of debris) { d.vy += GRAV; d.x += d.vx; d.y += d.vy; d.a += d.av; d.t--; }
    debris = debris.filter((d) => d.t > 0);
    for (const p of pops) { p.y -= 0.5; p.t--; }
    pops = pops.filter((p) => p.t > 0);

    if (landT > 0) {
      if (--landT === 0) {
        level++;
        genTerrain();
        resetShip();
        fuel = Math.min(900, fuel + 300);
      }
      return;
    }
    if (crashT > 0) {
      if (--crashT === 0) {
        if (lives < 0) { state = 'over'; overT = frame; }
        else { resetShip(); fuel = Math.max(fuel, 250); }
      }
      return;
    }

    if (Arcade.down('ArrowLeft', 'KeyA')) ship.a -= 0.05;
    if (Arcade.down('ArrowRight', 'KeyD')) ship.a += 0.05;
    const burning = Arcade.down('ArrowUp', 'KeyW', 'KeyE', 'Space') && fuel > 0;
    if (burning) {
      ship.vx += Math.cos(ship.a) * THRUST;
      ship.vy += Math.sin(ship.a) * THRUST;
      fuel = Math.max(0, fuel - 0.45);
      if (frame % 5 === 0) S.tick(58);
    }
    ship.vy += GRAV;
    ship.x += ship.vx;
    ship.y += ship.vy;
    if (ship.x < 0) ship.x += W;
    if (ship.x > W) ship.x -= W;

    /* touchdown / impact */
    const gy = groundAt(ship.x);
    if (ship.y + 9 >= gy) {
      const pad = padAt(ship.x);
      const flat = pad != null;
      if (flat && Math.abs(ship.vx) < SAFE_VX && ship.vy < SAFE_VY && ship.vy >= -0.2 && tiltOff() < SAFE_A) {
        ship.y = gy - 9;
        ship.vx = 0; ship.vy = 0; ship.a = -Math.PI / 2;
        const pts = Math.round(100 * pad.mult + fuel / 5);
        score += pts;
        hi.set(score);
        pops.push({ x: ship.x, y: gy - 40, txt: '+' + pts, t: 80 });
        landT = 120;
        S.level();
      } else {
        crash();
      }
    }
  }

  addEventListener('keydown', (e) => {
    if (Arcade.startCode(e.code) &&
        (state === 'title' || (state === 'over' && frame - overT > 45))) {
      if (state !== 'play') newGame();
      return;
    }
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

  function drawShip(x, y, a, burning) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);          /* draw upright when a = -PI/2 */
    ctx.strokeStyle = '#e8ecff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 2);
    ctx.lineTo(4, 2);
    ctx.lineTo(8, 9);
    ctx.moveTo(-7, 2);
    ctx.lineTo(-4, 2);
    ctx.lineTo(-8, 9);
    ctx.moveTo(7, 2);
    ctx.lineTo(-7, 2);
    ctx.stroke();
    if (burning) {
      ctx.strokeStyle = '#ffd319';
      ctx.beginPath();
      ctx.moveTo(-3, 3);
      ctx.lineTo(0, 12 + Math.random() * 6);
      ctx.lineTo(3, 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw() {
    ctx.fillStyle = '#03040c';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = i % 4 ? '#0d1424' : '#1f2c4e';
      ctx.fillRect((i * 127 + 17) % W, (i * 79 + 5) % 420, i % 9 === 0 ? 2 : 1, i % 9 === 0 ? 2 : 1);
    }

    if (state === 'title') {
      txt('LANDER', W / 2, 140, 36, '#cdd6ff');
      txt('GRAVITY ALWAYS WINS —', W / 2, 210, 9, '#8a93c4');
      txt('LAND SLOW, LAND STRAIGHT', W / 2, 232, 9, '#8a93c4');
      drawShip(W / 2, 310, -Math.PI / 2, frame % 30 < 15);
      txt('A D TILT · W BURN', W / 2, 370, 10, '#8a93c4');
      txt('PRESS E TO START', W / 2, 440, 13, frame % 60 < 40 ? '#ffd319' : '#4a3d10');
      return;
    }

    /* terrain */
    ctx.strokeStyle = '#8f9cd9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      if (i === 0) ctx.moveTo(0, hts[0]);
      else ctx.lineTo(i * SEG, hts[i]);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(60,70,130,.16)';
    ctx.beginPath();
    ctx.moveTo(0, hts[0]);
    for (let i = 1; i <= N; i++) ctx.lineTo(i * SEG, hts[i]);
    ctx.lineTo(W, H); ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    /* pads */
    for (const p of pads) {
      const x0 = p.i * SEG, x1 = (p.i + p.n) * SEG, y = hts[p.i];
      ctx.strokeStyle = frame % 40 < 25 ? '#3bf862' : '#1a7f38';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      txt('x' + p.mult, (x0 + x1) / 2, y + 10, 8, '#3bf862');
    }

    /* ship / debris */
    const burning = crashT === 0 && landT === 0 && fuel > 0 && Arcade.down('ArrowUp', 'KeyW', 'KeyE', 'Space');
    if (crashT === 0) drawShip(ship.x, ship.y, ship.a, burning && state === 'play' && !paused);
    for (const d of debris) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.a);
      ctx.globalAlpha = Math.min(1, d.t / 50);
      ctx.strokeStyle = '#e8ecff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-d.len / 2, 0); ctx.lineTo(d.len / 2, 0); ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    if (ship.y < -6) txt('▲', ship.x, 8, 10, '#ffd319');

    for (const p of pops) txt(p.txt, p.x, p.y, 10, '#3bf862');

    /* HUD */
    txt('SCORE ' + score, 12, 12, 9, '#fff', 'left');
    txt('LV ' + (level + 1), 12, 32, 9, '#7dfcff', 'left');
    txt('SHIPS ' + Math.max(0, lives + 1), 12, 52, 9, '#cdd6ff', 'left');
    const vxOK = Math.abs(ship.vx) < SAFE_VX, vyOK = ship.vy < SAFE_VY, aOK = tiltOff() < SAFE_A;
    txt('VX ' + ship.vx.toFixed(1), W - 12, 12, 9, vxOK ? '#3bf862' : '#ff5050', 'right');
    txt('VY ' + ship.vy.toFixed(1), W - 12, 32, 9, vyOK ? '#3bf862' : '#ff5050', 'right');
    txt('TILT', W - 12, 52, 9, aOK ? '#3bf862' : '#ff5050', 'right');
    /* fuel bar */
    ctx.strokeStyle = '#2a335f';
    ctx.strokeRect(W / 2 - 70.5, 14.5, 140, 9);
    ctx.fillStyle = fuel < 150 && frame % 20 < 10 ? '#ff5050' : '#ffd319';
    ctx.fillRect(W / 2 - 69, 16, 137 * Math.max(0, fuel) / 900, 6);
    txt('FUEL', W / 2, 28, 7, '#5d6698');

    if (landT > 0) txt('TOUCHDOWN!', W / 2, 200, 20, '#3bf862');
    if (crashT > 0 && lives >= 0) txt('CRASHED', W / 2, 200, 20, '#ff5050');

    if (state === 'over') {
      ctx.fillStyle = 'rgba(3,4,12,.78)';
      ctx.fillRect(0, 0, W, H);
      txt('OUT OF SHIPS', W / 2, 210, 22, '#ff5050');
      txt('SCORE ' + score, W / 2, 262, 11, '#fff');
      txt('HI ' + hi.get(), W / 2, 286, 11, '#ffd319');
      txt('E TO RETRY', W / 2, 334, 9, frame % 60 < 40 ? '#7dfcff' : '#28407a');
    }
    if (paused) {
      ctx.fillStyle = 'rgba(3,4,12,.6)';
      ctx.fillRect(0, 0, W, H);
      txt('PAUSED', W / 2, 260, 20, '#fff');
    }
  }

  Arcade.run(step, draw);
})();
