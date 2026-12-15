(function (rootScope) {
  'use strict';

  const VISUAL_PROPERTIES = [
    'display',
    'position',
    'top',
    'right',
    'bottom',
    'left',
    'z-index',
    'float',
    'clear',
    'isolation',
    'box-sizing',
    'flex-direction',
    'flex-wrap',
    'justify-content',
    'align-items',
    'align-content',
    'align-self',
    'justify-self',
    'flex-grow',
    'flex-shrink',
    'flex-basis',
    'order',
    'gap',
    'row-gap',
    'column-gap',
    'grid-template-columns',
    'grid-template-rows',
    'grid-template-areas',
    'grid-auto-flow',
    'grid-auto-columns',
    'grid-auto-rows',
    'grid-column-start',
    'grid-column-end',
    'grid-row-start',
    'grid-row-end',
    'place-items',
    'place-content',
    'place-self',
    'width',
    'min-width',
    'max-width',
    'height',
    'min-height',
    'max-height',
    'aspect-ratio',
    'margin-top',
    'margin-right',
    'margin-bottom',
    'margin-left',
    'padding-top',
    'padding-right',
    'padding-bottom',
    'padding-left',
    'overflow-x',
    'overflow-y',
    'vertical-align',
    'color',
    '-webkit-text-fill-color',
    'font-family',
    'font-size',
    'font-weight',
    'font-style',
    'font-variant',
    'font-feature-settings',
    'line-height',
    'letter-spacing',
    'text-align',
    'text-decoration-line',
    'text-decoration-color',
    'text-decoration-style',
    'text-underline-offset',
    'text-transform',
    'text-overflow',
    'white-space',
    'word-break',
    'overflow-wrap',
    'word-spacing',
    'list-style-type',
    'list-style-position',
    'background-color',
    'background-image',
    'background-size',
    'background-position',
    'background-repeat',
    'background-clip',
    '-webkit-background-clip',
    'background-blend-mode',
    'border-top-width',
    'border-top-style',
    'border-top-color',
    'border-right-width',
    'border-right-style',
    'border-right-color',
    'border-bottom-width',
    'border-bottom-style',
    'border-bottom-color',
    'border-left-width',
    'border-left-style',
    'border-left-color',
    'border-top-left-radius',
    'border-top-right-radius',
    'border-bottom-right-radius',
    'border-bottom-left-radius',
    'border-collapse',
    'border-spacing',
    'box-shadow',
    'opacity',
    'transform',
    'transform-origin',
    'filter',
    'backdrop-filter',
    '-webkit-backdrop-filter',
    'clip-path',
    'mix-blend-mode',
    'object-fit',
    'object-position',
    'cursor',
    'pointer-events',
    'user-select',
    'visibility',
    'outline-width',
    'outline-style',
    'outline-color',
    'outline-offset',
    'fill',
    'stroke',
    'stroke-width',
    'stroke-linecap',
    'stroke-linejoin',
    'animation-name',
    'animation-duration',
    'animation-timing-function',
    'animation-iteration-count',
    'transition-property',
    'transition-duration',
    'transition-timing-function',
  ];

  const GRID_CONTAINER_ONLY_PROPS = new Set([
    'grid-template-columns',
    'grid-template-rows',
    'grid-template-areas',
    'grid-auto-flow',
    'grid-auto-columns',
    'grid-auto-rows',
    'place-items',
    'place-content',
  ]);

  const FLEX_CONTAINER_ONLY_PROPS = new Set([
    'flex-direction',
    'flex-wrap',
    'justify-content',
    'align-items',
    'align-content',
    'gap',
    'row-gap',
    'column-gap',
  ]);

  const INHERITED_TEXT_PROPS = new Set([
    'color',
    'font-family',
    'font-size',
    'font-weight',
    'font-style',
    'font-variant',
    'font-feature-settings',
    'line-height',
    'letter-spacing',
    'text-align',
    'text-transform',
    'white-space',
    'word-break',
    'overflow-wrap',
    'word-spacing',
    'list-style-type',
    'list-style-position',
    'cursor',
    'visibility',
  ]);

  const MEDIA_OR_FIXED_TAGS = new Set([
    'IMG',
    'SVG',
    'VIDEO',
    'CANVAS',
    'IFRAME',
    'PICTURE',
    'HR',
    'INPUT',
    'SELECT',
    'TEXTAREA',
  ]);

  const VOID_TAGS = new Set([
    'AREA',
    'BASE',
    'BR',
    'COL',
    'EMBED',
    'HR',
    'IMG',
    'INPUT',
    'LINK',
    'META',
    'PARAM',
    'SOURCE',
    'TRACK',
    'WBR',
  ]);

  const INLINE_TAGS = new Set([
    'SPAN',
    'A',
    'STRONG',
    'EM',
    'B',
    'I',
    'U',
    'S',
    'SMALL',
    'MARK',
    'CODE',
    'SUB',
    'SUP',
    'ABBR',
    'CITE',
    'TIME',
    'LABEL',
    'BR',
    'WBR',
  ]);

  const SKIP_TAGS = new Set(['SCRIPT', 'NOSCRIPT', 'TEMPLATE']);

  function isTransparentColor(value) {
    if (!value) return true;
    const v = String(value).trim().toLowerCase();
    if (v === 'transparent' || v === 'none' || v === '') return true;
    const rgbaMatch = v.match(/^rgba?\(([^)]+)\)$/);
    if (rgbaMatch) {
      const parts = rgbaMatch[1].split(/[,/]/).map((p) => p.trim());
      if (parts.length === 4 && parseFloat(parts[3]) === 0) return true;
    }
    return false;
  }

  function resolveUrl(rawUrl, baseUri) {
    if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
    const trimmed = rawUrl.trim();
    if (
      !trimmed ||
      trimmed.startsWith('data:') ||
      trimmed.startsWith('blob:') ||
      trimmed.startsWith('javascript:') ||
      trimmed.startsWith('#')
    ) {
      return trimmed;
    }
    try {
      return new URL(trimmed, baseUri).href;
    } catch {
      return trimmed;
    }
  }

  function rewriteSrcset(srcset, baseUri) {
    if (!srcset || typeof srcset !== 'string') return srcset;
    return srcset
      .split(',')
      .map((entry) => {
        const trimmed = entry.trim();
        if (!trimmed) return '';
        const spaceIdx = trimmed.search(/\s+/);
        if (spaceIdx === -1) {
          return resolveUrl(trimmed, baseUri);
        }
        const urlPart = trimmed.slice(0, spaceIdx);
        const descriptor = trimmed.slice(spaceIdx).trim();
        return `${resolveUrl(urlPart, baseUri)} ${descriptor}`;
      })
      .filter(Boolean)
      .join(', ');
  }

  function rewriteCssUrls(cssText, baseUri) {
    if (!cssText || typeof cssText !== 'string' || !cssText.includes('url(')) {
      return cssText;
    }
    return cssText.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (full, _quote, inner) => {
      const cleaned = inner.trim();
      if (!cleaned || cleaned.startsWith('data:') || cleaned.startsWith('#') || cleaned.startsWith('blob:')) {
        return full;
      }
      const abs = resolveUrl(cleaned, baseUri);
      return `url("${abs}")`;
    });
  }

  function isIdentityTransform(val) {
    if (!val) return true;
    const v = String(val).replace(/\s+/g, '');
    return v === 'none' || v === 'matrix(1,0,0,1,0,0)' || v === 'matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)';
  }

  function shouldSkipDimension(prop, val, context) {
    if (prop !== 'width' && prop !== 'height') return false;
    if (!val || val === 'auto' || val === 'none') return true;
    if (context.isSvgChild) return false;
    if (context.isMediaOrIcon) return false;
    if (context.isPositioned) return false;
    if (context.hasExplicitSize) return false;
    if (context.isEmptyDecorativeBox) return false;

    if (prop === 'width') {
      // Keep width on flex/grid children or elements with visual box boundaries
      if (context.isFlexOrGridChild) return false;
      if (context.hasVisualBox) return false;
    }
    if (prop === 'height') {
      if (context.hasOverflowHidden && context.hasVisualBox) return false;
    }
    return true;
  }

  function collapseBorderSideDecls(declsMap) {
    const sides = ['top', 'right', 'bottom', 'left'];
    for (const side of sides) {
      const w = declsMap.get(`border-${side}-width`);
      const s = declsMap.get(`border-${side}-style`);
      const c = declsMap.get(`border-${side}-color`);
      if (!s || s === 'none' || w === '0px') {
        declsMap.delete(`border-${side}-width`);
        declsMap.delete(`border-${side}-style`);
        declsMap.delete(`border-${side}-color`);
      } else if (w && s && c) {
        declsMap.delete(`border-${side}-width`);
        declsMap.delete(`border-${side}-style`);
        declsMap.delete(`border-${side}-color`);
        declsMap.set(`border-${side}`, `${w} ${s} ${c}`);
      }
    }
    const bt = declsMap.get('border-top');
    const br = declsMap.get('border-right');
    const bb = declsMap.get('border-bottom');
    const bl = declsMap.get('border-left');
    if (bt && bt === br && br === bb && bb === bl) {
      declsMap.delete('border-top');
      declsMap.delete('border-right');
      declsMap.delete('border-bottom');
      declsMap.delete('border-left');
      declsMap.set('border', bt);
    }

    const rTL = declsMap.get('border-top-left-radius');
    const rTR = declsMap.get('border-top-right-radius');
    const rBR = declsMap.get('border-bottom-right-radius');
    const rBL = declsMap.get('border-bottom-left-radius');
    if (rTL && rTL === rTR && rTR === rBR && rBR === rBL) {
      declsMap.delete('border-top-left-radius');
      declsMap.delete('border-top-right-radius');
      declsMap.delete('border-bottom-right-radius');
      declsMap.delete('border-bottom-left-radius');
      if (rTL !== '0px') {
        declsMap.set('border-radius', rTL);
      }
    }
  }

  function collapseSpacingDecls(declsMap, prefix) {
    const t = declsMap.get(`${prefix}-top`);
    const r = declsMap.get(`${prefix}-right`);
    const b = declsMap.get(`${prefix}-bottom`);
    const l = declsMap.get(`${prefix}-left`);
    if (t && r && b && l) {
      declsMap.delete(`${prefix}-top`);
      declsMap.delete(`${prefix}-right`);
      declsMap.delete(`${prefix}-bottom`);
      declsMap.delete(`${prefix}-left`);
      if (t === r && r === b && b === l) {
        declsMap.set(prefix, t);
      } else if (t === b && r === l) {
        declsMap.set(prefix, `${t} ${r}`);
      } else if (r === l) {
        declsMap.set(prefix, `${t} ${r} ${b}`);
      } else {
        declsMap.set(prefix, `${t} ${r} ${b} ${l}`);
      }
    }
  }

  function computeStyleDiff(computed, baseline, parentStyle, options = {}) {
    const {
      baseUri = '',
      isRoot = false,
      isSvgChild = false,
      isMediaOrIcon = false,
      isPositioned = false,
      hasExplicitWidth = false,
      hasExplicitHeight = false,
      isEmptyDecorativeBox = false,
      isFlexOrGridChild = false,
      fillsParentWidth = false,
      rectWidth = 0,
      rectHeight = 0,
    } = options;

    const decls = new Map();
    const displayVal = computed['display'] || '';
    const hasBgImage = Boolean(computed['background-image'] && computed['background-image'] !== 'none');
    const hasBgColor = !isTransparentColor(computed['background-color']);
    const hasBackdrop = Boolean(
      (computed['backdrop-filter'] && computed['backdrop-filter'] !== 'none') ||
        (computed['-webkit-backdrop-filter'] && computed['-webkit-backdrop-filter'] !== 'none'),
    );
    const hasBorder =
      (computed['border-top-style'] && computed['border-top-style'] !== 'none' && computed['border-top-width'] !== '0px') ||
      (computed['border-bottom-style'] && computed['border-bottom-style'] !== 'none' && computed['border-bottom-width'] !== '0px') ||
      (computed['border-left-style'] && computed['border-left-style'] !== 'none' && computed['border-left-width'] !== '0px') ||
      (computed['border-right-style'] && computed['border-right-style'] !== 'none' && computed['border-right-width'] !== '0px');
    const hasVisualBox = hasBgImage || hasBgColor || hasBackdrop || hasBorder;
    const hasOverflowHidden =
      computed['overflow-x'] === 'hidden' ||
      computed['overflow-y'] === 'hidden' ||
      computed['overflow-x'] === 'clip' ||
      computed['overflow-y'] === 'clip';
    const hasActiveTransform = !isIdentityTransform(computed['transform']);
    const hasActiveAnim = Boolean(computed['animation-name'] && computed['animation-name'] !== 'none');

    for (const prop of VISUAL_PROPERTIES) {
      let val = computed[prop];
      if (val === undefined || val === null || val === '') continue;

      if (prop === 'transform' && !hasActiveTransform) continue;
      if (prop === 'transform-origin' && !hasActiveTransform && !hasActiveAnim) continue;

      if (
        (prop === 'background-size' || prop === 'background-position' || prop === 'background-repeat') &&
        !hasBgImage
      ) {
        continue;
      }

      if (prop === '-webkit-text-fill-color' && val === computed['color']) {
        continue;
      }
      if (prop === '-webkit-background-clip' && val === 'border-box') {
        continue;
      }

      if (prop === 'outline-style' || prop === 'outline-width' || prop === 'outline-color' || prop === 'outline-offset') {
        if (computed['outline-style'] === 'none' || computed['outline-width'] === '0px') continue;
      }
      if (prop === 'text-decoration-color' || prop === 'text-decoration-style' || prop === 'text-underline-offset') {
        if (computed['text-decoration-line'] === 'none') continue;
      }
      if ((prop === 'transition-duration' || prop === 'transition-timing-function') && computed['transition-property'] === 'none') {
        continue;
      }
      if ((prop === 'animation-duration' || prop === 'animation-timing-function' || prop === 'animation-iteration-count') && !hasActiveAnim) {
        continue;
      }

      if (FLEX_CONTAINER_ONLY_PROPS.has(prop) && !displayVal.includes('flex') && !displayVal.includes('grid')) {
        continue;
      }
      if (GRID_CONTAINER_ONLY_PROPS.has(prop) && !displayVal.includes('grid')) {
        continue;
      }

      if (
        shouldSkipDimension(prop, val, {
          isSvgChild,
          isMediaOrIcon,
          isPositioned,
          hasExplicitSize: prop === 'width' ? hasExplicitWidth : hasExplicitHeight,
          isEmptyDecorativeBox,
          isFlexOrGridChild,
          hasVisualBox,
          hasOverflowHidden,
        })
      ) {
        continue;
      }

      const baseVal = baseline ? baseline[prop] : undefined;
      const parentVal = parentStyle ? parentStyle[prop] : undefined;

      if (INHERITED_TEXT_PROPS.has(prop)) {
        if (isRoot) {
          if (val === baseVal && prop !== 'color' && prop !== 'font-family' && prop !== 'font-size' && prop !== 'line-height') {
            continue;
          }
        } else if (parentVal !== undefined && val === parentVal) {
          continue;
        }
      } else if (baseVal !== undefined && val === baseVal) {
        continue;
      }

      if (prop === 'background-image' && val.includes('url(')) {
        val = rewriteCssUrls(val, baseUri);
      }

      if (prop === 'width' && !isRoot && fillsParentWidth && !isMediaOrIcon && !isPositioned) {
        val = '100%';
      }

      decls.set(prop, val);
    }

    // Mirror backdrop-filter with -webkit-backdrop-filter for Safari/Chrome reliability
    if (decls.has('backdrop-filter') && !decls.has('-webkit-backdrop-filter')) {
      decls.set('-webkit-backdrop-filter', decls.get('backdrop-filter'));
    }

    if (isRoot) {
      if (!decls.has('box-sizing')) decls.set('box-sizing', 'border-box');
      if (isPositioned) {
        decls.set('position', 'relative');
        decls.delete('top');
        decls.delete('right');
        decls.delete('bottom');
        decls.delete('left');
      }
      // Root sits cleanly flush inside its target container without conflicting calc() max-widths
      decls.delete('margin-top');
      decls.delete('margin-right');
      decls.delete('margin-bottom');
      decls.delete('margin-left');
      if (rectWidth > 0) {
        if (rectWidth <= 360) {
          decls.set('width', `${Math.round(rectWidth)}px`);
          decls.delete('max-width');
        } else {
          decls.set('width', '100%');
          decls.set('max-width', `${Math.round(rectWidth)}px`);
        }
      }
      if (rectHeight > 0 && !hasExplicitHeight && !isMediaOrIcon && !hasOverflowHidden) {
        decls.delete('height');
      }
    }

    collapseBorderSideDecls(decls);
    collapseSpacingDecls(decls, 'margin');
    collapseSpacingDecls(decls, 'padding');

    return decls;
  }

  function inferSemanticRole(tagName, rawClassName = '', isRoot = false) {
    if (isRoot) return 'root';
    const tag = String(tagName || 'div').toLowerCase();
    const cls = String(rawClassName || '').toLowerCase();
    if (/btn|button|cta/.test(cls) || tag === 'button') return 'btn';
    if (/badge|pill|chip|tag/.test(cls)) return 'badge';
    if (/card|tile|panel|box/.test(cls)) return 'card';
    if (/nav|menu|header/.test(cls) || tag === 'nav' || tag === 'header') return 'nav';
    if (/hero|banner/.test(cls)) return 'hero';
    if (/grid/.test(cls)) return 'grid';
    if (/row|flex|stack/.test(cls)) return 'row';
    if (/icon|logo/.test(cls) || tag === 'svg') return 'icon';
    if (/title|heading/.test(cls) || /^h[1-6]$/.test(tag)) return 'heading';
    if (tag === 'img' || tag === 'picture' || tag === 'video') return 'media';
    if (tag === 'a') return 'link';
    if (tag === 'p' || tag === 'span') return 'text';
    if (tag === 'ul' || tag === 'ol') return 'list';
    if (tag === 'li') return 'item';
    if (tag === 'section' || tag === 'article') return 'section';
    return 'el';
  }

  function serializeDeclarations(declsMap, multiline = true) {
    const entries = Array.from(declsMap.entries());
    if (entries.length === 0) return '';
    if (!multiline) {
      return entries.map(([k, v]) => `${k}: ${v};`).join(' ');
    }
    return entries.map(([k, v]) => `  ${k}: ${v};`).join('\n');
  }

  function deduplicateRules(items) {
    const signatureToClass = new Map();
    const usedCounts = new Map();
    const rules = [];
    const assignedClasses = [];

    for (const item of items) {
      const mainStr = serializeDeclarations(item.decls, false);
      const beforeStr = item.beforeDecls ? serializeDeclarations(item.beforeDecls, false) : '';
      const afterStr = item.afterDecls ? serializeDeclarations(item.afterDecls, false) : '';
      const hoverStr = item.hoverDecls ? serializeDeclarations(item.hoverDecls, false) : '';

      if (!mainStr && !beforeStr && !afterStr && !hoverStr) {
        assignedClasses.push('');
        continue;
      }

      const fullSig = `${mainStr}||B:${beforeStr}||A:${afterStr}||H:${hoverStr}`;
      let clsName = signatureToClass.get(fullSig);
      if (!clsName) {
        const base = `ce-${item.role || 'el'}`;
        const nextNum = (usedCounts.get(base) || 0) + 1;
        usedCounts.set(base, nextNum);
        clsName = base === 'ce-root' && nextNum === 1 ? 'ce-root' : `${base}-${nextNum}`;
        signatureToClass.set(fullSig, clsName);

        if (mainStr) {
          rules.push(`.${clsName} {\n${serializeDeclarations(item.decls, true)}\n}`);
        }
        if (beforeStr) {
          rules.push(`.${clsName}::before {\n${serializeDeclarations(item.beforeDecls, true)}\n}`);
        }
        if (afterStr) {
          rules.push(`.${clsName}::after {\n${serializeDeclarations(item.afterDecls, true)}\n}`);
        }
        if (hoverStr) {
          rules.push(`.${clsName}:hover {\n${serializeDeclarations(item.hoverDecls, true)}\n}`);
        }
      }
      assignedClasses.push(clsName);
    }

    return { assignedClasses, rules };
  }

  function sanitizeHtmlFragment(htmlString) {
    if (!htmlString) return '';
    return String(htmlString)
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  }

  function buildCombinedHtml({ html, css, fontLinksHtml = '' }) {
    const parts = [];
    if (fontLinksHtml && fontLinksHtml.trim()) {
      parts.push(fontLinksHtml.trim());
    }
    if (css && css.trim()) {
      parts.push(`<style>\n${css.trim()}\n</style>`);
    }
    if (html && html.trim()) {
      parts.push(html.trim());
    }
    return parts.join('\n\n');
  }

  function buildAiPrompt({ name, sourceUrl, html, css }) {
    return [
      `Конвертируй этот склонированный UI-компонент («${name || 'Секция'}»${sourceUrl ? `, источник: ${sourceUrl}` : ''}) в чистый, адаптивный компонент (React + Tailwind CSS или современный HTML/CSS) с сохранением визуальной иерархии, отступов, цветов и типографики:`,
      '',
      '```html',
      html || '',
      '```',
      '',
      '```css',
      css || '',
      '```',
    ].join('\n');
  }

  // ---- Browser DOM Extraction ----

  function createBaselineSampler(doc) {
    const cache = new Map();
    let iframe = null;
    let frameDoc = null;
    let frameWin = null;

    try {
      iframe = doc.createElement('iframe');
      iframe.setAttribute('data-ce-ignore', 'true');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.style.cssText =
        'position:fixed;left:-99999px;top:-99999px;width:1280px;height:800px;visibility:hidden;pointer-events:none;border:0;';
      doc.documentElement.appendChild(iframe);
      frameWin = iframe.contentWindow;
      frameDoc = frameWin ? frameWin.document : null;
      if (frameDoc) {
        frameDoc.open();
        frameDoc.write('<!doctype html><html><head></head><body></body></html>');
        frameDoc.close();
      }
    } catch {
      iframe = null;
      frameDoc = null;
    }

    function getBaseline(tagName) {
      const key = String(tagName || 'DIV').toUpperCase();
      if (cache.has(key)) return cache.get(key);

      const snapshot = {};
      if (frameDoc && frameWin && frameDoc.body) {
        try {
          const isSvgEl =
            key === 'PATH' ||
            key === 'CIRCLE' ||
            key === 'RECT' ||
            key === 'LINE' ||
            key === 'POLYGON' ||
            key === 'POLYLINE' ||
            key === 'G' ||
            key === 'DEFS' ||
            key === 'USE';
          const probe = isSvgEl
            ? frameDoc.createElementNS('http://www.w3.org/2000/svg', key.toLowerCase())
            : frameDoc.createElement(key.toLowerCase());
          frameDoc.body.appendChild(probe);
          const cs = frameWin.getComputedStyle(probe);
          for (const prop of VISUAL_PROPERTIES) {
            snapshot[prop] = cs.getPropertyValue(prop);
          }
          probe.remove();
        } catch {
          // ignore invalid tag names
        }
      }
      cache.set(key, snapshot);
      return snapshot;
    }

    function destroy() {
      if (iframe && iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }

    return { getBaseline, destroy };
  }

  function readComputedMap(win, el, pseudoElt = null) {
    const cs = win.getComputedStyle(el, pseudoElt);
    const map = {};
    for (const prop of VISUAL_PROPERTIES) {
      map[prop] = cs.getPropertyValue(prop);
    }
    if (pseudoElt) {
      map.content = cs.getPropertyValue('content');
    }
    return map;
  }

  function detectCanvasBackground(rootEl, win) {
    let curr = rootEl;
    while (curr && curr.nodeType === 1) {
      const cs = win.getComputedStyle(curr);
      if (!isTransparentColor(cs.backgroundColor)) {
        return cs.backgroundColor;
      }
      curr = curr.parentElement;
    }
    return '#ffffff';
  }

  function collectStyleSheetMetadata(doc, targetSet, animationNames, baseUri) {
    const fontFaces = [];
    const keyframes = [];
    const hoverByEl = new WeakMap();
    const explicitWidthSet = new WeakSet();
    const explicitHeightSet = new WeakSet();
    const fontLinks = [];
    const crossOriginStylesheets = [];

    try {
      const links = doc.querySelectorAll('link[rel="stylesheet"][href]');
      for (const link of links) {
        const href = link.getAttribute('href') || '';
        const absHref = resolveUrl(href, baseUri);
        if (/fonts\.googleapis\.com|use\.typekit\.net|fonts\.bunny\.net|api\.fontshare\.com|fonts\.cdnfonts\.com|p\.typekit\.net/i.test(absHref)) {
          fontLinks.push(`<link rel="stylesheet" href="${absHref}">`);
        }
      }
    } catch {
      // ignore
    }

    function processRuleList(rules, sheetHref) {
      if (!rules) return;
      for (const rule of rules) {
        try {
          if (rule.type === 5 /* CSSRule.FONT_FACE_RULE */) {
            fontFaces.push(rewriteCssUrls(rule.cssText, sheetHref || baseUri));
          } else if (rule.type === 7 /* CSSRule.KEYFRAMES_RULE */) {
            if (animationNames.has(rule.name)) {
              keyframes.push(rule.cssText);
            }
          } else if (rule.type === 4 /* CSSRule.MEDIA_RULE */ || rule.type === 12 /* SUPPORTS */) {
            if (rule.type === 4 && rule.conditionText && typeof window !== 'undefined' && window.matchMedia) {
              if (!window.matchMedia(rule.conditionText).matches) continue;
            }
            processRuleList(rule.cssRules, sheetHref);
          } else if (rule.type === 1 /* CSSRule.STYLE_RULE */) {
            const sel = rule.selectorText || '';
            const hasExplicitW = Boolean(rule.style && rule.style.width);
            const hasExplicitH = Boolean(rule.style && rule.style.height);

            if (hasExplicitW || hasExplicitH) {
              const baseSel = sel.replace(/::?[a-zA-Z-]+(?:\([^)]*\))?/g, '').trim();
              if (baseSel) {
                for (const el of targetSet) {
                  try {
                    if (el.matches(baseSel)) {
                      if (hasExplicitW) explicitWidthSet.add(el);
                      if (hasExplicitH) explicitHeightSet.add(el);
                    }
                  } catch {
                    // invalid selector
                  }
                }
              }
            }

            if (sel.includes(':hover')) {
              const selectors = sel.split(',');
              for (const singleSel of selectors) {
                if (!singleSel.includes(':hover')) continue;
                const cleanSel = singleSel.replace(/:hover/g, '').trim();
                if (!cleanSel || cleanSel.includes(':')) continue;
                for (const el of targetSet) {
                  try {
                    if (el.matches(cleanSel)) {
                      let map = hoverByEl.get(el);
                      if (!map) {
                        map = new Map();
                        hoverByEl.set(el, map);
                      }
                      for (let i = 0; i < rule.style.length; i += 1) {
                        const propName = rule.style[i];
                        if (VISUAL_PROPERTIES.includes(propName)) {
                          map.set(propName, rewriteCssUrls(rule.style.getPropertyValue(propName), sheetHref || baseUri));
                        }
                      }
                    }
                  } catch {
                    // ignore complex selector
                  }
                }
              }
            }
          }
        } catch {
          // ignore malformed rule
        }
      }
    }

    for (const sheet of Array.from(doc.styleSheets || [])) {
      try {
        processRuleList(sheet.cssRules, sheet.href || baseUri);
      } catch {
        // cross-origin stylesheet blocked by CORS -> collect href for background service worker fetch
        if (sheet.href) {
          crossOriginStylesheets.push(resolveUrl(sheet.href, baseUri));
        }
      }
    }

    return {
      fontLinksHtml: Array.from(new Set(fontLinks)).join('\n'),
      fontFaces,
      keyframes,
      hoverByEl,
      explicitWidthSet,
      explicitHeightSet,
      crossOriginStylesheets: Array.from(new Set(crossOriginStylesheets)),
    };
  }

  function inlineSvgUseSymbols(origSvg, clonedSvg, doc) {
    const uses = clonedSvg.querySelectorAll('use');
    if (!uses.length) return;
    let defs = clonedSvg.querySelector('defs');
    const addedIds = new Set();

    for (const useEl of uses) {
      const rawRef = useEl.getAttribute('href') || useEl.getAttribute('xlink:href') || '';
      const hashIdx = rawRef.indexOf('#');
      if (hashIdx === -1) continue;
      const targetId = rawRef.slice(hashIdx + 1).trim();
      if (!targetId) continue;

      if (clonedSvg.querySelector(`[id="${CSS.escape(targetId)}"]`)) {
        useEl.setAttribute('href', `#${targetId}`);
        continue;
      }

      const sourceDef = doc.getElementById(targetId);
      if (sourceDef && !addedIds.has(targetId)) {
        if (!defs) {
          defs = doc.createElementNS('http://www.w3.org/2000/svg', 'defs');
          clonedSvg.insertBefore(defs, clonedSvg.firstChild);
        }
        defs.appendChild(sourceDef.cloneNode(true));
        addedIds.add(targetId);
      }
      useEl.setAttribute('href', `#${targetId}`);
    }
  }

  function isInlineNode(node, inlineSet) {
    if (!node || node.nodeType !== 1) return false;
    if (inlineSet && inlineSet.has(node)) return true;
    return INLINE_TAGS.has(node.tagName);
  }

  function serializeOpenTag(node) {
    const tag = node.tagName.toLowerCase();
    const attrs = [];
    for (const attr of Array.from(node.attributes)) {
      if (attr.value === '') {
        attrs.push(attr.name);
      } else {
        const escaped = attr.value.replace(/"/g, '&quot;');
        attrs.push(`${attr.name}="${escaped}"`);
      }
    }
    return attrs.length ? `<${tag} ${attrs.join(' ')}>` : `<${tag}>`;
  }

  function serializeInlineContent(node, inlineSet) {
    if (node.nodeType === 3) {
      // Preserve single spaces between inline spans (critical for SplitText / word spans)
      return node.textContent.replace(/\s+/g, ' ');
    }
    if (node.nodeType !== 1) return '';
    const tag = node.tagName.toLowerCase();
    const openTag = serializeOpenTag(node);
    if (VOID_TAGS.has(node.tagName)) return openTag;
    const inner = Array.from(node.childNodes)
      .map((c) => serializeInlineContent(c, inlineSet))
      .join('');
    return `${openTag}${inner}</${tag}>`;
  }

  function formatHtmlNode(node, indent = 0, inlineSet = null) {
    const pad = '  '.repeat(indent);
    if (node.nodeType === 3) {
      const text = node.textContent.replace(/\s+/g, ' ').trim();
      return text ? `${pad}${text}` : '';
    }
    if (node.nodeType !== 1) return '';

    const tag = node.tagName.toLowerCase();
    const openTag = serializeOpenTag(node);

    if (VOID_TAGS.has(node.tagName)) {
      return `${pad}${openTag}`;
    }

    const rawChildren = Array.from(node.childNodes).filter((c) => c.nodeType === 1 || c.nodeType === 3);
    const hasMeaningfulInlineFlow = rawChildren.some((c) => {
      if (c.nodeType === 3) return c.textContent.trim().length > 0;
      return isInlineNode(c, inlineSet);
    });

    if (hasMeaningfulInlineFlow) {
      const inlineStr = rawChildren
        .map((c) => serializeInlineContent(c, inlineSet))
        .join('')
        .replace(/^\s+|\s+$/g, (m) => (isInlineNode(node, inlineSet) ? ' ' : ''));
      return `${pad}${openTag}${inlineStr}</${tag}>`;
    }

    const elementChildren = rawChildren.filter((c) => c.nodeType === 1);
    if (elementChildren.length === 0) {
      const rawText = node.textContent || '';
      if (rawText.length > 0 && isInlineNode(node, inlineSet)) {
        return `${pad}${openTag} </${tag}>`;
      }
      return `${pad}${openTag}</${tag}>`;
    }

    const innerLines = elementChildren
      .map((c) => formatHtmlNode(c, indent + 1, inlineSet))
      .filter(Boolean);
    return `${pad}${openTag}\n${innerLines.join('\n')}\n${pad}</${tag}>`;
  }

  function deriveElementName(rootEl) {
    const tag = rootEl.tagName.toLowerCase();
    const aria = rootEl.getAttribute('aria-label');
    if (aria && aria.trim()) return aria.trim().slice(0, 60);

    const heading = rootEl.querySelector('h1, h2, h3');
    if (heading && heading.textContent.trim()) {
      const text = heading.textContent.replace(/\s+/g, ' ').trim();
      return text.slice(0, 48) + (text.length > 48 ? '…' : '');
    }

    if (rootEl.id) return `${tag}#${rootEl.id}`;
    const cls =
      typeof rootEl.className === 'string'
        ? rootEl.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.')
        : '';
    return cls ? `${tag}.${cls}` : `<${tag}>`;
  }

  function getInnerContentWidth(el, computed) {
    const rect = el.getBoundingClientRect();
    const pl = parseFloat(computed['padding-left']) || 0;
    const pr = parseFloat(computed['padding-right']) || 0;
    const bl = parseFloat(computed['border-left-width']) || 0;
    const br = parseFloat(computed['border-right-width']) || 0;
    return Math.max(0, rect.width - pl - pr - bl - br);
  }

  function extractElement(rootEl, options = {}) {
    if (!rootEl || rootEl.nodeType !== 1) {
      throw new Error('Ожидался DOM-элемент для клонирования');
    }

    const doc = rootEl.ownerDocument || document;
    const win = doc.defaultView || window;
    const baseUri = doc.baseURI || win.location.href;
    const rect = rootEl.getBoundingClientRect();

    const sampler = createBaselineSampler(doc);
    const itemsToStyle = [];
    const inlineElementSet = new WeakSet();
    const usedFontFamilies = new Set();
    let hasPositionedDescendant = false;
    const targetSet = new Set();
    const animationNames = new Set();

    function collectElements(el) {
      if (!el || el.nodeType !== 1) return;
      if (SKIP_TAGS.has(el.tagName)) return;
      if (el.hasAttribute('data-ce-ignore') || el.id === '__ce_overlay_host__' || el.id === '__ce_modal_host__') {
        return;
      }
      targetSet.add(el);
      for (const child of Array.from(el.children)) {
        collectElements(child);
      }
    }
    collectElements(rootEl);

    for (const el of targetSet) {
      const anim = win.getComputedStyle(el).animationName;
      if (anim && anim !== 'none') {
        for (const name of anim.split(',')) {
          const clean = name.trim();
          if (clean && clean !== 'none') animationNames.add(clean);
        }
      }
    }

    const sheetMeta = collectStyleSheetMetadata(doc, targetSet, animationNames, baseUri);
    const canvasBg = detectCanvasBackground(rootEl, win);

    function cloneAndExtract(origEl, parentComputed, parentInnerWidth, isRoot = false, inSvg = false) {
      if (origEl.nodeType === 3) {
        return doc.createTextNode(origEl.textContent);
      }
      if (origEl.nodeType !== 1) return null;
      if (SKIP_TAGS.has(origEl.tagName)) return null;
      if (origEl.hasAttribute('data-ce-ignore')) return null;

      if (origEl.tagName === 'CANVAS') {
        try {
          const img = doc.createElement('img');
          img.setAttribute('src', origEl.toDataURL('image/png'));
          img.setAttribute('alt', origEl.getAttribute('aria-label') || 'Canvas snapshot');
          const cStyle = readComputedMap(win, origEl);
          const decls = computeStyleDiff(cStyle, sampler.getBaseline('IMG'), parentComputed, {
            baseUri,
            isRoot,
            isMediaOrIcon: true,
          });
          itemsToStyle.push({
            cloneEl: img,
            role: 'media',
            decls,
            beforeDecls: null,
            afterDecls: null,
            hoverDecls: null,
          });
          return img;
        } catch {
          // tainted canvas fallback
        }
      }

      const cloneEl = origEl.cloneNode(false);
      const isSvgRoot = origEl.tagName === 'SVG' || origEl.tagName === 'svg';
      const isSvgNode = inSvg || isSvgRoot;

      for (const attr of Array.from(cloneEl.attributes)) {
        const name = attr.name.toLowerCase();
        if (name.startsWith('on') || name === 'style' || name === 'class') {
          cloneEl.removeAttribute(attr.name);
        }
      }

      if (origEl.tagName === 'IMG') {
        cloneEl.removeAttribute('loading');
        cloneEl.removeAttribute('decoding');
        const lazySrc =
          origEl.getAttribute('data-src') ||
          origEl.getAttribute('data-lazy-src') ||
          origEl.getAttribute('data-original');
        const currentSrc = origEl.getAttribute('src') || '';
        const chosenSrc =
          lazySrc && (!currentSrc || currentSrc.startsWith('data:image/gif') || currentSrc.startsWith('data:image/svg'))
            ? lazySrc
            : origEl.currentSrc || currentSrc;
        if (chosenSrc) {
          cloneEl.setAttribute('src', resolveUrl(chosenSrc, baseUri));
        }
        const lazySrcset = origEl.getAttribute('data-srcset') || origEl.getAttribute('srcset');
        if (lazySrcset) {
          cloneEl.setAttribute('srcset', rewriteSrcset(lazySrcset, baseUri));
        }
      } else {
        if (cloneEl.hasAttribute('src')) {
          cloneEl.setAttribute('src', resolveUrl(cloneEl.getAttribute('src'), baseUri));
        }
        if (cloneEl.hasAttribute('href')) {
          cloneEl.setAttribute('href', resolveUrl(cloneEl.getAttribute('href'), baseUri));
        }
        if (cloneEl.hasAttribute('poster')) {
          cloneEl.setAttribute('poster', resolveUrl(cloneEl.getAttribute('poster'), baseUri));
        }
        if (cloneEl.hasAttribute('srcset')) {
          cloneEl.setAttribute('srcset', rewriteSrcset(cloneEl.getAttribute('srcset'), baseUri));
        }
      }

      if (origEl.tagName === 'INPUT') {
        if (origEl.type === 'checkbox' || origEl.type === 'radio') {
          if (origEl.checked) cloneEl.setAttribute('checked', '');
          else cloneEl.removeAttribute('checked');
        } else if (origEl.value) {
          cloneEl.setAttribute('value', origEl.value);
        }
      }

      const computed = readComputedMap(win, origEl);
      const baseline = sampler.getBaseline(origEl.tagName);
      const elRect = origEl.getBoundingClientRect();

      if (computed.display && computed.display.startsWith('inline')) {
        inlineElementSet.add(cloneEl);
      }
      if (computed['font-family']) {
        for (const fam of computed['font-family'].split(',')) {
          const cleanFam = fam.trim().replace(/^['"]|['"]$/g, '').trim();
          if (cleanFam) usedFontFamilies.add(cleanFam);
        }
      }
      if (!isRoot && (computed.position === 'absolute' || computed.position === 'fixed')) {
        hasPositionedDescendant = true;
      }

      const inlineStyle = origEl.getAttribute('style') || '';
      const hasExplicitWidth = /\bwidth\s*:/i.test(inlineStyle) || sheetMeta.explicitWidthSet.has(origEl);
      const hasExplicitHeight = /\bheight\s*:/i.test(inlineStyle) || sheetMeta.explicitHeightSet.has(origEl);
      const isPositioned = computed.position === 'absolute' || computed.position === 'fixed';
      const isMediaOrIcon = MEDIA_OR_FIXED_TAGS.has(origEl.tagName.toUpperCase()) || isSvgRoot;
      const isEmptyDecorativeBox =
        origEl.children.length === 0 &&
        !origEl.textContent.trim() &&
        elRect.width > 0 &&
        elRect.height > 0;

      const parentDisplay = parentComputed ? parentComputed['display'] || '' : '';
      const isFlexOrGridChild = parentDisplay.includes('flex') || parentDisplay.includes('grid');
      const fillsParentWidth =
        !isRoot &&
        parentInnerWidth > 20 &&
        elRect.width > 0 &&
        Math.abs(elRect.width - parentInnerWidth) <= 3;

      const decls = computeStyleDiff(computed, baseline, parentComputed, {
        baseUri,
        isRoot,
        isSvgChild: isSvgNode && !isSvgRoot,
        isMediaOrIcon,
        isPositioned,
        hasExplicitWidth,
        hasExplicitHeight,
        isEmptyDecorativeBox,
        isFlexOrGridChild,
        fillsParentWidth,
        rectWidth: elRect.width,
        rectHeight: elRect.height,
      });

      let beforeDecls = null;
      let afterDecls = null;
      if (!isSvgNode) {
        const beforeComp = readComputedMap(win, origEl, '::before');
        if (beforeComp.content && beforeComp.content !== 'none' && beforeComp.content !== 'normal') {
          beforeDecls = computeStyleDiff(beforeComp, sampler.getBaseline('SPAN'), computed, {
            baseUri,
            isPositioned: beforeComp.position === 'absolute' || beforeComp.position === 'fixed',
            isEmptyDecorativeBox: true,
          });
          beforeDecls.set('content', beforeComp.content);
        }
        const afterComp = readComputedMap(win, origEl, '::after');
        if (afterComp.content && afterComp.content !== 'none' && afterComp.content !== 'normal') {
          afterDecls = computeStyleDiff(afterComp, sampler.getBaseline('SPAN'), computed, {
            baseUri,
            isPositioned: afterComp.position === 'absolute' || afterComp.position === 'fixed',
            isEmptyDecorativeBox: true,
          });
          afterDecls.set('content', afterComp.content);
        }
      }

      const hoverDecls = sheetMeta.hoverByEl.get(origEl) || null;
      const role = inferSemanticRole(origEl.tagName, origEl.getAttribute('class') || '', isRoot);

      itemsToStyle.push({
        cloneEl,
        role,
        decls,
        beforeDecls,
        afterDecls,
        hoverDecls,
      });

      const myInnerWidth = getInnerContentWidth(origEl, computed);

      if (origEl.tagName === 'TEXTAREA') {
        cloneEl.textContent = origEl.value;
      } else {
        for (const child of Array.from(origEl.childNodes)) {
          const childClone = cloneAndExtract(child, computed, myInnerWidth, false, isSvgNode);
          if (childClone) {
            cloneEl.appendChild(childClone);
          }
        }
      }

      if (isSvgRoot) {
        inlineSvgUseSymbols(origEl, cloneEl, doc);
        if (!cloneEl.getAttribute('viewBox') && origEl.viewBox?.baseVal?.width) {
          const vb = origEl.viewBox.baseVal;
          cloneEl.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.width} ${vb.height}`);
        }
      }

      return cloneEl;
    }

    let clonedRoot;
    try {
      clonedRoot = cloneAndExtract(rootEl, null, 0, true, false);
    } finally {
      sampler.destroy();
    }

    if (itemsToStyle.length > 0) {
      const rootDecls = itemsToStyle[0].decls;
      if (hasPositionedDescendant && (!rootDecls.has('position') || rootDecls.get('position') === 'static')) {
        rootDecls.set('position', 'relative');
      }
      if (!rootDecls.has('isolation')) {
        rootDecls.set('isolation', 'isolate');
      }
    }

    const { assignedClasses, rules } = deduplicateRules(itemsToStyle);
    for (let i = 0; i < itemsToStyle.length; i += 1) {
      const cls = assignedClasses[i];
      if (cls) {
        itemsToStyle[i].cloneEl.setAttribute('class', cls);
      }
    }

    const html = formatHtmlNode(clonedRoot, 0, inlineElementSet);

    const cssSections = [];
    if (sheetMeta.fontFaces.length) {
      cssSections.push(`/* Шрифты (@font-face) */\n${Array.from(new Set(sheetMeta.fontFaces)).join('\n\n')}`);
    }
    if (sheetMeta.keyframes.length) {
      cssSections.push(`/* Анимации (@keyframes) */\n${Array.from(new Set(sheetMeta.keyframes)).join('\n\n')}`);
    }
    if (rules.length) {
      cssSections.push(rules.join('\n\n'));
    }
    const css = cssSections.join('\n\n');

    const inlineRoot = clonedRoot.cloneNode(true);
    const inlineNodes = [inlineRoot, ...Array.from(inlineRoot.querySelectorAll('*'))];
    const cleanNodes = [clonedRoot, ...Array.from(clonedRoot.querySelectorAll('*'))];
    const mapByCleanEl = new Map(itemsToStyle.map((item) => [item.cloneEl, item.decls]));
    for (let i = 0; i < cleanNodes.length; i += 1) {
      const decls = mapByCleanEl.get(cleanNodes[i]);
      const target = inlineNodes[i];
      if (!target) continue;
      target.removeAttribute('class');
      if (decls && decls.size > 0) {
        target.setAttribute('style', serializeDeclarations(decls, false));
      }
    }
    const inlineHtml = formatHtmlNode(inlineRoot, 0, inlineElementSet);

    const rawClone = rootEl.cloneNode(true);
    rawClone.querySelectorAll('script, noscript, [data-ce-ignore]').forEach((n) => n.remove());
    const rawOuterHtml = sanitizeHtmlFragment(rawClone.outerHTML);

    const combinedHtml = buildCombinedHtml({
      html,
      css,
      fontLinksHtml: sheetMeta.fontLinksHtml,
    });

    const sourceUrl = options.sourceUrl || win.location.href;
    let sourceDomain = 'local';
    let faviconUrl = '';
    try {
      const u = new URL(sourceUrl);
      sourceDomain = u.hostname;
      faviconUrl = `${u.origin}/favicon.ico`;
    } catch {
      // ignore
    }

    return {
      name: deriveElementName(rootEl),
      sourceUrl,
      sourceDomain,
      faviconUrl,
      dimensions: {
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      },
      canvasBg,
      fontLinksHtml: sheetMeta.fontLinksHtml,
      crossOriginStylesheets: sheetMeta.crossOriginStylesheets,
      usedFontFamilies: Array.from(usedFontFamilies),
      html,
      css,
      combinedHtml,
      inlineHtml,
      rawOuterHtml,
      stats: {
        nodes: itemsToStyle.length,
        rules: rules.length,
      },
    };
  }

  const api = {
    VISUAL_PROPERTIES,
    isTransparentColor,
    resolveUrl,
    rewriteSrcset,
    rewriteCssUrls,
    isIdentityTransform,
    computeStyleDiff,
    inferSemanticRole,
    deduplicateRules,
    sanitizeHtmlFragment,
    buildCombinedHtml,
    buildAiPrompt,
    formatHtmlNode,
    extractElement,
  };

  rootScope.CloneEverythingExtractor = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
