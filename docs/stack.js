// Projects slide over each other. One that is taller than the screen scrolls to its end first.
(() => {
  const cards = document.querySelectorAll('main > article');
  const fit = () => cards.forEach(c => { c.style.top = Math.min(0, innerHeight - c.offsetHeight) + 'px'; });
  const watch = new ResizeObserver(fit);
  cards.forEach(c => watch.observe(c));
  addEventListener('resize', fit);
})();
