// A field of dots drawn with WebGL. On the home page the dots start as a globe and
// land as the word MAIA while you scroll. On the club page they burst out of one dot.
(() => {
  const canvas = document.getElementById('field');
  const gl = canvas.getContext('webgl', { antialias: true, premultipliedAlpha: true });
  const root = document.documentElement;
  if (!gl) return;
  const home = typeof GLOBE !== 'undefined';
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const RAD = Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Colours for each band of warming, in thousandths of a degree per decade.
  const LIMITS = [-150, -40, 60, 130, 200, 280, 380, 520];
  const COLOURS = ['3fb6e8', '7fcfec', 'bfe3ee', 'ffe6da', 'ffc0a8', 'ff9474', 'ff6a55', 'ff4048', 'ff2f6d']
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
    uniform vec2 res, mid, off, mouse; uniform vec4 rot;
    uniform float radius, unit, cell, morph, edge, time, dpr;
    varying vec4 colour;
    void main() {
      float x = ball.x * rot.x + ball.z * rot.y;
      float z0 = ball.z * rot.x - ball.x * rot.y;
      float z = ball.y * rot.w + z0 * rot.z;
      float y = ball.y * rot.z - z0 * rot.w;
      float t = smoothstep(seed * .42, seed * .42 + .58, morph);
      vec2 a = mid + vec2(x, -y) * radius;
      vec2 b = word + off;
      b.y += sin(time * 1.3 + word.x * .011) * 3.0 * t;
      vec2 way = b - a;
      float air = sin(3.14159 * t);
      vec2 p = mix(a, b, t) + vec2(-way.y, way.x) * air * (seed - .5) * .75;
      vec2 push = p - mouse;
      float d = length(push);
      p += push / max(d, 1.) * (1. - smoothstep(0., 150., d)) * 58. * t;
      float front = smoothstep(0., .08, z);
      float s = mix(unit * paint.w * (.35 + .65 * z) * front, cell, t) * (1. + air * .9);
      gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.);
      gl_PointSize = s * 2. * dpr;
      vec3 ink = vec3(.149, .039, .071);
      colour = vec4(p.y > edge ? ink : paint.rgb, mix(front, 1., t));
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
  if (!dots) return;
  root.classList.add('gl');

  const buffer = (data) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    return b;
  };
  const sphereBuf = buffer(sphere), lookBuf = buffer(look), cornerBuf = buffer([-1, -1, 1, -1, -1, 1, 1, 1]);
  const wordBuf = gl.createBuffer();
  const uniforms = new Map();
  const at = (p, name) => {
    const key = (p === dots ? 'd' : 'b') + name;
    if (!uniforms.has(key)) uniforms.set(key, gl.getUniformLocation(p, name));
    return uniforms.get(key);
  };
  const feed = (p, name, buf, size, stride = 0, offset = 0) => {
    const loc = gl.getAttribLocation(p, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
  };

  const stageMaia = document.getElementById('maia');
  let W = 0, H = 0, dpr = 1, radius = 0, midX = 0, midY = 0, cell = 2;
  let turn = 100 * RAD, tilt = 38 * RAD, spin = 0;
  let held = null, pointing = false, visible = true, frame = 0, last = 0, born = 0, morph = 0;
  let mouse = [-9999, -9999];

  // Fill the letters with exactly one place per dot.
  function layWord() {
        const gutter = Math.max(W * 0.06, 20), boxW = W - gutter * 2;
    const top = Math.max(H * 0.1, 64);
    // Stay clear of the text under the word, however tall it is on this screen.
    const boxH = Math.max(60, Math.min(H * 0.5, document.querySelector('.row').offsetTop - top - 24));
    const pad = document.createElement('canvas');
    pad.width = Math.ceil(W); pad.height = Math.ceil(H);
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
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    const word = new Float32Array(count * 2);
    if (list.length) for (let i = 0; i < count; i++) word.set(list[i % list.length], i * 2);
    gl.bindBuffer(gl.ARRAY_BUFFER, wordBuf);
    gl.bufferData(gl.ARRAY_BUFFER, word, gl.STATIC_DRAW);
  }

  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (home) {
      const phone = W < 860;
      radius = phone ? Math.min(W * 0.53, H * 0.32) : Math.min(W * 0.36, H * 0.66);
      midX = phone ? W * 0.56 : W * 0.755;
      midY = phone ? radius + 58 : H * 0.5;
    } else { radius = 7; midX = W / 2; midY = H * 0.36; }
    layWord();
    draw();
  }

  function draw() {
    if (!W) return;
    const scroll = scrollY, stop = home ? stageMaia.offsetTop : 0;
    if (home) {
      // On a phone the text sits under the globe, so the dots wait until it has scrolled by.
      const start = W < 860 ? 0.42 : 0.1;
      morph = clamp((scroll / stop - start) / (0.97 - start), 0, 1);
      if (still.matches) morph = morph > 0.5 ? 1 : 0;
      canvas.style.cursor = morph > 0.95 ? 'pointer' : '';
    } else morph = still.matches ? 1 : clamp((performance.now() - born - 350) / 2300, 0, 1);
    const cy = midY - (home ? scroll : 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (ball && morph < 0.2) {
      gl.useProgram(ball);
      feed(ball, 'corner', cornerBuf, 2);
      gl.uniform2f(at(ball, 'res'), W, H);
      gl.uniform2f(at(ball, 'mid'), midX, cy);
      gl.uniform1f(at(ball, 'radius'), radius);
      gl.uniform1f(at(ball, 'fade'), 1 - morph * 5);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.useProgram(dots);
    feed(dots, 'ball', sphereBuf, 3);
    feed(dots, 'paint', lookBuf, 4, 20, 0);
    feed(dots, 'seed', lookBuf, 1, 20, 16);
    feed(dots, 'word', wordBuf, 2);
    gl.uniform2f(at(dots, 'res'), W, H);
    gl.uniform2f(at(dots, 'mid'), midX, cy);
    gl.uniform2f(at(dots, 'off'), 0, home ? Math.max(0, stop - scroll) : 0);
    gl.uniform2f(at(dots, 'mouse'), ...(still.matches ? [-9999, -9999] : mouse));
    gl.uniform4f(at(dots, 'rot'), Math.cos(turn), Math.sin(turn), Math.cos(tilt), Math.sin(tilt));
    gl.uniform1f(at(dots, 'radius'), radius);
    gl.uniform1f(at(dots, 'unit'), home ? radius * GLOBE.step * RAD : 3);
    gl.uniform1f(at(dots, 'cell'), cell);
    gl.uniform1f(at(dots, 'morph'), morph);
    gl.uniform1f(at(dots, 'edge'), home ? stop - scroll : -1);
    gl.uniform1f(at(dots, 'time'), still.matches ? 0 : performance.now() / 1000);
    gl.uniform1f(at(dots, 'dpr'), dpr);
    gl.drawArrays(gl.POINTS, 0, count);
  }

  function run() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    const dt = Math.min(50, now - last);
    last = now;
    if (!held && !pointing) {
      spin *= Math.pow(0.996, dt);
      turn += (spin - (still.matches ? 0 : 0.00005)) * dt;
    }
    draw();
    if (!still.matches || Math.abs(spin) > 1e-6) run();
  }

  // Which place on the globe is under the pointer.
  function place(x, y) {
    x = (x - midX) / radius;
    y = -(y - midY + scrollY) / radius;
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
  const onGlobe = () => home && morph < 0.12;
  addEventListener('pointermove', e => { mouse = spot(e); }, { passive: true });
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
  if (home) canvas.addEventListener('click', () => { if (morph > 0.95) location.href = document.getElementById('club').href; });

  addEventListener('scroll', run, { passive: true });
  document.addEventListener('visibilitychange', run);
  still.addEventListener('change', run);
  new IntersectionObserver(list => { visible = list[0].isIntersecting; run(); }).observe(canvas);
  document.fonts.load('900 100px Anybody').catch(() => {}).then(() => {
    born = performance.now();
    new ResizeObserver(resize).observe(canvas);
    run();
  });
})();
