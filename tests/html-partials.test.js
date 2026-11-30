import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const sourceIndexPath = path.resolve('index.html');
const distIndexPath = path.resolve('dist/index.html');

// Why: the plugin only runs at build time, so these assertions must inspect the
// deployable artifact instead of the source document.
const distHtml = fs.readFileSync(distIndexPath, 'utf-8');

function findMetaByProperty(html, property) {
  return [...html.matchAll(/<meta\b[^>]*>/gi)]
    .map((match) => match[0])
    .find((tag) => tag.toLowerCase().includes(`property="${property}"`));
}

test('Issue #5 Acceptance Criteria: built partials, navigation and metadata', async (t) => {
  await t.test('Criterion 1: source declares the header, footer and WhatsApp FAB includes', () => {
    const sourceIndexHtml = fs.readFileSync(sourceIndexPath, 'utf-8');

    for (const partial of ['header.html', 'footer.html', 'whatsapp-fab.html']) {
      const includePattern = new RegExp(
        `<!--\\s*@include[^\\n]*${partial.replace('.', '\\.')}`,
        'i',
      );
      assert.ok(
        includePattern.test(sourceIndexHtml),
        `Source index.html must declare an @include for ${partial}`,
      );
    }
  });

  await t.test(
    'Criterion 1 & 2: built header uses root-relative nav, page-current brand link and single site menu',
    () => {
      const headerMarkup = distHtml.match(/<header\b[\s\S]*?<\/header>/i)?.[0];
      assert.ok(headerMarkup, 'Built HTML must contain an expanded header partial');

      for (const href of [
        '/',
        '/#servicios',
        '/#otros-espacios',
        '/#acerca',
        '/#filosofia',
        '/#contacto',
      ]) {
        assert.ok(
          headerMarkup.includes(`href="${href}"`),
          `Built header must use the root-relative href="${href}"`,
        );
      }

      // Why: /kundalini/ belongs to a later issue; this slice only wires the existing sections.
      assert.doesNotMatch(
        headerMarkup,
        /href="\/kundalini\//i,
        'Built header must not expose a /kundalini/ nav link yet',
      );

      const brandLink = [...headerMarkup.matchAll(/<a\b[^>]*>/gi)]
        .map((match) => match[0])
        .find((tag) => /\bhref="\/"/i.test(tag));
      assert.ok(brandLink, 'Brand link in built header must target "/"');
      assert.match(
        brandLink,
        /\baria-current="page"/i,
        'Root brand link must carry aria-current="page" on the home route',
      );

      assert.equal(
        headerMarkup.match(/id="site-menu"/gi)?.length ?? 0,
        1,
        'Header must contain exactly one #site-menu navigation tree',
      );

      const disclosureButton = [...headerMarkup.matchAll(/<button\b[^>]*>/gi)]
        .map((match) => match[0])
        .find((tag) => /\baria-controls="site-menu"/i.test(tag));
      assert.ok(disclosureButton, 'Header must have a disclosure button controlling #site-menu');
      assert.match(
        disclosureButton,
        /\baria-expanded="(?:true|false)"/i,
        'Disclosure button must expose aria-expanded state',
      );

      // Why: 44px is the minimum touch target; Tailwind h-11/w-11 equal 44px.
      assert.match(
        disclosureButton,
        /(?:min-)?h-(?:\[44px\]|11)|size-11/i,
        'Disclosure button must have at least a 44px height',
      );
      assert.match(
        disclosureButton,
        /(?:min-)?w-(?:\[44px\]|11)|size-11/i,
        'Disclosure button must have at least a 44px width',
      );
    },
  );

  await t.test('Criterion 1: built footer and WhatsApp FAB partials are expanded', () => {
    const footerMarkup = distHtml.match(/<footer\b[\s\S]*?<\/footer>/i)?.[0];
    assert.ok(footerMarkup, 'Built HTML must contain an expanded footer partial');
    assert.match(
      footerMarkup,
      /href="https:\/\/www\.facebook\.com\/elcorazoncomoportal\/"/i,
      'Built footer must retain the official Facebook link from the footer partial',
    );

    const fabMarkup = distHtml.match(
      /<a[^>]*class="[^"]*fixed[^"]*bottom-[^"]*right-[^"]*z-50[^"]*"[^>]*>[\s\S]*?<\/a>/i,
    )?.[0];
    assert.ok(fabMarkup, 'Built HTML must contain the expanded persistent WhatsApp FAB');
    assert.match(
      fabMarkup,
      /href="https:\/\/wa\.me\/573215428972/i,
      'Expanded FAB must keep the approved wa.me destination',
    );
  });

  await t.test('Criterion 1: build strips include markers and navigation build hints', () => {
    assert.doesNotMatch(
      distHtml,
      /<!--\s*@include/i,
      'Built HTML must not leak any @include markers',
    );
    assert.doesNotMatch(
      distHtml,
      /data-nav-current(?:="[^"]*")?/i,
      'Build-time data-nav-current hints must be stripped from built HTML',
    );
  });

  await t.test('Criterion 4: built HTML carries canonical and Open Graph metadata', () => {
    const canonicalTag = [...distHtml.matchAll(/<link\b[^>]*>/gi)]
      .map((match) => match[0])
      .find((tag) => tag.toLowerCase().includes('rel="canonical"'));
    assert.ok(canonicalTag, 'Built HTML must include a canonical link tag');
    assert.match(
      canonicalTag,
      /href="https:\/\/elcorazoncomoportal\.com\/"/i,
      'Canonical URL must be the site root',
    );

    const ogTitle = findMetaByProperty(distHtml, 'og:title');
    assert.ok(ogTitle, 'Built HTML must include og:title');
    assert.match(ogTitle, /content="[^"]+"/i, 'og:title must have non-empty content');

    const ogDescription = findMetaByProperty(distHtml, 'og:description');
    assert.ok(ogDescription, 'Built HTML must include og:description');
    assert.match(ogDescription, /content="[^"]+"/i, 'og:description must have non-empty content');

    const ogUrl = findMetaByProperty(distHtml, 'og:url');
    assert.ok(ogUrl, 'Built HTML must include og:url');
    assert.match(
      ogUrl,
      /content="https:\/\/elcorazoncomoportal\.com\/"/i,
      'og:url must point to the site root',
    );

    const ogImage = findMetaByProperty(distHtml, 'og:image');
    assert.ok(ogImage, 'Built HTML must include og:image');
    assert.match(
      ogImage,
      /content="https:\/\/elcorazoncomoportal\.com\/img\/azu-hero\.jpg"/i,
      'og:image must use the approved absolute azu-hero.jpg URL',
    );
  });

  await t.test('Criterion 4: Kundalini service card keeps its live wa.me CTA', () => {
    const kundaliniCard = distHtml.match(/<!--\s*Card 2:[\s\S]*?<!--\s*Card 3:/i)?.[0];
    assert.ok(kundaliniCard, 'Service Card 2 (Kundalini Yoga) must exist in built HTML');
    assert.match(
      kundaliniCard,
      /href="https:\/\/wa\.me\/573215428972\?text=[^"]*Kundalini/i,
      'Service Card 2 must keep its live wa.me inquiry link in this issue',
    );
    assert.doesNotMatch(
      kundaliniCard,
      /href="\/kundalini\//i,
      'A local /kundalini/ card link belongs to a later issue',
    );
  });

  await t.test(
    'plugin unit: a missing partial path throws naming the unresolved file',
    async () => {
      const pluginPath = path.resolve('scripts/html-partials-plugin.ts');
      assert.ok(fs.existsSync(pluginPath), 'scripts/html-partials-plugin.ts must exist');

      // Why: dynamic import keeps the built-output assertions running while the plugin is
      // still Red; Node type-stripping lets the test import the TypeScript module directly.
      const pluginModule = await import('../scripts/html-partials-plugin.ts');
      const expandHtmlPartials = pluginModule.expandHtmlPartials;
      assert.equal(
        typeof expandHtmlPartials,
        'function',
        'Plugin module must export expandHtmlPartials for direct unit testing',
      );

      await assert.rejects(
        async () => await expandHtmlPartials('<!-- @include src/partials/does-not-exist.html -->'),
        /does-not-exist\.html/i,
        'A missing partial include must throw an error naming the unresolved partial',
      );
    },
  );
});
