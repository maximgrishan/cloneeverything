(function (rootScope) {
  'use strict';

  if (rootScope.CloneEverythingModal) return;

  const HOST_ID = '__ce_modal_host__';

  function buildPreviewSrcdoc(clone, backdropMode) {
    const bgMap = {
      auto: clone.canvasBg || '#ffffff',
      dark: '#1e1e1e',
      light: '#ffffff',
      grid: '#1e1e1e',
    };
    const bg = bgMap[backdropMode] || bgMap.auto;
    const gridCss =
      backdropMode === 'grid'
        ? 'background-image: linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.06) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.06) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.06) 75%); background-size: 16px 16px; background-position: 0 0, 0 8px, 8px -8px, -8px 0;'
        : '';

    return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
${clone.fontLinksHtml || ''}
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
  ${clone.css || ''}
</style>
</head>
<body>
<div class="ce-preview-mount">
${clone.html || ''}
</div>
</body>
</html>`;
  }

  function showToast(text, actionLabel, onAction) {
    let host = document.getElementById('__ce_toast_host__');
    if (host) host.remove();

    host = document.createElement('div');
    host.id = '__ce_toast_host__';
    host.setAttribute('data-ce-ignore', 'true');
    host.style.cssText = 'position:fixed;bottom:18px;right:18px;z-index:2147483647;';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        .toast {
          font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          background: #2c2c2c;
          color: rgba(255,255,255,0.92);
          border: 1px solid rgba(255,255,255,0.12);
          border-radius: 7px;
          padding: 8px 12px;
          font-size: 12px;
          display: flex;
          align-items: center;
          gap: 10px;
          box-shadow: 0 12px 32px rgba(0,0,0,0.5);
        }
        button {
          background: #0c8ce9;
          color: #ffffff;
          border: 0;
          border-radius: 5px;
          padding: 4px 9px;
          font-size: 11px;
          font-weight: 500;
          cursor: pointer;
        }
        button:hover { background: #1898f5; }
      </style>
      <div class="toast">
        <span>${text}</span>
        ${actionLabel ? `<button type="button" id="act">${actionLabel}</button>` : ''}
      </div>
    `;
    (document.body || document.documentElement).appendChild(host);
    if (actionLabel && onAction) {
      shadow.getElementById('act')?.addEventListener('click', () => {
        onAction();
        host.remove();
      });
    }
    setTimeout(() => host.remove(), 4200);
  }

  function closeModal() {
    const existing = document.getElementById(HOST_ID);
    if (existing) existing.remove();
  }

  function openModal(cloneRecord) {
    closeModal();

    const host = document.createElement('div');
    host.id = HOST_ID;
    host.setAttribute('data-ce-ignore', 'true');
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;';
    const shadow = host.attachShadow({ mode: 'open' });

    let activeTab = 'combined';
    let backdropMode = 'auto';
    let savedId = cloneRecord.id || null;
    let measuredHeight = Math.max(cloneRecord.dimensions?.height || 400, 80);

    function getCodeForTab(tab) {
      switch (tab) {
        case 'html':
          return cloneRecord.html || '';
        case 'css':
          return cloneRecord.css || '';
        case 'inline':
          return cloneRecord.inlineHtml || '';
        case 'raw':
          return cloneRecord.rawOuterHtml || '';
        case 'combined':
        default:
          return cloneRecord.combinedHtml || '';
      }
    }

    shadow.innerHTML = `
      <style>
        * { box-sizing: border-box; }
        .backdrop {
          position: fixed;
          inset: 0;
          background: rgba(14, 14, 14, 0.72);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          color: rgba(255,255,255,0.92);
        }
        .modal {
          width: min(1220px, 96vw);
          height: min(780px, 92vh);
          background: #1e1e1e;
          border: 1px solid rgba(255,255,255,0.12);
          border-radius: 10px;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          box-shadow: 0 24px 64px rgba(0, 0, 0, 0.65);
        }
        .header {
          height: 44px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 12px;
          background: #2c2c2c;
          border-bottom: 1px solid rgba(255,255,255,0.08);
          gap: 12px;
          flex-shrink: 0;
        }
        .title-group {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
        }
        .title {
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 340px;
        }
        .meta {
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 11px;
          color: rgba(255,255,255,0.6);
          background: #222222;
          padding: 2px 7px;
          border-radius: 4px;
          white-space: nowrap;
        }
        .header-actions {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }
        .btn {
          height: 26px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          background: #383838;
          color: rgba(255,255,255,0.92);
          border: 0;
          border-radius: 5px;
          padding: 0 9px;
          font-size: 11px;
          font-weight: 500;
          cursor: pointer;
        }
        .btn-icon { width: 26px; padding: 0; }
        .btn svg { display: block; flex-shrink: 0; }
        .btn:hover { background: #444444; }
        .btn-primary {
          background: #0c8ce9;
          color: #ffffff;
        }
        .btn-primary:hover { background: #1898f5; }
        .btn-saved {
          background: rgba(20, 174, 92, 0.18);
          color: #5ee69c;
        }
        .body {
          flex: 1;
          display: grid;
          grid-template-columns: 1.15fr 0.85fr;
          min-height: 0;
        }
        .pane {
          display: flex;
          flex-direction: column;
          min-height: 0;
          min-width: 0;
        }
        .pane-left {
          border-right: 1px solid rgba(255,255,255,0.08);
        }
        .toolbar {
          height: 34px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 10px;
          background: #2c2c2c;
          border-bottom: 1px solid rgba(255,255,255,0.08);
          gap: 8px;
          flex-shrink: 0;
        }
        .tabs {
          display: flex;
          gap: 2px;
        }
        .tab {
          height: 22px;
          background: transparent;
          color: rgba(255,255,255,0.6);
          border: 0;
          border-radius: 4px;
          padding: 0 8px;
          font-size: 11px;
          font-weight: 500;
          cursor: pointer;
        }
        .tab:hover { color: #ffffff; background: rgba(255,255,255,0.06); }
        .tab.active {
          color: #6bc4ff;
          background: rgba(12, 140, 233, 0.2);
        }
        .preview-stage {
          flex: 1;
          position: relative;
          overflow: auto;
          background-color: #1e1e1e;
          background-image: radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px);
          background-size: 16px 16px;
          display: grid;
          place-items: center;
          padding: 16px;
          min-height: 0;
        }
        .artboard {
          position: relative;
          overflow: hidden;
          border-radius: 3px;
          box-shadow: 0 0 0 1px rgba(255,255,255,0.14), 0 12px 32px rgba(0,0,0,0.45);
        }
        iframe {
          position: absolute;
          top: 0;
          left: 0;
          border: 0;
          display: block;
          transform-origin: 0 0;
        }
        .code-wrap {
          flex: 1;
          display: flex;
          flex-direction: column;
          min-height: 0;
          background: #1b1b1b;
        }
        textarea.code-box {
          flex: 1;
          width: 100%;
          border: 0;
          outline: none;
          resize: none;
          padding: 12px;
          background: #1b1b1b;
          color: #d4d4d8;
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 11.5px;
          line-height: 1.55;
          tab-size: 2;
        }
        @media (max-width: 860px) {
          .body { grid-template-columns: 1fr; grid-template-rows: 1fr 1fr; }
          .pane-left { border-right: 0; border-bottom: 1px solid rgba(255,255,255,0.08); }
        }
      </style>
      <div class="backdrop" id="backdrop">
        <div class="modal" role="dialog" aria-modal="true" aria-label="Предпросмотр склонированного элемента">
          <div class="header">
            <div class="title-group">
              <span class="title" id="modal-title"></span>
              <span class="meta" id="modal-meta"></span>
            </div>
            <div class="header-actions">
              <button class="btn" id="btn-repick" type="button">
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2.5l4.2 10.5 1.7-3.8 3.8-1.7L3 2.5z"/><path d="M9.5 9.5l3.5 3.5"/></svg>
                <span>Выбрать ещё</span>
              </button>
              <button class="btn" id="btn-save" type="button">
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 2.5h9a1 1 0 0 1 1 1v10.2l-5.5-3.2-5.5 3.2V3.5a1 1 0 0 1 1-1z"/></svg>
                <span id="btn-save-label">Сохранить</span>
              </button>
              <button class="btn" id="btn-studio" type="button">
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2.5h4v4"/><path d="M13.5 2.5L8 8"/><path d="M6.5 3.5H3.5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-3"/></svg>
                <span>Студия</span>
              </button>
              <button class="btn btn-primary" id="btn-copy" type="button">
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M3.5 10.5H3a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v.5"/></svg>
                <span id="btn-copy-label">Копировать</span>
              </button>
              <button class="btn btn-icon" id="btn-close" type="button" title="Закрыть (Esc)" aria-label="Закрыть">
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4l8 8"/><path d="M12 4l-8 8"/></svg>
              </button>
            </div>
          </div>
          <div class="body">
            <div class="pane pane-left">
              <div class="toolbar">
                <span style="font-size:11px;font-weight:500;color:rgba(255,255,255,0.6);" id="zoom-label">Вся секция · 100%</span>
                <div class="tabs" id="bg-tabs">
                  <button class="tab active" data-bg="auto" type="button">Фон</button>
                  <button class="tab" data-bg="dark" type="button">Тёмный</button>
                  <button class="tab" data-bg="light" type="button">Светлый</button>
                  <button class="tab" data-bg="grid" type="button">Сетка</button>
                </div>
              </div>
              <div class="preview-stage" id="stage">
                <div class="artboard" id="artboard">
                  <iframe id="preview-frame" sandbox="allow-same-origin"></iframe>
                </div>
              </div>
            </div>
            <div class="pane">
              <div class="toolbar">
                <div class="tabs" id="code-tabs">
                  <button class="tab active" data-tab="combined" type="button">HTML + CSS</button>
                  <button class="tab" data-tab="html" type="button">HTML</button>
                  <button class="tab" data-tab="css" type="button">CSS</button>
                  <button class="tab" data-tab="inline" type="button">Inline</button>
                  <button class="tab" data-tab="raw" type="button">Оригинал</button>
                </div>
                <span style="font-size:11px;color:rgba(255,255,255,0.4);" id="code-stats"></span>
              </div>
              <div class="code-wrap">
                <textarea class="code-box" id="code-box" spellcheck="false" readonly></textarea>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const titleEl = shadow.getElementById('modal-title');
    const metaEl = shadow.getElementById('modal-meta');
    const stageEl = shadow.getElementById('stage');
    const artboardEl = shadow.getElementById('artboard');
    const iframeEl = shadow.getElementById('preview-frame');
    const zoomLabel = shadow.getElementById('zoom-label');
    const codeBox = shadow.getElementById('code-box');
    const statsEl = shadow.getElementById('code-stats');
    const btnCopy = shadow.getElementById('btn-copy');
    const btnCopyLabel = shadow.getElementById('btn-copy-label');
    const btnSave = shadow.getElementById('btn-save');
    const btnSaveLabel = shadow.getElementById('btn-save-label');
    const btnStudio = shadow.getElementById('btn-studio');
    const btnRepick = shadow.getElementById('btn-repick');
    const btnClose = shadow.getElementById('btn-close');

    titleEl.textContent = cloneRecord.name || 'Склонированный элемент';
    const dims = cloneRecord.dimensions || {};
    metaEl.textContent = `${cloneRecord.sourceDomain || 'page'} · ${dims.width || 0}×${dims.height || 0}`;

    if (savedId) {
      btnSaveLabel.textContent = 'Сохранено';
      btnSave.classList.add('btn-saved');
    }

    function fitArtboard() {
      const contentW = Math.max(dims.width || 800, 120);
      const contentH = Math.max(measuredHeight || dims.height || 400, 80);
      const availW = Math.max(stageEl.clientWidth - 32, 200);
      const availH = Math.max(stageEl.clientHeight - 32, 160);
      const scale = Math.min(availW / contentW, availH / contentH, 1);

      artboardEl.style.width = `${Math.max(Math.round(contentW * scale), 60)}px`;
      artboardEl.style.height = `${Math.max(Math.round(contentH * scale), 40)}px`;
      iframeEl.style.width = `${contentW}px`;
      iframeEl.style.height = `${contentH}px`;
      iframeEl.style.transform = `scale(${scale})`;
      zoomLabel.textContent = `Вся секция · ${Math.round(scale * 100)}%`;
    }

    function renderPreview() {
      iframeEl.onload = () => {
        try {
          const doc = iframeEl.contentDocument;
          const mount = doc?.querySelector('.ce-preview-mount');
          const child = mount?.firstElementChild || doc?.body;
          const h = Math.max(
            child ? Math.ceil(child.getBoundingClientRect().height) : 0,
            Math.ceil(doc?.documentElement?.scrollHeight || 0),
          );
          if (h > 40) {
            measuredHeight = h;
            fitArtboard();
          }
        } catch {
          // ignore
        }
      };
      iframeEl.srcdoc = buildPreviewSrcdoc(cloneRecord, backdropMode);
      requestAnimationFrame(fitArtboard);
    }

    function renderCode() {
      const code = getCodeForTab(activeTab);
      codeBox.value = code;
      statsEl.textContent = `${code.length.toLocaleString('ru-RU')} симв.`;
    }

    renderPreview();
    renderCode();

    const ro = new ResizeObserver(fitArtboard);
    ro.observe(stageEl);

    shadow.getElementById('bg-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bg]');
      if (!btn) return;
      backdropMode = btn.dataset.bg;
      shadow.querySelectorAll('#bg-tabs .tab').forEach((t) => t.classList.toggle('active', t === btn));
      renderPreview();
    });

    shadow.getElementById('code-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tab]');
      if (!btn) return;
      activeTab = btn.dataset.tab;
      shadow.querySelectorAll('#code-tabs .tab').forEach((t) => t.classList.toggle('active', t === btn));
      renderCode();
    });

    btnCopy.addEventListener('click', async () => {
      const text = getCodeForTab(activeTab);
      try {
        await navigator.clipboard.writeText(text);
        btnCopyLabel.textContent = 'Скопировано';
        setTimeout(() => {
          btnCopyLabel.textContent = 'Копировать';
        }, 1600);
      } catch {
        codeBox.select();
        document.execCommand('copy');
        btnCopyLabel.textContent = 'Скопировано';
        setTimeout(() => {
          btnCopyLabel.textContent = 'Копировать';
        }, 1600);
      }
    });

    btnSave.addEventListener('click', () => {
      if (savedId) return;
      btnSave.disabled = true;
      btnSaveLabel.textContent = 'Сохранение…';
      chrome.runtime.sendMessage({ type: 'SAVE_CLONE', payload: cloneRecord }, (res) => {
        btnSave.disabled = false;
        if (res?.ok && res.record) {
          savedId = res.record.id;
          cloneRecord.id = savedId;
          btnSaveLabel.textContent = 'Сохранено';
          btnSave.classList.add('btn-saved');
        } else {
          btnSaveLabel.textContent = 'Ошибка';
        }
      });
    });

    btnStudio.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'OPEN_STUDIO', payload: { clone: cloneRecord } });
      ro.disconnect();
      closeModal();
    });

    btnRepick.addEventListener('click', () => {
      ro.disconnect();
      closeModal();
      if (rootScope.CloneEverythingPicker) {
        rootScope.CloneEverythingPicker.start();
      }
    });

    btnClose.addEventListener('click', () => {
      ro.disconnect();
      closeModal();
    });
    shadow.getElementById('backdrop').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        ro.disconnect();
        closeModal();
      }
    });

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        ro.disconnect();
        closeModal();
        window.removeEventListener('keydown', onKeyDown, true);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);

    (document.body || document.documentElement).appendChild(host);
  }

  rootScope.CloneEverythingModal = {
    openModal,
    closeModal,
    showToast,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
