// The books drift around the room, then fly to their places on the shelf as you scroll.
// Where each one lives is decided by the ordinary page layout, so with no script or with
// reduced motion this is simply a tidy shelf.
(() => {
  const root = document.documentElement, room = document.getElementById('room'), view = room.firstElementChild;
  const wrap = document.getElementById('books'), card = document.getElementById('card'), tidy = document.getElementById('tidy');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
  // Resting places in the air, as fractions of the room, with a depth and a tilt.
  const AIR = [[.7, .44, 160, 24, -9], [.5, .5, -60, -28, 8], [.9, .67, -220, 32, 11], [.36, .74, 60, -20, -12],
    [.16, .62, -120, 30, 7], [.68, .8, 90, 22, -6], [.9, .3, -160, -34, 12]];
  const SMALL = [[.72, .43, 60, 24, -9], [.27, .5, -30, -28, 8], [.82, .7, -90, 32, 11], [.5, .63, 40, -20, -12],
    [.2, .75, -60, 30, 7], [.55, .85, 30, 22, -6], [.88, .54, -160, -34, 12]];
  const books = [...wrap.querySelectorAll('.book')].map((el, i) => ({ el, i, lift: 0, x: 0, y: 0, shown: '' }));
  let W = 0, H = 0, now01 = 0, goal = 0, picked = null, over = null, frame = 0, last = 0, seen = true, live = false;
  let px = 0, py = 0, sx = 0, sy = 0;

  function measure() {
    live = !still.matches;
    root.classList.toggle('live', live);
    tidy.hidden = !live;
    W = view.clientWidth; H = view.clientHeight;
    // Shrink the books until the whole shelf and its note fit on this screen.
    for (let fit = 1; fit > 0.45; fit -= 0.05) {
      wrap.style.setProperty('--fit', live ? fit : 1);
      if (!live || wrap.offsetTop + wrap.offsetHeight + card.offsetHeight + 24 <= H && wrap.offsetTop > view.querySelector('header').offsetHeight + 40) break;
    }
    const base = view.getBoundingClientRect();
    books.forEach(b => {
      b.el.style.transform = 'none';
      const r = b.el.getBoundingClientRect();
      b.x = r.left - base.left + r.width / 2; b.y = r.top - base.top + r.height / 2;
    });
    run();
  }

  function pick(b) {
    picked = b;
    if (b) {
      const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
      card.replaceChildren(make('strong', b.el.querySelector('em').textContent), make('span', b.el.querySelector('small').textContent), make('p', b.el.dataset.about));
    } else card.replaceChildren();
    run();
  }

  function tick(now) {
    frame = 0;
    const dt = Math.min(50, now - last), time = now / 1000;
    last = now;
    goal = live ? clamp((scrollY - room.offsetTop) / Math.max(1, (room.offsetHeight - H) * 0.82), 0, 1) : 1;
    now01 = live ? now01 + (goal - now01) * (1 - Math.exp(-dt / 130)) : 1;
    sx += (px - sx) * (1 - Math.exp(-dt / 220)); sy += (py - sy) * (1 - Math.exp(-dt / 220));
    wrap.style.setProperty('--in', ease(clamp((now01 - 0.62) / 0.3, 0, 1)).toFixed(3));
    const air = W < 700 ? SMALL : AIR;
    let busy = live;
    books.forEach(b => {
      const [ax, ay, az, ry, rz] = air[b.i % air.length];
      const t = ease(clamp((now01 - 0.1 - b.i * 0.045) / 0.55, 0, 1)), f = 1 - t;
      const want = b === picked ? 1 : b === over ? 0.55 : 0;
      b.lift += (want - b.lift) * (1 - Math.exp(-dt / 90));
      if (Math.abs(want - b.lift) > 0.002) busy = true;
      const beat = time * (0.42 + b.i * 0.035) + b.i * 1.9, near = 1 + az / 900;
      const dx = (ax * W - b.x + Math.sin(beat) * 16 + sx * 26 * near) * f;
      const dy = (ay * H - b.y + Math.cos(beat * 1.2) * 20 + sy * 20 * near) * f - b.lift * (10 + 14 * t) - Math.sin(Math.PI * t) * H * 0.06;
      const spin = Math.sin(Math.PI * t) * (b.i % 2 ? 50 : -50);
      const turnY = (ry + Math.sin(beat * 0.8) * 13) * f * (1 - b.lift * 0.8) + spin - 20 * b.lift * t;
      const next = `translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,${(az * f + b.lift * 130).toFixed(1)}px) rotateY(${turnY.toFixed(2)}deg) rotateX(${((Math.cos(beat) * 9 - sy * 5) * f * (1 - b.lift)).toFixed(2)}deg) rotateZ(${((rz + Math.sin(beat * 0.7) * 4) * f * (1 - b.lift)).toFixed(2)}deg)`;
      if (next !== b.shown) b.el.style.transform = b.shown = next;
    });
    const tidied = goal > 0.5;
    if (tidy.dataset.done !== String(tidied)) { tidy.dataset.done = tidied; tidy.textContent = tidied ? 'Let them float' : 'Tidy the shelf'; }
    if (busy) run();
  }
  function run() { if (!frame && seen && !document.hidden) frame = requestAnimationFrame(tick); }

  books.forEach(b => {
    b.el.addEventListener('click', e => { e.stopPropagation(); pick(picked === b ? null : b); });
    b.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { over = b; run(); } });
    b.el.addEventListener('pointerleave', () => { if (over === b) over = null; run(); });
  });
  view.addEventListener('click', e => { if (!e.target.closest('a,button')) pick(null); });
  addEventListener('keydown', e => { if (e.key === 'Escape') pick(null); });
  tidy.addEventListener('click', () => scrollTo({ top: goal > 0.5 ? 0 : room.offsetTop + room.offsetHeight - H, behavior: 'smooth' }));
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
  addEventListener('scroll', run, { passive: true });
  document.addEventListener('visibilitychange', run);
  still.addEventListener('change', measure);
  new IntersectionObserver(l => { seen = l[0].isIntersecting; run(); }).observe(view);
  document.fonts.ready.then(() => { new ResizeObserver(measure).observe(view); });
})();
