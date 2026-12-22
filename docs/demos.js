// Three small demos. Each one uses the real rule from the project it stands for.

// TrendTrace: pick a stretch of years and see how far it strays from the whole record.
// Yearly average temperature in hundredths of a degree, 1980 to 2025, NASA MERRA-2, for the
// one-degree square around each city. `m` and `clear` are TrendTrace's own result for all years.
(() => {
  const DATA = {"Edmonton":{"v":[245,437,36,214,234,204,323,481,396,230,275,346,351,323,249,211,25,317,421,393,289,466,325,328,336,403,414,351,325,244,308,316,318,297,274,453,472,341,245,203,252,351,333,539,383,387],"m":0.194,"clear":false},"Delhi":{"v":[2586,2571,2452,2477,2574,2542,2576,2723,2594,2600,2548,2584,2587,2587,2579,2558,2511,2530,2520,2672,2603,2626,2671,2511,2602,2543,2634,2569,2496,2617,2588,2472,2515,2433,2542,2538,2628,2587,2545,2544,2507,2472,2544,2476,2550,2479],"m":-0.129,"clear":false},"Toronto":{"v":[725,756,691,773,722,715,749,847,766,695,794,827,672,705,702,748,659,773,1005,844,808,798,789,660,811,913,948,895,823,804,926,894,1027,837,712,826,973,912,884,817,968,1010,897,987,1060,912],"m":0.545,"clear":true},"London":{"v":[917,921,990,984,971,882,873,900,974,1079,1086,965,986,946,1021,1036,904,1044,1017,1055,1023,985,1069,1043,1042,1054,1098,1065,1014,1032,901,1082,978,947,1107,1041,1037,1068,1088,1062,1099,1026,1161,1128,1115,1140],"m":0.377,"clear":true},"Cairo":{"v":[2140,2128,2085,2069,2123,2155,2116,2102,2171,2131,2171,2148,2068,2157,2179,2142,2172,2110,2176,2194,2132,2194,2198,2180,2166,2155,2146,2190,2219,2202,2313,2137,2195,2196,2221,2203,2225,2159,2266,2207,2189,2244,2192,2299,2297,2279],"m":0.304,"clear":true},"Sydney":{"v":[1871,1806,1815,1793,1749,1776,1772,1808,1834,1780,1778,1821,1730,1792,1789,1747,1784,1855,1886,1839,1839,1873,1864,1836,1867,1888,1874,1844,1795,1892,1866,1827,1811,1882,1883,1867,1923,1927,1893,1938,1855,1815,1814,1921,1938,1934],"m":0.29,"clear":true}};
  const FIRST = 1980, SPAN = 10, box = document.getElementById('years');
  if (!box) return;
  const $ = id => document.getElementById(id), from = $('from'), to = $('to'), svg = $('plot'), city = $('city');
  const W = 640, H = 250, L = 6, R = 6, T = 16, B = 28;
  const make = (n, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const sign = v => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(Math.abs(v) < 1 ? 2 : 1);
  const middle = a => { a.sort((p, q) => p - q); const h = a.length >> 1; return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2; };
  // Sen slope: the middle one of the slopes between every pair of years.
  function slope(v, a, b) {
    const s = [];
    for (let i = a; i <= b; i++) for (let j = i + 1; j <= b; j++) s.push((v[j] - v[i]) / (j - i) / 10);
    return middle(s);
  }
  let v, a = 0, b = 45, x, y;
  function draw() {
    const m = slope(v, a, b), whole = a === 0 && b === v.length - 1, d = DATA[city.value];
    svg.replaceChildren(make('rect', { x: x(a) - 6, y: 0, width: x(b) - x(a) + 12, height: H - B + 6, rx: 8, class: 'win' }));
    v.forEach((t, i) => svg.append(make('circle', { cx: x(i), cy: y(t), r: i >= a && i <= b ? 5 : 3, class: i >= a && i <= b ? 'in' : 'out' })));
    const mid = middle(v.slice(a, b + 1)), c = (a + b) / 2, at = i => y(mid + m * 10 * (i - c));
    svg.append(make('line', { x1: x(a), y1: at(a), x2: x(b), y2: at(b), class: 'fit' }));
    [[a, 'start'], [b, 'end']].forEach(([i, anchor]) => { const t = make('text', { x: x(i), y: H - 6, 'text-anchor': anchor }); t.textContent = FIRST + i; svg.append(t); });
    from.value = a; to.value = b;
    from.setAttribute('aria-valuetext', FIRST + a); to.setAttribute('aria-valuetext', FIRST + b);
    $('rate').textContent = sign(m) + ' °C per decade';
    const word = Math.abs(m) < 0.05 ? 'hardly changing' : m < 0 ? 'cooling' : 'warming';
    $('says').textContent = whole
      ? `That’s all ${v.length} years. ${d.clear ? `${city.value} is ${word}, and the trend is clear.` : 'But the years jump around so much that it isn’t a clear trend. TrendTrace says that too.'}`
      : `Going by ${FIRST + a} to ${FIRST + b} alone, ${city.value} is ${word}. The whole record says ${sign(d.m)}${d.clear ? ', and that one is clear.' : ', with no clear trend.'}`;
    $('honest').hidden = whole; $('lie').hidden = !whole;
    svg.setAttribute('aria-label', `${city.value}, yearly average temperature, ${FIRST + a} to ${FIRST + b}: ${sign(m)} degrees per decade.`);
  }
  function load() {
    v = DATA[city.value].v;
    const lo = Math.min(...v), hi = Math.max(...v);
    x = i => L + 8 + i / (v.length - 1) * (W - L - R - 16); y = t => T + (hi - t) / (hi - lo) * (H - T - B - 12);
    draw();
  }
  function glide(na, nb) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { a = na; b = nb; draw(); return; }
    const a0 = a, b0 = b, t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / 650), e = 1 - (1 - k) ** 3; a = Math.round(a0 + (na - a0) * e); b = Math.round(b0 + (nb - b0) * e); draw(); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  from.addEventListener('input', () => { a = Math.min(+from.value, b - SPAN + 1); draw(); });
  to.addEventListener('input', () => { b = Math.max(+to.value, a + SPAN - 1); draw(); });
  city.addEventListener('change', load);
  $('lie').addEventListener('click', () => {
    let worst = [Infinity, 0, 0];
    for (let i = 0; i + SPAN <= v.length; i++) for (let j = i + SPAN - 1; j < v.length; j++) { const m = slope(v, i, j); if (m < worst[0]) worst = [m, i, j]; }
    glide(worst[1], worst[2]); $('honest').hidden = false; $('honest').focus({ preventScroll: true });
  });
  $('honest').addEventListener('click', () => { glide(0, v.length - 1); $('lie').hidden = false; $('lie').focus({ preventScroll: true }); });
  svg.addEventListener('pointermove', e => {
    const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(v.length - 1, Math.round(((e.clientX - r.left) / r.width * W - L - 8) / (W - L - R - 16) * (v.length - 1))));
    $('tip').textContent = `${FIRST + i}: ${(v[i] / 100).toFixed(1).replace('-', '−')} °C`;
  });
  svg.addEventListener('pointerleave', () => { $('tip').textContent = 'Each dot is one year.'; });
  box.hidden = false; load();
})();

// YardSense: move your own lift, or rent one? Same arithmetic and rate card as cost_model.py
// for a 60 ft boom lift needed for 14 days.
(() => {
  const box = document.getElementById('lift');
  if (!box) return;
  const $ = id => document.getElementById(id), late = $('late'), far = $('far');
  const RENT = 2 * 1250 + 350, WEAR = 35 * 14, money = n => '$' + Math.round(n).toLocaleString('en-CA');
  function draw() {
    const w = +late.value, km = +far.value, move = 150 + km * 4.5 + WEAR, busy = 5 + w > 7, best = !busy && move < RENT;
    $('late-is').textContent = w === 0 ? 'on time' : w === 1 ? '1 week late' : `${w} weeks late`;
    $('far-is').textContent = `${km} km away`;
    late.setAttribute('aria-valuetext', $('late-is').textContent); far.setAttribute('aria-valuetext', $('far-is').textContent);
    box.style.setProperty('--late', w);
    box.classList.toggle('clash', busy); box.classList.toggle('rent', !best);
    $('answer').textContent = best ? 'Move your own' : 'Rent one';
    $('because').textContent = busy ? 'Your lift is still up at the tower. Better to know now than the morning you need it.'
      : best ? `It’ll be free in time, and you keep ${money(RENT - move)}.` : `Yours is free, but trucking it that far costs ${money(move - RENT)} more than renting.`;
    $('move-is').textContent = busy ? 'not free' : money(move); $('rent-is').textContent = money(RENT);
    $('move-bar').style.width = busy ? 0 : Math.min(100, move / 45) + '%'; $('rent-bar').style.width = RENT / 45 + '%';
  }
  late.addEventListener('input', draw); far.addEventListener('input', draw);
  box.hidden = false; draw();
})();

// Digest: hours a phone salesperson spends on the cash. The report flags a store at five.
(() => {
  const week = document.getElementById('week');
  if (!week) return;
  const say = document.getElementById('lost'), more = document.getElementById('lost-more');
  let paint = null, handled = false;
  const cells = [];
  ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].forEach((day, d) => {
    const name = document.createElement('span'); name.textContent = day; week.append(name);
    for (let h = 0; h < 7; h++) {
      const c = document.createElement('button'); c.type = 'button';
      c.setAttribute('aria-label', `${day}, hour ${h + 1}, on cash`);
      c.setAttribute('aria-pressed', d === 1 && h > 4 || d === 3 && h === 3);
      week.append(c); cells.push(c);
    }
  });
  const on = c => c.getAttribute('aria-pressed') === 'true', set = (c, v) => { c.setAttribute('aria-pressed', v); count(); };
  function count() {
    const n = cells.filter(on).length;
    say.textContent = n === 0 ? 'All selling' : `${n} ${n === 1 ? 'hour' : 'hours'} lost`;
    more.textContent = n === 0 ? 'A whole week of doing the actual job. The dream.' : n < 5 ? 'Nobody notices. That’s the problem.' : n < 15 ? 'Five or more, so the report flags this store.' : n < 35 ? 'Flagged. At this point, just give them a till.' : 'Congratulations, you hired a cashier.';
    week.parentElement.classList.toggle('flagged', n >= 5);
  }
  cells.forEach(c => {
    c.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) { paint = !on(c); handled = true; set(c, paint); } });
    c.addEventListener('pointerenter', e => { if (paint !== null && e.buttons & 1) set(c, paint); });
    c.addEventListener('click', e => { if (!handled || e.detail === 0) set(c, !on(c)); handled = false; });
  });
  addEventListener('pointerup', () => { paint = null; setTimeout(() => { handled = false; }, 0); });
  week.parentElement.hidden = false; count();
})();
