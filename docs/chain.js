// Three notes, each hashed together with the hash before it. Edit one and every later link breaks.
(() => {
  const notes = [...document.querySelectorAll('#chain li')];
  const verdict = document.getElementById('verdict'), reset = document.getElementById('restore');
  if (!notes.length || !globalThis.crypto?.subtle) return;
  const first = notes.map(li => li.querySelector('input').value);
  let saved = null, round = 0;
  const hash = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
    .map(b => b.toString(16).padStart(2, '0')).join('');
  async function check() {
    const mine = ++round, sums = [];
    let before = '';
    for (const li of notes) sums.push(before = await hash(before + '|' + li.querySelector('input').value));
    if (mine !== round) return;
    saved ??= sums;
    const broken = sums.findIndex((s, i) => s !== saved[i]);
    notes.forEach((li, i) => {
      li.classList.toggle('bad', broken >= 0 && i >= broken);
      li.querySelector('code').textContent = sums[i].slice(0, 16);
    });
    verdict.textContent = broken < 0 ? 'All three notes match what was saved.' : `Note ${broken + 1} was changed after it was saved.`;
    reset.hidden = broken < 0;
  }
  notes.forEach(li => li.querySelector('input').addEventListener('input', check));
  reset.addEventListener('click', () => { notes.forEach((li, i) => { li.querySelector('input').value = first[i]; }); check(); notes[0].querySelector('input').focus(); });
  check();
})();
