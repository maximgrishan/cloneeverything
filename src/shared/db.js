const DB_NAME = 'CloneEverythingDB';
const DB_VERSION = 1;
const STORE_CLONES = 'clones';

const STORAGE_LAST_CLONE = 'ce_last_clone';
const STORAGE_SETTINGS = 'ce_settings';

export const DEFAULT_SETTINGS = {
  autoSave: false,
  defaultTab: 'combined',
  defaultViewport: 'fit',
  defaultBackdrop: 'auto',
};

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_CLONES)) {
        const store = db.createObjectStore(STORE_CLONES, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
        store.createIndex('sourceDomain', 'sourceDomain', { unique: false });
        store.createIndex('favorite', 'favorite', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
  });
}

function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ce_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeCloneRecord(input, existing = null) {
  const now = Date.now();
  const base = existing ? { ...existing } : {};
  const tags = Array.isArray(input.tags)
    ? input.tags.map((t) => String(t).trim()).filter(Boolean)
    : Array.isArray(base.tags)
      ? base.tags
      : [];

  return {
    id: input.id || base.id || generateId(),
    name: String(input.name || base.name || 'Секция').trim().slice(0, 120),
    sourceUrl: String(input.sourceUrl || base.sourceUrl || ''),
    sourceDomain: String(input.sourceDomain || base.sourceDomain || 'local'),
    faviconUrl: String(input.faviconUrl || base.faviconUrl || ''),
    dimensions: input.dimensions || base.dimensions || { width: 0, height: 0 },
    canvasBg: input.canvasBg || base.canvasBg || '#ffffff',
    fontLinksHtml: input.fontLinksHtml ?? base.fontLinksHtml ?? '',
    html: input.html ?? base.html ?? '',
    css: input.css ?? base.css ?? '',
    combinedHtml: input.combinedHtml ?? base.combinedHtml ?? '',
    inlineHtml: input.inlineHtml ?? base.inlineHtml ?? '',
    rawOuterHtml: input.rawOuterHtml ?? base.rawOuterHtml ?? '',
    stats: input.stats || base.stats || { nodes: 0, rules: 0 },
    tags,
    favorite: typeof input.favorite === 'boolean' ? input.favorite : Boolean(base.favorite),
    createdAt: base.createdAt || input.createdAt || now,
    updatedAt: now,
  };
}

export async function saveClone(cloneData) {
  const db = await openDb();
  let existing = null;
  if (cloneData.id) {
    existing = await getClone(cloneData.id).catch(() => null);
  }
  const record = normalizeCloneRecord(cloneData, existing);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CLONES, 'readwrite');
    tx.objectStore(STORE_CLONES).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error || new Error('Failed to save clone'));
  });
}

export async function getClone(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CLONES, 'readonly');
    const req = tx.objectStore(STORE_CLONES).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error('Failed to get clone'));
  });
}

export async function listClones() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CLONES, 'readonly');
    const req = tx.objectStore(STORE_CLONES).getAll();
    req.onsuccess = () => {
      const items = Array.isArray(req.result) ? req.result : [];
      items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      resolve(items);
    };
    req.onerror = () => reject(req.error || new Error('Failed to list clones'));
  });
}

export async function updateClone(id, patch) {
  const existing = await getClone(id);
  if (!existing) {
    throw new Error('Элемент не найден в библиотеке');
  }
  return saveClone({ ...existing, ...patch, id });
}

export async function deleteClone(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CLONES, 'readwrite');
    tx.objectStore(STORE_CLONES).delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error || new Error('Failed to delete clone'));
  });
}

export async function exportLibraryJson() {
  const items = await listClones();
  return JSON.stringify(
    {
      app: 'CloneEverything',
      version: 1,
      exportedAt: new Date().toISOString(),
      items,
    },
    null,
    2,
  );
}

export async function importLibraryJson(jsonString) {
  const parsed = JSON.parse(jsonString);
  const items = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.items) ? parsed.items : null;
  if (!items) {
    throw new Error('Неверный формат JSON-файла библиотеки');
  }
  const db = await openDb();
  const imported = [];
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CLONES, 'readwrite');
    const store = tx.objectStore(STORE_CLONES);
    for (const rawItem of items) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const record = normalizeCloneRecord(rawItem, null);
      store.put(record);
      imported.push(record);
    }
    tx.oncomplete = () => resolve(imported);
    tx.onerror = () => reject(tx.error || new Error('Import transaction failed'));
  });
  return imported;
}

export async function getLastClone() {
  if (typeof chrome === 'undefined' || !chrome.storage?.local) return null;
  const res = await chrome.storage.local.get(STORAGE_LAST_CLONE);
  return res[STORAGE_LAST_CLONE] || null;
}

export async function setLastClone(cloneData) {
  if (typeof chrome === 'undefined' || !chrome.storage?.local) return cloneData;
  await chrome.storage.local.set({ [STORAGE_LAST_CLONE]: cloneData });
  return cloneData;
}

export async function getSettings() {
  if (typeof chrome === 'undefined' || !chrome.storage?.local) return { ...DEFAULT_SETTINGS };
  const res = await chrome.storage.local.get(STORAGE_SETTINGS);
  return { ...DEFAULT_SETTINGS, ...(res[STORAGE_SETTINGS] || {}) };
}

export async function setSettings(patch) {
  const next = { ...(await getSettings()), ...patch };
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    await chrome.storage.local.set({ [STORAGE_SETTINGS]: next });
  }
  return next;
}
