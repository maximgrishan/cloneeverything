import {
  buildAiPromptSnippet,
  buildCombinedSnippet,
  buildPreviewSrcdoc,
  highlightCode,
} from './syntax.js';
import { icon } from './icons.js';

const surface = document.body.dataset.surface || 'sidepanel';
const rootEl = document.getElementById('app');

if (surface === 'sidepanel' && chrome.runtime?.connect) {
  chrome.runtime.connect({ name: 'ce-sidepanel' });
}

const state = {
  view: 'inspector', // 'inspector' | 'library'
  activeClone: null,
  library: [],
  settings: {
    autoSave: false,
    defaultTab: 'combined',
    defaultViewport: 'fit',
    defaultBackdrop: 'auto',
  },
  codeTab: 'combined', // 'combined' | 'html' | 'css' | 'inline' | 'raw' | 'ai'
  viewportMode: 'fit', // 'fit' | '100%' | '1280' | '768' | '375'
  backdropMode: 'auto', // 'auto' | 'dark' | 'light' | 'grid'
  measuredHeight: 0,
  currentScale: 1,
  editMode: false,
  searchQuery: '',
  libraryFilter: 'all', // 'all' | 'fav'
  errorBanner: '',
  toastText: '',
};

let toastTimer = null;
let resizeObserver = null;
let thumbResizeObserver = null;

function sendBg(type, payload) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type, payload }, (res) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      resolve(res || { ok: false });
    });
  });
}

function closeStudioTab() {
  if (chrome.tabs?.getCurrent && chrome.tabs?.remove) {
    chrome.tabs.getCurrent((tab) => {
      if (tab?.id) {
        chrome.tabs.remove(tab.id);
      } else {
        window.close();
      }
    });
  } else {
    window.close();
  }
}

function showToast(msg) {
  state.toastText = msg;
  renderToast();
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    state.toastText = '';
    renderToast();
  }, 2200);
}

function renderToast() {
  let el = document.getElementById('ce-ui-toast');
  if (!state.toastText) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'ce-ui-toast';
    el.className = 'toast-msg';
    document.body.appendChild(el);
  }
  el.textContent = state.toastText;
}

async function copyText(text, successMsg = 'Скопировано в буфер') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(successMsg);
  }
}

function downloadFile(filename, content, mimeType = 'text/html;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getActiveCode() {
  const clone = state.activeClone;
  if (!clone) return '';
  switch (state.codeTab) {
    case 'html':
      return clone.html || '';
    case 'css':
      return clone.css || '';
    case 'inline':
      return clone.inlineHtml || '';
    case 'raw':
      return clone.rawOuterHtml || '';
    case 'ai':
      return buildAiPromptSnippet(clone);
    case 'combined':
    default:
      return clone.combinedHtml || buildCombinedSnippet(clone);
  }
}

function applyCodeEdit(newValue) {
  const clone = state.activeClone;
  if (!clone) return;
  if (state.codeTab === 'html') {
    clone.html = newValue;
    clone.combinedHtml = buildCombinedSnippet(clone);
  } else if (state.codeTab === 'css') {
    clone.css = newValue;
    clone.combinedHtml = buildCombinedSnippet(clone);
  } else if (state.codeTab === 'inline') {
    clone.inlineHtml = newValue;
  } else if (state.codeTab === 'raw') {
    clone.rawOuterHtml = newValue;
  } else if (state.codeTab === 'combined') {
    clone.combinedHtml = newValue;
    const styleMatch = newValue.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
    if (styleMatch) {
      clone.css = styleMatch[1].trim();
      clone.html = newValue
        .replace(/<style[^>]*>[\s\S]*?<\/style>/i, '')
        .replace(/<link[^>]*>/gi, '')
        .trim();
    } else {
      clone.html = newValue;
    }
  }
  updatePreviewFrame();
}

function getTargetArtboardSize() {
  const clone = state.activeClone;
  const origW = Math.max(clone?.dimensions?.width || 800, 120);
  const origH = Math.max(state.measuredHeight || clone?.dimensions?.height || 400, 80);

  if (state.viewportMode === '1280') return { width: 1280, height: origH };
  if (state.viewportMode === '768') return { width: 768, height: origH };
  if (state.viewportMode === '375') return { width: 375, height: origH };
  return { width: origW, height: origH };
}

function applyPreviewScale() {
  const stage = document.getElementById('ce-preview-stage');
  const artboard = document.getElementById('ce-preview-artboard');
  const iframe = document.getElementById('ce-preview-iframe');
  const zoomBadge = document.getElementById('ce-zoom-badge');
  if (!stage || !artboard || !iframe || !state.activeClone) return;

  const availW = Math.max(stage.clientWidth - 32, 160);
  const availH = Math.max(stage.clientHeight - 32, 140);
  const { width: contentW, height: contentH } = getTargetArtboardSize();

  let scale = 1;
  if (state.viewportMode === 'fit') {
    scale = Math.min(availW / contentW, availH / contentH, 1);
  } else if (state.viewportMode === '100%') {
    scale = 1;
  } else {
    scale = Math.min(availW / contentW, 1);
  }

  state.currentScale = scale;
  const scaledW = Math.max(Math.round(contentW * scale), 60);
  const scaledH = Math.max(Math.round(contentH * scale), 40);

  artboard.style.width = `${scaledW}px`;
  artboard.style.height = `${scaledH}px`;

  iframe.style.width = `${contentW}px`;
  iframe.style.height = `${contentH}px`;
  iframe.style.transform = `scale(${scale})`;

  if (zoomBadge) {
    zoomBadge.textContent = `${Math.round(scale * 100)}%`;
  }
}

function measureIframeContentHeight(iframe) {
  try {
    const doc = iframe.contentDocument;
    if (!doc) return;
    const mount = doc.querySelector('.ce-preview-mount');
    const rootChild = mount?.firstElementChild || doc.body;
    const rectH = rootChild ? Math.ceil(rootChild.getBoundingClientRect().height) : 0;
    const scrollH = Math.ceil(doc.documentElement.scrollHeight || doc.body.scrollHeight || 0);
    const nextH = Math.max(rectH, scrollH);
    if (nextH > 40 && Math.abs(nextH - state.measuredHeight) > 4) {
      state.measuredHeight = nextH;
      applyPreviewScale();
    }
  } catch {
    // ignore
  }
}

function updatePreviewFrame() {
  const iframe = document.getElementById('ce-preview-iframe');
  if (!iframe || !state.activeClone) return;

  state.measuredHeight = state.activeClone.dimensions?.height || 400;

  const htmlOverride = state.codeTab === 'inline' ? state.activeClone.inlineHtml : state.activeClone.html;
  const cssOverride = state.codeTab === 'inline' ? '' : state.activeClone.css;

  iframe.onload = () => {
    measureIframeContentHeight(iframe);
    setTimeout(() => measureIframeContentHeight(iframe), 260);
  };

  iframe.srcdoc = buildPreviewSrcdoc(state.activeClone, {
    backdropMode: state.backdropMode,
    htmlOverride,
    cssOverride,
  });

  applyPreviewScale();
}

function attachPreviewResizeObserver() {
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
  const stage = document.getElementById('ce-preview-stage');
  if (!stage) return;

  resizeObserver = new ResizeObserver(() => {
    applyPreviewScale();
  });
  resizeObserver.observe(stage);
  applyPreviewScale();
}

function fitLibraryThumbnails() {
  const thumbs = document.querySelectorAll('.lib-thumb');
  for (const thumb of thumbs) {
    const artboard = thumb.querySelector('.lib-thumb-artboard');
    const iframe = thumb.querySelector('.lib-thumb-iframe');
    if (!artboard || !iframe) continue;

    const contentW = Math.max(Number(thumb.dataset.w) || 800, 120);
    const contentH = Math.max(Number(thumb.dataset.h) || 480, 80);
    const availW = Math.max(thumb.clientWidth - 16, 120);
    const availH = Math.max(thumb.clientHeight - 16, 80);
    const scale = Math.min(availW / contentW, availH / contentH, 1);

    artboard.style.width = `${Math.max(Math.round(contentW * scale), 40)}px`;
    artboard.style.height = `${Math.max(Math.round(contentH * scale), 30)}px`;
    iframe.style.width = `${contentW}px`;
    iframe.style.height = `${contentH}px`;
    iframe.style.transform = `scale(${scale})`;
  }
}

function hydrateLibraryThumbnails(items) {
  if (thumbResizeObserver) {
    thumbResizeObserver.disconnect();
    thumbResizeObserver = null;
  }
  const listEl = document.querySelector('.library-list');
  if (!listEl) return;

  const byId = new Map(items.map((item) => [item.id, item]));
  const thumbs = listEl.querySelectorAll('.lib-thumb');
  for (const thumb of thumbs) {
    const item = byId.get(thumb.dataset.id);
    const iframe = thumb.querySelector('.lib-thumb-iframe');
    if (item && iframe) {
      iframe.srcdoc = buildPreviewSrcdoc(item, { backdropMode: 'auto' });
    }
  }

  fitLibraryThumbnails();
  thumbResizeObserver = new ResizeObserver(() => fitLibraryThumbnails());
  thumbResizeObserver.observe(listEl);
}

function formatDate(ts) {
  if (!ts) return '';
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

async function handleStartPicker() {
  state.errorBanner = '';
  const res = await sendBg('START_PICKER');
  if (!res?.ok) {
    state.errorBanner = res?.error || 'Не удалось запустить инспектор на текущей вкладке.';
    render();
  } else {
    showToast('Наведите на элемент на странице и кликните');
  }
}

async function handleSaveActiveClone() {
  if (!state.activeClone) return;
  const res = await sendBg('SAVE_CLONE', state.activeClone);
  if (res?.ok && res.record) {
    state.activeClone = res.record;
    await refreshLibrary();
    showToast('Сохранено в библиотеку');
    render();
  } else {
    showToast(res?.error || 'Ошибка сохранения');
  }
}

async function refreshLibrary() {
  const res = await sendBg('LIST_CLONES');
  if (res?.ok && Array.isArray(res.items)) {
    state.library = res.items;
  }
}

function getFilteredLibrary() {
  const q = state.searchQuery.trim().toLowerCase();
  return state.library.filter((item) => {
    if (state.libraryFilter === 'fav' && !item.favorite) return false;
    if (!q) return true;
    const hay = [item.name, item.sourceDomain, ...(item.tags || [])].join(' ').toLowerCase();
    return hay.includes(q);
  });
}

function renderHeader() {
  const favCount = state.library.filter((i) => i.favorite).length;
  return `
    <header class="topbar">
      <div class="brand">
        <img class="brand-mark" src="assets/icons/favicon.svg" alt="CloneEverything">
        <span class="brand-title">CloneEverything</span>
      </div>
      <div class="topbar-actions">
        <button class="btn btn-primary" id="btn-pick" type="button">
          ${icon('pick', 13)}
          <span>Выбрать элемент</span>
        </button>
        ${
          surface === 'sidepanel'
            ? `<button class="btn btn-ghost" id="btn-open-studio" type="button" title="Открыть полноэкранную Студию">
                ${icon('studio', 13)}
                <span>Студия</span>
              </button>`
            : `<button class="btn btn-ghost" id="btn-close-studio" type="button" title="Закрыть Студию (Esc)">
                ${icon('close', 13)}
                <span>Закрыть</span>
              </button>`
        }
      </div>
    </header>
    <div class="nav-strip">
      <div class="seg-tabs">
        <button class="seg-tab ${state.view === 'inspector' ? 'active' : ''}" data-view="inspector" type="button">
          ${icon('inspector', 13)}
          <span>Инспектор</span>
        </button>
        <button class="seg-tab ${state.view === 'library' ? 'active' : ''}" data-view="library" type="button">
          ${icon('library', 13)}
          <span>Библиотека</span>
          <span class="count-pill">${state.library.length}${favCount ? ` / ${favCount}` : ''}</span>
        </button>
      </div>
      <label class="autosave-toggle" title="Автоматически сохранять каждый новый клон">
        <input type="checkbox" id="chk-autosave" ${state.settings.autoSave ? 'checked' : ''}>
        <span>Автосохранение</span>
      </label>
    </div>
    ${
      state.errorBanner
        ? `<div class="banner">
            <span>${state.errorBanner}</span>
            <button class="btn btn-ghost btn-icon" id="btn-dismiss-err" type="button" aria-label="Скрыть">
              ${icon('close', 13)}
            </button>
          </div>`
        : ''
    }
  `;
}

function renderEmptyInspector() {
  return `
    <div class="empty-state">
      <div class="empty-card">
        <div class="empty-title">Выберите элемент на странице</div>
        <p class="empty-desc">
          Нажмите <strong>«Выбрать элемент»</strong> и кликните по любой секции на сайте — здесь сразу появится полное превью и чистый код.
        </p>
        <button class="btn btn-primary" id="btn-empty-pick" type="button">
          ${icon('pick', 13)}
          <span>Выбрать элемент</span>
        </button>
        <p class="empty-desc">
          Шорткат: <span class="kbd">Alt</span> + <span class="kbd">Shift</span> + <span class="kbd">C</span>
        </p>
      </div>
    </div>
  `;
}

function renderInspector() {
  const clone = state.activeClone;
  if (!clone) return renderEmptyInspector();

  const isSaved = Boolean(clone.id && state.library.some((item) => item.id === clone.id));
  const dims = clone.dimensions || {};
  const code = getActiveCode();

  return `
    <div class="inspector-meta">
      <div class="meta-left">
        <input class="name-input" id="input-clone-name" type="text" value="${escapeAttr(clone.name || '')}" placeholder="Название секции">
        <input class="tags-input" id="input-clone-tags" type="text" value="${escapeAttr((clone.tags || []).join(', '))}" placeholder="теги">
        <span class="meta-pill">${dims.width || 0} × ${dims.height || 0}</span>
      </div>
      <div class="meta-actions">
        ${
          isSaved
            ? `<button class="btn btn-ghost btn-icon star-btn ${clone.favorite ? 'fav' : ''}" id="btn-fav-active" type="button" title="В избранное">
                ${icon(clone.favorite ? 'starFilled' : 'star', 14)}
              </button>`
            : ''
        }
        <button class="btn ${isSaved ? 'btn-saved' : ''}" id="btn-save-clone" type="button">
          ${icon(isSaved ? 'check' : 'save', 13)}
          <span>${isSaved ? 'Сохранено' : 'Сохранить'}</span>
        </button>
      </div>
    </div>

    <div class="inspector-split">
      <section class="pane preview-pane">
        <div class="pane-toolbar">
          <div class="mini-tabs" id="viewport-tabs">
            <button class="mini-tab ${state.viewportMode === 'fit' ? 'active' : ''}" data-vp="fit" type="button">Вся секция</button>
            <button class="mini-tab ${state.viewportMode === '100%' ? 'active' : ''}" data-vp="100%" type="button">100%</button>
            <button class="mini-tab ${state.viewportMode === '1280' ? 'active' : ''}" data-vp="1280" type="button">1280</button>
            <button class="mini-tab ${state.viewportMode === '768' ? 'active' : ''}" data-vp="768" type="button">768</button>
            <button class="mini-tab ${state.viewportMode === '375' ? 'active' : ''}" data-vp="375" type="button">375</button>
            <span class="zoom-indicator" id="ce-zoom-badge">100%</span>
          </div>
          <div class="mini-tabs" id="backdrop-tabs">
            <button class="mini-tab ${state.backdropMode === 'auto' ? 'active' : ''}" data-bg="auto" type="button">Фон</button>
            <button class="mini-tab ${state.backdropMode === 'dark' ? 'active' : ''}" data-bg="dark" type="button">Тёмный</button>
            <button class="mini-tab ${state.backdropMode === 'light' ? 'active' : ''}" data-bg="light" type="button">Светлый</button>
            <button class="mini-tab ${state.backdropMode === 'grid' ? 'active' : ''}" data-bg="grid" type="button">Сетка</button>
          </div>
        </div>
        <div class="preview-stage" id="ce-preview-stage">
          <div class="preview-artboard" id="ce-preview-artboard">
            <iframe class="preview-iframe" id="ce-preview-iframe" sandbox="allow-same-origin"></iframe>
          </div>
        </div>
      </section>

      <section class="pane code-pane">
        <div class="pane-toolbar">
          <div class="mini-tabs" id="code-tabs">
            <button class="mini-tab ${state.codeTab === 'combined' ? 'active' : ''}" data-tab="combined" type="button">HTML + CSS</button>
            <button class="mini-tab ${state.codeTab === 'html' ? 'active' : ''}" data-tab="html" type="button">HTML</button>
            <button class="mini-tab ${state.codeTab === 'css' ? 'active' : ''}" data-tab="css" type="button">CSS</button>
            <button class="mini-tab ${state.codeTab === 'inline' ? 'active' : ''}" data-tab="inline" type="button">Inline</button>
            <button class="mini-tab ${state.codeTab === 'raw' ? 'active' : ''}" data-tab="raw" type="button">Оригинал</button>
            <button class="mini-tab ${state.codeTab === 'ai' ? 'active' : ''}" data-tab="ai" type="button">AI</button>
          </div>
          <button class="mini-tab ${state.editMode ? 'active' : ''}" id="btn-toggle-edit" type="button" style="display:inline-flex;align-items:center;gap:4px;">
            ${icon(state.editMode ? 'check' : 'edit', 12)}
            <span>${state.editMode ? 'Готово' : 'Править'}</span>
          </button>
        </div>

        <div class="code-container">
          ${
            state.editMode && state.codeTab !== 'ai'
              ? `<textarea class="code-editor" id="ce-code-editor" spellcheck="false"></textarea>`
              : `<pre class="code-pre"><code id="ce-code-view">${highlightCode(code, state.codeTab)}</code></pre>`
          }
        </div>

        <div class="code-footer">
          <span class="code-stats">${code.length.toLocaleString('ru-RU')} симв. · ${clone.stats?.nodes || 0} узл. · ${clone.stats?.rules || 0} CSS</span>
          <div style="display:flex;gap:5px;">
            <button class="btn" id="btn-download-html" type="button" title="Скачать готовый HTML-файл">
              ${icon('download', 13)}
              <span>.html</span>
            </button>
            <button class="btn btn-primary" id="btn-copy-code" type="button">
              ${icon('copy', 13)}
              <span>Копировать</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderLibrary() {
  const items = getFilteredLibrary();
  return `
    <div class="library-view">
      <div class="library-toolbar">
        <div class="search-wrap">
          <span class="search-icon">${icon('search', 13)}</span>
          <input class="search-input" id="input-lib-search" type="search" value="${escapeAttr(state.searchQuery)}" placeholder="Поиск по названию, сайту, тегам…">
        </div>
        <div class="seg-tabs" id="lib-filter-tabs">
          <button class="seg-tab ${state.libraryFilter === 'all' ? 'active' : ''}" data-filter="all" type="button">Все</button>
          <button class="seg-tab ${state.libraryFilter === 'fav' ? 'active' : ''}" data-filter="fav" type="button" title="Избранное">
            ${icon(state.libraryFilter === 'fav' ? 'starFilled' : 'star', 12)}
          </button>
        </div>
        <div style="display:flex;gap:5px;">
          <button class="btn" id="btn-export-lib" type="button" ${state.library.length === 0 ? 'disabled' : ''} title="Экспорт JSON">
            ${icon('download', 13)}
            <span>Экспорт</span>
          </button>
          <button class="btn" id="btn-import-lib" type="button" title="Импорт JSON">
            ${icon('upload', 13)}
            <span>Импорт</span>
          </button>
          <input type="file" id="file-import-lib" accept="application/json,.json" hidden>
        </div>
      </div>

      ${
        items.length === 0
          ? `<div class="empty-state">
              <div class="empty-card">
                <div class="empty-title">${state.library.length === 0 ? 'Библиотека пуста' : 'Ничего не найдено'}</div>
                <p class="empty-desc">
                  ${
                    state.library.length === 0
                      ? 'Склонируйте элемент и нажмите «Сохранить», чтобы хранить его здесь.'
                      : 'Попробуйте другой запрос или сбросьте фильтр.'
                  }
                </p>
              </div>
            </div>`
          : `<div class="library-list">
              ${items
                .map((item) => {
                  const dims = item.dimensions || {};
                  const tagsHtml = (item.tags || [])
                    .map((t) => `<span class="lib-tag">#${escapeHtmlText(t)}</span>`)
                    .join('');
                  return `
                    <article class="lib-card" data-id="${escapeAttr(item.id)}">
                      <div class="lib-thumb" data-action="open" data-id="${escapeAttr(item.id)}" data-w="${dims.width || 800}" data-h="${dims.height || 480}" title="Открыть в инспекторе">
                        <div class="lib-thumb-artboard">
                          <iframe class="lib-thumb-iframe" sandbox="allow-same-origin" loading="lazy" tabindex="-1"></iframe>
                        </div>
                      </div>
                      <div class="lib-card-body">
                        <div class="lib-card-head">
                          <div class="lib-card-title">${escapeHtmlText(item.name || 'Без названия')}</div>
                          <button class="btn btn-ghost btn-icon star-btn ${item.favorite ? 'fav' : ''}" data-action="fav" type="button" title="Избранное">
                            ${icon(item.favorite ? 'starFilled' : 'star', 13)}
                          </button>
                        </div>
                        <div class="lib-card-meta">
                          ${item.faviconUrl ? `<img class="lib-favicon" src="${escapeAttr(item.faviconUrl)}" alt="">` : icon('globe', 12)}
                          <span>${escapeHtmlText(item.sourceDomain || 'local')}</span>
                          <span>·</span>
                          <span>${dims.width || 0}×${dims.height || 0}</span>
                          <span>·</span>
                          <span>${formatDate(item.createdAt)}</span>
                        </div>
                        ${tagsHtml ? `<div class="lib-tags">${tagsHtml}</div>` : ''}
                        <div class="lib-card-actions">
                          <div style="display:flex;gap:5px;">
                            <button class="btn btn-primary" data-action="open" type="button">
                              ${icon('open', 12)}
                              <span>Открыть</span>
                            </button>
                            <button class="btn" data-action="copy" type="button">
                              ${icon('copy', 12)}
                              <span>Копировать</span>
                            </button>
                          </div>
                          <button class="btn btn-ghost btn-danger btn-icon" data-action="delete" type="button" title="Удалить">
                            ${icon('trash', 13)}
                          </button>
                        </div>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>`
      }
    </div>
  `;
}

function escapeAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(str) {
  return escapeAttr(str);
}

function bindEvents() {
  document.getElementById('btn-pick')?.addEventListener('click', handleStartPicker);
  document.getElementById('btn-empty-pick')?.addEventListener('click', handleStartPicker);

  document.getElementById('btn-open-studio')?.addEventListener('click', () => {
    sendBg('OPEN_STUDIO', { clone: state.activeClone });
  });

  document.getElementById('btn-close-studio')?.addEventListener('click', closeStudioTab);

  document.getElementById('btn-dismiss-err')?.addEventListener('click', () => {
    state.errorBanner = '';
    render();
  });

  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.view = btn.dataset.view;
      render();
    });
  });

  document.getElementById('chk-autosave')?.addEventListener('change', async (e) => {
    const res = await sendBg('SET_SETTINGS', { autoSave: e.target.checked });
    if (res?.ok && res.settings) {
      state.settings = res.settings;
    }
  });

  if (state.view === 'inspector' && state.activeClone) {
    const nameInput = document.getElementById('input-clone-name');
    nameInput?.addEventListener('change', async () => {
      state.activeClone.name = nameInput.value.trim() || 'Секция';
      if (state.activeClone.id) {
        const res = await sendBg('UPDATE_CLONE', {
          id: state.activeClone.id,
          patch: { name: state.activeClone.name },
        });
        if (res?.ok && res.record) state.activeClone = res.record;
        await refreshLibrary();
      } else {
        await sendBg('SET_ACTIVE_CLONE', state.activeClone);
      }
    });

    const tagsInput = document.getElementById('input-clone-tags');
    tagsInput?.addEventListener('change', async () => {
      const tags = tagsInput.value
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      state.activeClone.tags = tags;
      if (state.activeClone.id) {
        const res = await sendBg('UPDATE_CLONE', {
          id: state.activeClone.id,
          patch: { tags },
        });
        if (res?.ok && res.record) state.activeClone = res.record;
        await refreshLibrary();
      } else {
        await sendBg('SET_ACTIVE_CLONE', state.activeClone);
      }
    });

    document.getElementById('btn-save-clone')?.addEventListener('click', handleSaveActiveClone);

    document.getElementById('btn-fav-active')?.addEventListener('click', async () => {
      if (!state.activeClone?.id) return;
      const res = await sendBg('UPDATE_CLONE', {
        id: state.activeClone.id,
        patch: { favorite: !state.activeClone.favorite },
      });
      if (res?.ok && res.record) {
        state.activeClone = res.record;
        await refreshLibrary();
        render();
      }
    });

    document.getElementById('viewport-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-vp]');
      if (!btn) return;
      state.viewportMode = btn.dataset.vp;
      render();
    });

    document.getElementById('backdrop-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bg]');
      if (!btn) return;
      state.backdropMode = btn.dataset.bg;
      render();
    });

    document.getElementById('code-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tab]');
      if (!btn) return;
      state.codeTab = btn.dataset.tab;
      if (state.codeTab === 'ai') state.editMode = false;
      render();
    });

    document.getElementById('btn-toggle-edit')?.addEventListener('click', () => {
      if (state.codeTab === 'ai') return;
      state.editMode = !state.editMode;
      render();
    });

    const editor = document.getElementById('ce-code-editor');
    if (editor) {
      editor.value = getActiveCode();
      editor.addEventListener('input', () => {
        applyCodeEdit(editor.value);
      });
    }

    document.getElementById('btn-copy-code')?.addEventListener('click', () => {
      copyText(getActiveCode());
    });

    document.getElementById('btn-download-html')?.addEventListener('click', () => {
      const docHtml = `<!doctype html>\n<html lang="ru">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0">\n<title>${escapeHtmlText(state.activeClone.name || 'Clone')}</title>\n${state.activeClone.fontLinksHtml || ''}\n<style>\n*, *::before, *::after { box-sizing: border-box; }\nbody { margin: 0; padding: 24px; background: ${state.activeClone.canvasBg || '#ffffff'}; }\n${state.activeClone.css || ''}\n</style>\n</head>\n<body>\n${state.activeClone.html || ''}\n</body>\n</html>`;
      const slug =
        (state.activeClone.name || 'clone')
          .toLowerCase()
          .replace(/[^a-zа-яё0-9]+/gi, '-')
          .replace(/^-|-$/g, '') || 'clone';
      downloadFile(`${slug}.html`, docHtml);
      showToast('Файл .html скачан');
    });

    updatePreviewFrame();
    attachPreviewResizeObserver();
  }

  if (state.view === 'library') {
    const items = getFilteredLibrary();
    hydrateLibraryThumbnails(items);

    const searchInput = document.getElementById('input-lib-search');
    searchInput?.addEventListener('input', () => {
      const pos = searchInput.selectionStart;
      state.searchQuery = searchInput.value;
      render();
      const next = document.getElementById('input-lib-search');
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    });

    document.getElementById('lib-filter-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-filter]');
      if (!btn) return;
      state.libraryFilter = btn.dataset.filter;
      render();
    });

    document.getElementById('btn-export-lib')?.addEventListener('click', async () => {
      const res = await sendBg('EXPORT_LIBRARY');
      if (res?.ok && res.json) {
        downloadFile(`cloneeverything-library-${Date.now()}.json`, res.json, 'application/json;charset=utf-8');
        showToast('Библиотека экспортирована');
      }
    });

    const fileInput = document.getElementById('file-import-lib');
    document.getElementById('btn-import-lib')?.addEventListener('click', () => {
      fileInput?.click();
    });
    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const text = await file.text();
      const res = await sendBg('IMPORT_LIBRARY', { json: text });
      if (res?.ok) {
        await refreshLibrary();
        showToast(`Импортировано: ${res.importedCount}`);
        render();
      } else {
        showToast(res?.error || 'Ошибка импорта JSON');
      }
    });

    document.querySelectorAll('.lib-card').forEach((card) => {
      const id = card.dataset.id;
      const item = state.library.find((i) => i.id === id);
      if (!item) return;

      card.addEventListener('click', async (e) => {
        const actionEl = e.target.closest('[data-action]');
        if (!actionEl) return;
        const action = actionEl.dataset.action;

        if (action === 'open') {
          state.activeClone = { ...item };
          state.view = 'inspector';
          state.editMode = false;
          await sendBg('SET_ACTIVE_CLONE', state.activeClone);
          render();
        } else if (action === 'copy') {
          const snippet = item.combinedHtml || buildCombinedSnippet(item);
          copyText(snippet, 'HTML + CSS скопирован');
        } else if (action === 'fav') {
          const res = await sendBg('UPDATE_CLONE', {
            id: item.id,
            patch: { favorite: !item.favorite },
          });
          if (res?.ok) {
            await refreshLibrary();
            if (state.activeClone?.id === item.id) {
              state.activeClone = res.record;
            }
            render();
          }
        } else if (action === 'delete') {
          const res = await sendBg('DELETE_CLONE', { id: item.id });
          if (res?.ok) {
            if (state.activeClone?.id === item.id) {
              delete state.activeClone.id;
            }
            await refreshLibrary();
            showToast('Удалено из библиотеки');
            render();
          }
        }
      });
    });
  }
}

function render() {
  rootEl.innerHTML = `
    ${renderHeader()}
    <main class="main-area">
      ${state.view === 'inspector' ? renderInspector() : renderLibrary()}
    </main>
  `;
  bindEvents();
  renderToast();
}

async function init() {
  const res = await sendBg('GET_STATE');
  if (res?.ok) {
    state.activeClone = res.lastClone || null;
    state.library = Array.isArray(res.items) ? res.items : [];
    state.settings = { ...state.settings, ...(res.settings || {}) };
    state.codeTab = state.settings.defaultTab || 'combined';
    state.viewportMode = state.settings.defaultViewport || 'fit';
    state.backdropMode = state.settings.defaultBackdrop || 'auto';
  }
  render();
}

if (surface === 'studio') {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      closeStudioTab();
    }
  });
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type !== 'STATE_UPDATED') return;
  if (msg.reason === 'clone-captured' && msg.payload?.record) {
    state.activeClone = msg.payload.record;
    state.view = 'inspector';
    state.editMode = false;
    refreshLibrary().then(() => render());
  } else if (msg.reason === 'library-changed') {
    refreshLibrary().then(() => render());
  } else if (msg.reason === 'active-clone-changed' && msg.payload?.record) {
    state.activeClone = msg.payload.record;
    state.view = 'inspector';
    render();
  } else if (msg.reason === 'settings-changed' && msg.payload?.settings) {
    state.settings = msg.payload.settings;
    render();
  }
});

init();
