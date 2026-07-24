/* ============================================================
   INVADERS — the descending swarm, bitmap sprites, eroding
   bunkers, mystery saucer, accelerating march.
   ============================================================ */
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  const W = 480, H = 560;
  const hi = Arcade.hi('invaders');
  const S = Arcade.sfx;

  /* ---------- pixel sprites (2 animation frames each) ---------- */
  const SQUID = [
    ['00011000', '00111100', '01111110', '11011011', '11111111', '00100100', '01011010', '10100101'],
    ['00011000', '00111100', '01111110', '11011011', '11111111', '01011010', '10000001', '01000010'],
  ];
  const CRAB = [
    ['00100000100', '00010001000', '00111111100', '01101110110', '11111111111', '10111111101', '10100000101', '00011011000'],
    ['00100000100', '10010001001', '10111111101', '11101110111', '11111111111', '01111111110', '00100000100', '01000000010'],
  ];
  const OCTO = [
    ['000011110000', '011111111110', '111111111111', '111001100111', '111111111111', '001110011100', '011001100110', '001100000110'],
    ['000011110000', '011111111110', '111111111111', '111001100111', '111111111111', '001110011100', '110011001100', '011000000011'],
  ];
  const SHIP = ['0000001000000', '0000011100000', '0000011100000', '0111111111110', '1111111111111', '1111111111111', '1111111111111', '1111111111111'];
  const UFO = ['0000011111100000', '0001111111111000', '0011111111111100', '0110110110110110', '1111111111111111', '0011100110011100', '0001000000001000'];

  function blit(bmp, x, y, s, col) {
    ctx.fillStyle = col;
    for (let r = 0; r < bmp.length; r++) {
      const row = bmp[r];
      for (let c = 0; c < row.length; c++) {
        if (row[c] === '1') ctx.fillRect(x + c * s, y + r * s, s, s);
      }
    }
  }

  const ROWS = [
    { bmp: SQUID, col: '#7dfcff', pts: 30 },
    { bmp: CRAB, col: '#3bf862', pts: 20 },
    { bmp: CRAB, col: '#3bf862', pts: 20 },
    { bmp: OCTO, col: '#a3e635', pts: 10 },
    { bmp: OCTO, col: '#a3e635', pts: 10 },
  ];
  const SX = 34, SY = 30;

  let state = 'title', paused = false, frame = 0;
  let player, aliens, ox, oy, dir, stepT, anim, marchNote;
  let pBullet, bombs, bunkers, boomFx, ufo, ufoT;
  let score, lives, level, deadT, overT = 0;

  function makeBunkers() {
    bunkers = [64, 166, 268, 370].map((bx) => {
      const g = [];
      for (let r = 0; r < 8; r++) {
        g.push([]);
        for (let c = 0; c < 11; c++) {
          let v = 1;
          if (c + r < 2 || (10 - c) + r < 2) v = 0;             /* sloped shoulders */
          if (r >= 6 && c >= 3 && c <= 7) v = 0;                /* door notch */
          g[r].push(v);
        }
      }
      return { x: bx, y: 444, g };
    });
  }

  function newWave() {
    aliens = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 10; c++) aliens.push({ c, r, alive: true });
    ox = 58; oy = 88 + Math.min(48, level * 12);
    dir = 1; stepT = 40; anim = 0; marchNote = 0;
    bombs = []; pBullet = null; ufo = null; ufoT = 900 + Math.random() * 600;
  }

  function newGame() {
    score = 0; lives = 3; level = 0; deadT = 0;
    player = { x: W / 2 - 13, y: 508, w: 26, h: 16, inv: 0 };
    makeBunkers();
    newWave();
    boomFx = [];
    state = 'play';
    S.coin();
  }

  const alienXY = (a) => ({ x: ox + a.c * SX, y: oy + a.r * SY });
  const aliveAliens = () => aliens.filter((a) => a.alive);
  function addScore(n) { score += n; hi.set(score); }
  function boom(x, y, col, big) { boomFx.push({ x, y, t: 14, col, big }); }

  /* carve a blast crater in any bunker under the point; true if hit */
  function hitBunker(x, y, radius) {
    for (const b of bunkers) {
      const lc = Math.floor((x - b.x) / 4), lr = Math.floor((y - b.y) / 4);
      if (lc < 0 || lc >= 11 || lr < 0 || lr >= 8 || !b.g[lr][lc]) continue;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 11; c++) {
          const d2 = (c - lc) ** 2 + (r - lr) ** 2;
          if (d2 <= radius * radius && Math.random() > 0.2) b.g[r][c] = 0;
        }
      }
      return true;
    }
    return false;
  }

  function step() {
    frame++;
    if (paused || state !== 'play') return;

    if (deadT > 0) {
      if (--deadT === 0) {
        if (lives < 0) { state = 'over'; overT = frame; hi.set(score); }
        else { player.x = W / 2 - 13; player.inv = 100; }
      }
      return;
    }
    if (player.inv > 0) player.inv--;

    /* ----- player ----- */
    if (Arcade.down('ArrowLeft', 'KeyA')) player.x = Math.max(10, player.x - 4);
    if (Arcade.down('ArrowRight', 'KeyD')) player.x = Math.min(W - 36, player.x + 4);
    if (Arcade.down('KeyE', 'KeyX', 'Space') && !pBullet) {
      pBullet = { x: player.x + 13, y: player.y - 4 };
      S.shoot();
    }

    /* ----- march ----- */
    const count = aliveAliens().length;
    if (--stepT <= 0) {
      stepT = 2 + Math.floor(count * 0.66);
      anim ^= 1;
      const xs = aliveAliens().map((a) => alienXY(a).x);
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      if ((dir > 0 && maxX + 24 + 10 > W - 10) || (dir < 0 && minX - 10 < 10)) {
        oy += 16;
        dir *= -1;
      } else {
        ox += 10 * dir;
      }
      S.tick([120, 100, 90, 80][marchNote = (marchNote + 1) % 4]);
      /* invasion check */
      for (const a of aliveAliens()) {
        const p = alienXY(a);
        if (p.y + 16 >= player.y - 6) { lives = -1; deadT = 1; boom(player.x + 13, player.y + 8, '#ff5050', true); return; }
        hitBunker(p.x + 12, p.y + 14, 2.5);
      }
    }

    /* ----- bombs ----- */
    if (bombs.length < 2 + Math.floor(level / 2) && Math.random() < 0.018 + level * 0.004 && count > 0) {
      const cols = [...new Set(aliveAliens().map((a) => a.c))];
      const c = cols[Math.floor(Math.random() * cols.length)];
      const lowest = aliveAliens().filter((a) => a.c === c).sort((a, b) => b.r - a.r)[0];
      const p = alienXY(lowest);
      bombs.push({ x: p.x + 12, y: p.y + 18 });
    }
    const bombV = 2.6 + level * 0.3;
    for (const b of bombs) {
      b.y += bombV;
      if (hitBunker(b.x, b.y, 1.8)) { b.dead = true; continue; }
      if (b.y > player.y - 2 && b.y < player.y + 16 && b.x > player.x && b.x < player.x + 26 && player.inv <= 0) {
        b.dead = true;
        lives--;
        deadT = 60;
        boom(player.x + 13, player.y + 8, '#ff5050', true);
        S.explode();
      }
    }
    bombs = bombs.filter((b) => !b.dead && b.y < H);

    /* ----- player bullet ----- */
    if (pBullet) {
      pBullet.y -= 8;
      const b = pBullet;
      if (b.y < 40) pBullet = null;
      else if (hitBunker(b.x, b.y, 1.6)) pBullet = null;
      else {
        for (const a of aliveAliens()) {
          const p = alienXY(a);
          if (b.x > p.x - 1 && b.x < p.x + 25 && b.y > p.y - 2 && b.y < p.y + 16) {
            a.alive = false;
            addScore(ROWS[a.r].pts);
            boom(p.x + 12, p.y + 8, ROWS[a.r].col);
            S.hit();
            pBullet = null;
            break;
          }
        }
        if (pBullet && ufo && b.x > ufo.x && b.x < ufo.x + 32 && b.y > 50 && b.y < 68) {
          const val = [50, 100, 150, 300][Math.floor(Math.random() * 4)];
          addScore(val);
          boomFx.push({ x: ufo.x + 16, y: 60, t: 30, col: '#ff2d78', txt: String(val) });
          ufo = null;
          pBullet = null;
          S.score();
        }
      }
    }

    /* ----- ufo ----- */
    if (!ufo && --ufoT <= 0) {
      const d = Math.random() < 0.5 ? 1 : -1;
      ufo = { x: d > 0 ? -34 : W + 2, d };
      ufoT = 900 + Math.random() * 700;
      S.power();
    }
    if (ufo) {
      ufo.x += ufo.d * 1.7;
      if (frame % 30 === 0) S.tick(620);
      if (ufo.x < -40 || ufo.x > W + 40) ufo = null;
    }

    for (const f of boomFx) f.t--;
    boomFx = boomFx.filter((f) => f.t > 0);

    if (count === 0) {
      level++;
      newWave();
      addScore(100);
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

  function draw() {
    ctx.fillStyle = '#02040c';
    ctx.fillRect(0, 0, W, H);
    /* faint stars */
    for (let i = 0; i < 40; i++) {
      const sx = (i * 97) % W, sy = (i * 71 + 13) % H;
      ctx.fillStyle = i % 3 ? '#101a30' : '#1d2c4e';
      ctx.fillRect(sx, sy, 2, 2);
    }

    if (state === 'title') {
      txt('INVADERS', W / 2, 120, 34, '#3bf862');
      blit(CRAB[frame % 60 < 30 ? 0 : 1], W / 2 - 22, 200, 4, '#3bf862');
      txt('30 PTS', W / 2 - 70, 290, 8, '#7dfcff', 'left'); blit(SQUID[0], W / 2 - 130, 284, 2, '#7dfcff');
      txt('20 PTS', W / 2 - 70, 320, 8, '#3bf862', 'left'); blit(CRAB[0], W / 2 - 133, 314, 2, '#3bf862');
      txt('10 PTS', W / 2 - 70, 350, 8, '#a3e635', 'left'); blit(OCTO[0], W / 2 - 134, 344, 2, '#a3e635');
      txt('?? PTS', W / 2 - 70, 380, 8, '#ff2d78', 'left'); blit(UFO, W / 2 - 138, 376, 2, '#ff2d78');
      txt('PRESS E TO START', W / 2, 460, 13, frame % 60 < 40 ? '#ffd319' : '#4a3d10');
      return;
    }

    /* HUD */
    txt('SCORE ' + score, 10, 12, 9, '#fff', 'left');
    txt('WAVE ' + (level + 1), W / 2, 12, 9, '#7dfcff');
    for (let i = 0; i < Math.max(0, lives); i++) blit(SHIP, W - 30 - i * 32, 10, 2, '#2de2e6');
    ctx.strokeStyle = '#1d2c4e';
    ctx.beginPath(); ctx.moveTo(0, 34.5); ctx.lineTo(W, 34.5); ctx.stroke();

    /* ufo */
    if (ufo) blit(UFO, ufo.x, 52, 2, '#ff2d78');

    /* aliens */
    for (const a of aliens) {
      if (!a.alive) continue;
      const p = alienXY(a);
      const info = ROWS[a.r];
      const bmp = info.bmp[anim];
      const w = bmp[0].length * 2;
      blit(bmp, p.x + (24 - w) / 2, p.y, 2, info.col);
    }

    /* bunkers */
    for (const b of bunkers) {
      ctx.fillStyle = '#3bf862';
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 11; c++) {
          if (b.g[r][c]) ctx.fillRect(b.x + c * 4, b.y + r * 4, 4, 4);
        }
      }
    }

    /* player */
    if (deadT === 0 && !(player.inv > 0 && frame % 6 < 3)) blit(SHIP, player.x, player.y, 2, '#2de2e6');

    /* bullets */
    if (pBullet) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pBullet.x - 1, pBullet.y - 6, 3, 10);
    }
    ctx.fillStyle = '#ffd319';
    for (const b of bombs) {
      const wig = Math.sin((frame + b.y) / 3) * 2;
      ctx.fillRect(b.x - 1 + wig, b.y - 8, 3, 8);
    }

    /* explosions */
    for (const f of boomFx) {
      if (f.txt) {
        txt(f.txt, f.x, f.y - 10, 10, f.col);
        continue;
      }
      ctx.strokeStyle = f.col;
      ctx.lineWidth = 2;
      const r = (15 - f.t) * (f.big ? 2.2 : 1.4);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(f.x + Math.cos(a) * r * 0.4, f.y + Math.sin(a) * r * 0.4);
        ctx.lineTo(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r);
        ctx.stroke();
      }
    }

    /* ground */
    ctx.fillStyle = '#3bf862';
    ctx.fillRect(0, H - 18, W, 3);

    if (state === 'over') {
      ctx.fillStyle = 'rgba(2,4,12,.75)';
      ctx.fillRect(0, 0, W, H);
      txt('GAME OVER', W / 2, 220, 24, '#ff5050');
      txt('SCORE ' + score, W / 2, 272, 11, '#fff');
      txt('HI ' + hi.get(), W / 2, 296, 11, '#ffd319');
      txt('E TO RETRY', W / 2, 344, 9, frame % 60 < 40 ? '#7dfcff' : '#28407a');
    }
    if (paused) {
      ctx.fillStyle = 'rgba(2,4,12,.6)';
      ctx.fillRect(0, 0, W, H);
      txt('PAUSED', W / 2, 260, 20, '#fff');
    }
  }

  Arcade.run(step, draw);
})();
