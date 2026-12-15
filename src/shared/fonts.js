export function resolveFontUrl(rawUrl, baseUri) {
  if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:') || trimmed.startsWith('#')) {
    return trimmed;
  }
  try {
    return new URL(trimmed, baseUri).href;
  } catch {
    return trimmed;
  }
}

export function rewriteFontUrls(cssBlock, baseUri) {
  if (!cssBlock || !cssBlock.includes('url(')) return cssBlock;
  return cssBlock.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (full, _q, inner) => {
    const cleaned = inner.trim();
    if (!cleaned || cleaned.startsWith('data:') || cleaned.startsWith('blob:') || cleaned.startsWith('#')) {
      return full;
    }
    return `url("${resolveFontUrl(cleaned, baseUri)}")`;
  });
}

export function parseFontFamilyList(fontFamilyCss) {
  if (!fontFamilyCss) return [];
  return String(fontFamilyCss)
    .split(',')
    .map((part) => part.trim().replace(/^['"]|['"]$/g, '').trim())
    .filter(Boolean);
}

export function extractMatchingFontFaces(cssText, sheetBaseUrl, usedFamilies = []) {
  if (!cssText || typeof cssText !== 'string') return [];
  const wanted = new Set(usedFamilies.map((f) => String(f).trim().toLowerCase()).filter(Boolean));
  const blocks = [];
  const regex = /@font-face\s*\{[^}]*\}/gi;
  let match;
  while ((match = regex.exec(cssText)) !== null) {
    const rawBlock = match[0];
    if (wanted.size > 0) {
      const famMatch = rawBlock.match(/font-family\s*:\s*([^;]+)/i);
      if (famMatch) {
        const blockFamilies = parseFontFamilyList(famMatch[1]).map((f) => f.toLowerCase());
        const matched = blockFamilies.some((bf) => wanted.has(bf));
        if (!matched) continue;
      }
    }
    blocks.push(rewriteFontUrls(rawBlock, sheetBaseUrl));
  }
  return blocks;
}

export function extractGoogleFontImports(cssText, sheetBaseUrl) {
  if (!cssText || typeof cssText !== 'string') return [];
  const links = [];
  const regex = /@import\s+(?:url\(\s*)?['"]([^'"]+)['"]\s*\)?[^;]*;/gi;
  let match;
  while ((match = regex.exec(cssText)) !== null) {
    const abs = resolveFontUrl(match[1], sheetBaseUrl);
    if (/fonts\.googleapis\.com|use\.typekit\.net|fonts\.bunny\.net|api\.fontshare\.com|fonts\.cdnfonts\.com/i.test(abs)) {
      links.push(`<link rel="stylesheet" href="${abs}">`);
    }
  }
  return links;
}
