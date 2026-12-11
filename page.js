/* Coach Khan Clinics: secondary pages (privacy, 404). The theme toggle only; the header stays solid. */
(() => {
  const t = document.querySelector('.theme');
  if (t) t.addEventListener('click', () => {
    const r = document.documentElement;
    const cur = r.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    const next = cur === 'light' ? 'dark' : 'light';
    r.setAttribute('data-theme', next);
    try { localStorage.setItem('sf-theme', next); } catch (e) {}
  });
})();
