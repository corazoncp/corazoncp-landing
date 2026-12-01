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

  const PLAN_STORAGE_KEY = 'volver-selected-plan';
  const DEFAULT_BOOKING = {
    label: 'Reservar mi acompañamiento',
    text: 'Hola Azu, he leído y acepto las condiciones de participación y el descargo de responsabilidad de Volver a ti, y quiero reservar mi acompañamiento y coordinar el pago.',
  };
  const PLANS = {
    'programa-1': {
      label: 'Reservar Programa 1 (3 meses)',
      text: 'Hola Azu, he leído y acepto las condiciones de participación y el descargo de responsabilidad de Volver a ti, y quiero reservar el Programa 1 (3 meses · $333 USD) y coordinar el pago.',
    },
    'programa-2': {
      label: 'Reservar Programa 2 (6 meses)',
      text: 'Hola Azu, he leído y acepto las condiciones de participación y el descargo de responsabilidad de Volver a ti, y quiero reservar el Programa 2 (6 meses · $639 USD) y coordinar el pago.',
    },
  };

  const ctaLabel = document.getElementById('inscripcion-cta-label');
  const changePlanLink = document.getElementById('change-plan-link');
  const bookingLink = gatedLinks.find((link) =>
    (link.getAttribute('href') ?? '').startsWith('https://wa.me/'),
  );
  const planLinks = [...document.querySelectorAll('a[data-plan-select]')];

  function readStoredPlan() {
    try {
      const stored = window.sessionStorage?.getItem(PLAN_STORAGE_KEY);
      return stored && Object.hasOwn(PLANS, stored) ? stored : null;
    } catch {
      return null;
    }
  }

  function writeStoredPlan(planKey) {
    try {
      if (planKey) {
        window.sessionStorage?.setItem(PLAN_STORAGE_KEY, planKey);
      } else {
        window.sessionStorage?.removeItem(PLAN_STORAGE_KEY);
      }
    } catch {
      // Why: ignore storage errors in restricted browsing modes or minimal test doubles.
    }
  }

  let hasActivePlan = false;

  function applyPlanSelection(planKey) {
    const plan = planKey && Object.hasOwn(PLANS, planKey) ? PLANS[planKey] : null;
    if (!plan && !hasActivePlan) {
      return;
    }
    hasActivePlan = Boolean(plan);
    const activeCopy = plan ?? DEFAULT_BOOKING;
    if (ctaLabel) {
      ctaLabel.textContent = activeCopy.label;
    }
    if (bookingLink) {
      bookingLink.setAttribute(
        'href',
        `https://wa.me/573215428972?text=${encodeURIComponent(activeCopy.text)}`,
      );
    }
    if (changePlanLink) {
      if (plan) {
        changePlanLink.removeAttribute('hidden');
      } else {
        changePlanLink.setAttribute('hidden', '');
      }
    }
  }

  function syncPlanFromStorage() {
    applyPlanSelection(readStoredPlan());
  }

  // Why: restore any selected Programa when returning from /descargo/ via BFCache or reload.
  syncPlanFromStorage();
  window.addEventListener('pageshow', syncPlanFromStorage);

  for (const planLink of planLinks) {
    planLink.addEventListener('click', () => {
      const planKey = planLink.getAttribute('data-plan-select');
      if (planKey && Object.hasOwn(PLANS, planKey)) {
        writeStoredPlan(planKey);
        applyPlanSelection(planKey);
      }
    });
  }

  if (changePlanLink) {
    changePlanLink.addEventListener('click', () => {
      writeStoredPlan(null);
      applyPlanSelection(null);
    });
  }
}

const tablist = document.querySelector('[role="tablist"]');

if (tablist) {
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));
  // Why: browsers without beforematch (e.g. Safari) cannot auto-reveal
  // hidden="until-found" panels on find-in-page; fall back to plain hidden="" there.
  const supportsBeforematch = 'onbeforematch' in document.createElement('div');
  const inactiveHiddenValue = supportsBeforematch ? 'until-found' : '';

  function activateTab(targetTab, { focus = false } = {}) {
    for (const [index, tab] of tabs.entries()) {
      const isSelected = tab === targetTab;
      tab.setAttribute('aria-selected', String(isSelected));
      tab.setAttribute('tabindex', isSelected ? '0' : '-1');

      const panel = panels[index];
      if (!panel) {
        continue;
      }
      // Why: hidden="until-found" leaves panels in Tab order unless inactive panels have tabindex="-1".
      panel.setAttribute('tabindex', isSelected ? '0' : '-1');
      if (isSelected) {
        panel.removeAttribute('hidden');
      } else {
        panel.setAttribute('hidden', inactiveHiddenValue);
      }
    }

    if (focus) {
      targetTab.focus();
    }

    // Why: when the tablist overflows on smaller screens with the scrollbar
    // visually hidden, centering the newly active tab keeps peeking or
    // beforematch-revealed tabs in full view.
    targetTab.scrollIntoView?.({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }

  if (!supportsBeforematch) {
    for (const [index, tab] of tabs.entries()) {
      const panel = panels[index];
      if (panel && tab.getAttribute('aria-selected') !== 'true') {
        panel.setAttribute('hidden', '');
      }
    }
  }

  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click', () => {
      activateTab(tab);
    });

    // Why: bind keydown directly on each tab so roving tabindex navigation works
    // in both real DOM bubbling and unit test doubles without event bubbling.
    tab.addEventListener('keydown', (event) => {
      let nextIndex = null;
      if (event.key === 'ArrowRight') {
        nextIndex = (index + 1) % tabs.length;
      } else if (event.key === 'ArrowLeft') {
        nextIndex = (index - 1 + tabs.length) % tabs.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = tabs.length - 1;
      }

      if (nextIndex !== null) {
        event.preventDefault();
        activateTab(tabs[nextIndex], { focus: true });
      }
    });

    const panel = panels[index];
    if (panel) {
      panel.addEventListener('beforematch', () => {
        activateTab(tab);
      });
    }
  }
}
