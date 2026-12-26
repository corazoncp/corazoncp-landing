import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const routePath = path.resolve('dist/clases-grupales/index.html');

function readBuiltHtml() {
  assert.ok(fs.existsSync(routePath), 'Expected built route dist/clases-grupales/index.html');
  return fs.readFileSync(routePath, 'utf8');
}

function stripComments(html) {
  return html.replace(/<!--[\s\S]*?-->/g, '');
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

function classTokens(tag) {
  return new Set((attrValue(tag, 'class') ?? '').split(/\s+/).filter(Boolean));
}

function anchorTags(html) {
  const anchors = [];
  let cursor = 0;
  while (cursor < html.length) {
    const start = html.indexOf('<a', cursor);
    if (start === -1) {
      break;
    }
    const nextChar = html[start + 2];
    if (nextChar !== ' ' && nextChar !== '\n' && nextChar !== '\t' && nextChar !== '>') {
      cursor = start + 2;
      continue;
    }
    const end = html.indexOf('</a>', start);
    if (end === -1) {
      break;
    }
    anchors.push(html.slice(start, end + 4));
    cursor = end + 4;
  }
  return anchors;
}

function extractElementById(html, id) {
  const openTagPattern = new RegExp(
    `<([a-z][a-z0-9]*)\\b[^>]*\\bid=(?:"${id}"|'${id}'|${id})[^>]*>`,
    'i',
  );
  const match = openTagPattern.exec(html);
  assert.ok(match, `Expected element with id="${id}" in dist/clases-grupales/index.html`);

  const tagName = match[1].toLowerCase();
  const openTag = match[0];
  const tagTokenPattern = new RegExp(`<\\/?${tagName}\\b[^>]*>`, 'gi');
  tagTokenPattern.lastIndex = match.index;

  let depth = 0;
  for (let token = tagTokenPattern.exec(html); token !== null; token = tagTokenPattern.exec(html)) {
    const raw = token[0];
    if (raw.startsWith('</')) {
      depth -= 1;
      if (depth === 0) {
        return { openTag, markup: html.slice(match.index, token.index + raw.length) };
      }
    } else if (!raw.endsWith('/>')) {
      depth += 1;
    }
  }

  assert.fail(`Expected closing </${tagName}> for id="${id}"`);
}

function extractParagraphTexts(html) {
  const paragraphs = [];
  let cursor = 0;
  while (cursor < html.length) {
    const openMatch = /<p\b[^>]*>/i.exec(html.slice(cursor));
    if (!openMatch) {
      break;
    }
    const openStart = cursor + openMatch.index;
    const contentStart = openStart + openMatch[0].length;
    const closeIndex = html.indexOf('</p>', contentStart);
    if (closeIndex === -1) {
      break;
    }
    const text = html
      .slice(contentStart, closeIndex)
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    paragraphs.push(text);
    cursor = closeIndex + 4;
  }
  return paragraphs;
}

function extractFirstListAfterHeading(sectionHtml, headingPattern) {
  const headingMatch = headingPattern.exec(sectionHtml);
  assert.ok(headingMatch, `Expected heading matching ${headingPattern}`);
  const afterHeading = sectionHtml.slice(headingMatch.index + headingMatch[0].length);
  const listOpenMatch = /<(ul|ol)\b[^>]*>/i.exec(afterHeading);
  assert.ok(listOpenMatch, `Expected <ul> or <ol> after heading ${headingPattern}`);
  const listTag = listOpenMatch[1].toLowerCase();
  const listCloseIndex = afterHeading.indexOf(`</${listTag}>`, listOpenMatch.index);
  assert.ok(
    listCloseIndex !== -1,
    `Expected closing </${listTag}> after heading ${headingPattern}`,
  );
  return afterHeading.slice(listOpenMatch.index, listCloseIndex + listTag.length + 3);
}

test('Issue #22 built /clases-grupales/ page contracts', async (t) => {
  await t.test('renders approved weekly schedule and January 2027 restart notice', () => {
    const visibleHtml = stripComments(readBuiltHtml());
    for (const term of [
      'Miércoles',
      '6:30 p. m.',
      'Colombia',
      'Retomamos el miércoles 27 de enero de 2027',
    ]) {
      assert.ok(
        visibleHtml.includes(term),
        `Expected /clases-grupales/ visible copy to include "${term}"`,
      );
    }
  });

  await t.test(
    'wires in-page anchor links and scroll-mt-24 targets for mas-info, precios, and contraindicaciones',
    () => {
      const visibleHtml = stripComments(readBuiltHtml());
      const anchors = anchorTags(visibleHtml);

      for (const id of ['mas-info', 'precios', 'contraindicaciones']) {
        const target = extractElementById(visibleHtml, id);
        // Why: sticky header height would otherwise cover anchor headings after hash navigation.
        assert.ok(
          classTokens(target.openTag).has('scroll-mt-24'),
          `Expected #${id} open tag to include scroll-mt-24`,
        );

        const matchingLinks = anchors.filter((tag) => attrValue(tag, 'href') === `#${id}`);
        assert.ok(
          matchingLinks.length >= 1,
          `Expected at least one <a href="#${id}"> link in /clases-grupales/`,
        );
      }
    },
  );

  await t.test(
    '#precios renders Colombia, Internacional, and Estudiantes tiers with checkout hooks and ungated student WhatsApp link',
    () => {
      const visibleHtml = stripComments(readBuiltHtml());
      const { markup: precios } = extractElementById(visibleHtml, 'precios');

      for (const token of [
        '$55.000 COP',
        '$222.000 COP',
        'USD $18',
        'USD $80',
        '$35.000 COP',
        'USD $11',
        'carné estudiantil',
        'comprobante de pago',
      ]) {
        assert.ok(precios.includes(token), `Expected #precios to include "${token}"`);
      }

      const validityMatches = precios.match(/vigencia de 3 meses/gi) ?? [];
      assert.ok(
        validityMatches.length >= 2,
        `Expected "vigencia de 3 meses" on both Colombia and Internacional tiers, got ${validityMatches.length}`,
      );

      // Why: preserves semantic v2.0 checkout seams without adding live payment processing in v1.
      for (const tier of ['colombia', 'internacional', 'estudiantes']) {
        const tierPattern = new RegExp(`<[^>]*\\bdata-checkout-tier="${tier}"[^>]*>`, 'i');
        assert.match(precios, tierPattern, `Expected data-checkout-tier="${tier}" inside #precios`);
      }

      // Why: text-gold over bg-gold/10 drops below >= 4.5:1 WCAG 2.1 AA contrast (CR-01).
      const pillMatch = precios.match(/<span\b([^>]*)>[^<]*Acceso preferencial[^<]*<\/span>/i);
      assert.ok(pillMatch, 'Expected "Acceso preferencial" <span> pill inside #precios');
      const pillClasses = classTokens(`<span${pillMatch[1]}>`);
      assert.ok(
        pillClasses.has('bg-white') && !pillClasses.has('bg-gold/10'),
        'Expected "Acceso preferencial" pill to use bg-white instead of bg-gold/10',
      );

      const checkoutHookTags =
        precios.match(/<[^>]*\bdata-checkout-hook(?:="[^"]*")?[^>]*>/gi) ?? [];
      assert.ok(
        checkoutHookTags.length >= 3,
        `Expected at least 3 data-checkout-hook attributes on enrollment CTAs inside #precios, got ${checkoutHookTags.length}`,
      );

      const waLinks = anchorTags(precios).filter((tag) =>
        (attrValue(tag, 'href') ?? '').startsWith('https://wa.me/573215428972?text='),
      );
      assert.ok(
        waLinks.length >= 1,
        'Expected dedicated Estudiantes WhatsApp link inside #precios',
      );

      for (const waLink of waLinks) {
        assert.equal(attrValue(waLink, 'target'), '_blank');
        const rel = new Set((attrValue(waLink, 'rel') ?? '').split(/\s+/).filter(Boolean));
        assert.ok(
          rel.has('noopener') && rel.has('noreferrer'),
          'Expected student WhatsApp link rel to include both noopener and noreferrer',
        );
        const decodedText = new URL(attrValue(waLink, 'href') ?? '').searchParams.get('text') ?? '';
        assert.ok(
          decodedText.trim().length > 0,
          'Expected student WhatsApp link ?text= parameter to be non-empty',
        );
      }
    },
  );

  await t.test('renders ¿Qué necesitarás? packing list (6 items) and arrival guidance', () => {
    const visibleHtml = stripComments(readBuiltHtml());
    assert.match(visibleHtml, /¿Qué necesitarás\?/i, 'Expected ¿Qué necesitarás? section heading');

    for (const item of [
      'Esterilla',
      'Manta',
      'Cojín',
      'Chal',
      'Ropa cómoda',
      'Cuaderno y bolígrafo',
    ]) {
      assert.ok(visibleHtml.includes(item), `Expected packing list item "${item}"`);
    }

    assert.match(
      visibleHtml,
      /colores claros/i,
      'Expected arrival guidance mentioning colores claros',
    );
    assert.match(
      visibleHtml,
      /comidas abundantes/i,
      'Expected arrival guidance mentioning comidas abundantes',
    );
  });

  await t.test(
    '#mas-info renders 6 benefits, 8 audience-fit list items, and ordered 5-part class structure',
    () => {
      const visibleHtml = stripComments(readBuiltHtml());
      const { markup: masInfo } = extractElementById(visibleHtml, 'mas-info');

      for (const benefit of [
        'Conexión corporal',
        'Equilibrio mental',
        'Gestión emocional',
        'Vitalidad',
        'Disciplina y constancia',
        'Desarrollo interior',
      ]) {
        assert.ok(masInfo.includes(benefit), `Expected benefit "${benefit}" inside #mas-info`);
      }

      const fitList = extractFirstListAfterHeading(masInfo, /¿Son estas clases para ti\?/i);
      const fitItems = fitList.match(/<li\b[^>]*>/gi) ?? [];
      assert.equal(
        fitItems.length,
        8,
        `Expected 8 <li> items under "¿Son estas clases para ti?", got ${fitItems.length}`,
      );

      const orderedParts = [
        'Sintonización',
        'Pranayama',
        'Kriya',
        'Relajación',
        'Meditación y mantra',
      ];
      let cursor = 0;
      for (const part of orderedParts) {
        const foundAt = masInfo.indexOf(part, cursor);
        assert.ok(
          foundAt !== -1,
          `Expected class structure step "${part}" in order inside #mas-info`,
        );
        cursor = foundAt + part.length;
      }
    },
  );

  await t.test(
    '#contraindicaciones lists all 7 contraindications and non-medical disclaimer',
    () => {
      const visibleHtml = stripComments(readBuiltHtml());
      const { markup: contra } = extractElementById(visibleHtml, 'contraindicaciones');

      for (const item of [
        'Afecciones cardiovasculares',
        'Condiciones respiratorias',
        'Embarazo',
        'Condiciones de salud mental',
        'Cirugías recientes',
        'Glaucoma',
        'Epilepsia',
      ]) {
        assert.ok(contra.includes(item), `Expected contraindication "${item}"`);
      }

      assert.ok(
        contra.includes('No sustituyen tratamientos médicos'),
        'Expected non-medical disclaimer "No sustituyen tratamientos médicos"',
      );
    },
  );

  await t.test(
    'enforces privacy allowlist, zero em-dashes in <main> <p> prose, and hides Clases comunitarias from visible copy',
    () => {
      const rawHtml = readBuiltHtml();
      const visibleHtml = stripComments(rawHtml);

      // Why: private venue addresses, Zoom meeting links, and banking details must never ship in public HTML.
      assert.doesNotMatch(rawHtml, /Calle 7/i, 'Must not expose street address "Calle 7"');
      assert.doesNotMatch(rawHtml, /zoom\.us/i, 'Must not expose private zoom.us URLs');
      assert.doesNotMatch(
        rawHtml,
        /Bre-B|Nequi|Wise|PayPal|Bancolombia|Colpatria|Zelle|\bLlave\b/i,
        'Must not expose banking or payment credential keywords',
      );

      // Why: HTML comment hooks are permitted for future community classes, but visible copy must stay hidden.
      assert.doesNotMatch(
        visibleHtml,
        /Clases comunitarias/i,
        'Must not expose "Clases comunitarias" in visible HTML outside comments',
      );

      const { markup: mainMarkup } = extractElementById(visibleHtml, 'main');
      const paragraphs = extractParagraphTexts(mainMarkup);
      assert.ok(paragraphs.length > 0, 'Expected prose <p> elements inside <main>');
      for (const text of paragraphs) {
        assert.equal(
          text.includes('—'),
          false,
          `Found prohibited em-dash (—) inside <main> <p>: "${text}"`,
        );
      }
    },
  );
});
