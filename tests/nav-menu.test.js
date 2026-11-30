import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const headerPartialPath = path.resolve('src/partials/header.html');
const navScriptPath = path.resolve('src/scripts/nav-menu.js');
const sourceIndexPath = path.resolve('index.html');
const distIndexPath = path.resolve('dist/index.html');
const stylePath = path.resolve('src/style.css');

function readRequired(filePath) {
  assert.ok(fs.existsSync(filePath), `Expected ${path.relative(process.cwd(), filePath)} to exist`);
  return fs.readFileSync(filePath, 'utf8');
}

function openingTagById(html, id) {
  return html.match(new RegExp(`<[a-z][^>]*\\bid="${id}"[^>]*>`, 'i'))?.[0];
}

function classTokens(openingTag) {
  const classAttribute = openingTag.match(/\bclass=(["'])(.*?)\1/i)?.[2] ?? '';
  return new Set(classAttribute.split(/\s+/).filter(Boolean));
}

function cssRuleBody(css, selector) {
  const start = css.indexOf(selector);
  if (start === -1) {
    return '';
  }
  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open);
  if (open === -1 || close === -1) {
    return '';
  }
  return css.slice(open + 1, close);
}

function cssBlock(css, start) {
  const open = css.indexOf('{', start);
  if (open === -1) {
    return '';
  }
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === '{') {
      depth += 1;
    } else if (css[index] === '}') {
      depth -= 1;
      if (depth === 0) {
        return css.slice(open + 1, index);
      }
    }
  }
  return '';
}

function bundledModuleSources(html) {
  return [...html.matchAll(/<script\b[^>]*>/gi)]
    .map((match) => match[0])
    .filter((tag) => /\btype="module"/i.test(tag))
    .map((tag) => tag.match(/\bsrc="([^"]+)"/i)?.[1] ?? '')
    .filter((src) => /(?:^|\/)assets\/[^"']+\.js(?:[?#].*)?$/i.test(src));
}

test('Issue #5 AC #2 & #3: disclosure menu behavior and accessibility style contract', async (t) => {
  await t.test(
    'nav-menu.js toggles the class-based disclosure without using the hidden attribute',
    () => {
      const script = readRequired(navScriptPath);

      // Why: the desktop override relies on md:flex, so the HTML boolean hidden
      // attribute would permanently hide the menu even on wide viewports.
      assert.match(
        script,
        /classList\.toggle\(\s*["']hidden["']/i,
        'nav-menu.js must toggle the Tailwind .hidden class',
      );
      assert.doesNotMatch(
        script,
        /\.(?:set|toggle|remove)Attribute\(\s*["']hidden["']|\.hidden\s*=/i,
        'nav-menu.js must never use the HTML hidden attribute',
      );
      assert.match(
        script,
        /setAttribute\(\s*["']aria-expanded["']\s*,/i,
        'nav-menu.js must synchronize aria-expanded with the menu state',
      );

      assert.match(
        script,
        /addEventListener\(\s*["']keydown["']/i,
        'nav-menu.js must listen for keyboard events',
      );
      assert.match(script, /["']Escape["']/i, 'Escape must be handled to close the menu');
      assert.match(script, /\.focus\(\s*\)/i, 'Closing on Escape must return focus to the toggle');

      assert.match(
        script,
        /addEventListener\(\s*["']click["']/i,
        'nav-menu.js must listen for link activation',
      );
      // Why: only same-page hash links should collapse the panel; cross-page
      // links must keep their native navigation.
      assert.match(script, /\.hash\b/i, 'Link closing must check for a hash fragment');
      assert.match(
        script,
        /\.pathname\s*===\s*window\.location\.pathname/i,
        'Link closing must compare link.pathname with window.location.pathname',
      );
    },
  );

  await t.test('source loads the nav module and the built HTML ships its bundle', () => {
    const sourceHtml = readRequired(sourceIndexPath);
    const moduleScripts = [...sourceHtml.matchAll(/<script\b[^>]*>/gi)].map((match) => match[0]);

    assert.ok(
      moduleScripts.some(
        (tag) => /\btype="module"/i.test(tag) && /\bsrc="\/src\/scripts\/nav-menu\.js"/i.test(tag),
      ),
      'Source index.html must load /src/scripts/nav-menu.js as an ES module',
    );

    const distHtml = readRequired(distIndexPath);
    const scriptSources = bundledModuleSources(distHtml);
    assert.ok(
      scriptSources.length > 0,
      'Built index.html must reference at least one bundled ES module under /assets/',
    );

    const bundles = scriptSources.map((src) => {
      const bundlePath = path.resolve('dist', src.replace(/^\.?\//, ''));
      assert.ok(fs.existsSync(bundlePath), `Bundled module ${src} must exist on disk`);
      return fs.readFileSync(bundlePath, 'utf8');
    });

    // Why: string literals survive minification, so this proves the disclosure
    // behavior actually reached the shipped bundle instead of being tree-shaken.
    assert.ok(
      bundles.some(
        (bundle) => /aria-expanded/.test(bundle) && /Escape/.test(bundle) && /hidden/.test(bundle),
      ),
      'At least one bundled module must contain the disclosure-menu behavior strings',
    );
  });

  await t.test('header partial encodes the collapsed mobile panel and desktop override', () => {
    const headerHtml = readRequired(headerPartialPath);
    const menuTag = openingTagById(headerHtml, 'site-menu');
    assert.ok(menuTag, 'Header partial must define the #site-menu panel');

    const menuClasses = classTokens(menuTag);
    assert.ok(menuClasses.has('hidden'), '#site-menu must start collapsed with the .hidden class');
    assert.ok(
      menuClasses.has('md:flex') && menuClasses.has('md:static'),
      '#site-menu must restore static flex navigation at md and above',
    );
    assert.ok(
      menuClasses.has('absolute') && menuClasses.has('top-full'),
      '#site-menu must open as an absolute panel below the header row',
    );
    assert.ok(
      menuClasses.has('inset-x-0') || (menuClasses.has('left-0') && menuClasses.has('right-0')),
      '#site-menu must span the full width of the header row',
    );

    const toggleTag = [...headerHtml.matchAll(/<button\b[^>]*>/gi)]
      .map((match) => match[0])
      .find((tag) => /\baria-controls="site-menu"/i.test(tag));
    assert.ok(toggleTag, 'Header partial must expose a disclosure button for #site-menu');
    assert.match(toggleTag, /\btype="button"/i, 'Disclosure button must be type="button"');
    assert.match(
      toggleTag,
      /\baria-expanded="false"/i,
      'Disclosure button must start with aria-expanded="false"',
    );
    assert.match(
      toggleTag,
      /\baria-label="Abrir menú de navegación"/i,
      'Disclosure button must expose the approved Spanish accessible name',
    );
    assert.ok(
      classTokens(toggleTag).has('md:hidden'),
      'Disclosure button must be hidden from md and above, where the nav is always visible',
    );
  });

  await t.test('header partial keeps the full brand title outside the collapsible menu', () => {
    const headerHtml = readRequired(headerPartialPath);
    const brandLink = headerHtml.match(/<a\b[^>]*href="\/"[^>]*>([\s\S]*?)<\/a>/i)?.[0];
    assert.ok(brandLink, 'Header partial must render the root brand link');

    const brandText = brandLink
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    assert.match(brandText, /El Corazón como Portal/i, 'Brand title must remain fully authored');

    // Why: the 375px menu may expand below the header row, but it must never
    // become the only place where the brand title lives.
    const menuTag = openingTagById(headerHtml, 'site-menu');
    assert.ok(menuTag, 'Header partial must define the #site-menu panel');
    assert.ok(
      headerHtml.indexOf(brandLink) < headerHtml.indexOf(menuTag),
      'Brand link must stay in the header row, before the collapsible menu',
    );

    const brandClasses = classTokens(brandLink.match(/<a\b[^>]*>/i)?.[0] ?? '');
    for (const className of [
      'hidden',
      'md:hidden',
      'invisible',
      'sr-only',
      'truncate',
      'text-ellipsis',
      'overflow-hidden',
    ]) {
      assert.ok(
        !brandClasses.has(className),
        `Brand link must not hide or truncate its title (found ${className})`,
      );
    }
  });

  await t.test('style.css implements the accessibility style contract', () => {
    const css = readRequired(stylePath);

    assert.match(
      css,
      /html\s*\{[^}]*scroll-padding-top\s*:\s*5\.5rem\s*;?[^}]*\}/i,
      'style.css must add html { scroll-padding-top: 5.5rem; } for sticky-header hash jumps',
    );

    // Why: an underline keeps the active route distinguishable without relying
    // on color alone; >= 3:1 indicator contrast is verified in visual QA.
    const currentBody = cssRuleBody(css, 'a[aria-current="page"]');
    assert.match(
      currentBody,
      /text-decoration\s*:\s*underline/i,
      'Active nav link must be underlined',
    );
    assert.match(currentBody, /text-underline-offset\s*:/i, 'Active underline must be offset');
    assert.match(
      currentBody,
      /text-decoration-thickness\s*:/i,
      'Active underline must have thickness',
    );

    const focusBody = cssRuleBody(css, ':focus-visible');
    assert.match(focusBody, /outline\s*:/i, ':focus-visible must define an outline');
    assert.match(focusBody, /var\(--color-emerald\)/i, ':focus-visible outline must use emerald');
    assert.match(focusBody, /outline-offset\s*:/i, ':focus-visible outline must be offset');

    const mediaIndex = css.search(/@media\s*\(prefers-reduced-motion:\s*reduce\)/i);
    assert.notEqual(mediaIndex, -1, 'style.css must include a prefers-reduced-motion media query');
    assert.match(
      cssBlock(css, mediaIndex),
      /scroll-behavior\s*:\s*auto/i,
      'Reduced-motion users must not get smooth scrolling',
    );

    const labelBody = cssRuleBody(css, 'label[for="accept-disclaimer"]');
    assert.match(
      labelBody,
      /min-height\s*:\s*44px/i,
      'Disclaimer label must be a 44px touch target',
    );
    assert.match(
      labelBody,
      /accent-color\s*:/i,
      'Disclaimer label must set the emerald accent color',
    );

    const disabledBody = cssRuleBody(css, 'a[aria-disabled="true"]');
    assert.match(disabledBody, /opacity\s*:\s*0?\.55/i, 'Gated links must have locked opacity');
    assert.match(
      disabledBody,
      /cursor\s*:\s*not-allowed/i,
      'Gated links must use a blocked cursor',
    );
  });
});
