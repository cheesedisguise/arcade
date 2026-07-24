/* ============================================================
   ARCADE · shared runtime: input, fixed-step loop, hi-scores,
   a bleep-bloop synth, and a touch pad for phones/tablets.
   Zero dependencies — plain browser JS.
   ============================================================ */
(() => {
  const A = (window.Arcade = {});

  /* ---------- keyboard state ---------- */
  const held = new Set();
  const SWALLOW = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);
  addEventListener('keydown', (e) => {
    if (SWALLOW.has(e.code)) e.preventDefault();
    held.add(e.code);
    wake();
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());
  A.down = (...codes) => codes.some((c) => held.has(c));
  /* keys that start / restart a game from a title or game-over screen */
  A.startCode = (c) => c === 'Enter' || c === 'KeyE' || c === 'Space';

  /* ---------- fixed-step loop: 60 logic steps per second ---------- */
  A.run = (step, draw) => {
    const DT = 1000 / 60;
    let last = performance.now(), acc = 0;
    const frame = (now) => {
      acc += Math.min(now - last, 120);
      last = now;
      while (acc >= DT) { step(); acc -= DT; }
      draw();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  /* ---------- hi-score (localStorage), paints header #hi ---------- */
  A.hi = (id) => {
    const key = 'arcade.hi.' + id;
    const el = document.getElementById('hi');
    let best = 0;
    try { best = +(localStorage.getItem(key) || 0); } catch (e) {}
    const paint = () => { if (el) el.textContent = best; };
    paint();
    return {
      get: () => best,
      set(score) {
        if (score > best) {
          best = score;
          try { localStorage.setItem(key, String(best)); } catch (e) {}
          paint();
          return true;
        }
        return false;
      },
    };
  };

  /* ---------- synth sfx (WebAudio, generated — no audio files) ---------- */
  let actx = null;
  let muted = false;
  try { muted = localStorage.getItem('arcade.mute') === '1'; } catch (e) {}
  function wake() {
    if (!actx) {
      try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    }
    if (actx.state === 'suspended') actx.resume().catch(() => {});
  }
  addEventListener('pointerdown', wake);

  function tone(f0, f1, dur, type, vol) {
    if (muted || !actx) return;
    type = type || 'square';
    vol = vol == null ? 0.06 : vol;
    const t = actx.currentTime;
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(1, f0), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(actx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function hiss(dur, vol) {
    if (muted || !actx) return;
    const n = Math.floor(actx.sampleRate * dur);
    const buf = actx.createBuffer(1, n, actx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = actx.createBufferSource(), g = actx.createGain();
    s.buffer = buf;
    g.gain.value = vol == null ? 0.12 : vol;
    s.connect(g).connect(actx.destination);
    s.start();
  }
  A.sfx = {
    shoot: () => tone(900, 140, 0.08),
    laser: () => tone(1500, 260, 0.1, 'sawtooth', 0.045),
    jump: () => tone(210, 640, 0.12),
    hit: () => tone(220, 70, 0.07, 'square', 0.09),
    pop: () => tone(500, 1100, 0.06),
    eat: () => tone(320, 520, 0.045, 'triangle', 0.09),
    coin: () => { tone(988, 988, 0.07, 'square', 0.05); setTimeout(() => tone(1319, 1319, 0.2, 'square', 0.05), 70); },
    power: () => tone(140, 900, 0.28, 'sawtooth', 0.06),
    bounce: () => tone(310, 310, 0.035, 'square', 0.05),
    thud: () => tone(130, 45, 0.09, 'square', 0.1),
    boom: () => { hiss(0.28, 0.11); tone(150, 35, 0.3, 'sawtooth', 0.08); },
    explode: () => hiss(0.4, 0.14),
    die: () => tone(620, 55, 0.5, 'sawtooth', 0.08),
    score: () => tone(660, 1320, 0.11, 'triangle', 0.08),
    level: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, f, 0.11, 'square', 0.05), i * 90)),
    tick: (f) => tone(f, f, 0.05, 'square', 0.045),
  };

  /* mute toggle button (game pages have #mute in the header) */
  const mb = document.getElementById('mute');
  const paintMute = () => { if (mb) mb.textContent = muted ? '🔇' : '🔊'; };
  paintMute();
  if (mb) {
    mb.addEventListener('click', () => {
      muted = !muted;
      try { localStorage.setItem('arcade.mute', muted ? '1' : '0'); } catch (e) {}
      paintMute();
      mb.blur();
    });
  }

  /* ---------- touch pad: synthesizes arrow/Z/X/Enter key events ---------- */
  if (document.body.classList.contains('game') &&
      window.matchMedia && matchMedia('(pointer: coarse)').matches) {
    const pad = document.createElement('div');
    pad.className = 'touchpad';
    pad.innerHTML =
      '<div class="tp-cluster">' +
      '<b data-k="ArrowLeft">◀</b><b data-k="ArrowUp">▲</b>' +
      '<b data-k="ArrowDown">▼</b><b data-k="ArrowRight">▶</b>' +
      '</div><div class="tp-cluster">' +
      '<b data-k="Enter">GO</b><b data-k="KeyE">A</b><b data-k="KeyQ">B</b></div>';
    document.body.appendChild(pad);
    pad.querySelectorAll('b').forEach((b) => {
      const code = b.dataset.k;
      const press = (e) => { e.preventDefault(); b.classList.add('on'); dispatchEvent(new KeyboardEvent('keydown', { code })); };
      const lift = (e) => { e.preventDefault(); b.classList.remove('on'); dispatchEvent(new KeyboardEvent('keyup', { code })); };
      b.addEventListener('pointerdown', press);
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => b.addEventListener(ev, lift));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }
})();
