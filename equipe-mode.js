/* Version équipe : on ouvre directement les systèmes, et « Accueil » ramène à la liste. */
(() => {
  const toList = () => { const b = document.querySelector('[data-sys="open"]'); if (b) b.click(); };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-cmd="home"], [data-sys="mode"][data-v="play"]');
    if (!t) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (t.dataset.cmd === 'home') { if (window.closeModal) closeModal(); if (window.Systemes) Systemes.stop(); toList(); }
  }, true);
  // Les systèmes se chargent au DOMContentLoaded : on ouvre la liste juste après
  const start = () => { if (window.closeModal) closeModal(); toList(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0)); else start();
})();
