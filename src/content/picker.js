(function (rootScope) {
  'use strict';

  if (rootScope.CloneEverythingPicker) return;

  const HOST_ID = '__ce_overlay_host__';

  let active = false;
  let hostEl = null;
  let shadow = null;
  let boxEl = null;
  let labelEl = null;
  let hudEl = null;
  let crumbsEl = null;
  let currentEl = null;
  let lastPointerEl = null;
  let rafId = null;

  function formatTagLabel(el) {
    if (!el || el.nodeType !== 1) return '';
    const tag = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : '';
    const cls =
      typeof el.className === 'string'
        ? el.className
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((c) => `.${c}`)
            .join('')
        : '';
    return `${tag}${id}${cls}`;
  }

  function isIgnoredNode(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.id === HOST_ID || el.id === '__ce_modal_host__' || el.id === '__ce_toast_host__') return true;
    if (el.closest && el.closest('[data-ce-ignore="true"]')) return true;
    if (el === document.documentElement || el === document.body) return false;
    return false;
  }

  function buildMount() {
    if (hostEl) hostEl.remove();
    hostEl = document.createElement('div');
    hostEl.id = HOST_ID;
    hostEl.setAttribute('data-ce-ignore', 'true');
    hostEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483646;';
    shadow = hostEl.attachShadow({ mode: 'open' });

    shadow.innerHTML = `
      <style>
        * { box-sizing: border-box; }
        .highlight-box {
          position: fixed;
          pointer-events: none;
          border: 1.5px solid #0c8ce9;
          background: rgba(12, 140, 233, 0.12);
          border-radius: 2px;
          transition: top 0.04s linear, left 0.04s linear, width 0.04s linear, height 0.04s linear;
          display: none;
        }
        .highlight-label {
          position: fixed;
          pointer-events: none;
          background: #0c8ce9;
          color: #ffffff;
          border-radius: 4px;
          padding: 2px 7px;
          font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          font-size: 11px;
          font-weight: 500;
          white-space: nowrap;
          box-shadow: 0 4px 12px rgba(0,0,0,0.35);
          display: none;
        }
        .hud {
          position: fixed;
          bottom: 16px;
          left: 50%;
          transform: translateX(-50%);
          pointer-events: auto;
          background: #2c2c2c;
          border: 1px solid rgba(255,255,255,0.12);
          border-radius: 8px;
          padding: 6px 10px;
          display: flex;
          align-items: center;
          gap: 10px;
          max-width: min(94vw, 960px);
          font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          color: rgba(255,255,255,0.92);
          box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
        }
        .badge {
          background: #0c8ce9;
          color: #ffffff;
          font-size: 11px;
          font-weight: 600;
          padding: 2px 7px;
          border-radius: 4px;
          white-space: nowrap;
        }
        .crumbs {
          display: flex;
          align-items: center;
          gap: 3px;
          overflow-x: auto;
          scrollbar-width: none;
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 11px;
        }
        .crumbs::-webkit-scrollbar { display: none; }
        .crumb {
          background: #383838;
          color: rgba(255,255,255,0.8);
          border: 0;
          border-radius: 4px;
          padding: 2px 6px;
          cursor: pointer;
          white-space: nowrap;
        }
        .crumb:hover { background: #444444; color: #fff; }
        .crumb.current {
          background: rgba(12, 140, 233, 0.25);
          color: #6bc4ff;
        }
        .sep { color: rgba(255,255,255,0.35); }
        .hint {
          font-size: 11px;
          color: rgba(255,255,255,0.55);
          white-space: nowrap;
        }
        .cancel-btn {
          background: #383838;
          color: rgba(255,255,255,0.9);
          border: 0;
          border-radius: 4px;
          padding: 4px 9px;
          font-size: 11px;
          font-weight: 500;
          cursor: pointer;
          white-space: nowrap;
        }
        .cancel-btn:hover { background: #444444; }
      </style>
      <div class="highlight-box" id="box"></div>
      <div class="highlight-label" id="label"></div>
      <div class="hud" id="hud">
        <span class="badge">CloneEverything</span>
        <div class="crumbs" id="crumbs"></div>
        <span class="hint">Клик — клонировать • ↑/↓ — родитель/потомок • Esc — выход</span>
        <button class="cancel-btn" id="cancel" type="button">Отмена</button>
      </div>
    `;

    boxEl = shadow.getElementById('box');
    labelEl = shadow.getElementById('label');
    hudEl = shadow.getElementById('hud');
    crumbsEl = shadow.getElementById('crumbs');

    shadow.getElementById('cancel').addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      stop();
    });

    (document.body || document.documentElement).appendChild(hostEl);
  }

  function renderBreadcrumbs(el) {
    if (!crumbsEl || !el) return;
    const chain = [];
    let curr = el;
    while (curr && curr.nodeType === 1 && curr !== document.documentElement) {
      chain.unshift(curr);
      curr = curr.parentElement;
    }
    const visible = chain.slice(-6);
    crumbsEl.innerHTML = '';
    visible.forEach((node, idx) => {
      if (idx > 0) {
        const sep = document.createElement('span');
        sep.className = 'sep';
        sep.textContent = '›';
        crumbsEl.appendChild(sep);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `crumb${node === el ? ' current' : ''}`;
      btn.textContent = formatTagLabel(node);
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        selectTarget(node);
      });
      crumbsEl.appendChild(btn);
    });
  }

  function updateHighlight() {
    rafId = null;
    if (!active || !currentEl || !boxEl || !labelEl) return;

    const rect = currentEl.getBoundingClientRect();
    if (rect.width <= 0 && rect.height <= 0) {
      boxEl.style.display = 'none';
      labelEl.style.display = 'none';
      return;
    }

    boxEl.style.display = 'block';
    boxEl.style.top = `${rect.top}px`;
    boxEl.style.left = `${rect.left}px`;
    boxEl.style.width = `${rect.width}px`;
    boxEl.style.height = `${rect.height}px`;

    labelEl.style.display = 'block';
    labelEl.textContent = `${formatTagLabel(currentEl)}  •  ${Math.round(rect.width)} × ${Math.round(rect.height)}`;
    const labelTop = rect.top >= 28 ? rect.top - 26 : Math.min(window.innerHeight - 28, rect.bottom + 4);
    const labelLeft = Math.max(8, Math.min(window.innerWidth - 240, rect.left));
    labelEl.style.top = `${labelTop}px`;
    labelEl.style.left = `${labelLeft}px`;
  }

  function selectTarget(el) {
    if (!el || isIgnoredNode(el)) return;
    currentEl = el;
    renderBreadcrumbs(el);
    if (!rafId) {
      rafId = requestAnimationFrame(updateHighlight);
    }
  }

  function onMouseMove(e) {
    if (!active) return;
    if (hostEl && (e.target === hostEl || hostEl.contains(e.target))) return;
    const rawTarget = document.elementFromPoint(e.clientX, e.clientY);
    if (!rawTarget || isIgnoredNode(rawTarget)) return;
    if (rawTarget !== lastPointerEl) {
      lastPointerEl = rawTarget;
      selectTarget(rawTarget);
    }
  }

  function onScrollOrResize() {
    if (!active) return;
    if (!rafId) {
      rafId = requestAnimationFrame(updateHighlight);
    }
  }

  function blockPointerEvent(e) {
    if (!active) return;
    if (hostEl && (e.target === hostEl || hostEl.contains(e.target))) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
  }

  function captureElement(el) {
    stop();
    if (!el) return;
    try {
      const extracted = rootScope.CloneEverythingExtractor.extractElement(el);
      chrome.runtime.sendMessage({ type: 'CLONE_CAPTURED', payload: extracted }, (res) => {
        const record = res?.record || extracted;
        if (res?.sidePanelOpen) {
          rootScope.CloneEverythingModal?.showToast(
            `Склонировано: ${record.name}`,
            'Открыть в Студии',
            () => {
              chrome.runtime.sendMessage({ type: 'OPEN_STUDIO', payload: { clone: record } });
            },
          );
        } else {
          rootScope.CloneEverythingModal?.openModal(record);
        }
      });
    } catch (err) {
      rootScope.CloneEverythingModal?.showToast(`Ошибка клонирования: ${err.message}`);
    }
  }

  function onClick(e) {
    if (!active) return;
    if (hostEl && (e.target === hostEl || hostEl.contains(e.target))) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    const target = currentEl || document.elementFromPoint(e.clientX, e.clientY);
    if (target && !isIgnoredNode(target)) {
      captureElement(target);
    }
  }

  function onKeyDown(e) {
    if (!active) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      stop();
      return;
    }
    if (e.key === 'ArrowUp' && currentEl && currentEl.parentElement && currentEl.parentElement !== document.documentElement) {
      e.preventDefault();
      e.stopPropagation();
      selectTarget(currentEl.parentElement);
      return;
    }
    if (e.key === 'ArrowDown' && currentEl && currentEl.firstElementChild) {
      e.preventDefault();
      e.stopPropagation();
      selectTarget(currentEl.firstElementChild);
      return;
    }
    if (e.key === 'Enter' && currentEl) {
      e.preventDefault();
      e.stopPropagation();
      captureElement(currentEl);
    }
  }

  function onWheel(e) {
    if (!active || !e.altKey || !currentEl) return;
    e.preventDefault();
    if (e.deltaY < 0 && currentEl.parentElement && currentEl.parentElement !== document.documentElement) {
      selectTarget(currentEl.parentElement);
    } else if (e.deltaY > 0 && currentEl.firstElementChild) {
      selectTarget(currentEl.firstElementChild);
    }
  }

  function start() {
    if (active) return;
    rootScope.CloneEverythingModal?.closeModal();
    active = true;
    currentEl = null;
    lastPointerEl = null;
    buildMount();

    window.addEventListener('mousemove', onMouseMove, true);
    window.addEventListener('pointerdown', blockPointerEvent, true);
    window.addEventListener('mousedown', blockPointerEvent, true);
    window.addEventListener('mouseup', blockPointerEvent, true);
    window.addEventListener('click', onClick, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('wheel', onWheel, { capture: true, passive: false });
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize, true);
  }

  function stop() {
    if (!active) return;
    active = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    window.removeEventListener('mousemove', onMouseMove, true);
    window.removeEventListener('pointerdown', blockPointerEvent, true);
    window.removeEventListener('mousedown', blockPointerEvent, true);
    window.removeEventListener('mouseup', blockPointerEvent, true);
    window.removeEventListener('click', onClick, true);
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('wheel', onWheel, true);
    window.removeEventListener('scroll', onScrollOrResize, true);
    window.removeEventListener('resize', onScrollOrResize, true);

    if (hostEl) {
      hostEl.remove();
      hostEl = null;
      shadow = null;
    }
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === 'PING_CE_PICKER') {
      sendResponse({ ok: true, active });
      return true;
    }
    if (msg?.type === 'START_CE_PICKER') {
      start();
      sendResponse({ ok: true });
      return true;
    }
    if (msg?.type === 'STOP_CE_PICKER') {
      stop();
      sendResponse({ ok: true });
      return true;
    }
    return false;
  });

  rootScope.CloneEverythingPicker = {
    start,
    stop,
    isActive: () => active,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
