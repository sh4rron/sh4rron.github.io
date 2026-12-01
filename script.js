{
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const body = document.body;

  /* ---------- project colours ---------- */
  $$('.project').forEach((p) => p.style.setProperty('--c', p.dataset.color));

  /* ---------- marquee ---------- */
  $$('.marquee__row').forEach((row) => {
    const items = row.dataset.tools.split(',').map((t) => {
      const s = document.createElement('span');
      s.className = 'marquee__item';
      s.textContent = t;
      return s;
    });
    for (let k = 0; k < 2; k++) {
      const track = document.createElement('div');
      track.className = 'marquee__track';
      if (k) track.setAttribute('aria-hidden', 'true');
      items.forEach((it) => track.appendChild(it.cloneNode(true)));
      row.appendChild(track);
    }
  });

  /* ---------- about statement: split into words ---------- */
  const statement = $('.statement');
  const highlight = new Set(['software', 'interface', 'API', 'database', 'binary', 'planned', 'led', 'ideas', 'people', 'code']);
  const words = statement.textContent.trim().split(/\s+/);
  statement.textContent = '';
  words.forEach((w, i) => {
    const s = document.createElement('span');
    s.className = 'w' + (highlight.has(w.replace(/[.,]/g, '')) ? ' hl' : '');
    s.textContent = w;
    statement.appendChild(s);
    if (i < words.length - 1) statement.appendChild(document.createTextNode(' '));
  });
  const wordEls = $$('.w', statement);

  /* ---------- scramble ---------- */
  const glyphs = '!_\\/[]{}=+*^?#%$01';
  const scrambleEl = $('.scramble');
  function scrambleTo(el, text) {
    return new Promise((resolve) => {
      const from = el.textContent;
      const len = Math.max(from.length, text.length);
      const queue = [];
      for (let i = 0; i < len; i++) {
        const start = Math.floor(Math.random() * 18);
        queue.push({ from: from[i] || '', to: text[i] || '', start, end: start + 12 + Math.floor(Math.random() * 22) });
      }
      let frame = 0;
      const step = () => {
        el.textContent = '';
        let done = 0;
        for (const q of queue) {
          if (frame >= q.end) { done++; el.append(q.to); }
          else if (frame >= q.start) {
            const g = document.createElement('span');
            g.className = 'glyph';
            g.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
            el.appendChild(g);
          } else el.append(q.from);
        }
        if (done === queue.length) { el.textContent = text; resolve(); }
        else { frame++; requestAnimationFrame(step); }
      };
      step();
    });
  }

  /* ---------- typed roles ---------- */
  const roles = ['still learning, always building', 'full-stack dev in the making', 'reverse engineering for fun', 'future software engineer'];
  const typed = $('.typed');
  async function typeLoop() {
    let i = 0;
    while (true) {
      const r = roles[i];
      for (let k = 1; k <= r.length; k++) { typed.textContent = r.slice(0, k); await wait(42 + Math.random() * 38); }
      await wait(2000);
      for (let k = r.length; k >= 0; k--) { typed.textContent = r.slice(0, k); await wait(20); }
      await wait(350);
      i = (i + 1) % roles.length;
    }
  }

  async function startHero() {
    if (reduce) return;
    typed.textContent = '';
    await wait(500);
    typeLoop();
    const names = ['[redacted]', 'sh4rron'];
    let n = 0;
    while (true) {
      await wait(4200);
      await scrambleTo(scrambleEl, names[n]);
      n = (n + 1) % names.length;
    }
  }

  /* ---------- loader ---------- */
  const loader = $('.loader');
  const count = $('.loader__count');
  const t0 = performance.now();
  const dur = reduce ? 150 : 1500;
  function load(now) {
    const p = clamp((now - t0) / dur, 0, 1);
    const e = 1 - Math.pow(1 - p, 3);
    count.textContent = Math.round(e * 100);
    loader.style.setProperty('--p', e);
    if (p < 1) requestAnimationFrame(load);
    else setTimeout(() => {
      loader.classList.add('done');
      body.classList.remove('is-loading');
      body.classList.add('ready');
      startHero();
      setTimeout(() => loader.remove(), 1400);
    }, 200);
  }
  requestAnimationFrame(load);

  /* ---------- reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
  $$('.reveal').forEach((el) => io.observe(el));

  /* ---------- nav + menu ---------- */
  const nav = $('.nav');
  const toggle = $('.nav__toggle');
  const menu = $('.menu');
  function setMenu(open) {
    body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) menu.removeAttribute('inert'); else menu.setAttribute('inert', '');
    body.style.overflow = open ? 'hidden' : '';
  }
  toggle.addEventListener('click', () => setMenu(!body.classList.contains('menu-open')));
  $$('a', menu).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  const navLinks = $$('.nav__links a');
  const sectionIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('section[id]').forEach((s) => sectionIO.observe(s));

  /* ---------- scroll-driven bits ---------- */
  const progress = $('.progress');
  let lastY = scrollY;
  let ticking = false;
  function onScroll() {
    const y = scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    nav.classList.toggle('scrolled', y > 40);
    nav.classList.toggle('hide', y > lastY && y > 400 && !body.classList.contains('menu-open'));
    lastY = y;

    const r = statement.getBoundingClientRect();
    const p = clamp((innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35), 0, 1);
    const lit = Math.round(p * wordEls.length);
    wordEls.forEach((w, i) => w.classList.toggle('on', reduce || i < lit));
    ticking = false;
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ---------- hero constellation ---------- */
  const hero = $('.hero');
  const cv = $('.hero__canvas');
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, pts = [];
  const mouse = { x: -9999, y: -9999 };
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(clamp((W * H) / 15000, 24, 95));
    pts = Array.from({ length: n }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3,
      r: Math.random() * 1.4 + 0.5,
    }));
    if (reduce) draw();
  }
  const heroRO = new ResizeObserver(size);
  heroRO.observe(cv);
  hero.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
  hero.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });
  let heroVisible = true;
  const heroIO = new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; });
  heroIO.observe(hero);

  function draw() {
    ctx.clearRect(0, 0, W, H);
    for (const p of pts) {
      if (!reduce) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
        if (d > 0 && d < 150) { p.x += (dx / d) * 1.4; p.y += (dy / d) * 1.4; }
      }
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      ctx.fillStyle = 'rgba(100,255,218,.65)';
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
      for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 125) {
          ctx.strokeStyle = `rgba(100,255,218,${(1 - d / 125) * 0.2})`;
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
    }
  }
  function loop() { if (heroVisible) draw(); requestAnimationFrame(loop); }
  if (!reduce) requestAnimationFrame(loop);

  /* ---------- pointer-only effects ---------- */
  if (fine) {
    body.classList.add('has-cursor');
    const cursor = $('.cursor');
    const dot = $('.cursor__dot');
    const ring = $('.cursor__ring');
    const preview = $('.preview');
    const pCard = $('.preview__card');
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, px = mx, py = my;

    addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate3d(${mx}px,${my}px,0)`;
      cursor.classList.remove('is-out');
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => cursor.classList.add('is-out'));
    document.addEventListener('pointerover', (e) => cursor.classList.toggle('is-hover', !!e.target.closest('a,button,.project')));

    (function follow() {
      rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
      ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
      px += (mx - px) * 0.1; py += (my - py) * 0.1;
      preview.style.transform = `translate3d(${px}px,${py}px,0)`;
      pCard.style.setProperty('--rot', clamp((mx - px) * 0.06, -12, 12) + 'deg');
      requestAnimationFrame(follow);
    })();

    // project preview
    $$('.project').forEach((p) => {
      p.addEventListener('pointerenter', () => {
        pCard.style.setProperty('--c', p.dataset.color);
        $('.preview__big').textContent = p.dataset.short;
        $('.preview__sub').textContent = p.dataset.kind;
        $('.preview__title').textContent = $('.project__title', p).textContent;
        preview.classList.add('show');
      });
      p.addEventListener('pointerleave', () => preview.classList.remove('show'));
    });

    // magnetic buttons
    $$('.magnetic').forEach((b) => {
      const inner = b.firstElementChild;
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        b.style.transform = `translate(${x * 0.25}px,${y * 0.35}px)`;
        inner.style.transform = `translate(${x * 0.12}px,${y * 0.18}px)`;
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; inner.style.transform = ''; });
    });

    // tilt cards
    $$('.card').forEach((c) => {
      c.addEventListener('pointermove', (e) => {
        const r = c.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        c.style.setProperty('--mx', x * 100 + '%');
        c.style.setProperty('--my', y * 100 + '%');
        if (!reduce) c.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 8}deg) rotateY(${(x - 0.5) * 10}deg) translateY(-4px)`;
      });
      c.addEventListener('pointerleave', () => { c.style.transform = ''; });
    });
  }

  $('.year').textContent = new Date().getFullYear();
}
