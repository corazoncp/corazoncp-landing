import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const VOLVER_A_TI_PATH = 'dist/volver-a-ti/index.html';
const HOME_PATH = 'dist/index.html';

function readDistHtml(relPath) {
  const resolved = path.resolve(relPath);
  assert.ok(fs.existsSync(resolved), `${relPath} must exist after build`);
  return fs.readFileSync(resolved, 'utf-8');
}

function extractMain(html, label) {
  const match = html.match(/<main\b[^>]*\bid="main"[^>]*>([\s\S]*?)<\/main>/i);
  assert.ok(match, `${label} must contain <main id="main">`);
  return match[1];
}

function extractSections(mainHtml) {
  return [...mainHtml.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/gi)].map((m) => m[0]);
}

function getAttr(tagHtml, attrName) {
  const match = tagHtml.match(new RegExp(`\\b${attrName}="([^"]*)"`, 'i'));
  return match ? match[1] : '';
}

test('Issue #15 Acceptance Criteria: Volver a ti pricing comparison, contraindications split, arched bio, and copy punctuation', async (t) => {
  const volverHtml = readDistHtml(VOLVER_A_TI_PATH);
  const volverMain = extractMain(volverHtml, VOLVER_A_TI_PATH);
  const volverSections = extractSections(volverMain);

  await t.test(
    'Criterion 1: #paquetes highlights Programa 2 with border-[#7d5d28]/40 + "Más completo" pill and groups inclusions in both cards',
    () => {
      const paquetesSection = volverSections.find((section) =>
        /\bid=["']?paquetes["']?/i.test(section),
      );
      assert.ok(paquetesSection, 'Section #paquetes must exist');

      const articles = [
        ...paquetesSection.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article>/gi),
      ].map((m) => ({
        attrs: m[1],
        inner: m[2],
      }));
      assert.equal(articles.length, 2, '#paquetes must contain exactly 2 <article> package cards');

      const programa1 = articles.find((a) => a.inner.includes('Programa 1 —'));
      const programa2 = articles.find((a) => a.inner.includes('Programa 2 —'));
      assert.ok(programa1, '#paquetes must include Programa 1 <article>');
      assert.ok(programa2, '#paquetes must include Programa 2 <article>');

      // Why: Programa 2 is the recommended 6-month tier and uses a warm gold border + pill badge for visual hierarchy.
      const p2Classes = getAttr(`<article ${programa2.attrs}>`, 'class').split(/\s+/);
      assert.ok(
        p2Classes.includes('border-[#7d5d28]/40'),
        `Programa 2 <article> must include border-[#7d5d28]/40, got "${p2Classes.join(' ')}"`,
      );
      assert.match(
        programa2.inner,
        /<span\b[^>]*\brounded-full\b[^>]*>\s*Más completo\s*<\/span>/i,
        'Programa 2 <article> must include a "Más completo" pill badge',
      );

      const expectedCards = [
        { name: 'Programa 1', card: programa1, price: '$333 USD' },
        { name: 'Programa 2', card: programa2, price: '$639 USD' },
      ];

      for (const { name, card, price } of expectedCards) {
        assert.ok(card.inner.includes(price), `${name} must preserve pricing "${price}"`);
        assert.ok(
          card.inner.includes('Obsequios incluidos'),
          `${name} must display "Obsequios incluidos" summary strip`,
        );
        assert.ok(
          card.inner.includes('href="#obsequios"'),
          `${name} must link to the shared "#obsequios" shelf`,
        );
        assert.doesNotMatch(card.inner, /\bBONUS:/i, `${name} must not retain raw "BONUS:" label`);
        assert.doesNotMatch(
          card.inner,
          /por tiempo limitado/i,
          `${name} must not retain "por tiempo limitado" pricing copy`,
        );
        assert.match(
          card.inner,
          /por cupos limitados/i,
          `${name} must include qualitative "por cupos limitados" pricing copy`,
        );

        const liveIdx = card.inner.indexOf('Sesiones en vivo');
        const practiceIdx = card.inner.indexOf('Práctica y seguimiento');
        assert.ok(liveIdx !== -1, `${name} must group inclusions under "Sesiones en vivo"`);
        assert.ok(
          practiceIdx !== -1,
          `${name} must group inclusions under "Práctica y seguimiento"`,
        );
        assert.ok(
          liveIdx < practiceIdx,
          `${name} must place "Sesiones en vivo" before "Práctica y seguimiento"`,
        );
      }
    },
  );

  await t.test(
    'Criterion 2: Contraindications split into Compromiso y enfoque (5) + Salud y contraindicaciones médicas (7) and sage safety note',
    () => {
      const contraindicationsSection = volverSections.find((section) =>
        section.includes('Este espacio no es para ti si…'),
      );
      assert.ok(contraindicationsSection, 'Section "Este espacio no es para ti si…" must exist');

      const compromisoIdx = contraindicationsSection.indexOf('Compromiso y enfoque');
      const saludIdx = contraindicationsSection.indexOf('Salud y contraindicaciones médicas');
      assert.ok(
        compromisoIdx !== -1,
        'Contraindications section must include "Compromiso y enfoque" sub-block',
      );
      assert.ok(
        saludIdx !== -1,
        'Contraindications section must include "Salud y contraindicaciones médicas" sub-block',
      );
      assert.ok(
        compromisoIdx < saludIdx,
        '"Compromiso y enfoque" must appear before "Salud y contraindicaciones médicas"',
      );

      // Why: slicing between sub-block headings verifies the exact 5 + 7 bullet split without relying on outer wrapper classes.
      const compromisoChunk = contraindicationsSection.slice(compromisoIdx, saludIdx);
      const compromisoUlMatch = compromisoChunk.match(/<ul\b[^>]*>([\s\S]*?)<\/ul>/i);
      assert.ok(compromisoUlMatch, '"Compromiso y enfoque" must contain a <ul>');
      const compromisoItems = [...compromisoUlMatch[1].matchAll(/<li\b[^>]*>/gi)];
      assert.equal(
        compromisoItems.length,
        5,
        `"Compromiso y enfoque" must contain 5 <li> items, found ${compromisoItems.length}`,
      );

      const saludChunk = contraindicationsSection.slice(saludIdx);
      const saludUlMatch = saludChunk.match(/<ul\b[^>]*>([\s\S]*?)<\/ul>/i);
      assert.ok(saludUlMatch, '"Salud y contraindicaciones médicas" must contain a <ul>');
      const saludItems = [...saludUlMatch[1].matchAll(/<li\b[^>]*>/gi)];
      assert.equal(
        saludItems.length,
        7,
        `"Salud y contraindicaciones médicas" must contain 7 <li> items, found ${saludItems.length}`,
      );

      // Why: the medical safety note should feel calm and integrated (sage tint) rather than a stark white card.
      const safetyNoteMatch = contraindicationsSection.match(
        /<div\b([^>]*)>\s*<h3\b[^>]*>\s*¿Tienes alguna condición médica o tomas medicación\?/i,
      );
      assert.ok(
        safetyNoteMatch,
        'Contraindications section must contain the "¿Tienes alguna condición médica o tomas medicación?" container',
      );
      const safetyNoteClass = getAttr(`<div ${safetyNoteMatch[1]}>`, 'class');
      assert.match(
        safetyNoteClass,
        /\bbg-sage\/\d+\b/,
        `Medical safety note container must use a bg-sage/ tint class, got "${safetyNoteClass}"`,
      );
      assert.doesNotMatch(
        safetyNoteClass,
        /\bbg-white\/80\b/,
        `Medical safety note container must not use bg-white/80, got "${safetyNoteClass}"`,
      );
    },
  );

  await t.test(
    'Criterion 3: "Sobre la instructora" renders arched vertical seva-surpreet-turban.webp (<=150 KB, lazy), Dec 24 bio without "facilito", justified prose, and updated badges',
    () => {
      const bioSection = volverSections.find((section) => section.includes('Sobre la instructora'));
      assert.ok(bioSection, 'Section "Sobre la instructora" must exist');

      assert.ok(
        !bioSection.includes('azu-hero.jpg'),
        'Bio section must replace azu-hero.jpg with seva-surpreet-turban.webp',
      );
      const imgMatch = bioSection.match(
        /<img\b[^>]*src="\/img\/seva-surpreet-turban\.webp"[^>]*>/i,
      );
      assert.ok(imgMatch, 'Bio section must render <img src="/img/seva-surpreet-turban.webp">');
      const imgTag = imgMatch[0];

      const widthAttr = getAttr(imgTag, 'width');
      const heightAttr = getAttr(imgTag, 'height');
      assert.match(widthAttr, /^\d+$/, `Instructor bio width must be numeric, got "${widthAttr}"`);
      assert.match(
        heightAttr,
        /^\d+$/,
        `Instructor bio height must be numeric, got "${heightAttr}"`,
      );
      // Why: portrait framing uses a vertical arch; height > width avoids cropping the turban or distorting aspect ratio.
      assert.ok(
        Number(heightAttr) > Number(widthAttr),
        `Instructor bio image must be vertical (height > width), got ${widthAttr}x${heightAttr}`,
      );
      assert.equal(
        getAttr(imgTag, 'loading'),
        'lazy',
        'Instructor bio image must have loading="lazy"',
      );

      // Why: arched rounding (rounded-t-full or rounded-t-[...]) may sit on the <img> or its immediate wrapper <div>.
      const imgClasses = getAttr(imgTag, 'class').split(/\s+/).filter(Boolean);
      const wrapperMatch = bioSection.match(
        /<div\b([^>]*)>\s*<img\b[^>]*src="\/img\/seva-surpreet-turban\.webp"[^>]*>/i,
      );
      const wrapperClasses = wrapperMatch
        ? getAttr(`<div ${wrapperMatch[1]}>`, 'class').split(/\s+/).filter(Boolean)
        : [];
      assert.ok(
        [...imgClasses, ...wrapperClasses].some((cls) =>
          /^rounded-t-(?:full|\[[^\]]+\])$/.test(cls),
        ),
        `Instructor bio portrait must use arched rounding (rounded-t-full or rounded-t-[...]), got img="${imgClasses.join(' ')}" wrapper="${wrapperClasses.join(' ')}"`,
      );
      assert.ok(
        imgClasses.includes('aspect-[3/4]') || imgClasses.includes('aspect-[2/3]'),
        `Instructor bio <img> must use vertical aspect class (aspect-[3/4] or aspect-[2/3]), got "${imgClasses.join(' ')}"`,
      );

      // Why: 150 KB cap protects mobile LCP/bandwidth for the below-the-fold portrait asset.
      const assetPath = path.resolve('public/img/seva-surpreet-turban.webp');
      assert.ok(fs.existsSync(assetPath), 'public/img/seva-surpreet-turban.webp must exist');
      const assetBytes = fs.statSync(assetPath).size;
      assert.ok(
        assetBytes <= 150 * 1024,
        `public/img/seva-surpreet-turban.webp must be <= 150 KB (153600 bytes), got ${assetBytes} bytes`,
      );

      for (const phrase of [
        'profesora registrada de Yoga Integral (RYT 200, Yoga Alliance)',
        'enfoque Oida de Vindra’s Academy of India',
        'También ofrezco sesiones presenciales de bienestar y relajación mediante Barras de Access®',
      ]) {
        assert.ok(
          bioSection.includes(phrase),
          `Instructor bio must include approved Dec 24 phrase: "${phrase}"`,
        );
      }

      // Why: Access Bars Practitioner (BP) trademark rules forbid claiming "facilito" (generic "Tu Facilitadora" eyebrow is unaffected).
      assert.doesNotMatch(
        bioSection,
        /facilito/i,
        'Instructor bio must not contain "facilito" (Access Bars® BP trademark rule)',
      );

      const proseWrapperMatch = bioSection.match(/<\/h2>\s*<div\b([^>]*)>/i);
      assert.ok(proseWrapperMatch, 'Bio section must wrap prose in a <div> after <h2>');
      const proseClasses = getAttr(`<div ${proseWrapperMatch[1]}>`, 'class')
        .split(/\s+/)
        .filter(Boolean);
      for (const cls of ['text-left', 'text-pretty', 'md:text-justify']) {
        assert.ok(
          proseClasses.includes(cls),
          `Bio prose wrapper must include "${cls}", got "${proseClasses.join(' ')}"`,
        );
      }

      for (const badge of ['200h RYT · Yoga Alliance', 'KRI · Escuela Narayan', 'Enfoque Oida']) {
        assert.ok(
          bioSection.includes(badge),
          `Instructor bio must render credential badge "${badge}"`,
        );
      }
    },
  );

  await t.test(
    'Criterion 4: Body prose <p> elements inside <main> have zero em-dashes while headings, <title>, and og:title keep "—"',
    () => {
      const homeHtml = readDistHtml(HOME_PATH);
      const homeMain = extractMain(homeHtml, HOME_PATH);

      const pages = [
        { label: VOLVER_A_TI_PATH, html: volverHtml, main: volverMain },
        { label: HOME_PATH, html: homeHtml, main: homeMain },
      ];

      for (const page of pages) {
        const paragraphs = [...page.main.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)];
        assert.ok(paragraphs.length > 0, `${page.label} <main> must contain <p> elements`);

        for (const [idx, pMatch] of paragraphs.entries()) {
          assert.ok(
            !pMatch[1].includes('—'),
            `${page.label} <main> <p> #${idx + 1} must not contain em-dash "—": ${pMatch[1].trim().slice(0, 100)}`,
          );
        }

        const titleMatch = page.html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
        assert.ok(titleMatch, `${page.label} must contain <title>`);
        assert.ok(
          titleMatch[1].includes('—'),
          `${page.label} <title> must preserve em-dash "—", got "${titleMatch[1]}"`,
        );

        const ogTitleMatch = page.html.match(/<meta\b[^>]*\bproperty=["']og:title["'][^>]*>/i);
        assert.ok(ogTitleMatch, `${page.label} must contain og:title meta tag`);
        const ogContent = getAttr(ogTitleMatch[0], 'content');
        assert.ok(
          ogContent.includes('—'),
          `${page.label} og:title must preserve em-dash "—", got "${ogContent}"`,
        );
      }

      // Why: section/card headings intentionally use "—" as a typographic separator in Spanish titles.
      for (const headingPrefix of ['Programa 1 —', 'Programa 2 —', 'Sobre la instructora —']) {
        assert.match(
          volverMain,
          new RegExp(`<h[23]\\b[^>]*>[^<]*${headingPrefix}`, 'i'),
          `${VOLVER_A_TI_PATH} must preserve heading "${headingPrefix}"`,
        );
      }
    },
  );

  await t.test(
    'Criterion 5: #inscripcion intro paragraph discloses limited-spot availability confirmation',
    () => {
      const inscripcionSection = volverSections.find((section) =>
        /\bid=["']?inscripcion["']?/i.test(section),
      );
      assert.ok(inscripcionSection, 'Section #inscripcion must exist');

      const introParagraphMatch = inscripcionSection.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
      assert.ok(introParagraphMatch, 'Section #inscripcion must contain an intro <p>');

      // Why: protects the Hero-jump availability disclosure without locking full prose.
      const introText = introParagraphMatch[1];
      assert.match(
        introText,
        /cupos limitados/i,
        '#inscripcion intro <p> must disclose "cupos limitados"',
      );
      assert.match(
        introText,
        /disponibilidad/i,
        '#inscripcion intro <p> must disclose "disponibilidad"',
      );
    },
  );

  await t.test(
    'Criterion 6: #obsequios shelf tightens top spacing, uses tinted high-contrast container, deduplicates 3 bonus items, and hardens card/badge contrast',
    () => {
      const paquetesSection = volverSections.find((section) =>
        /\bid=["']?paquetes["']?/i.test(section),
      );
      assert.ok(paquetesSection, 'Section #paquetes must exist');

      const obsequiosOpenMatch = paquetesSection.match(
        /<div\b[^>]*\bid=(?:"obsequios"|'obsequios'|obsequios(?=[\s>]))[^>]*>/i,
      );
      assert.ok(obsequiosOpenMatch, '#paquetes must contain the shared #obsequios shelf');
      const obsequiosClasses = getAttr(obsequiosOpenMatch[0], 'class').split(/\s+/).filter(Boolean);

      // Why: tighter top spacing keeps the bonus shelf visually connected to the pricing cards above it.
      assert.ok(
        obsequiosClasses.includes('mt-8') || obsequiosClasses.includes('mt-6'),
        `#obsequios must tighten top margin with mt-8 or mt-6, got "${obsequiosClasses.join(' ')}"`,
      );
      assert.ok(
        !obsequiosClasses.includes('mt-14') && !obsequiosClasses.includes('pt-12'),
        `#obsequios must not retain loose mt-14 or pt-12 spacing, got "${obsequiosClasses.join(' ')}"`,
      );

      // Why: a tinted, thicker-bordered container separates the shared bonus shelf from the ivory page canvas.
      assert.ok(
        obsequiosClasses.includes('rounded-3xl'),
        `#obsequios wrapper must include rounded-3xl, got "${obsequiosClasses.join(' ')}"`,
      );
      assert.ok(
        obsequiosClasses.includes('border-2'),
        `#obsequios wrapper must include border-2, got "${obsequiosClasses.join(' ')}"`,
      );
      assert.ok(
        obsequiosClasses.some((cls) =>
          /^border-(?:gold|emerald|\[#7d5d28\])(?:\/[\d.[\]]+)?$/.test(cls),
        ),
        `#obsequios wrapper must include a gold or emerald accent border token, got "${obsequiosClasses.join(' ')}"`,
      );
      assert.ok(
        obsequiosClasses.some((cls) => /^bg-emerald\/(?:\d+|\[\d*\.?\d+\])$/.test(cls)),
        `#obsequios wrapper must include a bg-emerald/ tint token, got "${obsequiosClasses.join(' ')}"`,
      );

      const obsequiosContainer = paquetesSection.slice(obsequiosOpenMatch.index);

      assert.doesNotMatch(
        obsequiosContainer,
        /\bBONUS:/i,
        '#obsequios container must not retain raw "BONUS:" label',
      );

      const shelfUlMatch = obsequiosContainer.match(/<ul\b[^>]*>([\s\S]*?)<\/ul>/i);
      assert.ok(shelfUlMatch, '#obsequios container must contain a <ul> shelf');

      const shelfItems = [...shelfUlMatch[1].matchAll(/<li\b([^>]*)>([\s\S]*?)<\/li>/gi)].map(
        (m) => ({
          attrs: m[1],
          inner: m[2],
        }),
      );
      assert.equal(shelfItems.length, 3, '#obsequios shelf must list exactly 3 bonus items');
      assert.ok(
        shelfItems[0].inner.includes('Clase grabada de Kundalini Yoga') &&
          shelfItems[0].inner.includes('Programas 1 y 2'),
        'Shelf item 1 must describe the recorded class for Programas 1 y 2',
      );
      assert.ok(
        shelfItems[1].inner.includes('Fundamentos yóguicos de estilo de vida') &&
          shelfItems[1].inner.includes('Programas 1 y 2'),
        'Shelf item 2 must describe the lifestyle video for Programas 1 y 2',
      );
      assert.ok(
        shelfItems[2].inner.includes('Diario de práctica y reflexión') &&
          shelfItems[2].inner.includes('Solo Programa 2'),
        'Shelf item 3 must describe Diario de práctica y reflexión as Solo Programa 2',
      );

      // Why: opaque bg-white keeps the text-gold pill at >= 4.5:1 AA contrast over the tinted shelf background.
      for (const [idx, item] of [shelfItems[0], shelfItems[1]].entries()) {
        const itemClasses = getAttr(`<li ${item.attrs}>`, 'class').split(/\s+/).filter(Boolean);
        assert.ok(
          itemClasses.includes('bg-white') && !itemClasses.includes('bg-white/80'),
          `Shelf item ${idx + 1} must use opaque bg-white (not bg-white/80) for AA pill contrast, got "${itemClasses.join(' ')}"`,
        );
        assert.ok(
          itemClasses.includes('border-2'),
          `Shelf item ${idx + 1} must use border-2 for crisp card contrast, got "${itemClasses.join(' ')}"`,
        );
      }

      // Why: Programa 2's exclusive gift stands out with a solid emerald/ivory pill and crisp emerald border.
      const item3Classes = getAttr(`<li ${shelfItems[2].attrs}>`, 'class')
        .split(/\s+/)
        .filter(Boolean);
      assert.ok(
        item3Classes.includes('bg-white'),
        `Shelf item 3 must use bg-white, got "${item3Classes.join(' ')}"`,
      );
      assert.ok(
        item3Classes.includes('border-2'),
        `Shelf item 3 must use border-2, got "${item3Classes.join(' ')}"`,
      );
      assert.ok(
        item3Classes.includes('border-emerald/60'),
        `Shelf item 3 must use border-emerald/60, got "${item3Classes.join(' ')}"`,
      );
      const item3PillMatch = shelfItems[2].inner.match(
        /<span\b([^>]*)>[^<]*Solo Programa 2[^<]*<\/span>/i,
      );
      assert.ok(item3PillMatch, 'Shelf item 3 must render a <span> pill badge for Solo Programa 2');
      const item3PillClasses = getAttr(`<span ${item3PillMatch[1]}>`, 'class')
        .split(/\s+/)
        .filter(Boolean);
      assert.ok(
        item3PillClasses.includes('bg-emerald') && item3PillClasses.includes('text-ivory'),
        `Shelf item 3 pill badge must use solid bg-emerald + text-ivory, got "${item3PillClasses.join(' ')}"`,
      );
    },
  );
});
