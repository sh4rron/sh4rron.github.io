/* sh4rron · /linkedin — page bits + "stay_anon", a tiny original dodge game.
   no libs, no tracking. best score lives only in this browser (localStorage). */
{
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const body = document.body;

  requestAnimationFrame(() => requestAnimationFrame(() => body.classList.add('ready')));
  $('.year').textContent = new Date().getFullYear();

  /* ---------- cursor + magnetic (pointer only) ---------- */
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
    document.addEventListener('pointerover', (e) => cursor.classList.toggle('is-hover', !!e.target.closest('a,button')));
    (function follow() {
      rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
      ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
      requestAnimationFrame(follow);
    })();
    $$('.magnetic').forEach((b) => {
      const inner = b.firstElementChild;
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        b.style.transform = `translate(${x * 0.2}px,${y * 0.3}px)`;
        inner.style.transform = `translate(${x * 0.1}px,${y * 0.15}px)`;
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; inner.style.transform = ''; });
    });
  }

  /* ---------- reveal the arcade ---------- */
  const arcade = $('#arcade');
  const playBtn = $('.play-btn');
  let booted = false;
  playBtn.addEventListener('click', () => {
    const open = !arcade.classList.contains('open');
    arcade.classList.toggle('open', open);
    playBtn.setAttribute('aria-expanded', String(open));
    playBtn.firstElementChild.firstChild.textContent = open ? 'ok bet, scroll down ' : 'go play some game while ur here ';
    if (open) {
      arcade.removeAttribute('inert');
      if (!booted) { booted = true; game.init(); }
      game.resize();
      setTimeout(() => arcade.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }), 250);
    } else {
      arcade.setAttribute('inert', '');
      game.pause(true);
    }
  });

  /* ================= stay_anon ================= */
  const game = (() => {
    const cv = $('.arcade__canvas');
    const ctx = cv.getContext('2d');
    const stage = $('.arcade__stage');
    const overlay = $('.overlay');
    const scoreEl = $('.js-score'), bestEl = $('.js-best');
    const C = { teal: '#64ffda', violet: '#8b6cff', pink: '#ff6b8b', ink: '#e6f1ff', muted: '#8892b0' };
    const LEAKS = ['name', 'face', 'addr', 'ip', 'selfie', 'irl pic', 'phone#', 'school', 'gps', 'resume'];
    const GAMEOVER = [
      'you got doxxed 💀', 'ur info is on the timeline now', 'recruiters found u. it\'s over', 'skill issue (affectionate)', 'someone screenshotted that',
    ];

    let W = 0, H = 0, dpr = 1, unit = 1;
    let state = 'start'; // start | play | pause | over
    let player, drops, sparks, stars, keys, pointerX, t, score, shown, spawnT, gemT, speed, last, best, flash, rafId;

    try { best = +localStorage.getItem('stay_anon_best') || 0; } catch { best = 0; }
    bestEl.textContent = best;

    function resize() {
      const r = stage.getBoundingClientRect();
      if (!r.width) return;
      dpr = Math.min(devicePixelRatio || 1, 2);
      const oldW = W || r.width;
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      unit = clamp(Math.min(W, H * 1.2) / 520, 0.62, 1.35);
      if (player) { player.x *= W / oldW; player.y = H - 46 * unit; player.r = 13 * unit; }
      if (!stars || !stars.length) makeStars();
      if (state !== 'play') draw(0);
    }

    function makeStars() {
      stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: rand(0.2, 1) }));
    }

    function reset() {
      player = { x: W / 2, y: H - 46 * unit, r: 13 * unit, vx: 0, trail: [] };
      drops = []; sparks = [];
      keys = { l: false, r: false }; pointerX = null;
      t = 0; score = 0; shown = -1; spawnT = 0.4; gemT = 2.2; speed = 1; flash = 0;
      updateHud();
    }

    function updateHud() {
      const s = Math.floor(score);
      if (s !== shown) { scoreEl.textContent = s; shown = s; }
    }
    function bump(el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

    /* ---- overlay screens ---- */
    function showOverlay(kind) {
      let html;
      if (kind === 'over') {
        const s = Math.floor(score);
        const pb = s > 0 && s >= best;
        html = `<p class="overlay__kicker mono">${pb ? 'new best ✦' : 'game over'}</p>
          <h2 class="overlay__title">${GAMEOVER[Math.floor(Math.random() * GAMEOVER.length)]}</h2>
          <p class="overlay__text">you stayed anon for <b class="accent">${s}</b> pts${pb ? '. lowkey goated' : `. best is ${best}`}</p>
          <button class="btn btn--solid overlay__btn" type="button"><span>run it back</span></button>
          <p class="overlay__keys mono"><span class="kbd">space</span> / <span class="kbd">enter</span> to restart</p>`;
      } else if (kind === 'pause') {
        html = `<p class="overlay__kicker mono">paused</p>
          <h2 class="overlay__title">brb</h2>
          <p class="overlay__text">score's safe. no one saw anything.</p>
          <button class="btn btn--solid overlay__btn" type="button"><span>resume</span></button>
          <p class="overlay__keys mono"><span class="kbd">P</span> / <span class="kbd">space</span> to resume</p>`;
      }
      if (html) overlay.innerHTML = html;
      overlay.dataset.state = kind;
      overlay.classList.remove('is-on'); void overlay.offsetWidth; overlay.classList.add('is-on');
    }
    function hideOverlay() { overlay.classList.remove('is-on'); }

    function start() {
      if (state === 'pause') { state = 'play'; hideOverlay(); last = performance.now(); loop(last); return; }
      reset(); state = 'play'; hideOverlay();
      last = performance.now(); cancelAnimationFrame(rafId); loop(last);
    }
    function pause(force) {
      if (state !== 'play') return;
      state = 'pause'; cancelAnimationFrame(rafId);
      if (!force || arcade.classList.contains('open')) showOverlay('pause');
    }
    function die() {
      state = 'over';
      for (let i = 0; i < 46; i++) spark(player.x, player.y, i % 3 ? C.pink : C.violet, rand(120, 420));
      flash = 1;
      arcade.classList.remove('shake'); void arcade.offsetWidth; arcade.classList.add('shake');
      if (navigator.vibrate) try { navigator.vibrate(60); } catch {}
      const s = Math.floor(score);
      if (s > best) { best = s; bestEl.textContent = best; bump(bestEl); try { localStorage.setItem('stay_anon_best', best); } catch {} }
      // let the explosion play out a bit before the overlay lands
      const end = performance.now() + 650;
      const tail = (now) => {
        const dt = Math.min((now - last) / 1000, 0.05); last = now;
        stepFx(dt); draw(dt);
        if (now < end) rafId = requestAnimationFrame(tail); else showOverlay('over');
      };
      rafId = requestAnimationFrame(tail);
    }

    /* ---- spawning ---- */
    function spawnLeak() {
      const label = LEAKS[Math.floor(Math.random() * LEAKS.length)];
      ctx.font = `600 ${Math.round(13 * unit)}px "JetBrains Mono", ui-monospace, monospace`;
      const w = ctx.measureText(label).width + 22 * unit, h = 26 * unit;
      const wobble = t > 18 && Math.random() < 0.35;
      drops.push({
        kind: 'leak', label, w, h,
        x: rand(w / 2 + 6, W - w / 2 - 6), y: -h,
        vy: rand(150, 230) * unit * speed,
        rot: rand(-0.25, 0.25), vr: rand(-1, 1),
        wob: wobble ? rand(1.5, 3) : 0, phase: rand(0, 6.28), baseX: 0,
      });
      drops[drops.length - 1].baseX = drops[drops.length - 1].x;
    }
    function spawnGem() {
      const r = 10 * unit;
      drops.push({ kind: 'gem', r, x: rand(r + 10, W - r - 10), y: -r, vy: rand(130, 180) * unit * Math.sqrt(speed), rot: 0, vr: 2.4, wob: 1.2, phase: rand(0, 6.28), baseX: 0 });
      drops[drops.length - 1].baseX = drops[drops.length - 1].x;
    }
    function spark(x, y, color, power = 200) {
      const a = rand(0, Math.PI * 2), v = rand(0.3, 1) * power * unit;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, decay: rand(1.2, 2.2), size: rand(1.5, 3.5) * unit, color });
    }

    /* ---- update ---- */
    function step(dt) {
      t += dt;
      speed = 1 + Math.min(t / 40, 1.6);
      score += dt * 10 * speed;

      // input → velocity
      const p = player;
      const maxV = 520 * unit;
      if (pointerX !== null) {
        const target = clamp(pointerX, p.r, W - p.r);
        p.vx = clamp((target - p.x) * 14, -maxV * 1.4, maxV * 1.4);
      } else {
        const dir = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
        p.vx += (dir * maxV - p.vx) * Math.min(dt * 12, 1);
      }
      p.x = clamp(p.x + p.vx * dt, p.r, W - p.r);
      p.trail.unshift({ x: p.x, y: p.y });
      if (p.trail.length > 14) p.trail.pop();

      // spawn
      spawnT -= dt; gemT -= dt;
      if (spawnT <= 0) { spawnLeak(); if (t > 30 && Math.random() < 0.25) spawnLeak(); spawnT = clamp(0.85 - t * 0.012, 0.3, 0.85) * rand(0.7, 1.2); }
      if (gemT <= 0) { spawnGem(); gemT = rand(2.2, 4); }

      // move + collide
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.y += d.vy * dt; d.rot += d.vr * dt;
        if (d.wob) d.x = clamp(d.baseX + Math.sin(t * d.wob + d.phase) * 34 * unit, (d.w || d.r * 2) / 2, W - (d.w || d.r * 2) / 2);
        if (d.kind === 'gem') {
          if (Math.hypot(d.x - p.x, d.y - p.y) < d.r + p.r + 2) {
            drops.splice(i, 1); score += 25;
            for (let k = 0; k < 16; k++) spark(d.x, d.y, k % 2 ? C.teal : C.ink, 180);
            bump(scoreEl); continue;
          }
          if (d.y - d.r > H) drops.splice(i, 1);
        } else {
          // circle vs (slightly forgiving) box
          const hw = d.w / 2 - 3 * unit, hh = d.h / 2 - 3 * unit;
          const cx = clamp(p.x, d.x - hw, d.x + hw), cy = clamp(p.y, d.y - hh, d.y + hh);
          if (Math.hypot(p.x - cx, p.y - cy) < p.r) { die(); return; }
          if (d.y - d.h > H) drops.splice(i, 1);
        }
      }
      stepFx(dt);
      updateHud();
    }
    function stepFx(dt) {
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.96; s.vy = s.vy * 0.96 + 60 * dt;
        s.life -= s.decay * dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      flash = Math.max(0, flash - dt * 2.5);
    }

    /* ---- draw ---- */
    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    function draw(dt) {
      ctx.clearRect(0, 0, W, H);

      // backdrop: drifting dots + grid floor glow
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#061226'); g.addColorStop(1, '#03080f');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const sp = state === 'play' ? speed : 0.35;
      for (const s of stars) {
        if (!reduce) s.y += (dt || 0.016) * s.z * 0.18 * sp;
        if (s.y > 1) { s.y -= 1; s.x = Math.random(); }
        ctx.fillStyle = `rgba(100,255,218,${0.12 + s.z * 0.35})`;
        const len = 1 + s.z * 6 * sp;
        ctx.fillRect(s.x * W, s.y * H, 1.2, len);
      }
      const fy = H - 18 * unit;
      const fg = ctx.createLinearGradient(0, fy - 50 * unit, 0, H);
      fg.addColorStop(0, 'rgba(100,255,218,0)'); fg.addColorStop(1, 'rgba(100,255,218,.10)');
      ctx.fillStyle = fg; ctx.fillRect(0, fy - 50 * unit, W, H);
      ctx.fillStyle = 'rgba(100,255,218,.35)'; ctx.fillRect(0, fy + 10 * unit, W, 1);

      if (player) {
        // drops
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `600 ${Math.round(13 * unit)}px "JetBrains Mono", ui-monospace, monospace`;
        for (const d of drops) {
          ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot * (d.kind === 'gem' ? 1 : 0.35));
          if (d.kind === 'gem') {
            ctx.shadowColor = C.teal; ctx.shadowBlur = 18 * unit;
            ctx.fillStyle = C.teal;
            ctx.beginPath();
            const r = d.r;
            ctx.moveTo(0, -r); ctx.quadraticCurveTo(0, 0, r, 0); ctx.quadraticCurveTo(0, 0, 0, r);
            ctx.quadraticCurveTo(0, 0, -r, 0); ctx.quadraticCurveTo(0, 0, 0, -r); ctx.fill();
          } else {
            ctx.shadowColor = 'rgba(255,107,139,.55)'; ctx.shadowBlur = 16 * unit;
            roundRect(-d.w / 2, -d.h / 2, d.w, d.h, d.h / 2);
            ctx.fillStyle = 'rgba(40,10,24,.92)'; ctx.fill();
            ctx.shadowBlur = 0;
            ctx.lineWidth = 1.4; ctx.strokeStyle = C.pink; ctx.stroke();
            ctx.fillStyle = C.pink; ctx.fillText(d.label, 0, 1);
          }
          ctx.restore();
        }

        // player trail + orb (hidden once doxxed)
        const p = player;
        if (state !== 'over') {
          for (let i = p.trail.length - 1; i >= 0; i--) {
            const q = p.trail[i], k = 1 - i / p.trail.length;
            ctx.fillStyle = `rgba(100,255,218,${k * 0.18})`;
            ctx.beginPath(); ctx.arc(q.x, q.y + i * 2.2 * unit, p.r * (0.35 + k * 0.6), 0, Math.PI * 2); ctx.fill();
          }
          const tilt = clamp(p.vx / (520 * unit), -1, 1);
          ctx.save(); ctx.translate(p.x, p.y);
          ctx.shadowColor = C.teal; ctx.shadowBlur = 26 * unit;
          const og = ctx.createRadialGradient(-p.r * 0.3, -p.r * 0.4, 1, 0, 0, p.r);
          og.addColorStop(0, '#eafffa'); og.addColorStop(0.45, C.teal); og.addColorStop(1, '#2bb59a');
          ctx.fillStyle = og;
          ctx.beginPath(); ctx.ellipse(0, 0, p.r * (1 + Math.abs(tilt) * 0.12), p.r * (1 - Math.abs(tilt) * 0.08), 0, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
          // little sunglasses: incognito mode
          ctx.fillStyle = '#050d1a';
          const ex = tilt * p.r * 0.25;
          roundRect(-p.r * 0.72 + ex, -p.r * 0.22, p.r * 0.62, p.r * 0.36, p.r * 0.14); ctx.fill();
          roundRect(p.r * 0.1 + ex, -p.r * 0.22, p.r * 0.62, p.r * 0.36, p.r * 0.14); ctx.fill();
          ctx.fillRect(-p.r * 0.12 + ex, -p.r * 0.14, p.r * 0.24, p.r * 0.08);
          ctx.restore();
        }

        // sparks
        for (const s of sparks) {
          ctx.globalAlpha = Math.max(0, s.life);
          ctx.fillStyle = s.color;
          ctx.beginPath(); ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      if (flash > 0) { ctx.fillStyle = `rgba(255,107,139,${flash * 0.25})`; ctx.fillRect(0, 0, W, H); }
    }

    function loop(now) {
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      step(dt);
      if (state !== 'play') return;
      draw(dt);
      rafId = requestAnimationFrame(loop);
    }

    // idle animation behind the start/pause overlay
    function idle(now) {
      if (state === 'start' || state === 'over' || state === 'pause') {
        if (state === 'start') { const dt = Math.min((now - (idle.l || now)) / 1000, 0.05); idle.l = now; draw(dt); }
      }
      requestAnimationFrame(idle);
    }

    /* ---- input ---- */
    function bind() {
      overlay.addEventListener('click', (e) => { if (e.target.closest('.overlay__btn')) start(); });
      addEventListener('keydown', (e) => {
        if (!arcade.classList.contains('open')) return;
        const k = e.key.toLowerCase();
        const inGame = state === 'play';
        if (k === 'arrowleft' || k === 'a') { keys.l = true; if (inGame) e.preventDefault(); }
        else if (k === 'arrowright' || k === 'd') { keys.r = true; if (inGame) e.preventDefault(); }
        else if (k === 'p' || k === 'escape') { if (state === 'play') pause(); else if (state === 'pause' && k === 'p') start(); }
        else if ((k === ' ' || k === 'enter') && state !== 'play') {
          if (e.target.closest && e.target.closest('button,a') && !e.target.closest('.overlay')) return;
          e.preventDefault(); start();
        } else if (k === ' ' && inGame) e.preventDefault();
      });
      addEventListener('keyup', (e) => {
        const k = e.key.toLowerCase();
        if (k === 'arrowleft' || k === 'a') keys.l = false;
        if (k === 'arrowright' || k === 'd') keys.r = false;
      });
      const toLocal = (e) => e.clientX - cv.getBoundingClientRect().left;
      cv.addEventListener('pointerdown', (e) => {
        if (state !== 'play') return;
        cv.setPointerCapture(e.pointerId); pointerX = toLocal(e);
      });
      cv.addEventListener('pointermove', (e) => {
        if (state !== 'play') return;
        if (e.pointerType === 'mouse' || cv.hasPointerCapture(e.pointerId)) pointerX = toLocal(e);
      });
      const release = (e) => { if (e.pointerType !== 'mouse') pointerX = null; };
      cv.addEventListener('pointerup', release);
      cv.addEventListener('pointercancel', release);
      cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') pointerX = null; });
      addEventListener('blur', () => { keys.l = keys.r = false; pause(); });
      document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
      new ResizeObserver(resize).observe(stage);
      // pause when scrolled out of view
      new IntersectionObserver(([en]) => { if (!en.isIntersecting) pause(); }, { threshold: 0.25 }).observe(stage);
    }

    function init() {
      bind(); resize(); reset(); requestAnimationFrame(idle);
    }

    return { init, resize, pause, get state() { return state; } };
  })();
}
