import {
  deleteClone,
  exportLibraryJson,
  getClone,
  getLastClone,
  getSettings,
  importLibraryJson,
  listClones,
  normalizeCloneRecord,
  saveClone,
  setLastClone,
  setSettings,
  updateClone,
} from '../shared/db.js';
import {
  extractGoogleFontImports,
  extractMatchingFontFaces,
} from '../shared/fonts.js';

const stylesheetTextCache = new Map();

async function fetchStylesheetText(url) {
  if (stylesheetTextCache.has(url)) {
    return stylesheetTextCache.get(url);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return '';
    const text = await res.text();
    if (stylesheetTextCache.size > 40) {
      stylesheetTextCache.clear();
    }
    stylesheetTextCache.set(url, text);
    return text;
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

async function enrichCloneWithCrossOriginFonts(payload) {
  const sheets = Array.isArray(payload?.crossOriginStylesheets) ? payload.crossOriginStylesheets : [];
  if (sheets.length === 0) return payload;

  const usedFamilies = Array.isArray(payload.usedFontFamilies) ? payload.usedFontFamilies : [];
  const fetchedTexts = await Promise.all(sheets.slice(0, 8).map(async (href) => ({ href, text: await fetchStylesheetText(href) })));

  const extraFontFaces = [];
  const extraLinks = [];
  for (const { href, text } of fetchedTexts) {
    if (!text) continue;
    extraFontFaces.push(...extractMatchingFontFaces(text, href, usedFamilies));
    extraLinks.push(...extractGoogleFontImports(text, href));
  }

  const uniqueFaces = Array.from(new Set(extraFontFaces));
  const existingLinks = (payload.fontLinksHtml || '').split('\n').map((s) => s.trim()).filter(Boolean);
  const mergedLinks = Array.from(new Set([...existingLinks, ...extraLinks])).join('\n');

  let nextCss = payload.css || '';
  if (uniqueFaces.length > 0) {
    const faceBlock = `/* Шрифты из внешних таблиц стилей (@font-face) */\n${uniqueFaces.join('\n\n')}`;
    nextCss = nextCss ? `${faceBlock}\n\n${nextCss}` : faceBlock;
  }

  const parts = [];
  if (mergedLinks) parts.push(mergedLinks);
  if (nextCss.trim()) parts.push(`<style>\n${nextCss.trim()}\n</style>`);
  if (payload.html && payload.html.trim()) parts.push(payload.html.trim());

  return {
    ...payload,
    fontLinksHtml: mergedLinks,
    css: nextCss,
    combinedHtml: parts.join('\n\n'),
  };
}

const CONTEXT_MENU_ID = 'ce-clone-element';
const CONTENT_SCRIPTS = [
  'src/cloner/extractor.js',
  'src/content/modal.js',
  'src/content/picker.js',
];

const openSidePanels = new Set();

function setupSidePanelBehavior() {
  if (chrome.sidePanel?.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  }
}

function setupContextMenu() {
  if (!chrome.contextMenus) return;
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: 'Клонировать элемент (CloneEverything)',
      contexts: ['all'],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  setupSidePanelBehavior();
  setupContextMenu();
});

chrome.runtime.onStartup.addListener(() => {
  setupSidePanelBehavior();
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'ce-sidepanel') {
    openSidePanels.add(port);
    port.onDisconnect.addListener(() => {
      openSidePanels.delete(port);
    });
  }
});

function broadcastStateUpdate(reason, payload = {}) {
  chrome.runtime
    .sendMessage({
      type: 'STATE_UPDATED',
      reason,
      payload,
    })
    .catch(() => {});
}

function isRestrictedUrl(url = '') {
  return (
    !url ||
    url.startsWith('chrome://') ||
    url.startsWith('chrome-extension://') ||
    url.startsWith('edge://') ||
    url.startsWith('about:') ||
    url.startsWith('https://chrome.google.com/webstore') ||
    url.startsWith('https://chromewebstore.google.com')
  );
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab || null;
}

async function ensureInjectedAndStartPicker(tab) {
  if (!tab?.id) {
    return { ok: false, error: 'Не найдена активная вкладка.' };
  }
  if (isRestrictedUrl(tab.url)) {
    return {
      ok: false,
      error: 'Браузер запрещает доступ к служебным страницам (chrome://, Web Store). Откройте обычный сайт.',
    };
  }

  let alreadyLoaded = false;
  try {
    const pingRes = await chrome.tabs.sendMessage(tab.id, { type: 'PING_CE_PICKER' });
    if (pingRes?.ok) alreadyLoaded = true;
  } catch {
    alreadyLoaded = false;
  }

  if (!alreadyLoaded) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: CONTENT_SCRIPTS,
      });
    } catch (err) {
      return {
        ok: false,
        error: `Не удалось подключиться к странице: ${err?.message || 'ограничение доступа'}`,
      };
    }
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'START_CE_PICKER' });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: `Не удалось запустить инспектор: ${err?.message || 'ошибка вкладки'}`,
    };
  }
}

if (chrome.contextMenus) {
  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId === CONTEXT_MENU_ID && tab) {
      await ensureInjectedAndStartPicker(tab);
    }
  });
}

if (chrome.commands) {
  chrome.commands.onCommand.addListener(async (command) => {
    if (command === 'start-picker') {
      const tab = await getActiveTab();
      if (tab) {
        await ensureInjectedAndStartPicker(tab);
      }
    }
  });
}

async function openStudioTab(clone = null) {
  if (clone) {
    await setLastClone(clone);
  }
  const studioUrl = chrome.runtime.getURL('studio.html');
  const existingTabs = await chrome.tabs.query({ url: studioUrl });
  if (existingTabs.length > 0 && existingTabs[0].id) {
    await chrome.tabs.update(existingTabs[0].id, { active: true });
    if (existingTabs[0].windowId) {
      await chrome.windows.update(existingTabs[0].windowId, { focused: true });
    }
    broadcastStateUpdate('studio-opened', { clone });
    return existingTabs[0];
  }
  return chrome.tabs.create({ url: studioUrl });
}

async function handleMessage(msg) {
  switch (msg?.type) {
    case 'START_PICKER': {
      const tab = msg.tabId ? await chrome.tabs.get(msg.tabId).catch(() => null) : await getActiveTab();
      return ensureInjectedAndStartPicker(tab);
    }

    case 'CLONE_CAPTURED': {
      const settings = await getSettings();
      const enrichedPayload = await enrichCloneWithCrossOriginFonts(msg.payload || {});
      let record = normalizeCloneRecord(enrichedPayload);
      if (settings.autoSave) {
        record = await saveClone(record);
      }
      await setLastClone(record);
      broadcastStateUpdate('clone-captured', { record });
      return {
        ok: true,
        record,
        sidePanelOpen: openSidePanels.size > 0,
      };
    }

    case 'SAVE_CLONE': {
      const record = await saveClone(msg.payload || {});
      const last = await getLastClone();
      if (last && (!last.id || last.id === record.id || last.combinedHtml === record.combinedHtml)) {
        await setLastClone(record);
      }
      broadcastStateUpdate('library-changed', { record });
      return { ok: true, record };
    }

    case 'UPDATE_CLONE': {
      const { id, patch } = msg.payload || {};
      const record = await updateClone(id, patch || {});
      const last = await getLastClone();
      if (last && last.id === record.id) {
        await setLastClone(record);
      }
      broadcastStateUpdate('library-changed', { record });
      return { ok: true, record };
    }

    case 'DELETE_CLONE': {
      const id = msg.payload?.id;
      await deleteClone(id);
      const last = await getLastClone();
      if (last && last.id === id) {
        const detached = { ...last };
        delete detached.id;
        await setLastClone(detached);
      }
      broadcastStateUpdate('library-changed', { deletedId: id });
      return { ok: true };
    }

    case 'LIST_CLONES': {
      const items = await listClones();
      return { ok: true, items };
    }

    case 'GET_CLONE': {
      const record = await getClone(msg.payload?.id);
      return { ok: true, record };
    }

    case 'GET_STATE': {
      const [lastClone, items, settings] = await Promise.all([
        getLastClone(),
        listClones(),
        getSettings(),
      ]);
      return { ok: true, lastClone, items, settings };
    }

    case 'SET_ACTIVE_CLONE': {
      const record = msg.payload || null;
      await setLastClone(record);
      broadcastStateUpdate('active-clone-changed', { record });
      return { ok: true, record };
    }

    case 'EXPORT_LIBRARY': {
      const json = await exportLibraryJson();
      return { ok: true, json };
    }

    case 'IMPORT_LIBRARY': {
      const imported = await importLibraryJson(msg.payload?.json || '');
      broadcastStateUpdate('library-changed', { importedCount: imported.length });
      return { ok: true, importedCount: imported.length };
    }

    case 'GET_SETTINGS': {
      const settings = await getSettings();
      return { ok: true, settings };
    }

    case 'SET_SETTINGS': {
      const settings = await setSettings(msg.payload || {});
      broadcastStateUpdate('settings-changed', { settings });
      return { ok: true, settings };
    }

    case 'OPEN_STUDIO': {
      await openStudioTab(msg.payload?.clone || null);
      return { ok: true };
    }

    default:
      return { ok: false, error: 'Неизвестная команда' };
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  handleMessage(msg)
    .then((res) => sendResponse(res))
    .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
  return true;
});
