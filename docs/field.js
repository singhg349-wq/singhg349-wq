// A field of dots drawn with WebGL. On the home page one long scroll turns the globe to
// India, flies a trail to Edmonton, then breaks the globe apart into the word MAIA.
// On the club page the dots burst out of a single dot. With reduced motion the globe
// just sits in the first screen and the sections stack like a normal page.
(() => {
  const canvas = document.getElementById('field');
  const gl = canvas.getContext('webgl', { antialias: true, premultipliedAlpha: true });
  const root = document.documentElement;
  const stage = document.getElementById('stage');
  if (!gl) return;
  const home = typeof GLOBE !== 'undefined';
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const RAD = Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };

  // Colours for each band of warming, in thousandths of a degree per decade.
  const LIMITS = [-150, -40, 60, 130, 200, 280, 380, 520];
  const COLOURS = ['7d6a84', '9d8ba3', 'cbbcc9', 'ffe9df', 'ffcdb9', 'ffa78f', 'ff8370', 'ff6a59', 'ff5a4a']
    .map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255));

  const sphere = [], look = [];
  if (home) {
    GLOBE.rows.forEach((row, r) => {
      const lat = (GLOBE.lat0 + r * GLOBE.step) * RAD;
      row.forEach((value, i) => {
        const lon = (-180 + (i + 0.5) * 360 / row.length) * RAD;
        let c = LIMITS.findIndex(limit => value < limit);
        if (c < 0) c = LIMITS.length;
        sphere.push(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
        look.push(...COLOURS[c], GLOBE.land[r][i] === '1' ? 0.46 : 0.16, Math.random());
      });
    });
  } else {
    for (let i = 0; i < 9000; i++) {
      const y = 1 - 2 * (i + 0.5) / 9000, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      sphere.push(r * Math.sin(a), y, r * Math.cos(a));
      look.push(0.15, 0.04, 0.07, 0.4, Math.random());
    }
  }
  const count = sphere.length / 3;

  // The trail between the two places I have called home, raised off the ground.
  const INDIA = { lat: 28.6, lon: 77.2 }, EDMONTON = { lat: 53.5, lon: -113.5 };
  const point = p => [Math.cos(p.lat * RAD) * Math.sin(p.lon * RAD), Math.sin(p.lat * RAD), Math.cos(p.lat * RAD) * Math.cos(p.lon * RAD)];
  const trail = [], TRAIL = 420;
  {
    const a = point(INDIA), b = point(EDMONTON), w = Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
    for (let i = 0; i < TRAIL; i++) {
      const f = i / (TRAIL - 1), lift = 1.012 + 0.2 * Math.sin(Math.PI * f);
      const ka = Math.sin((1 - f) * w) / Math.sin(w) * lift, kb = Math.sin(f * w) / Math.sin(w) * lift;
      trail.push(a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb, f);
    }
  }

  const program = (vs, fs) => {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, 'precision highp float;' + src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  };

  const dots = program(`
    attribute vec3 ball; attribute vec4 paint; attribute float seed; attribute vec2 word;
    uniform vec2 res, mid, mouse; uniform vec4 rot;
    uniform float radius, unit, cell, morph, wipe, time, dpr;
    varying vec4 colour;
    void main() {
      float x = ball.x * rot.x + ball.z * rot.y;
      float z0 = ball.z * rot.x - ball.x * rot.y;
      float z = ball.y * rot.w + z0 * rot.z;
      float y = ball.y * rot.z - z0 * rot.w;
      float t = smoothstep(seed * .42, seed * .42 + .58, morph);
      vec2 a = mid + vec2(x, -y) * radius;
      vec2 b = word;
      b.y += sin(time * 1.3 + word.x * .011) * 3.0 * t;
      vec2 way = b - a;
      float air = sin(3.14159 * t);
      vec2 p = mix(a, b, t) + vec2(-way.y, way.x) * air * (seed - .5) * .6;
      vec2 push = p - mouse;
      float d = length(push);
      p += push / max(d, 1.) * (1. - smoothstep(0., 150., d)) * 58. * t;
      float front = smoothstep(0., .08, z);
      float s = mix(unit * paint.w * (.35 + .65 * z) * front, cell, t) * (1. + air * .9);
      gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.);
      gl_PointSize = s * 2. * dpr;
      vec3 ink = vec3(.149, .039, .071);
      colour = vec4(mix(paint.rgb, ink, smoothstep(-14., 14., wipe - length(p - mid))), mix(front, 1., t));
    }`, `
    varying vec4 colour;
    void main() {
      float d = length(gl_PointCoord - .5);
      float a = (1. - smoothstep(.4, .5, d)) * colour.a;
      if (a < .01) discard;
      gl_FragColor = vec4(colour.rgb * a, a);
    }`);

  // The dark ball behind the dots, lit from the upper left, with a thin glow at its edge.
  const ball = home && program(`
    attribute vec2 corner; uniform vec2 res, mid; uniform float radius; varying vec2 at;
    void main() { at = corner * 1.35; vec2 p = mid + at * radius;
      gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.); }`, `
    uniform float fade; varying vec2 at;
    void main() {
      float d = length(at);
      float light = clamp(1. - length(at - vec2(-.45, -.5)) * .62, 0., 1.);
      vec3 body = mix(vec3(.11, .045, .12), vec3(.34, .13, .30), light);
      float inside = 1. - smoothstep(1.008, 1.016, d);
      float glow = pow(clamp(1. - (d - 1.) / .33, 0., 1.), 3.) * .5 * (1. - inside) * (.35 + light);
      vec3 c = body * inside + vec3(1., .42, .42) * glow;
      gl_FragColor = vec4(c, inside + glow * .4) * fade;
    }`);
  // A coral circle that grows from behind the globe until it fills the screen.
  const flood = home && program(`
    attribute vec2 corner; varying vec2 at; uniform vec2 res;
    void main() { at = (corner * .5 + .5) * res; gl_Position = vec4(corner.x, -corner.y, 0., 1.); }`, `
    uniform vec2 mid; uniform float wipe; varying vec2 at;
    void main() { float a = smoothstep(-1., 1., wipe - length(at - mid)); gl_FragColor = vec4(vec3(1., .353, .29) * a, a); }`);

  const route = home && program(`
    attribute vec4 spot; uniform vec2 res, mid; uniform vec4 rot; uniform float radius, head, fade, dpr, pins;
    varying float alpha;
    void main() {
      float x = spot.x * rot.x + spot.z * rot.y, z0 = spot.z * rot.x - spot.x * rot.y;
      float z = spot.y * rot.w + z0 * rot.z, y = spot.y * rot.z - z0 * rot.w;
      vec2 p = mid + vec2(x, -y) * radius;
      gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.);
      float lead = 1. - smoothstep(0., .07, abs(spot.w - head));
      gl_PointSize = (pins > .5 ? max(13., radius * .055) : 3.2 + lead * 5.) * dpr;
      alpha = step(spot.w, head + .0005) * fade * (z > 0. || x * x + y * y > 1. ? 1. : 0.);
    }`, `
    varying float alpha; uniform float pins;
    void main() {
      float d = length(gl_PointCoord - .5);
      float a = (1. - smoothstep(.42, .5, d)) * alpha;
      if (pins > .5) a *= max(1. - smoothstep(.17, .22, d), smoothstep(.34, .38, d));
      if (a < .01) discard;
      gl_FragColor = vec4(vec3(1., .96, .93) * a, a);
    }`);
  if (!dots) return;
  root.classList.add('gl');

  const buffer = (data) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    return b;
  };
  const sphereBuf = buffer(sphere), lookBuf = buffer(look), cornerBuf = buffer([-1, -1, 1, -1, -1, 1, 1, 1]);
  const trailBuf = buffer(trail), pinBuf = buffer([...point(INDIA), 0, ...point(EDMONTON), 1].map((v, i) => i % 4 === 3 ? v : v * 1.012));
  const wordBuf = gl.createBuffer();
  const uniforms = new Map();
  const at = (p, name) => {
    if (!uniforms.has(p)) uniforms.set(p, {});
    const known = uniforms.get(p);
    return name in known ? known[name] : (known[name] = gl.getUniformLocation(p, name));
  };
  const feed = (p, name, buf, size, stride = 0, offset = 0) => {
    const loc = gl.getAttribLocation(p, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
  };

  // Each panel of the opening fades in and out over its own stretch of the scroll.
  const panels = home ? [['hero', -1, -1, 0.05, 0.12], ['india', 0.17, 0.24, 0.36, 0.42], ['edmonton', 0.5, 0.57, 0.67, 0.73], ['maia', 0.87, 0.94, 2, 3]]
    .map(([id, ...at]) => ({ el: document.getElementById(id), at, shown: -1 })) : [];
  let W = 0, H = 0, P = 0, dpr = 1, radius = 0, midX = 0, midY = 0, cell = 2, pinned = false, laid = '';
  let turn = 100 * RAD, tilt = 38 * RAD, spin = 0;
  let held = null, pointing = false, visible = true, frame = 0, last = 0, born = 0, morph = 0, goal = 0, now01 = 0;
  let turnNow = turn, tiltNow = tilt;
  let mouse = [-9999, -9999];

  // Fill the letters with exactly one place per dot.
  function layWord() {
        const key = `${W}x${P}`;
    if (key === laid) return;
    laid = key;
    const gutter = Math.max(W * 0.06, 20), boxW = W - gutter * 2;
    const top = Math.max(P * 0.1, 64);
    // Stay clear of the text under the word, however tall it is on this screen.
    const boxH = Math.max(60, Math.min(P * 0.5, document.querySelector('.row').offsetTop - top - 24));
    const pad = document.createElement('canvas');
    pad.width = Math.ceil(W); pad.height = Math.ceil(P);
    const c = pad.getContext('2d', { willReadFrequently: true });
    const font = px => `900 ${px}px Anybody, Impact, sans-serif`;
    try { c.fontStretch = 'ultra-expanded'; } catch { /* older browsers use the normal width */ }
    c.font = font(200);
    // One line or two, whichever gives bigger letters.
    const [px, widest, lines] = [['MAIA'], ['MA', 'IA']].map(set => {
      const wide = Math.max(...set.map(l => c.measureText(l).width)) / 200;
      return [Math.min(boxW / wide, boxH / (0.7 + 0.8 * (set.length - 1))), wide, set];
    }).sort((a, b) => b[0] - a[0])[0];
    c.font = font(px);
    c.textAlign = 'center';
    const lineH = px * 0.8, used = px * 0.7 + lineH * (lines.length - 1);
    const sx = Math.min(1.45, boxW / (widest * px));
    c.setTransform(sx, 0, 0, 1, W / 2, 0);
    lines.forEach((l, i) => c.fillText(l, 0, top + (boxH - used) / 2 + px * 0.7 + i * lineH));
    const data = c.getImageData(0, 0, pad.width, pad.height).data;
    const spots = gap => {
      const out = [];
      for (let y = gap / 2, r = 0; y < pad.height; y += gap * 0.866, r++)
        for (let x = (r % 2) * gap / 2; x < pad.width; x += gap)
          if (data[(Math.floor(y) * pad.width + Math.floor(x)) * 4 + 3] > 120) out.push([x, y]);
      return out;
    };
    let lo = 1, hi = 40;
    for (let i = 0; i < 14; i++) { const g = (lo + hi) / 2; spots(g).length > count ? lo = g : hi = g; }
    const list = spots(hi);
    cell = hi * 0.47;
    // Pair dots and places from left to right, loosely, so the flight reads as one sweep.
    const loose = (n, x) => Array.from({ length: n }, (_, i) => [i, x(i) + (Math.random() - 0.5) * 0.9]).sort((a, b) => a[1] - b[1]).map(v => v[0]);
    const lon = EDMONTON.lon * RAD, wide = boxW / 2;
    const from = loose(count, i => sphere[i * 3] * Math.cos(lon) - sphere[i * 3 + 2] * Math.sin(lon));
    const to = loose(list.length, i => (list[i][0] - W / 2) / wide);
    const word = new Float32Array(count * 2);
    if (list.length) from.forEach((dot, i) => word.set(list[to[Math.floor(i * list.length / count)]], dot * 2));
    gl.bindBuffer(gl.ARRAY_BUFFER, wordBuf);
    gl.bufferData(gl.ARRAY_BUFFER, word, gl.STATIC_DRAW);
  }

  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    pinned = home && !still.matches;
    root.classList.toggle('pinned', pinned);
    P = home ? document.getElementById('maia').clientHeight : H;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (home) {
      const phone = W < 860;
      radius = phone ? Math.min(W * 0.46, P * 0.25) : Math.min(W * 0.36, P * 0.62);
      midX = phone ? W * 0.56 : W * 0.74;
      midY = phone ? radius + 62 : P * 0.5;
    } else { radius = 7; midX = W / 2; midY = H * 0.36; P = H; }
    layWord();
    draw();
  }

  function draw() {
    if (!W) return;
    let head = 0, wipe = -99, swell = 1;
    if (home) {
      // Turn to India, then up over the pole to Edmonton, then let go.
      const there = ease(now01, 0.07, 0.24), back = ease(now01, 0.38, 0.58);
      let india = -INDIA.lon * RAD;
      india += Math.round((turn - india) / (2 * Math.PI)) * 2 * Math.PI;
      turnNow = mix(mix(turn, india, there), india - (360 + EDMONTON.lon - INDIA.lon) * RAD, back);
      tiltNow = mix(mix(tilt, 20 * RAD, there), 42 * RAD, back) + Math.sin(Math.PI * back) * 0.42;
      head = back;
      morph = pinned ? clamp((now01 - 0.7) / 0.24, 0, 1) : 0;
      swell = 1 + 0.06 * Math.sin(Math.PI * back) + 0.05 * there;
      wipe = ease(now01, 0.71, 0.92) * Math.hypot(Math.max(midX, W - midX), Math.max(midY, H - midY)) * 1.06 - 12;
      canvas.style.cursor = morph > 0.95 ? 'pointer' : now01 > 0.06 ? 'default' : '';
    } else {
      turnNow = turn; tiltNow = tilt;
      morph = still.matches ? 1 : clamp((performance.now() - born - 350) / 2300, 0, 1);
    }
    const size = radius * swell, rot = [Math.cos(turnNow), Math.sin(turnNow), Math.cos(tiltNow), Math.sin(tiltNow)];
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (flood && wipe > 0) {
      gl.useProgram(flood);
      feed(flood, 'corner', cornerBuf, 2);
      gl.uniform2f(at(flood, 'res'), W, H);
      gl.uniform2f(at(flood, 'mid'), midX, midY);
      gl.uniform1f(at(flood, 'wipe'), wipe);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (ball && morph < 0.2) {
      gl.useProgram(ball);
      feed(ball, 'corner', cornerBuf, 2);
      gl.uniform2f(at(ball, 'res'), W, H);
      gl.uniform2f(at(ball, 'mid'), midX, midY);
      gl.uniform1f(at(ball, 'radius'), size);
      gl.uniform1f(at(ball, 'fade'), 1 - morph * 5);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.useProgram(dots);
    feed(dots, 'ball', sphereBuf, 3);
    feed(dots, 'paint', lookBuf, 4, 20, 0);
    feed(dots, 'seed', lookBuf, 1, 20, 16);
    feed(dots, 'word', wordBuf, 2);
    gl.uniform2f(at(dots, 'res'), W, H);
    gl.uniform2f(at(dots, 'mid'), midX, midY);
    gl.uniform2f(at(dots, 'mouse'), ...(still.matches ? [-9999, -9999] : mouse));
    gl.uniform4f(at(dots, 'rot'), ...rot);
    gl.uniform1f(at(dots, 'radius'), size);
    gl.uniform1f(at(dots, 'unit'), home ? size * GLOBE.step * RAD : 3);
    gl.uniform1f(at(dots, 'cell'), cell);
    gl.uniform1f(at(dots, 'morph'), morph);
    gl.uniform1f(at(dots, 'wipe'), wipe);
    gl.uniform1f(at(dots, 'time'), still.matches ? 0 : performance.now() / 1000);
    gl.uniform1f(at(dots, 'dpr'), dpr);
    gl.drawArrays(gl.POINTS, 0, count);
    const seen = pinned ? ease(now01, 0.17, 0.23) * (1 - ease(now01, 0.68, 0.73)) : 0;
    if (route && seen > 0) {
      gl.useProgram(route);
      gl.uniform2f(at(route, 'res'), W, H);
      gl.uniform2f(at(route, 'mid'), midX, midY);
      gl.uniform4f(at(route, 'rot'), ...rot);
      gl.uniform1f(at(route, 'radius'), size);
      gl.uniform1f(at(route, 'head'), head);
      gl.uniform1f(at(route, 'fade'), seen);
      gl.uniform1f(at(route, 'dpr'), dpr);
      [[trailBuf, TRAIL, 0], [pinBuf, 2, 1]].forEach(([buf, n, pins]) => {
        feed(route, 'spot', buf, 4);
        gl.uniform1f(at(route, 'pins'), pins);
        if (pins || head > 0) gl.drawArrays(gl.POINTS, 0, n);
      });
    }
  }

  function showPanels() {
    panels.forEach(p => {
      const [a, b, c, d] = p.at;
      const inn = a < 0 ? 1 : ease(now01, a, b), out = ease(now01, c, d);
      const amount = pinned ? inn * (1 - out) : 1;
      if (Math.abs(amount - p.shown) < 0.0005) return;
      p.shown = amount;
      p.el.style.opacity = amount;
      p.el.style.transform = pinned ? `translate3d(0,${((1 - inn) * 46 - out * 46).toFixed(2)}px,0)` : '';
      p.el.classList.toggle('off', amount < 0.4);
    });
  }

  function aim() {
    goal = pinned ? clamp((scrollY - stage.offsetTop) / (stage.offsetHeight - canvas.offsetHeight), 0, 1) : 0;
  }

  function run() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    const dt = Math.min(50, now - last);
    last = now;
    // Glide toward the scroll position instead of jumping with each wheel notch.
    aim();
    now01 = pinned ? now01 + (goal - now01) * (1 - Math.exp(-dt / 110)) : 0;
    if (Math.abs(goal - now01) < 0.00005) now01 = goal;
    if (!held && !pointing) {
      spin *= Math.pow(0.996, dt);
      if (now01 < 0.05) turn += (spin - (still.matches ? 0 : 0.00005)) * dt;
    }
    if (home) showPanels();
    draw();
    if (!still.matches || Math.abs(spin) > 1e-6) run();
  }

  // Which place on the globe is under the pointer.
  function place(x, y) {
    x = (x - midX) / radius;
    y = -(y - midY) / radius;
    const d = x * x + y * y;
    if (!(d < 0.99)) return null; // also covers a pointer that moves before the first layout
    const z = Math.sqrt(1 - d);
    const up = y * Math.cos(tilt) + z * Math.sin(tilt), out = z * Math.cos(tilt) - y * Math.sin(tilt);
    return { lat: Math.asin(clamp(up, -1, 1)) / RAD,
      lon: Math.atan2(x * Math.cos(turn) - out * Math.sin(turn), x * Math.sin(turn) + out * Math.cos(turn)) / RAD };
  }
  const read = document.getElementById('read');
  function show(p) {
    const r = clamp(Math.round((p.lat - GLOBE.lat0) / GLOBE.step), 0, GLOBE.rows.length - 1), row = GLOBE.rows[r];
    const value = row[Math.min(row.length - 1, Math.floor((p.lon + 180) / 360 * row.length))] / 1000;
    const strong = document.createElement('strong');
    strong.textContent = (value < 0 ? '−' : '+') + Math.abs(value).toFixed(2) + ' °C';
    const where = Math.abs(Math.round(p.lat)) + '°' + (p.lat < 0 ? 'S' : 'N') + ', ' + Math.abs(Math.round(p.lon)) + '°' + (p.lon < 0 ? 'W' : 'E');
    read.replaceChildren(strong, ' per decade at ' + where);
  }

  const spot = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const onGlobe = () => home && now01 < 0.05;
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || morph > 0.9) mouse = spot(e); }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse = [-9999, -9999]; });
  canvas.addEventListener('pointerdown', e => {
    if (!onGlobe()) return;
    const [x, y] = spot(e), p = place(x, y);
    if (!p) return;
    held = { x, y, t: e.timeStamp };
    spin = 0;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('held');
    show(p);
  });
  canvas.addEventListener('pointermove', e => {
    const [x, y] = spot(e);
    if (held) {
      const dx = (x - held.x) / radius, dt = Math.max(1, e.timeStamp - held.t);
      turn -= dx;
      if (e.pointerType === 'mouse') tilt = clamp(tilt + (y - held.y) / radius, -1.4, 1.4);
      spin = clamp(-dx / dt, -0.004, 0.004);
      held = { x, y, t: e.timeStamp };
    } else if (onGlobe() && e.pointerType === 'mouse') {
      const p = place(x, y);
      pointing = !!p;
      if (p) show(p);
    } else pointing = false;
    run();
  });
  const release = e => {
    held = null; pointing = false;
    canvas.classList.remove('held');
    if (e.pointerType !== 'mouse') mouse = [-9999, -9999];
    run();
  };
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => canvas.addEventListener(n, e => { if (n !== 'pointerleave' || !held) release(e); }));
  if (home) canvas.addEventListener('click', () => { if (home && morph > 0.95) location.href = document.getElementById('club').href; });

  // Keyboard users who tab into a panel that is not on screen yet are taken to it.
  panels.forEach((p, i) => p.el.addEventListener('focusin', e => {
    if (!pinned || p.shown > 0.6 || !e.target.matches(':focus-visible')) return;
    scrollTo(0, stage.offsetTop + [0, 0.3, 0.62, 1][i] * (stage.offsetHeight - canvas.offsetHeight));
  }));

  addEventListener('scroll', run, { passive: true });
  document.addEventListener('visibilitychange', run);
  still.addEventListener('change', () => { resize(); panels.forEach(p => { p.shown = -1; }); run(); });
  new IntersectionObserver(list => { visible = list[0].isIntersecting; run(); }).observe(canvas);
  document.fonts.load('900 100px Anybody').catch(() => {}).then(() => {
    born = performance.now();
    new ResizeObserver(resize).observe(canvas);
    resize(); aim(); now01 = goal;
    run();
  });
})();
