import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { extractGoogleFontImports, extractMatchingFontFaces } from '../src/shared/fonts.js';

const require = createRequire(import.meta.url);
const extractor = require('../src/cloner/extractor.js');

test('resolveUrl resolves relative paths and preserves data/blob/hash URLs', () => {
  const base = 'https://example.com/blog/post-1/';
  assert.equal(extractor.resolveUrl('/img/hero.png', base), 'https://example.com/img/hero.png');
  assert.equal(extractor.resolveUrl('thumb.webp', base), 'https://example.com/blog/post-1/thumb.webp');
  assert.equal(extractor.resolveUrl('data:image/png;base64,AAA', base), 'data:image/png;base64,AAA');
  assert.equal(extractor.resolveUrl('#section-2', base), '#section-2');
});

test('rewriteSrcset absolutizes every image candidate URL', () => {
  const base = 'https://cdn.example.org/pages/home';
  const result = extractor.rewriteSrcset('/a.jpg 1x, assets/b.jpg 2x', base);
  assert.equal(
    result,
    'https://cdn.example.org/a.jpg 1x, https://cdn.example.org/pages/assets/b.jpg 2x',
  );
});

test('rewriteCssUrls rewrites relative url(...) values while keeping data URIs intact', () => {
  const base = 'https://example.com/styles/main.css';
  const css = 'background-image: url("../img/bg.svg"), url(data:image/png;base64,123)';
  const out = extractor.rewriteCssUrls(css, base);
  assert.equal(
    out,
    'background-image: url("https://example.com/img/bg.svg"), url(data:image/png;base64,123)',
  );
});

test('isTransparentColor detects transparent and zero-alpha rgba colors', () => {
  assert.equal(extractor.isTransparentColor('transparent'), true);
  assert.equal(extractor.isTransparentColor('rgba(0, 0, 0, 0)'), true);
  assert.equal(extractor.isTransparentColor('rgba(255, 255, 255, 0.85)'), false);
  assert.equal(extractor.isTransparentColor('rgb(15, 17, 21)'), false);
});

test('computeStyleDiff strips defaults, inherited typography, and non-explicit fluid widths', () => {
  const baseline = {
    display: 'block',
    position: 'static',
    color: 'rgb(0, 0, 0)',
    'font-size': '16px',
    'background-color': 'rgba(0, 0, 0, 0)',
    width: 'auto',
    height: 'auto',
    'margin-top': '0px',
    'margin-right': '0px',
    'margin-bottom': '0px',
    'margin-left': '0px',
    'padding-top': '0px',
    'padding-right': '0px',
    'padding-bottom': '0px',
    'padding-left': '0px',
  };
  const parentStyle = {
    color: 'rgb(241, 245, 249)',
    'font-size': '16px',
  };
  const computed = {
    ...baseline,
    display: 'flex',
    color: 'rgb(241, 245, 249)',
    'font-size': '16px',
    'background-color': 'rgb(22, 25, 32)',
    width: '742.5px',
    height: '120px',
    'padding-top': '16px',
    'padding-right': '24px',
    'padding-bottom': '16px',
    'padding-left': '24px',
  };

  const decls = extractor.computeStyleDiff(computed, baseline, parentStyle, {
    isRoot: false,
    hasExplicitWidth: false,
    hasExplicitHeight: false,
  });

  assert.equal(decls.get('display'), 'flex');
  assert.equal(decls.get('background-color'), 'rgb(22, 25, 32)');
  assert.equal(decls.get('padding'), '16px 24px');
  // Inherited from parent -> omitted
  assert.equal(decls.has('color'), false);
  assert.equal(decls.has('font-size'), false);
  // Visual box (has background-color) keeps width, omits non-explicit height
  assert.equal(decls.get('width'), '742.5px');
  assert.equal(decls.has('height'), false);
});

test('computeStyleDiff preserves grid child placement, margin:0 overrides, backdrop-filter, and strips noisy transform-origin', () => {
  const baseline = {
    display: 'block',
    'grid-column-start': 'auto',
    'grid-column-end': 'auto',
    'justify-self': 'auto',
    'margin-top': '16px',
    'margin-right': '0px',
    'margin-bottom': '16px',
    'margin-left': '0px',
    transform: 'none',
    'transform-origin': '0px 0px',
    'backdrop-filter': 'none',
    'animation-name': 'none',
  };
  const computed = {
    ...baseline,
    display: 'flex',
    'grid-column-start': '2',
    'grid-column-end': '4',
    'justify-self': 'end',
    'margin-top': '0px',
    'margin-right': '0px',
    'margin-bottom': '0px',
    'margin-left': '0px',
    transform: 'matrix(1, 0, 0, 1, 0, 0)',
    'transform-origin': '320px 140px',
    'backdrop-filter': 'blur(16px)',
    width: '1395px',
  };

  const decls = extractor.computeStyleDiff(computed, baseline, null, {
    isFlexOrGridChild: true,
    fillsParentWidth: true,
  });

  assert.equal(decls.get('grid-column-start'), '2');
  assert.equal(decls.get('grid-column-end'), '4');
  assert.equal(decls.get('justify-self'), 'end');
  assert.equal(decls.get('margin-top'), '0px');
  assert.equal(decls.get('margin-bottom'), '0px');
  assert.equal(decls.get('backdrop-filter'), 'blur(16px)');
  assert.equal(decls.get('-webkit-backdrop-filter'), 'blur(16px)');
  assert.equal(decls.get('width'), '100%');
  assert.equal(decls.has('transform'), false);
  assert.equal(decls.has('transform-origin'), false);
});

test('deduplicateRules reuses identical classes and formats ::before / :hover rules', () => {
  const d1 = new Map([
    ['display', 'flex'],
    ['color', '#ffffff'],
  ]);
  const d2 = new Map([
    ['display', 'flex'],
    ['color', '#ffffff'],
  ]);
  const hover = new Map([['opacity', '0.8']]);

  const { assignedClasses, rules } = extractor.deduplicateRules([
    { role: 'root', decls: d1 },
    { role: 'btn', decls: d2, hoverDecls: hover },
    { role: 'btn', decls: new Map(d2), hoverDecls: new Map(hover) },
  ]);

  assert.equal(assignedClasses[0], 'ce-root');
  assert.equal(assignedClasses[1], 'ce-btn-1');
  assert.equal(assignedClasses[2], 'ce-btn-1');
  assert.equal(rules.length, 3); // .ce-root, .ce-btn-1, .ce-btn-1:hover
  assert.ok(rules[2].includes('.ce-btn-1:hover'));
});

test('sanitizeHtmlFragment strips scripts, noscripts, and inline event handlers', () => {
  const dirty = '<div class="box" onclick="alert(1)"><script>evil()</script><p onmouseover=foo()>Ok</p></div>';
  const clean = extractor.sanitizeHtmlFragment(dirty);
  assert.equal(clean, '<div class="box"><p>Ok</p></div>');
});

test('buildCombinedHtml and buildAiPrompt assemble expected output', () => {
  const combined = extractor.buildCombinedHtml({
    fontLinksHtml: '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">',
    css: '.ce-root { color: #fff; }',
    html: '<div class="ce-root">Hi</div>',
  });
  assert.ok(combined.includes('<link rel="stylesheet"'));
  assert.ok(combined.includes('<style>\n.ce-root { color: #fff; }\n</style>'));
  assert.ok(combined.includes('<div class="ce-root">Hi</div>'));

  const ai = extractor.buildAiPrompt({
    name: 'Hero',
    sourceUrl: 'https://example.com',
    html: '<div class="ce-root">Hi</div>',
    css: '.ce-root { color: #fff; }',
  });
  assert.ok(ai.includes('```html'));
  assert.ok(ai.includes('```css'));
  assert.ok(ai.includes('https://example.com'));
});

test('formatHtmlNode preserves spaces between words and avoids injecting newlines between SplitText char spans', () => {
  const mkText = (text) => ({ nodeType: 3, textContent: text });
  const mkEl = (tag, cls, children) => ({
    nodeType: 1,
    tagName: tag.toUpperCase(),
    attributes: cls ? [{ name: 'class', value: cls }] : [],
    childNodes: children,
    textContent: children.map((c) => c.textContent || '').join(''),
  });

  const p = mkEl('p', 'ce-text-1', [
    mkEl('span', 'ce-el-1', [mkEl('span', 'ce-el-2', [mkText('I')]), mkEl('span', 'ce-el-2', [mkText('n')])]),
    mkText(' '),
    mkEl('span', 'ce-el-1', [mkEl('span', 'ce-el-2', [mkText('a')])]),
  ]);

  const out = extractor.formatHtmlNode(p, 0);
  assert.equal(
    out,
    '<p class="ce-text-1"><span class="ce-el-1"><span class="ce-el-2">I</span><span class="ce-el-2">n</span></span> <span class="ce-el-1"><span class="ce-el-2">a</span></span></p>',
  );
});

test('extractMatchingFontFaces and extractGoogleFontImports harvest cross-origin Webflow/CDN fonts', () => {
  const css = `
    @import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap");
    @font-face {
      font-family: "SuisseIntl";
      src: url("../fonts/suisse.woff2") format("woff2");
      font-weight: 400;
    }
    @font-face {
      font-family: "UnusedFont";
      src: url("../fonts/unused.woff2") format("woff2");
    }
  `;
  const faces = extractMatchingFontFaces(css, 'https://cdn.example.com/css/site.css', ['SuisseIntl', 'sans-serif']);
  assert.equal(faces.length, 1);
  assert.ok(faces[0].includes('url("https://cdn.example.com/fonts/suisse.woff2")'));

  const imports = extractGoogleFontImports(css, 'https://cdn.example.com/css/site.css');
  assert.equal(imports.length, 1);
  assert.ok(imports[0].includes('fonts.googleapis.com'));
});
