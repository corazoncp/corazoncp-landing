const checkbox = document.getElementById('accept-disclaimer');
const status = document.getElementById('disclaimer-status');
const inscripcion = document.getElementById('inscripcion');

// Why: this module may be evaluated in tests or routes without #inscripcion;
// returning early avoids throwing when the disclaimer gate DOM is absent.
if (checkbox && inscripcion) {
  const gatedLinks = [...inscripcion.querySelectorAll('a[data-disclaimer-gate]')];

  function syncGate() {
    const accepted = Boolean(checkbox.checked);
    for (const link of gatedLinks) {
      if (accepted) {
        link.removeAttribute('aria-disabled');
      } else {
        // Why: use aria-disabled instead of removing href so keyboard focus
        // order and native link semantics remain intact.
        link.setAttribute('aria-disabled', 'true');
      }
    }

    if (accepted && status) {
      status.textContent = '';
    }
  }

  syncGate();
  checkbox.addEventListener('change', syncGate);
  // Why: browser back/forward cache (BFCache) can restore a stale checkbox state
  // when returning from /descargo/ or an external payment tab.
  window.addEventListener('pageshow', syncGate);

  for (const link of gatedLinks) {
    link.addEventListener('click', (event) => {
      if (!checkbox.checked) {
        event.preventDefault();
        if (status) {
          status.textContent = 'Por favor marca la casilla de aceptación antes de continuar.';
        }
        checkbox.focus();
      }
    });
  }
}
