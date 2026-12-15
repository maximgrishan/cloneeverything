export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function highlightHtml(code) {
  const escaped = escapeHtml(code);
  return escaped.replace(
    /(&lt;!--[\s\S]*?--&gt;)|(&lt;\/?)([a-zA-Z0-9-]+)([\s\S]*?)(\/?&gt;)/g,
    (_m, comment, open, tag, attrs, close) => {
      if (comment) {
        return `<span class="tok-comment">${comment}</span>`;
      }
      const coloredAttrs = attrs.replace(
        /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(\s*=\s*)("[^"]*")/g,
        '<span class="tok-attr">$1</span>$2<span class="tok-val">$3</span>',
      );
      return `<span class="tok-punct">${open}</span><span class="tok-tag">${tag}</span>${coloredAttrs}<span class="tok-punct">${close}</span>`;
    },
  );
}

export function highlightCss(code) {
  const escaped = escapeHtml(code);
  return escaped
    .replace(/(\/\*[\s\S]*?\*\/)/g, '<span class="tok-comment">$1</span>')
    .replace(/^([^{}\n]+)(\{)/gm, '<span class="tok-selector">$1</span><span class="tok-punct">$2</span>')
    .replace(/([a-z-]+)(\s*:\s*)([^;\n]+)(;?)/gi, '<span class="tok-prop">$1</span>$2<span class="tok-val">$3</span>$4');
}

export function highlightCode(code, mode) {
  if (!code) return '';
  if (mode === 'css') return highlightCss(code);
  if (mode === 'ai') return escapeHtml(code);
  return highlightHtml(code);
}

export function buildCombinedSnippet({ html = '', css = '', fontLinksHtml = '' }) {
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

export function buildAiPromptSnippet({ name, sourceUrl, html, css }) {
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

export function buildPreviewSrcdoc(clone, options = {}) {
  const {
    backdropMode = 'auto',
    htmlOverride = null,
    cssOverride = null,
  } = options;

  const bgMap = {
    auto: clone?.canvasBg || '#ffffff',
    dark: '#1e1e1e',
    light: '#ffffff',
    grid: '#1e1e1e',
  };
  const bg = bgMap[backdropMode] || bgMap.auto;
  const gridCss =
    backdropMode === 'grid'
      ? 'background-image: linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.06) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.06) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.06) 75%); background-size: 16px 16px; background-position: 0 0, 0 8px, 8px -8px, -8px 0;'
      : '';

  const htmlContent = htmlOverride !== null ? htmlOverride : clone?.html || '';
  const cssContent = cssOverride !== null ? cssOverride : clone?.css || '';

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
${clone?.fontLinksHtml || ''}
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    min-height: 100%;
    background-color: ${bg};
    ${gridCss}
    overflow: hidden;
  }
  .ce-preview-mount {
    width: 100%;
    display: flex;
    justify-content: center;
    align-items: flex-start;
  }
  ${cssContent}
</style>
</head>
<body>
<div class="ce-preview-mount">
${htmlContent}
</div>
</body>
</html>`;
}
