(() => {
  const canvas = document.getElementById('globe');
  const read = document.getElementById('read');
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof GLOBE === 'undefined') return;

  // Colours for each band of warming, in thousandths of a degree per decade.
  const LIMITS = [-150, -40, 60, 130, 200, 280, 380, 520];
  const COLOURS = ['#3fb6e8', '#7fcfec', '#bfe3ee', '#ffe6da', '#ffc0a8', '#ff9474', '#ff6a55', '#ff4048', '#ff2f6d'];
  const RAD = Math.PI / 180;

  // Unit-sphere position of every dot, grouped by colour and by land or sea.
  const groups = new Map();
  GLOBE.rows.forEach((row, r) => {
    const lat = GLOBE.lat0 + r * GLOBE.step;
    row.forEach((value, i) => {
      const lon = -180 + (i + 0.5) * 360 / row.length;
      let c = LIMITS.findIndex(limit => value < limit);
      if (c < 0) c = LIMITS.length;
      const isLand = GLOBE.land[r][i] === '1';
      const key = c * 2 + (isLand ? 1 : 0);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(
        Math.cos(lat * RAD) * Math.sin(lon * RAD),
        Math.sin(lat * RAD),
        Math.cos(lat * RAD) * Math.cos(lon * RAD));
    });
  });

  let size = 0, radius = 0, turn = 100 * RAD, tilt = 38 * RAD;
  let held = null, spin = 0, visible = true, frame = 0, last = 0, pointing = false;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    size = canvas.clientWidth;
    canvas.width = canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    radius = size * 0.47;
    draw();
  }

  function draw() {
    const mid = size / 2;
    const ct = Math.cos(turn), st = Math.sin(turn), cl = Math.cos(tilt), sl = Math.sin(tilt);
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#2b1430';
    ctx.beginPath();
    ctx.arc(mid, mid, radius * 1.012, 0, 7);
    ctx.fill();
    const unit = radius * GLOBE.step * RAD;
    for (const [key, pts] of groups) {
      ctx.fillStyle = COLOURS[key >> 1];
      const dot = unit * (key & 1 ? 0.46 : 0.16);
      ctx.beginPath();
      for (let i = 0; i < pts.length; i += 3) {
        const x = pts[i] * ct + pts[i + 2] * st;
        const z0 = pts[i + 2] * ct - pts[i] * st;
        const z = pts[i + 1] * sl + z0 * cl;
        if (z < 0.02) continue;
        const y = pts[i + 1] * cl - z0 * sl;
        const px = mid + x * radius, py = mid - y * radius, s = dot * (0.35 + 0.65 * z);
        if (s < 1.6) ctx.rect(px - s, py - s, s * 2, s * 2);
        else {
          ctx.moveTo(px + s, py);
          ctx.arc(px, py, s, 0, 6.2832);
        }
      }
      ctx.fill();
    }
  }

  function tick(now) {
    frame = 0;
    // Thirty frames a second is plenty for a slow turn.
    if (!held && Math.abs(spin) < 1e-4 && now - last < 30) return run();
    const dt = Math.min(50, now - last);
    last = now;
    if (!held && !pointing) {
      spin *= Math.pow(0.996, dt);
      turn += (spin - (still.matches ? 0 : 0.00005)) * dt;
      draw();
    }
    run();
  }
  const run = () => {
    if (frame || !visible || document.hidden) return;
    if (still.matches && !held && Math.abs(spin) < 1e-6) return;
    frame = requestAnimationFrame(tick);
  };

  function place(event) {
    const box = canvas.getBoundingClientRect();
    const x = (event.clientX - box.left - size / 2) / radius;
    const y = -(event.clientY - box.top - size / 2) / radius;
    const d = x * x + y * y;
    if (d >= 0.99) return null;
    const z = Math.sqrt(1 - d);
    const up = y * Math.cos(tilt) + z * Math.sin(tilt);
    const out = z * Math.cos(tilt) - y * Math.sin(tilt);
    const px = x * Math.cos(turn) - out * Math.sin(turn);
    const pz = x * Math.sin(turn) + out * Math.cos(turn);
    return { lat: Math.asin(up) / RAD, lon: Math.atan2(px, pz) / RAD };
  }

  function show(at) {
    const r = Math.max(0, Math.min(GLOBE.rows.length - 1, Math.round((at.lat - GLOBE.lat0) / GLOBE.step)));
    const row = GLOBE.rows[r];
    const value = row[Math.min(row.length - 1, Math.floor((at.lon + 180) / 360 * row.length))] / 1000;
    const strong = document.createElement('strong');
    strong.textContent = (value < 0 ? '−' : '+') + Math.abs(value).toFixed(2) + ' °C';
    const where = Math.abs(Math.round(at.lat)) + '°' + (at.lat < 0 ? 'S' : 'N') + ', ' +
      Math.abs(Math.round(at.lon)) + '°' + (at.lon < 0 ? 'W' : 'E');
    read.replaceChildren(strong, ' per decade at ' + where);
  }

  canvas.addEventListener('pointerdown', e => {
    held = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    spin = 0;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('held');
    const at = place(e);
    if (at) show(at);
  });
  canvas.addEventListener('pointermove', e => {
    if (held) {
      const dx = (e.clientX - held.x) / radius, dt = Math.max(1, e.timeStamp - held.t);
      turn -= dx;
      if (e.pointerType === 'mouse') tilt = Math.max(-1.4, Math.min(1.4, tilt + (e.clientY - held.y) / radius));
      spin = Math.max(-0.004, Math.min(0.004, -dx / dt));
      held = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      draw();
    } else if (e.pointerType === 'mouse') {
      const at = place(e);
      pointing = !!at;
      if (at) show(at);
      else run();
    }
  });
  const release = () => { held = null; pointing = false; canvas.classList.remove('held'); run(); };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => { if (!held) { pointing = false; run(); } });
  document.addEventListener('visibilitychange', run);
  still.addEventListener('change', run);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; run(); }).observe(canvas);
})();
