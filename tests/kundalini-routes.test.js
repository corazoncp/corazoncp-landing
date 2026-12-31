import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

const volverScriptUrl = pathToFileURL(path.resolve('src/scripts/volver-a-ti.js')).href;
const distDir = path.resolve('dist');
const distAssetsDir = path.resolve('dist/assets');

const ALLOWED_EMAIL = 'contactocorazoncp@gmail.com';
const ALLOWED_PHONE_DIGITS = '573215428972';
const EXPECTED_GATE_STATUS = 'Por favor marca la casilla de aceptación antes de continuar.';
const EXPECTED_ZELLE_ACCEPT_TEXT =
  'he leído y acepto las condiciones de participación y el descargo de responsabilidad';

const ROUTE_SPECS = [
  {
    route: '/',
    file: 'index.html',
    title: 'El Corazón como Portal — Acompañamiento Consciente en Valledupar',
    description:
      'Sal del automático. Abre tu corazón, recupera tu soberanía. Barras de Access®, Procesos de Cuerpo y Mentorías de Consciencia en Valledupar.',
    canonical: 'https://elcorazoncomoportal.com/',
    ogImage: 'https://elcorazoncomoportal.com/img/azu-hero.jpg',
    ogImageWidth: '529',
    ogImageHeight: '530',
    ogImageAlt: 'Azucena Sánchez, facilitadora de El Corazón como Portal',
    expectedHeaderCurrentHref: '/',
  },
  {
    route: '/kundalini/',
    file: 'kundalini/index.html',
    title: 'Kundalini Yoga — El Corazón como Portal',
    description:
      'Explora los caminos de Kundalini Yoga con Seva Surpreet Kaur: acompañamiento personalizado Volver a ti y clases grupales.',
    canonical: 'https://elcorazoncomoportal.com/kundalini/',
    ogImage: 'https://elcorazoncomoportal.com/img/og-kundalini.jpg',
    ogImageWidth: '1200',
    ogImageHeight: '630',
    ogImageAlt: 'Práctica de Kundalini Yoga con Seva Surpreet Kaur',
    expectedHeaderCurrentHref: '/kundalini/',
  },
  {
    route: '/volver-a-ti/',
    file: 'volver-a-ti/index.html',
    title: 'Volver a ti — Acompañamiento Personalizado en Kundalini Yoga',
    description:
      'Volver a ti: acompañamiento personalizado de Kundalini Yoga para equilibrio físico, calma emocional y conexión interior.',
    canonical: 'https://elcorazoncomoportal.com/volver-a-ti/',
    ogImage: 'https://elcorazoncomoportal.com/img/og-kundalini.jpg',
    ogImageWidth: '1200',
    ogImageHeight: '630',
    ogImageAlt: 'Volver a ti — Acompañamiento personalizado de Kundalini Yoga',
    expectedHeaderCurrentHref: null,
  },
  {
    route: '/clases-grupales/',
    file: 'clases-grupales/index.html',
    title: 'Clases Grupales de Kundalini Yoga — El Corazón como Portal',
    description:
      'Clases grupales semanales de Kundalini Yoga con Seva Surpreet Kaur (miércoles 6:30 p. m., hora Colombia): presencial en Valledupar u online por Zoom.',
    canonical: 'https://elcorazoncomoportal.com/clases-grupales/',
    ogImage: 'https://elcorazoncomoportal.com/img/og-kundalini.jpg',
    ogImageWidth: '1200',
    ogImageHeight: '630',
    ogImageAlt: 'Clases grupales de Kundalini Yoga con Seva Surpreet Kaur',
    expectedHeaderCurrentHref: null,
  },
  {
    route: '/descargo/',
    file: 'descargo/index.html',
    title: 'Condiciones de Participación y Descargo — El Corazón como Portal',
    description:
      'Condiciones de participación y descargo de responsabilidad del programa Volver a ti de El Corazón como Portal.',
    canonical: 'https://elcorazoncomoportal.com/descargo/',
    ogImage: 'https://elcorazoncomoportal.com/img/logo.png',
    ogImageWidth: '150',
    ogImageHeight: '150',
    ogImageAlt: 'Emblema de El Corazón como Portal',
    expectedHeaderCurrentHref: null,
  },
];

function readBuiltRoute(relativeFile) {
  const fullPath = path.join(distDir, relativeFile);
  assert.ok(fs.existsSync(fullPath), `Expected built route dist/${relativeFile} to exist`);
  return fs.readFileSync(fullPath, 'utf8');
}

function attrValue(tag, attrName) {
  const match = tag.match(
    new RegExp(`(?:^|\\s)${attrName}=(?:(?:"([^"]*)")|(?:'([^']*)')|([^\\s>]+))`, 'i'),
  );
  if (!match) {
    return null;
  }
  return match[1] ?? match[2] ?? match[3] ?? '';
}

function metaContent(html, attrName, attrVal) {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    if (attrValue(tag, attrName) === attrVal) {
      return attrValue(tag, 'content');
    }
  }
  return null;
}

function canonicalHref(html) {
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    if (attrValue(tag, 'rel') === 'canonical') {
      return attrValue(tag, 'href');
    }
  }
  return null;
}

function headerSection(html) {
  const match = html.match(/<header\b[^>]*>[\s\S]*?<\/header>/i);
  assert.ok(match, 'Expected <header> element in built HTML');
  return match[0];
}

function sectionById(html, id) {
  const pattern = new RegExp(
    `<([a-z][a-z0-9]*)\\b[^>]*\\bid=(?:"${id}"|'${id}'|${id})[^>]*>[\\s\\S]*?<\\/\\1>`,
    'i',
  );
  const match = html.match(pattern);
  assert.ok(match, `Expected element with id="${id}" in built HTML`);
  return match[0];
}

function anchorTags(html) {
  return [...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)].map((match) => match[0]);
}

function bundledModuleSources(html) {
  return [...html.matchAll(/<script\b[^>]*>/gi)]
    .map((match) => match[0])
    .filter((tag) => attrValue(tag, 'type') === 'module')
    .map((tag) => attrValue(tag, 'src') ?? '')
    .filter((src) => /(?:^|\/)assets\/[^"']+\.js(?:[?#].*)?$/i.test(src));
}

function collectBuiltTextFiles(dir) {
  if (!fs.existsSync(dir)) {
    return [];
  }
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectBuiltTextFiles(fullPath));
    } else if (
      entry.isFile() &&
      (entry.name.endsWith('.html') ||
        (entry.name.endsWith('.js') && !entry.name.endsWith('.js.map')))
    ) {
      files.push(fullPath);
    }
  }
  return files;
}

function createEmitter() {
  const listeners = new Map();
  return {
    addEventListener(type, listener) {
      if (!listeners.has(type)) {
        listeners.set(type, []);
      }
      listeners.get(type).push(listener);
    },
    dispatch(type, event = {}) {
      for (const listener of listeners.get(type) ?? []) {
        listener(event);
      }
    },
  };
}

function createLinkDouble(href, gated = false) {
  const emitter = createEmitter();
  const attributes = new Map([['href', href]]);
  if (gated) {
    attributes.set('data-disclaimer-gate', '');
  }
  return {
    addEventListener: emitter.addEventListener,
    dispatch: emitter.dispatch,
    get href() {
      return attributes.get('href') ?? '';
    },
    getAttribute(name) {
      return attributes.get(name) ?? null;
    },
    setAttribute(name, value) {
      attributes.set(name, String(value));
    },
    removeAttribute(name) {
      attributes.delete(name);
    },
    hasAttribute(name) {
      return attributes.has(name);
    },
  };
}

function createTabDouble(id, panelId, selected) {
  const emitter = createEmitter();
  let focusCalls = 0;
  const attributes = new Map([
    ['id', id],
    ['role', 'tab'],
    ['aria-selected', selected ? 'true' : 'false'],
    ['aria-controls', panelId],
    ['tabindex', selected ? '0' : '-1'],
  ]);

  return {
    addEventListener: emitter.addEventListener,
    dispatch: emitter.dispatch,
    get id() {
      return attributes.get('id') ?? '';
    },
    getAttribute(name) {
      return attributes.get(name) ?? null;
    },
    setAttribute(name, value) {
      attributes.set(name, String(value));
    },
    removeAttribute(name) {
      attributes.delete(name);
    },
    hasAttribute(name) {
      return attributes.has(name);
    },
    focus() {
      focusCalls += 1;
    },
    get focusCalls() {
      return focusCalls;
    },
  };
}

function createPanelDouble(id, tabId, initialHidden) {
  const emitter = createEmitter();
  const attributes = new Map([
    ['id', id],
    ['role', 'tabpanel'],
    ['aria-labelledby', tabId],
  ]);
  if (initialHidden !== null) {
    attributes.set('hidden', initialHidden);
  }

  return {
    addEventListener: emitter.addEventListener,
    dispatch: emitter.dispatch,
    get id() {
      return attributes.get('id') ?? '';
    },
    getAttribute(name) {
      return attributes.get(name) ?? null;
    },
    setAttribute(name, value) {
      attributes.set(name, String(value));
    },
    removeAttribute(name) {
      attributes.delete(name);
    },
    hasAttribute(name) {
      return attributes.has(name);
    },
  };
}

function createVolverDomDouble({
  includeCheckbox = true,
  includeStatus = true,
  includeInscripcion = true,
  initialChecked = false,
  includeTabs = false,
  supportsBeforematch = true,
  initialStoredPlan = null,
} = {}) {
  const checkboxEmitter = createEmitter();
  let focusCalls = 0;
  const checkbox = includeCheckbox
    ? {
        checked: initialChecked,
        addEventListener: checkboxEmitter.addEventListener,
        dispatch: checkboxEmitter.dispatch,
        focus() {
          focusCalls += 1;
        },
        get focusCalls() {
          return focusCalls;
        },
      }
    : null;

  const status = includeStatus ? { textContent: '' } : null;

  const zelleLink = createLinkDouble('https://wa.me/573215428972?text=Hola%20Azu', true);
  const kofiLink = createLinkDouble('https://ko-fi.com/example', true);
  const inquiryLink = createLinkDouble('https://wa.me/573215428972?text=Consulta', false);
  const descargoLink = createLinkDouble('/descargo/', false);
  const ctaLabel = { textContent: 'Reservar mi acompañamiento' };
  const changePlanLink = createLinkDouble('#paquetes', false);
  changePlanLink.setAttribute('hidden', '');
  const planLinks = ['programa-1', 'programa-2'].map((key) => {
    const link = createLinkDouble('#inscripcion', false);
    link.setAttribute('data-plan-select', key);
    return link;
  });
  const storageMap = new Map();
  if (initialStoredPlan) {
    storageMap.set('volver-selected-plan', initialStoredPlan);
  }
  const sessionStorageDouble = {
    getItem: (key) => storageMap.get(key) ?? null,
    setItem: (key, value) => storageMap.set(key, String(value)),
    removeItem: (key) => storageMap.delete(key),
  };

  const gatedLinks = [zelleLink, kofiLink];

  const inscripcion = includeInscripcion
    ? {
        querySelectorAll(selector) {
          if (selector === 'a[data-disclaimer-gate]') {
            return gatedLinks;
          }
          return [];
        },
      }
    : null;

  const tabs = includeTabs
    ? [1, 2, 3, 4].map((n) =>
        createTabDouble(`modalidad-tab-${n}`, `modalidad-panel-${n}`, n === 1),
      )
    : [];

  const panels = includeTabs
    ? [1, 2, 3, 4].map((n) =>
        createPanelDouble(
          `modalidad-panel-${n}`,
          `modalidad-tab-${n}`,
          n === 1 ? null : supportsBeforematch ? 'until-found' : '',
        ),
      )
    : [];

  const tablist = includeTabs
    ? {
        querySelectorAll(selector) {
          if (selector === '[role="tab"]') {
            return tabs;
          }
          return [];
        },
      }
    : null;

  const beforematchProps = supportsBeforematch ? { onbeforematch: null } : {};

  const documentEmitter = createEmitter();
  const windowEmitter = createEmitter();

  const documentDouble = {
    body: {},
    documentElement: {},
    // Why: Vite's modulepreload polyfill checks link.relList.supports('modulepreload')
    // at top level when executing built bundles; returning true avoids MutationObserver.
    createElement() {
      return { relList: { supports: () => true }, ...beforematchProps };
    },
    getElementById(id) {
      if (id === 'accept-disclaimer') {
        return checkbox;
      }
      if (id === 'disclaimer-status') {
        return status;
      }
      if (id === 'inscripcion') {
        return inscripcion;
      }
      if (id === 'inscripcion-cta-label') {
        return ctaLabel;
      }
      if (id === 'change-plan-link') {
        return changePlanLink;
      }
      if (includeTabs) {
        return [...tabs, ...panels].find((el) => el.id === id) ?? null;
      }
      return null;
    },
    querySelector(selector) {
      if (includeTabs && selector === '[role="tablist"]') {
        return tablist;
      }
      return null;
    },
    querySelectorAll(selector) {
      if (selector === 'a[data-plan-select]') {
        return planLinks;
      }
      if (includeTabs) {
        if (selector === '[role="tablist"]') {
          return [tablist];
        }
        if (selector === '[role="tab"]') {
          return tabs;
        }
        if (selector === '[role="tabpanel"]') {
          return panels;
        }
      }
      return [];
    },
    addEventListener: documentEmitter.addEventListener,
    dispatch: documentEmitter.dispatch,
  };

  const windowDouble = {
    location: { pathname: '/volver-a-ti/' },
    sessionStorage: sessionStorageDouble,
    addEventListener: windowEmitter.addEventListener,
    dispatch: windowEmitter.dispatch,
  };

  return {
    documentDouble,
    windowDouble,
    checkbox,
    status,
    zelleLink,
    kofiLink,
    inquiryLink,
    descargoLink,
    ctaLabel,
    changePlanLink,
    planLinks,
    sessionStorageDouble,
    tablist,
    tabs,
    panels,
  };
}

async function withVolverDomDouble(options, callback) {
  const prevDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const prevWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

  const env = createVolverDomDouble(options);
  globalThis.document = env.documentDouble;
  globalThis.window = env.windowDouble;

  try {
    await callback(env);
  } finally {
    for (const [key, descriptor] of [
      ['document', prevDocument],
      ['window', prevWindow],
    ]) {
      if (descriptor) {
        Object.defineProperty(globalThis, key, descriptor);
      } else {
        delete globalThis[key];
      }
    }
  }
}

test('Issue #6 built routes, metadata, navigation state, and page contracts', async (t) => {
  for (const spec of ROUTE_SPECS) {
    await t.test(`built route dist/${spec.file} exists on disk`, () => {
      assert.ok(
        fs.existsSync(path.join(distDir, spec.file)),
        `Expected dist/${spec.file} to exist`,
      );
    });

    await t.test(`route ${spec.route} defines exact SEO and Open Graph metadata`, () => {
      const html = readBuiltRoute(spec.file);
      const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
      assert.ok(titleMatch, `Expected <title> in ${spec.file}`);
      assert.equal(titleMatch[1].trim(), spec.title);

      const description = metaContent(html, 'name', 'description');
      assert.equal(description, spec.description);
      assert.ok(
        description.length <= 160,
        `Expected description <= 160 chars on ${spec.route}, got ${description.length}`,
      );

      assert.equal(canonicalHref(html), spec.canonical);
      assert.equal(metaContent(html, 'property', 'og:type'), 'website');
      assert.equal(metaContent(html, 'property', 'og:locale'), 'es_CO');
      assert.equal(metaContent(html, 'property', 'og:title'), spec.title);
      assert.equal(metaContent(html, 'property', 'og:description'), spec.description);
      assert.equal(metaContent(html, 'property', 'og:url'), spec.canonical);
      assert.equal(metaContent(html, 'property', 'og:image'), spec.ogImage);
      assert.equal(metaContent(html, 'property', 'og:image:width'), spec.ogImageWidth);
      assert.equal(metaContent(html, 'property', 'og:image:height'), spec.ogImageHeight);
      assert.equal(metaContent(html, 'property', 'og:image:alt'), spec.ogImageAlt);
    });

    await t.test(
      `route ${spec.route} sets expected header aria-current="page" and strips data-nav-current`,
      () => {
        const html = readBuiltRoute(spec.file);
        assert.equal(
          /\bdata-nav-current\b/i.test(html),
          false,
          `Built ${spec.file} must strip data-nav-current`,
        );

        const header = headerSection(html);
        const currentAnchors = anchorTags(header).filter(
          (tag) => attrValue(tag, 'aria-current') === 'page',
        );

        if (spec.expectedHeaderCurrentHref === null) {
          assert.equal(
            currentAnchors.length,
            0,
            `Expected no aria-current="page" in header on ${spec.route}`,
          );
        } else {
          assert.equal(
            currentAnchors.length,
            1,
            `Expected exactly one aria-current="page" in header on ${spec.route}`,
          );
          assert.equal(attrValue(currentAnchors[0], 'href'), spec.expectedHeaderCurrentHref);
        }
      },
    );

    await t.test(
      `route ${spec.route} loads external /assets/*.js module with zero inline scripts or event handlers`,
      () => {
        const html = readBuiltRoute(spec.file);
        const scriptSources = bundledModuleSources(html);
        assert.ok(
          scriptSources.length > 0,
          `Expected ${spec.file} to reference at least one external /assets/*.js module`,
        );
        for (const src of scriptSources) {
          const cleanSrc = src.split(/[?#]/)[0].replace(/^\.?\//, '');
          assert.ok(
            cleanSrc.startsWith('assets/') && fs.existsSync(path.join(distDir, cleanSrc)),
            `Expected bundled module ${src} to exist under dist/assets/`,
          );
        }

        const inlineScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(
          (match) => !/\bsrc=/i.test(match[1]) || match[2].trim().length > 0,
        );
        assert.equal(
          inlineScripts.length,
          0,
          `Expected zero inline <script> blocks on ${spec.route}`,
        );

        assert.equal(
          /<[a-z][^>]*\son[a-z]+\s*=/i.test(html),
          false,
          `Expected zero inline on<event>= handlers on ${spec.route}`,
        );
      },
    );
  }

  await t.test('/kundalini/ Card 1 links to /volver-a-ti/', () => {
    const html = readBuiltRoute('kundalini/index.html');
    const linksToVolver = anchorTags(html).filter(
      (tag) => attrValue(tag, 'href') === '/volver-a-ti/',
    );
    assert.ok(linksToVolver.length > 0, 'Expected /kundalini/ to link to /volver-a-ti/');
  });

  await t.test(
    '/kundalini/ Card 2 renders active group classes without Próximamente pill and links in-tab to /clases-grupales/',
    () => {
      const html = readBuiltRoute('kundalini/index.html');
      const main = sectionById(html, 'main');
      const articles = [...main.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/gi)].map(
        (match) => match[0],
      );
      assert.equal(
        articles.length,
        2,
        'Expected exactly 2 <article> cards inside /kundalini/ main',
      );

      const card2 = articles.find((article) => article.includes('Clases grupales'));
      assert.ok(card2, 'Expected Card 2 <article> for Clases grupales inside /kundalini/ main');

      assert.doesNotMatch(card2, /Próximamente/i, 'Card 2 must not retain Próximamente copy');
      assert.doesNotMatch(
        card2,
        /cuando\s+(?:se\s+)?abran/i,
        'Card 2 must not retain waitlist phrasing',
      );

      // Why: prevents any tag (<span>, <div>, <a>, etc.) from reintroducing an eyebrow status pill without colliding with the rounded-full CTA at the bottom.
      const headingIdx = card2.search(/<h2\b/i);
      assert.notEqual(headingIdx, -1, 'Card 2 must contain an <h2> heading');
      const card2BeforeHeading = card2.slice(0, headingIdx);
      const pillTagsBeforeHeading = [
        ...card2BeforeHeading.matchAll(/<[a-z][a-z0-9]*\b[^>]*>/gi),
      ].filter((match) => /\brounded-full\b/.test(attrValue(match[0], 'class') ?? ''));
      assert.equal(
        pillTagsBeforeHeading.length,
        0,
        'Card 2 must not render a replacement rounded-full pill before <h2>',
      );

      // Why: Card 2 now mirrors Card 1 by routing visitors in-tab to /clases-grupales/ so schedule, modality, and inquiry details live on the dedicated landing page rather than an external WhatsApp jump.
      const linksToGroupClasses = anchorTags(card2).filter(
        (tag) => attrValue(tag, 'href') === '/clases-grupales/',
      );
      assert.equal(
        linksToGroupClasses.length,
        1,
        'Expected exactly one in-tab link to /clases-grupales/ inside Card 2',
      );

      const cta = linksToGroupClasses[0];
      assert.notEqual(
        attrValue(cta, 'target'),
        '_blank',
        'Card 2 /clases-grupales/ link must open in-tab without target="_blank"',
      );
      assert.equal(
        attrValue(cta, 'data-disclaimer-gate'),
        null,
        'Card 2 /clases-grupales/ link must remain ungated',
      );

      const waLinks = anchorTags(card2).filter((tag) =>
        (attrValue(tag, 'href') ?? '').startsWith('https://wa.me/'),
      );
      assert.equal(waLinks.length, 0, 'Card 2 must not contain direct https://wa.me/ links');
    },
  );

  await t.test(
    '/volver-a-ti/ hero image has fetchpriority="high", no loading="lazy", and explicit dimensions',
    () => {
      const html = readBuiltRoute('volver-a-ti/index.html');
      const heroImgs = [...html.matchAll(/<img\b[^>]*>/gi)]
        .map((match) => match[0])
        .filter((tag) => (attrValue(tag, 'src') ?? '').includes('volver-a-ti-hero.webp'));

      assert.equal(heroImgs.length, 1, 'Expected exactly one volver-a-ti-hero.webp image');
      const heroImg = heroImgs[0];
      assert.equal(attrValue(heroImg, 'fetchpriority'), 'high');
      assert.notEqual(attrValue(heroImg, 'loading'), 'lazy');
      assert.ok(attrValue(heroImg, 'width'), 'Hero image must declare explicit width');
      assert.ok(attrValue(heroImg, 'height'), 'Hero image must declare explicit height');
    },
  );

  await t.test(
    '/volver-a-ti/ below-the-fold volver-a-ti-*.webp images have loading="lazy" and explicit dimensions',
    () => {
      const html = readBuiltRoute('volver-a-ti/index.html');
      const belowFoldImgs = [...html.matchAll(/<img\b[^>]*>/gi)]
        .map((match) => match[0])
        .filter((tag) => {
          const src = attrValue(tag, 'src') ?? '';
          return src.includes('volver-a-ti-') && !src.includes('volver-a-ti-hero.webp');
        });

      assert.equal(belowFoldImgs.length, 4, 'Expected 4 below-the-fold volver-a-ti-*.webp images');
      for (const img of belowFoldImgs) {
        assert.equal(attrValue(img, 'loading'), 'lazy');
        assert.ok(attrValue(img, 'width'), `Below-the-fold image must declare width: ${img}`);
        assert.ok(attrValue(img, 'height'), `Below-the-fold image must declare height: ${img}`);
      }
    },
  );

  await t.test(
    '/volver-a-ti/ #inscripcion renders checkbox, label, /descargo/ link outside label, and live status',
    () => {
      const html = readBuiltRoute('volver-a-ti/index.html');
      const inscripcion = sectionById(html, 'inscripcion');

      const checkbox = inscripcion.match(
        /<input\b[^>]*\bid=(?:"accept-disclaimer"|'accept-disclaimer'|accept-disclaimer)[^>]*>/i,
      )?.[0];
      assert.ok(checkbox, 'Expected #accept-disclaimer checkbox inside #inscripcion');
      assert.equal(attrValue(checkbox, 'type'), 'checkbox');
      assert.equal(attrValue(checkbox, 'aria-describedby'), 'disclaimer-status');

      const labelMatch = inscripcion.match(
        /<label\b[^>]*\bfor=(?:"accept-disclaimer"|'accept-disclaimer'|accept-disclaimer)[^>]*>([\s\S]*?)<\/label>/i,
      );
      assert.ok(labelMatch, 'Expected <label for="accept-disclaimer"> inside #inscripcion');
      assert.equal(
        /<a\b/i.test(labelMatch[1]),
        false,
        '/descargo/ link must stay outside <label for="accept-disclaimer">',
      );

      const descargoLinks = anchorTags(inscripcion).filter(
        (tag) => attrValue(tag, 'href') === '/descargo/',
      );
      assert.ok(descargoLinks.length >= 1, 'Expected <a href="/descargo/"> inside #inscripcion');

      const statusTag = inscripcion.match(
        /<p\b[^>]*\bid=(?:"disclaimer-status"|'disclaimer-status'|disclaimer-status)[^>]*>/i,
      )?.[0];
      assert.ok(statusTag, 'Expected <p id="disclaimer-status"> inside #inscripcion');
      assert.equal(attrValue(statusTag, 'aria-live'), 'polite');
      assert.equal(attrValue(statusTag, 'role'), 'status');
    },
  );

  await t.test(
    '/volver-a-ti/ #inscripcion wires single gated WhatsApp booking link, optional Ko-fi links, and zero hardcoded aria-disabled',
    () => {
      const html = readBuiltRoute('volver-a-ti/index.html');
      assert.equal(
        /\baria-disabled=(?:"true"|'true'|true)\b/i.test(html),
        false,
        'Built /volver-a-ti/ HTML must not hardcode aria-disabled="true"',
      );

      const inscripcion = sectionById(html, 'inscripcion');
      const anchors = anchorTags(inscripcion);

      const ungatedWa = anchors.filter(
        (tag) =>
          (attrValue(tag, 'href') ?? '').startsWith('https://wa.me/573215428972') &&
          attrValue(tag, 'data-disclaimer-gate') === null,
      );
      assert.equal(
        ungatedWa.length,
        0,
        'Expected no duplicate ungated WhatsApp link inside #inscripcion (floating FAB handles general inquiries)',
      );

      const gatedZelle = anchors.filter(
        (tag) =>
          (attrValue(tag, 'href') ?? '').startsWith('https://wa.me/573215428972') &&
          attrValue(tag, 'data-disclaimer-gate') !== null,
      );
      assert.equal(
        gatedZelle.length,
        1,
        'Expected one gated WhatsApp booking link in #inscripcion',
      );
      assert.equal(attrValue(gatedZelle[0], 'target'), '_blank');
      const zelleRel = new Set((attrValue(gatedZelle[0], 'rel') ?? '').split(/\s+/));
      assert.ok(zelleRel.has('noopener') && zelleRel.has('noreferrer'));

      const zelleUrl = new URL(attrValue(gatedZelle[0], 'href'));
      const decodedText = zelleUrl.searchParams.get('text') ?? '';
      assert.ok(
        decodedText.toLowerCase().includes(EXPECTED_ZELLE_ACCEPT_TEXT),
        `Expected Zelle ?text= to include "${EXPECTED_ZELLE_ACCEPT_TEXT}", got "${decodedText}"`,
      );

      const kofiLinks = anchors.filter((tag) =>
        (attrValue(tag, 'href') ?? '').startsWith('https://ko-fi.com/'),
      );
      assert.ok(
        kofiLinks.length >= 0 && kofiLinks.length <= 2,
        `Expected 0..2 Ko-fi links, got ${kofiLinks.length}`,
      );
      for (const kofi of kofiLinks) {
        assert.notEqual(attrValue(kofi, 'data-disclaimer-gate'), null);
        assert.equal(attrValue(kofi, 'target'), '_blank');
        const rel = new Set((attrValue(kofi, 'rel') ?? '').split(/\s+/));
        assert.ok(rel.has('noopener') && rel.has('noreferrer'));
      }
    },
  );

  await t.test('/descargo/ contains return link to /volver-a-ti/#inscripcion', () => {
    const html = readBuiltRoute('descargo/index.html');
    const returnLinks = anchorTags(html).filter(
      (tag) => attrValue(tag, 'href') === '/volver-a-ti/#inscripcion',
    );
    assert.ok(
      returnLinks.length >= 1,
      'Expected /descargo/ to contain a return link to /volver-a-ti/#inscripcion',
    );
  });

  await t.test('dist/ built HTML and JS files pass PII email and phone allowlist', () => {
    assert.ok(fs.existsSync(distAssetsDir), 'Expected dist/assets directory to exist');
    const files = collectBuiltTextFiles(distDir);
    assert.ok(files.length > 0, 'Expected built .html and .js files in dist/');

    const emailPattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const coMobilePattern = /\b(?:\+?57[\s.-]?)?3\d{2}[\s.-]?\d{3}[\s.-]?\d{4}\b/g;
    const usPhonePattern =
      /(?:\+?1[\s.-]?)?\(\d{3}\)[\s.-]?\d{3}[\s.-]?\d{4}\b|\+?1[\s.-]\d{3}[\s.-]\d{3}[\s.-]\d{4}\b/g;

    for (const filePath of files) {
      let content = fs.readFileSync(filePath, 'utf8');
      if (filePath.endsWith('.html')) {
        // Why: exclude inline <svg> path data (d="...") and xmlns attributes from PII regexes.
        content = content.replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, '');
      }
      const rel = path.relative(distDir, filePath);

      for (const match of content.matchAll(emailPattern)) {
        assert.equal(match[0], ALLOWED_EMAIL, `Unexpected email ${match[0]} in dist/${rel}`);
      }

      for (const match of content.matchAll(coMobilePattern)) {
        const digits = match[0].replace(/\D/g, '');
        const normalized = digits.length === 10 ? `57${digits}` : digits;
        assert.equal(
          normalized,
          ALLOWED_PHONE_DIGITS,
          `Unexpected Colombian mobile ${match[0]} in dist/${rel}`,
        );
      }

      for (const match of content.matchAll(usPhonePattern)) {
        const normalized = match[0].replace(/\D/g, '');
        assert.equal(
          normalized,
          ALLOWED_PHONE_DIGITS,
          `Unexpected US phone ${match[0]} in dist/${rel}`,
        );
      }
    }
  });
});

test('Issue #6 disclaimer gate script (volver-a-ti.js) behavior', async (t) => {
  await t.test(
    'unchecked init sets aria-disabled="true" on gated links without mutating href or ungated links',
    async () => {
      await withVolverDomDouble(
        { initialChecked: false },
        async ({ zelleLink, kofiLink, inquiryLink, descargoLink }) => {
          const initialZelleHref = zelleLink.href;
          await import(`${volverScriptUrl}?case=init-unchecked`);

          assert.equal(zelleLink.getAttribute('aria-disabled'), 'true');
          assert.equal(kofiLink.getAttribute('aria-disabled'), 'true');
          assert.equal(zelleLink.href, initialZelleHref);
          assert.equal(inquiryLink.getAttribute('aria-disabled'), null);
          assert.equal(descargoLink.getAttribute('aria-disabled'), null);
        },
      );
    },
  );

  await t.test(
    'clicking gated link while unchecked calls preventDefault(), sets status text, and focuses checkbox',
    async () => {
      await withVolverDomDouble(
        { initialChecked: false },
        async ({ checkbox, status, zelleLink }) => {
          await import(`${volverScriptUrl}?case=click-unchecked`);

          let defaultPrevented = false;
          zelleLink.dispatch('click', {
            preventDefault() {
              defaultPrevented = true;
            },
          });

          assert.equal(defaultPrevented, true);
          assert.equal(status.textContent, EXPECTED_GATE_STATUS);
          assert.equal(checkbox.focusCalls, 1);
        },
      );
    },
  );

  await t.test(
    'checking #accept-disclaimer removes aria-disabled, clears status, and allows subsequent click',
    async () => {
      await withVolverDomDouble(
        { initialChecked: false },
        async ({ checkbox, status, zelleLink, kofiLink }) => {
          await import(`${volverScriptUrl}?case=check-unlocks`);

          zelleLink.dispatch('click', { preventDefault() {} });
          assert.equal(status.textContent, EXPECTED_GATE_STATUS);

          checkbox.checked = true;
          checkbox.dispatch('change');

          assert.equal(zelleLink.getAttribute('aria-disabled'), null);
          assert.equal(kofiLink.getAttribute('aria-disabled'), null);
          assert.equal(status.textContent, '');

          let defaultPrevented = false;
          zelleLink.dispatch('click', {
            preventDefault() {
              defaultPrevented = true;
            },
          });
          assert.equal(defaultPrevented, false);
        },
      );
    },
  );

  await t.test('window pageshow with checkbox.checked === true removes aria-disabled', async () => {
    await withVolverDomDouble(
      { initialChecked: false },
      async ({ windowDouble, checkbox, zelleLink }) => {
        await import(`${volverScriptUrl}?case=pageshow-sync`);
        assert.equal(zelleLink.getAttribute('aria-disabled'), 'true');

        checkbox.checked = true;
        windowDouble.dispatch('pageshow');
        assert.equal(zelleLink.getAttribute('aria-disabled'), null);
      },
    );
  });

  await t.test(
    'missing #accept-disclaimer or #inscripcion DOM elements is a safe no-op without throwing',
    async () => {
      await withVolverDomDouble({ includeCheckbox: false }, async () => {
        await assert.doesNotReject(() => import(`${volverScriptUrl}?case=missing-checkbox`));
      });
      await withVolverDomDouble({ includeInscripcion: false }, async () => {
        await assert.doesNotReject(() => import(`${volverScriptUrl}?case=missing-inscripcion`));
      });
    },
  );

  await t.test(
    'built /volver-a-ti/ JS bundle wires disclaimer gate behavior end-to-end',
    async () => {
      const html = readBuiltRoute('volver-a-ti/index.html');
      const scriptSources = bundledModuleSources(html);
      assert.ok(
        scriptSources.length > 0,
        'Built /volver-a-ti/index.html must reference at least one bundled /assets/*.js module',
      );

      const bundlePaths = scriptSources.map((src) => {
        const cleanSrc = src.split(/[?#]/)[0].replace(/^\.?\//, '');
        const bundlePath = path.resolve('dist', cleanSrc);
        assert.ok(fs.existsSync(bundlePath), `Bundled module ${src} must exist on disk`);
        return bundlePath;
      });

      await withVolverDomDouble(
        { initialChecked: false },
        async ({ checkbox, status, zelleLink }) => {
          for (const [index, bundlePath] of bundlePaths.entries()) {
            await import(`${pathToFileURL(bundlePath).href}?case=dist-volver-${index}`);
          }

          assert.equal(zelleLink.getAttribute('aria-disabled'), 'true');

          let prevented = false;
          zelleLink.dispatch('click', {
            preventDefault() {
              prevented = true;
            },
          });
          assert.equal(prevented, true);
          assert.equal(status.textContent, EXPECTED_GATE_STATUS);
          assert.equal(checkbox.focusCalls, 1);

          checkbox.checked = true;
          checkbox.dispatch('change');
          assert.equal(zelleLink.getAttribute('aria-disabled'), null);
          assert.equal(status.textContent, '');
        },
      );
    },
  );
});

test('Issue #14 built /volver-a-ti/ cuatro modalidades 4-tab explorer HTML contract', async (t) => {
  await t.test(
    'single modalidades section with scrollable role="tablist" and no duplicate 4-card summary grid',
    () => {
      const html = readBuiltRoute('volver-a-ti/index.html');
      const htmlWithoutComments = html.replace(/<!--[\s\S]*?-->/g, '');
      const headingMatches = [
        ...htmlWithoutComments.matchAll(/Las cuatro modalidades de acompañamiento/g),
      ];
      assert.equal(
        headingMatches.length,
        1,
        'Expected exactly one "Las cuatro modalidades de acompañamiento" section',
      );

      const tablists = [...html.matchAll(/<[a-z][a-z0-9]*\b[^>]*>/gi)]
        .map((match) => match[0])
        .filter((tag) => attrValue(tag, 'role') === 'tablist');
      assert.equal(tablists.length, 1, 'Expected a single role="tablist" container');

      const tablistClasses = new Set((attrValue(tablists[0], 'class') ?? '').split(/\s+/));
      assert.ok(tablistClasses.has('flex-nowrap'), 'Expected tablist to include flex-nowrap');
      assert.ok(
        tablistClasses.has('overflow-x-auto'),
        'Expected tablist to include overflow-x-auto',
      );

      assert.equal(
        /¿Desde dónde deseas iniciar tu proceso\?/i.test(html),
        false,
        'Expected duplicate stacked detail cards heading to be removed',
      );
      assert.equal(
        /\blg:grid-cols-4\b/.test(html),
        false,
        'Expected duplicate 4-card summary grid (lg:grid-cols-4) to be removed',
      );
    },
  );

  await t.test(
    'renders 4 button[role="tab"] controls and 4 [role="tabpanel"] elements with matching ARIA links and hidden="until-found"',
    () => {
      const html = readBuiltRoute('volver-a-ti/index.html');
      const tabButtons = [...html.matchAll(/<button\b[^>]*>/gi)]
        .map((match) => match[0])
        .filter((tag) => attrValue(tag, 'role') === 'tab');
      assert.equal(tabButtons.length, 4, 'Expected exactly 4 role="tab" buttons');

      const tabpanels = [...html.matchAll(/<[a-z][a-z0-9]*\b[^>]*>/gi)]
        .map((match) => match[0])
        .filter((tag) => attrValue(tag, 'role') === 'tabpanel');
      assert.equal(tabpanels.length, 4, 'Expected exactly 4 role="tabpanel" elements');

      const panelIds = tabpanels.map((panel) => attrValue(panel, 'id'));
      const tabIds = tabButtons.map((tab) => attrValue(tab, 'id'));

      for (const [index, tab] of tabButtons.entries()) {
        assert.equal(attrValue(tab, 'type'), 'button', `Tab ${index + 1} must have type="button"`);
        assert.ok(tabIds[index], `Tab ${index + 1} must have an id`);
        assert.equal(
          attrValue(tab, 'aria-controls'),
          panelIds[index],
          `Tab ${index + 1} aria-controls must match panel ${index + 1} id`,
        );

        const tabClasses = new Set((attrValue(tab, 'class') ?? '').split(/\s+/));
        assert.ok(tabClasses.has('shrink-0'), `Tab ${index + 1} must include shrink-0`);
        assert.ok(
          tabClasses.has('whitespace-nowrap'),
          `Tab ${index + 1} must include whitespace-nowrap`,
        );

        if (index === 0) {
          assert.equal(attrValue(tab, 'aria-selected'), 'true');
          assert.notEqual(attrValue(tab, 'tabindex'), '-1');
        } else {
          assert.equal(attrValue(tab, 'aria-selected'), 'false');
          assert.equal(attrValue(tab, 'tabindex'), '-1');
        }
      }

      for (const [index, panel] of tabpanels.entries()) {
        assert.ok(panelIds[index], `Panel ${index + 1} must have an id`);
        assert.equal(
          attrValue(panel, 'aria-labelledby'),
          tabIds[index],
          `Panel ${index + 1} aria-labelledby must match tab ${index + 1} id`,
        );

        if (index === 0) {
          assert.equal(attrValue(panel, 'hidden'), null, 'Panel 1 must be visible (no hidden)');
        } else {
          assert.equal(
            attrValue(panel, 'hidden'),
            'until-found',
            `Panel ${index + 1} must have hidden="until-found"`,
          );
        }
      }
    },
  );

  await t.test(
    'every [role="tabpanel"] omits card surface classes (border, p-6, sm:p-8, bg-white/80, shadow-sm) so hidden="until-found" does not paint an empty card',
    () => {
      const html = readBuiltRoute('volver-a-ti/index.html');
      const tabpanels = [...html.matchAll(/<[a-z][a-z0-9]*\b[^>]*>/gi)]
        .map((match) => match[0])
        .filter((tag) => attrValue(tag, 'role') === 'tabpanel');
      assert.equal(tabpanels.length, 4, 'Expected exactly 4 role="tabpanel" elements');

      const forbiddenClasses = ['border', 'p-6', 'sm:p-8', 'bg-white/80', 'shadow-sm'];
      for (const [index, panel] of tabpanels.entries()) {
        const panelClasses = new Set((attrValue(panel, 'class') ?? '').split(/\s+/));
        for (const cls of forbiddenClasses) {
          assert.equal(
            panelClasses.has(cls),
            false,
            `Panel ${index + 1} must not carry "${cls}" directly on [role="tabpanel"]`,
          );
        }
      }
    },
  );

  await t.test(
    'active [role="tabpanel"] has tabindex="0" and inactive panels have tabindex="-1"',
    () => {
      const html = readBuiltRoute('volver-a-ti/index.html');
      const tabpanels = [...html.matchAll(/<[a-z][a-z0-9]*\b[^>]*>/gi)]
        .map((match) => match[0])
        .filter((tag) => attrValue(tag, 'role') === 'tabpanel');
      assert.equal(tabpanels.length, 4, 'Expected exactly 4 role="tabpanel" elements');

      for (const [index, panel] of tabpanels.entries()) {
        const expectedTabindex = index === 0 ? '0' : '-1';
        assert.equal(
          attrValue(panel, 'tabindex'),
          expectedTabindex,
          `Panel ${index + 1} must have tabindex="${expectedTabindex}"`,
        );
      }
    },
  );

  await t.test('preserves all 4 modalities copy in built /volver-a-ti/index.html', () => {
    const html = readBuiltRoute('volver-a-ti/index.html');
    for (const phrase of [
      'Vitalidad y energía diaria.',
      'Estrés y sensación de sobrecarga.',
      'Profundización en Kundalini Yoga.',
      'No buscamos separar las partes de ti',
    ]) {
      assert.ok(html.includes(phrase), `Expected built HTML to preserve copy: "${phrase}"`);
    }
  });
});

test('Issue #14 volver-a-ti.js 4-tab explorer behavior', async (t) => {
  await t.test(
    'clicking tab 2 activates tab 2, hides panel 1 with until-found, reveals panel 2, and leaves #inscripcion gate untouched',
    async () => {
      await withVolverDomDouble(
        { includeTabs: true, supportsBeforematch: true, initialChecked: false },
        async ({ tabs, panels, zelleLink, status }) => {
          await import(`${volverScriptUrl}?case=tabs-click-2`);

          tabs[1].dispatch('click', {});

          assert.equal(tabs[1].getAttribute('aria-selected'), 'true');
          assert.equal(tabs[1].getAttribute('tabindex'), '0');
          assert.equal(tabs[0].getAttribute('aria-selected'), 'false');
          assert.equal(tabs[0].getAttribute('tabindex'), '-1');

          assert.deepEqual(
            panels.map((p) => p.getAttribute('hidden')),
            ['until-found', null, 'until-found', 'until-found'],
          );
          assert.deepEqual(
            panels.map((p) => p.getAttribute('tabindex')),
            ['-1', '0', '-1', '-1'],
          );

          assert.equal(zelleLink.getAttribute('aria-disabled'), 'true');
          assert.equal(status.textContent, '');
        },
      );
    },
  );

  await t.test(
    'ArrowRight advances focus, activates next tab, calls preventDefault(), and wraps from tab 4 to tab 1',
    async () => {
      await withVolverDomDouble(
        { includeTabs: true, supportsBeforematch: true },
        async ({ tabs, panels }) => {
          await import(`${volverScriptUrl}?case=tabs-keyboard-arrow-right`);

          let preventDefaultCalls = 0;
          tabs[0].dispatch('keydown', {
            key: 'ArrowRight',
            preventDefault() {
              preventDefaultCalls += 1;
            },
          });
          assert.equal(preventDefaultCalls, 1);
          assert.equal(tabs[1].focusCalls, 1);
          assert.deepEqual(
            tabs.map((tab) => tab.getAttribute('aria-selected')),
            ['false', 'true', 'false', 'false'],
          );
          assert.deepEqual(
            panels.map((p) => p.getAttribute('hidden')),
            ['until-found', null, 'until-found', 'until-found'],
          );
          assert.deepEqual(
            panels.map((p) => p.getAttribute('tabindex')),
            ['-1', '0', '-1', '-1'],
          );

          tabs[3].dispatch('click', {});
          preventDefaultCalls = 0;
          tabs[3].dispatch('keydown', {
            key: 'ArrowRight',
            preventDefault() {
              preventDefaultCalls += 1;
            },
          });
          assert.equal(preventDefaultCalls, 1);
          assert.equal(tabs[0].focusCalls, 1);
          assert.deepEqual(
            tabs.map((tab) => tab.getAttribute('aria-selected')),
            ['true', 'false', 'false', 'false'],
          );
          assert.deepEqual(
            panels.map((p) => p.getAttribute('hidden')),
            [null, 'until-found', 'until-found', 'until-found'],
          );
          assert.deepEqual(
            panels.map((p) => p.getAttribute('tabindex')),
            ['0', '-1', '-1', '-1'],
          );
        },
      );
    },
  );

  await t.test(
    'ArrowLeft moves focus, activates previous tab, calls preventDefault(), and wraps from tab 1 to tab 4',
    async () => {
      await withVolverDomDouble(
        { includeTabs: true, supportsBeforematch: true },
        async ({ tabs, panels }) => {
          await import(`${volverScriptUrl}?case=tabs-keyboard-arrow-left`);

          let preventDefaultCalls = 0;
          tabs[0].dispatch('keydown', {
            key: 'ArrowLeft',
            preventDefault() {
              preventDefaultCalls += 1;
            },
          });
          assert.equal(preventDefaultCalls, 1);
          assert.equal(tabs[3].focusCalls, 1);
          assert.deepEqual(
            tabs.map((tab) => tab.getAttribute('aria-selected')),
            ['false', 'false', 'false', 'true'],
          );
          assert.deepEqual(
            panels.map((p) => p.getAttribute('hidden')),
            ['until-found', 'until-found', 'until-found', null],
          );

          preventDefaultCalls = 0;
          tabs[3].dispatch('keydown', {
            key: 'ArrowLeft',
            preventDefault() {
              preventDefaultCalls += 1;
            },
          });
          assert.equal(preventDefaultCalls, 1);
          assert.equal(tabs[2].focusCalls, 1);
          assert.deepEqual(
            tabs.map((tab) => tab.getAttribute('aria-selected')),
            ['false', 'false', 'true', 'false'],
          );
          assert.deepEqual(
            panels.map((p) => p.getAttribute('hidden')),
            ['until-found', 'until-found', null, 'until-found'],
          );
          assert.deepEqual(
            panels.map((p) => p.getAttribute('tabindex')),
            ['-1', '-1', '0', '-1'],
          );
        },
      );
    },
  );

  await t.test(
    'Home and End move focus, activate first and last tabs, and call preventDefault()',
    async () => {
      await withVolverDomDouble(
        { includeTabs: true, supportsBeforematch: true },
        async ({ tabs, panels }) => {
          await import(`${volverScriptUrl}?case=tabs-keyboard-home-end`);

          let preventDefaultCalls = 0;
          tabs[0].dispatch('keydown', {
            key: 'End',
            preventDefault() {
              preventDefaultCalls += 1;
            },
          });
          assert.equal(preventDefaultCalls, 1);
          assert.equal(tabs[3].focusCalls, 1);
          assert.deepEqual(
            tabs.map((tab) => tab.getAttribute('aria-selected')),
            ['false', 'false', 'false', 'true'],
          );
          assert.deepEqual(
            panels.map((p) => p.getAttribute('hidden')),
            ['until-found', 'until-found', 'until-found', null],
          );

          preventDefaultCalls = 0;
          tabs[3].dispatch('keydown', {
            key: 'Home',
            preventDefault() {
              preventDefaultCalls += 1;
            },
          });
          assert.equal(preventDefaultCalls, 1);
          assert.equal(tabs[0].focusCalls, 1);
          assert.deepEqual(
            tabs.map((tab) => tab.getAttribute('aria-selected')),
            ['true', 'false', 'false', 'false'],
          );
          assert.deepEqual(
            panels.map((p) => p.getAttribute('hidden')),
            [null, 'until-found', 'until-found', 'until-found'],
          );
        },
      );
    },
  );

  await t.test(
    'ignored keys (ArrowUp, Tab) do not call preventDefault(), do not focus, and leave aria-selected and panel hidden state unchanged',
    async () => {
      await withVolverDomDouble(
        { includeTabs: true, supportsBeforematch: true },
        async ({ tabs, panels }) => {
          await import(`${volverScriptUrl}?case=tabs-keyboard-ignored`);

          for (const key of ['ArrowUp', 'Tab']) {
            let preventDefaultCalls = 0;
            tabs[0].dispatch('keydown', {
              key,
              preventDefault() {
                preventDefaultCalls += 1;
              },
            });
            assert.equal(preventDefaultCalls, 0);
            assert.deepEqual(
              tabs.map((tab) => tab.focusCalls),
              [0, 0, 0, 0],
            );
            assert.deepEqual(
              tabs.map((tab) => tab.getAttribute('aria-selected')),
              ['true', 'false', 'false', 'false'],
            );
            assert.deepEqual(
              panels.map((p) => p.getAttribute('hidden')),
              [null, 'until-found', 'until-found', 'until-found'],
            );
          }
        },
      );
    },
  );

  await t.test(
    'dispatching beforematch on hidden panel 3 auto-activates tab 3 and reveals panel 3',
    async () => {
      await withVolverDomDouble(
        { includeTabs: true, supportsBeforematch: true },
        async ({ tabs, panels }) => {
          await import(`${volverScriptUrl}?case=tabs-beforematch`);

          panels[2].dispatch('beforematch', {});

          assert.equal(tabs[2].getAttribute('aria-selected'), 'true');
          assert.equal(tabs[2].getAttribute('tabindex'), '0');
          assert.equal(tabs[0].getAttribute('aria-selected'), 'false');
          assert.equal(tabs[0].getAttribute('tabindex'), '-1');

          assert.deepEqual(
            panels.map((p) => p.getAttribute('hidden')),
            ['until-found', 'until-found', null, 'until-found'],
          );
          assert.deepEqual(
            panels.map((p) => p.getAttribute('tabindex')),
            ['-1', '-1', '0', '-1'],
          );
        },
      );
    },
  );

  await t.test(
    'when onbeforematch is unsupported, inactive panels fall back to standard hidden="" instead of hidden="until-found"',
    async () => {
      await withVolverDomDouble(
        { includeTabs: true, supportsBeforematch: false },
        async ({ tabs, panels }) => {
          await import(`${volverScriptUrl}?case=tabs-no-beforematch`);

          assert.deepEqual(
            panels.map((p) => p.getAttribute('hidden')),
            [null, '', '', ''],
          );

          tabs[1].dispatch('click', {});
          assert.deepEqual(
            panels.map((p) => p.getAttribute('hidden')),
            ['', null, '', ''],
          );
        },
      );
    },
  );
});

test('Dynamic #inscripcion plan selection in volver-a-ti.js and built HTML', async (t) => {
  await t.test(
    'built /volver-a-ti/ wires data-plan-select on both pricing CTAs, #inscripcion-cta-label, and hidden #change-plan-link',
    () => {
      const html = readBuiltRoute('volver-a-ti/index.html');
      const planAnchors = anchorTags(html).filter(
        (tag) => attrValue(tag, 'data-plan-select') !== null,
      );
      assert.deepEqual(
        planAnchors.map((tag) => attrValue(tag, 'data-plan-select')),
        ['programa-1', 'programa-2'],
      );
      assert.match(html, /id=(?:"inscripcion-cta-label"|inscripcion-cta-label)/);
      const changePlan = anchorTags(html).find(
        (tag) => attrValue(tag, 'id') === 'change-plan-link',
      );
      assert.ok(changePlan, 'Expected #change-plan-link anchor');
      assert.match(changePlan, /\bhidden\b/i);
    },
  );

  await t.test(
    'clicking Programa 1 updates CTA label, WhatsApp ?text=, reveals #change-plan-link, and persists to sessionStorage',
    async () => {
      await withVolverDomDouble(
        {},
        async ({ planLinks, ctaLabel, zelleLink, changePlanLink, sessionStorageDouble }) => {
          await import(`${volverScriptUrl}?case=plan-select-1`);
          assert.equal(ctaLabel.textContent, 'Reservar mi acompañamiento');
          assert.equal(changePlanLink.hasAttribute('hidden'), true);

          planLinks[0].dispatch('click', {});

          assert.equal(ctaLabel.textContent, 'Reservar Programa 1 (3 meses)');
          assert.equal(changePlanLink.hasAttribute('hidden'), false);
          assert.equal(sessionStorageDouble.getItem('volver-selected-plan'), 'programa-1');
          const decoded = new URL(zelleLink.href).searchParams.get('text') ?? '';
          assert.ok(decoded.includes('Programa 1 (3 meses · $333 USD)'));
          assert.ok(decoded.toLowerCase().includes(EXPECTED_ZELLE_ACCEPT_TEXT));
        },
      );
    },
  );

  await t.test(
    'restores stored Programa 2 on init, resets via #change-plan-link, and restores on pageshow',
    async () => {
      await withVolverDomDouble(
        { initialStoredPlan: 'programa-2' },
        async ({ windowDouble, ctaLabel, zelleLink, changePlanLink, sessionStorageDouble }) => {
          await import(`${volverScriptUrl}?case=plan-restore-2`);

          assert.equal(ctaLabel.textContent, 'Reservar Programa 2 (6 meses)');
          assert.equal(changePlanLink.hasAttribute('hidden'), false);
          assert.ok(
            (new URL(zelleLink.href).searchParams.get('text') ?? '').includes(
              'Programa 2 (6 meses · $639 USD)',
            ),
          );

          changePlanLink.dispatch('click', {});
          assert.equal(sessionStorageDouble.getItem('volver-selected-plan'), null);
          assert.equal(ctaLabel.textContent, 'Reservar mi acompañamiento');
          assert.equal(changePlanLink.hasAttribute('hidden'), true);
          assert.ok(
            (new URL(zelleLink.href).searchParams.get('text') ?? '').includes(
              'reservar mi acompañamiento',
            ),
          );

          sessionStorageDouble.setItem('volver-selected-plan', 'programa-1');
          windowDouble.dispatch('pageshow');
          assert.equal(ctaLabel.textContent, 'Reservar Programa 1 (3 meses)');
          assert.equal(changePlanLink.hasAttribute('hidden'), false);
          assert.ok(
            (new URL(zelleLink.href).searchParams.get('text') ?? '').includes(
              'Programa 1 (3 meses · $333 USD)',
            ),
          );
        },
      );
    },
  );
});
