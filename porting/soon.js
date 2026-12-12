/* sh4rron · /github — particle forge (words made of ~1.5k particles that morph,
   dodge your cursor and explode on click) + a fake build log. no libs, no tracking. */
{
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const body = document.body;

  requestAnimationFrame(() => requestAnimationFrame(() => body.classList.add('ready')));
  $('.year').textContent = new Date().getFullYear();

  /* ---------- cursor ---------- */
  if (fine) {
    body.classList.add('has-cursor');
    const cursor = $('.cursor'), dot = $('.cursor__dot'), ring = $('.cursor__ring');
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate3d(${mx}px,${my}px,0)`;
      cursor.classList.remove('is-out');
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => cursor.classList.add('is-out'));
    document.addEventListener('pointerover', (e) => cursor.classList.toggle('is-hover', !!e.target.closest('a,button,.forge__canvas')));
    (function follow() {
      rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
      ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
      requestAnimationFrame(follow);
    })();
  }

  /* ================= particle forge ================= */
  const cv = $('.forge__canvas');
  const ctx = cv.getContext('2d');
  const stage = $('.forge__stage');
  const hint = $('.forge__hint');
  const wordEl = $('.js-word');
  const WORDS = ['vcrr', 'live', '30fps', '8 GB', 'sh4rron', 'endorse'];
  const off = document.createElement('canvas');
  const octx = off.getContext('2d', { willReadFrequently: true });

  let W = 0, H = 0, dpr = 1, parts = [], wordIdx = 0, morphT = 0, visible = true, last = performance.now();
  const ptr = { x: -9999, y: -9999, active: false };
  // teal → violet, pre-baked so we don't build colour strings every frame
  const PALETTE = Array.from({ length: 24 }, (_, i) => {
    const k = i / 23;
    const r = Math.round(100 + (139 - 100) * k), g = Math.round(255 + (108 - 255) * k), b = Math.round(218 + (255 - 218) * k);
    return `rgb(${r},${g},${b})`;
  });

  function sample(word) {
    off.width = W; off.height = H;
    octx.clearRect(0, 0, W, H);
    let fs = Math.min(H * 0.5, 240);
    octx.font = `700 ${fs}px "Space Grotesk", system-ui, sans-serif`;
    const tw = octx.measureText(word).width;
    if (tw > W * 0.86) { fs *= (W * 0.86) / tw; octx.font = `700 ${fs}px "Space Grotesk", system-ui, sans-serif`; }
    octx.fillStyle = '#fff'; octx.textAlign = 'center'; octx.textBaseline = 'middle';
    octx.fillText(word, W / 2, H / 2);
    const data = octx.getImageData(0, 0, W, H).data;
    // densest grid that stays under the particle budget (lighter on phones)
    const budget = W < 600 ? 1300 : 2400;
    let gap = 3, pts;
    do {
      pts = [];
      for (let y = 0; y < H; y += gap) for (let x = 0; x < W; x += gap) {
        if (data[(y * W + x) * 4 + 3] > 128) pts.push({ x: x + rand(-0.7, 0.7), y: y + rand(-0.7, 0.7) });
      }
      gap++;
    } while (pts.length > budget);
    // shuffle so particles fly to random spots instead of sweeping in rows
    for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
    return pts;
  }

  function setWord(i) {
    wordIdx = i;
    const word = WORDS[i];
    wordEl.textContent = word.toLowerCase();
    const pts = sample(word);
    const need = Math.max(pts.length, Math.round(pts.length * 1.15));
    while (parts.length < need) parts.push({ x: rand(0, W), y: rand(0, H), vx: 0, vy: 0, tx: 0, ty: 0, size: rand(1.6, 2.6), free: 0, dust: false });
    parts.forEach((p, k) => {
      if (k < pts.length) { p.tx = pts[k].x; p.ty = pts[k].y; p.dust = false; }
      else { p.tx = rand(0, W); p.ty = rand(0, H); p.dust = true; }
      if (reduce) { p.x = p.tx; p.y = p.ty; }
    });
  }

  function resize() {
    const r = stage.getBoundingClientRect();
    if (!r.width) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = Math.round(r.width); H = Math.round(r.height);
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    setWord(wordIdx);
    if (reduce) draw();
  }

  function explode(x, y) {
    for (const p of parts) {
      const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1;
      const f = clamp(2600 / (d + 40), 4, 26) * rand(0.6, 1.4);
      p.vx += (dx / d) * f * 60; p.vy += (dy / d) * f * 60;
      p.free = rand(0.5, 1.1);
    }
    morphT = Math.min(morphT, 1.2); // stay on this word a moment after the blast
  }

  function step(dt) {
    const R = Math.min(W, H) * 0.16 + 30;
    for (const p of parts) {
      if (p.free > 0) p.free -= dt;
      else {
        const k = p.dust ? 1.2 : 9;
        p.vx += (p.tx - p.x) * k * dt * 60 * 0.12;
        p.vy += (p.ty - p.y) * k * dt * 60 * 0.12;
      }
      if (ptr.active) {
        const dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy;
        if (d2 < R * R) {
          const d = Math.sqrt(d2) || 1, f = (1 - d / R) * 90;
          p.vx += (dx / d) * f; p.vy += (dy / d) * f;
          // a little swirl so it looks like liquid, not a bubble
          p.vx += (-dy / d) * f * 0.35; p.vy += (dx / d) * f * 0.35;
        }
      }
      const damp = Math.pow(p.free > 0 ? 0.035 : 0.0008, dt);
      p.vx *= damp; p.vy *= damp;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.dust) { p.tx += Math.sin(p.ty * 0.02 + morphT) * 0.2; }
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      const ci = clamp(Math.floor((p.x / W) * 23), 0, 23);
      ctx.fillStyle = PALETTE[ci];
      const speed = Math.abs(p.vx) + Math.abs(p.vy);
      ctx.globalAlpha = p.dust ? 0.22 : clamp(0.8 + speed / 900, 0.8, 1);
      const s = p.size + (p.dust ? 0 : Math.min(speed / 600, 1.2));
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.033); last = now;
    if (visible) {
      morphT += dt;
      if (morphT > 3.6) { morphT = 0; setWord((wordIdx + 1) % WORDS.length); }
      step(dt); draw();
    }
    requestAnimationFrame(loop);
  }

  const local = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener('pointermove', (e) => { const l = local(e); ptr.x = l.x; ptr.y = l.y; ptr.active = true; hint.classList.add('gone'); });
  cv.addEventListener('pointerleave', () => { ptr.active = false; });
  cv.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') ptr.active = false; });
  cv.addEventListener('pointercancel', () => { ptr.active = false; });
  cv.addEventListener('click', (e) => { const l = local(e); explode(l.x, l.y); hint.classList.add('gone'); });

  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(stage);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { resize(); if (!reduce) requestAnimationFrame(loop); });

  /* ================= fake build log ================= */
  const log = $('.js-log');
  const pctEl = $('.js-pct');
  const bar = $('.js-bar');
  const termBody = $('.term__body');
  const SCRIPT = [
    ['cmd', 'git remote -v'],
    ['out', 'origin  github.com/sh4rron/vcrr (fetch)', 'm'],
    ['cmd', 'git push --public'],
    ['out', '✓ repo is public. we out here', 'ok'],
    ['cmd', './build --all'],
    ['bar', '[1/4] porting the renderer', 12],
    ['bar', '[2/4] compiling shaders', 34],
    ['bar', '[3/4] fixing bugs i made yesterday', 61],
    ['bar', '[4/4] chasing fps', 83],
    ['out', 'warn: touching grass… skipped (again)', 'warn'],
    ['out', '✓ v0.2.0: 28-32 fps on a laptop 4060, no frame gen', 'ok'],
    ['cmd', 'open github.com/sh4rron/vcrr'],
    ['out', '→ go grab it, and endorse it on portwatch ✦', 'v', 100],
  ];
  function line(cls) {
    const s = document.createElement('span');
    if (cls) s.className = cls;
    log.appendChild(s);
    return s;
  }
  function setPct(v) { pctEl.textContent = Math.round(v) + '%'; bar.style.transform = `scaleX(${v / 100})`; }
  function scroll() { termBody.scrollTop = termBody.scrollHeight; }

  async function runLog() {
    const fast = reduce ? 0 : 1;
    while (true) {
      log.textContent = ''; setPct(0);
      let pct = 0;
      for (const [kind, text, extra, done] of SCRIPT) {
        if (kind === 'cmd') {
          const s = line();
          const p = document.createElement('span'); p.className = 'p'; p.textContent = '$ '; s.appendChild(p);
          const t = document.createTextNode(''); s.appendChild(t);
          for (const ch of text) { t.data += ch; await wait(fast * rand(35, 85)); }
          s.appendChild(document.createTextNode('\n'));
          await wait(fast * 350);
        } else if (kind === 'out') {
          line(extra).textContent = text + '\n';
          if (done) { pct = done; setPct(pct); }
          await wait(fast * 500);
        } else if (kind === 'bar') {
          const s = line();
          const from = pct, to = extra, w = 14;
          for (let k = 0; k <= 20; k++) {
            const local = k / 20, filled = Math.round(local * w);
            s.innerHTML = '';
            s.append(text + ' ');
            const b = document.createElement('span'); b.className = local === 1 ? 'ok' : 'warn';
            b.textContent = '[' + '#'.repeat(filled) + '.'.repeat(w - filled) + ']';
            s.append(b, ' ' + Math.round(local * 100) + '%\n');
            setPct(from + (to - from) * local);
            await wait(fast * rand(40, 110));
          }
          pct = to;
        }
        scroll();
      }
      await wait(reduce ? 60000 : 5000);
    }
  }
  runLog();
}
