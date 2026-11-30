// Why: the disclosure toggles Tailwind's .hidden class instead of the HTML
// hidden attribute, so the md:flex desktop override can still show the nav tree.
const toggle = document.querySelector('[aria-controls="site-menu"]');
const menu = document.getElementById('site-menu');

// Why: partials are shared across routes, so pages without the disclosure keep
// their native navigation instead of throwing on module evaluation.
if (toggle && menu) {
  function setOpen(open) {
    menu.classList.toggle('hidden', !open);
    toggle.setAttribute('aria-expanded', String(open));
  }

  function close(returnFocus = false) {
    setOpen(false);
    if (returnFocus) {
      toggle.focus();
    }
  }

  toggle.addEventListener('click', () => {
    setOpen(toggle.getAttribute('aria-expanded') !== 'true');
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      close(true);
    }
  });

  menu.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('a') : null;
    // Why: only same-page anchors collapse the panel; cross-page links navigate natively.
    if (link?.hash && link.pathname === window.location.pathname) {
      close();
    }
  });
}
