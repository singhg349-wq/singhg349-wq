// The books drift around the room, then fly to their places on the shelf as you scroll.
// Where each one lives is decided by the ordinary page layout, so with no script or with
// reduced motion this is simply a tidy shelf.
(() => {
  const root = document.documentElement, room = document.getElementById('room'), view = room.firstElementChild;
  const wrap = document.getElementById('books'), card = document.getElementById('card'), tidy = document.getElementById('tidy');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
  // Resting places in the air, as fractions of the room.
  const AIR = [[.79, .17], [.93, .24], [.68, .42], [.82, .47], [.95, .56], [.54, .5], [.4, .53], [.26, .55], [.11, .58], [.19, .83], [.34, .82], [.49, .84], [.65, .79], [.82, .84]];
  const SMALL = [[.15, .42], [.4, .4], [.64, .43], [.87, .41], [.13, .58], [.36, .56], [.61, .59], [.86, .57], [.16, .77], [.41, .75], [.65, .78], [.88, .76], [.3, .92], [.74, .93]];
  const books = [...wrap.querySelectorAll('.book')].map((el, i) => ({ el, i, lift: 0, x: 0, y: 0, shown: '', w: 0, turn: 0 }));
  let W = 0, H = 0, unit = 1, now01 = 0, goal = 0, picked = null, over = null, frame = 0, last = 0, seen = true, live = false;
  let px = 0, py = 0, sx = 0, sy = 0;

  function measure() {
    live = !still.matches;
    root.classList.toggle('live', live);
    tidy.hidden = !live;
    W = view.clientWidth; H = view.clientHeight;
    // Shrink the books until the whole shelf and its note fit on this screen.
    for (let fit = 1; fit > 0.45; fit -= 0.025) {
      wrap.style.setProperty('--fit', live ? fit : 1);
      if (!live || wrap.offsetTop + wrap.offsetHeight + (getComputedStyle(card).position === 'absolute' ? 0 : card.offsetHeight + 18) <= H && wrap.offsetTop > view.querySelector('header').offsetHeight + 34) break;
    }
    unit = books[0].el.firstElementChild.offsetWidth;
    const base = view.getBoundingClientRect();
    books.forEach(b => {
      b.el.style.transform = 'none';
      const r = b.el.getBoundingClientRect();
      b.w = b.el.firstElementChild.offsetWidth;
      b.x = r.left - base.left + r.width / 2; b.y = r.top - base.top + r.height / 2;
    });
    run();
  }

  function pick(b) {
    picked = b;
    if (b) {
      card.classList.toggle('low', b.y < H * 0.62);
      const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
      card.replaceChildren(document.createElement('div')); card.firstChild.append(make('strong', b.el.querySelector('em').textContent), make('span', b.el.querySelector('small').textContent), make('p', b.el.dataset.about));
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
      const spot = b.i * 5 % air.length, [ax, ay] = air[spot], small = (W < 700 ? Math.min(W * 0.19, H * 0.115) : clamp(W * 0.092, 84, 150)) / unit;
      const ry = [24, -28, 32, -20, 28][b.i % 5], rz = [-9, 8, 11, -12, 6, -5][b.i % 6];
      const t = ease(clamp((now01 - 0.06 - b.i * 0.026) / 0.55, 0, 1)), f = 1 - t;
      const want = b === picked ? 1 : b === over && !picked ? 0.9 : 0;
      b.lift += (want - b.lift) * (1 - Math.exp(-dt / 110));
      if (!live) b.lift = want;
      if (Math.abs(want - b.lift) > 0.002) busy = true;
      const beat = time * (0.42 + (b.i % 7) * 0.035) + b.i * 1.9, near = 1 - (b.i % 3) * 0.2, up = b.lift;
      // On the shelf a chosen book turns to show its cover, and steps in from the edge if it has to.
      const inward = clamp(b.x, b.w * 0.62 + 8, W - b.w * 0.62 - 8) - b.x;
      const dx = (ax * W - b.x + Math.sin(beat) * 14 + sx * 26 * near) * f + inward * up * t;
      const dy = (ay * H - b.y + Math.cos(beat * 1.2) * 17 + sy * 20 * near) * f - up * 12 - Math.sin(Math.PI * t) * H * 0.05;
      const deep = (-b.w / 2) * t * (1 - up) + up * 90;
      const turnY = (ry + Math.sin(beat * 0.8) * 13) * f * (1 - up * 0.8) + 90 * t * (1 - up) + 8 * up * t + 180 * Math.sin(Math.PI * t) * 0.3 * (1 - up);
      const size = (small + (0.3 * up)) * f + t;
      const next = `perspective(1400px) translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,${deep.toFixed(1)}px) scale3d(${size.toFixed(4)},${size.toFixed(4)},${size.toFixed(4)}) rotateY(${turnY.toFixed(2)}deg) rotateX(${((Math.cos(beat) * 9 - sy * 5) * f * (1 - up)).toFixed(2)}deg) rotateZ(${((rz + Math.sin(beat * 0.7) * 4) * f * (1 - up)).toFixed(2)}deg)`;
      const front = up > 0.02 ? 2 : 0;
      if (b.front !== front) b.el.style.zIndex = b.front = front;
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
