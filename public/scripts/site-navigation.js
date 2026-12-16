for (const header of document.querySelectorAll('[data-site-header]')) {
  const toggle = header.querySelector('.nav-toggle');
  const nav = header.querySelector('#site-primary-nav');
  if (!toggle || !nav) continue;
  header.classList.add('has-menu-js');

  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('.nav-toggle-label').textContent = open ? 'Close' : 'Menu';
    nav.classList.toggle('is-open', open);
  };

  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', event => {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (event.target instanceof Node && !header.contains(event.target)) setOpen(false);
  });
  const wide = window.matchMedia('(min-width: 861px)');
  wide.addEventListener('change', event => { if (event.matches) setOpen(false); });
}
