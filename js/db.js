/**
 * BELAJARKU 5.0.0 — Unified Data & Persistence Layer
 * Combines IndexedDB (primary data + photos) and localStorage (lightweight UI prefs).
 * Auto-detects existing DB versions safely without VersionError or destructive resets,
 * with automatic fallback storage if IndexedDB is blocked by browser privacy settings.
 */

const DB_NAME = 'BelajarkuDB';

export const STORES = {
  PROFILE: 'profile',
  SUBJECTS: 'subjects',
  STUDY_LOGS: 'studyLogs',
  PHOTOS: 'photos',
  MISTAKES: 'mistakes',
  MISTAKE_CAUSES: 'mistakeCauses',
  TRYOUTS_UTBK: 'tryoutsUtbk',
  TRYOUTS_INTEN: 'tryoutsInten',
  ACHIEVEMENTS_UNLOCKED: 'achievementsUnlocked',
  CUSTOM_ACHIEVEMENTS: 'customAchievements',
  REMINDER_SETTINGS: 'reminderSettings',
  META: 'meta'
};

export const PREF_KEYS = {
  THEME: 'belajarku_theme',
  SIDEBAR_COLLAPSED: 'belajarku_sidebar_collapsed',
  LAST_PAGE: 'belajarku_last_page'
};

export const DEFAULT_SUBJECTS = [
  { id: 'sub-pu', name: 'Penalaran Umum (PU)', icon: '🧠', isActive: true, isDefault: true },
  { id: 'sub-ppu', name: 'Pengetahuan & Pemahaman Umum (PPU)', icon: '📚', isActive: true, isDefault: true },
  { id: 'sub-pbm', name: 'Pemahaman Bacaan & Menulis (PBM)', icon: '✍️', isActive: true, isDefault: true },
  { id: 'sub-pk', name: 'Pengetahuan Kuantitatif (PK)', icon: '🔢', isActive: true, isDefault: true },
  { id: 'sub-lbi', name: 'Literasi Bahasa Indonesia', icon: '🇮🇩', isActive: true, isDefault: true },
  { id: 'sub-lbe', name: 'Literasi Bahasa Inggris', icon: '🇬🇧', isActive: true, isDefault: true },
  { id: 'sub-pm', name: 'Penalaran Matematika (PM)', icon: '📐', isActive: true, isDefault: true },
  { id: 'sub-mat', name: 'Matematika', icon: '➕', isActive: true, isDefault: true },
  { id: 'sub-fis', name: 'Fisika', icon: '⚡', isActive: true, isDefault: true },
  { id: 'sub-kim', name: 'Kimia', icon: '🧪', isActive: true, isDefault: true },
  { id: 'sub-bio', name: 'Biologi', icon: '🧬', isActive: true, isDefault: true }
];

export const DEFAULT_MISTAKE_CAUSES = [
  { id: 'cause-konsep', name: 'Kurang memahami konsep' },
  { id: 'cause-soal', name: 'Salah memahami soal' },
  { id: 'cause-hitung', name: 'Kesalahan perhitungan' },
  { id: 'cause-teliti', name: 'Kurang teliti' },
  { id: 'cause-rumus', name: 'Salah menggunakan rumus' },
  { id: 'cause-waktu', name: 'Kehabisan waktu' },
  { id: 'cause-tebak', name: 'Menebak jawaban' },
  { id: 'cause-lainnya', name: 'Lainnya' }
];

export const DEFAULT_PROFILE = {
  id: 'main',
  name: '',
  university: '',
  major: '',
  targetScore: 0,
  utbkDate: '',
  motivation: '',
  univLogo: '',
  updatedAt: null
};

export const DEFAULT_REMINDER_SETTINGS = {
  id: 'main',
  enabled: false,
  times: ['19:30'],
  days: [0, 1, 2, 3, 4, 5, 6],
  smartMode: true,
  soundVibrate: true,
  updatedAt: null
};

const STORE_KEY_PATHS = {
  [STORES.PROFILE]: { keyPath: 'id', indexes: [] },
  [STORES.SUBJECTS]: { keyPath: 'id', indexes: [] },
  [STORES.STUDY_LOGS]: {
    keyPath: 'id',
    indexes: [
      { idxName: 'date', path: 'date' },
      { idxName: 'subjectId', path: 'subjectId' }
    ]
  },
  [STORES.PHOTOS]: { keyPath: 'id', indexes: [] },
  [STORES.MISTAKES]: {
    keyPath: 'id',
    indexes: [
      { idxName: 'date', path: 'date' },
      { idxName: 'subjectId', path: 'subjectId' }
    ]
  },
  [STORES.MISTAKE_CAUSES]: { keyPath: 'id', indexes: [] },
  [STORES.TRYOUTS_UTBK]: { keyPath: 'id', indexes: [{ idxName: 'date', path: 'date' }] },
  [STORES.TRYOUTS_INTEN]: { keyPath: 'id', indexes: [{ idxName: 'date', path: 'date' }] },
  [STORES.ACHIEVEMENTS_UNLOCKED]: { keyPath: 'id', indexes: [] },
  [STORES.CUSTOM_ACHIEVEMENTS]: { keyPath: 'id', indexes: [] },
  [STORES.REMINDER_SETTINGS]: { keyPath: 'id', indexes: [] },
  [STORES.META]: { keyPath: 'key', indexes: [] }
};

let dbInstance = null;
let initPromise = null;
let useFallbackStorage = false;
const fallbackMem = new Map();
const FALLBACK_LS_KEY = 'belajarku_fallback_storage_v5';

const changeListeners = new Set();

export function subscribeDataChange(callback) {
  changeListeners.add(callback);
  return () => changeListeners.delete(callback);
}

export function emitDataChange(scope = 'all') {
  for (const cb of changeListeners) {
    try {
      cb(scope);
    } catch (err) {
      console.error('Data listener error:', err);
    }
  }
}

export function generateId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getLocalDateString(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/* ==========================================================================
   localStorage Helpers (Lightweight UI Preferences)
   ========================================================================== */
export const prefs = {
  getTheme() {
    try {
      return localStorage.getItem(PREF_KEYS.THEME) || 'light';
    } catch {
      return 'light';
    }
  },
  setTheme(theme) {
    try {
      localStorage.setItem(PREF_KEYS.THEME, theme);
    } catch {}
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0f172a' : '#4f46e5');
    }
  },
  isSidebarCollapsed() {
    try {
      return localStorage.getItem(PREF_KEYS.SIDEBAR_COLLAPSED) === 'true';
    } catch {
      return false;
    }
  },
  setSidebarCollapsed(collapsed) {
    try {
      localStorage.setItem(PREF_KEYS.SIDEBAR_COLLAPSED, String(Boolean(collapsed)));
    } catch {}
  },
  getLastPage() {
    try {
      return localStorage.getItem(PREF_KEYS.LAST_PAGE) || 'beranda';
    } catch {
      return 'beranda';
    }
  },
  setLastPage(page) {
    try {
      localStorage.setItem(PREF_KEYS.LAST_PAGE, page);
    } catch {}
  }
};

/* ==========================================================================
   Fallback Memory + localStorage Driver (if IndexedDB is blocked)
   ========================================================================== */
function loadFallbackFromLocalStorage() {
  try {
    const raw = localStorage.getItem(FALLBACK_LS_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      for (const [storeName, arr] of Object.entries(parsed)) {
        const keyPath = STORE_KEY_PATHS[storeName]?.keyPath || 'id';
        const map = new Map();
        if (Array.isArray(arr)) {
          arr.forEach((item) => {
            if (item && item[keyPath] !== undefined) {
              map.set(item[keyPath], item);
            }
          });
        }
        fallbackMem.set(storeName, map);
      }
    }
  } catch {}
}

function persistFallbackToLocalStorage() {
  try {
    const out = {};
    for (const storeName of Object.values(STORES)) {
      if (storeName === STORES.PHOTOS) continue; // avoid blowing localStorage quota
      const map = fallbackMem.get(storeName);
      out[storeName] = map ? [...map.values()] : [];
    }
    localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(out));
  } catch {}
}

function getFallbackMap(storeName) {
  if (!fallbackMem.has(storeName)) {
    fallbackMem.set(storeName, new Map());
  }
  return fallbackMem.get(storeName);
}

/* ==========================================================================
   IndexedDB Safe Connection & Non-Destructive Schema Upgrade
   ========================================================================== */
function applySchemaUpgrade(db, tx) {
  for (const [storeName, cfg] of Object.entries(STORE_KEY_PATHS)) {
    let store;
    if (!db.objectStoreNames.contains(storeName)) {
      store = db.createObjectStore(storeName, { keyPath: cfg.keyPath });
    } else {
      store = tx.objectStore(storeName);
    }
    for (const { idxName, path, options } of cfg.indexes) {
      if (!store.indexNames.contains(idxName)) {
        store.createIndex(idxName, path, options || { unique: false });
      }
    }
  }
}

function openIndexedDb(version = undefined) {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB tidak tersedia pada browser ini.'));
      return;
    }

    const request =
      version !== undefined ? indexedDB.open(DB_NAME, version) : indexedDB.open(DB_NAME);

    request.onupgradeneeded = (event) => {
      applySchemaUpgrade(event.target.result, event.target.transaction);
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Gagal membuka IndexedDB.'));
    request.onblocked = () => reject(new Error('Akses IndexedDB tertahan oleh tab lain.'));
  });
}

function hasAllRequiredStores(db) {
  return Object.values(STORES).every((name) => db.objectStoreNames.contains(name));
}

export async function initDB() {
  if (dbInstance || useFallbackStorage) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      // Open without forcing version 1 so existing higher-version DBs never throw VersionError
      let db = await openIndexedDb();

      if (!hasAllRequiredStores(db)) {
        const nextVersion = Math.max(1, (db.version || 1) + 1);
        db.close();
        db = await openIndexedDb(nextVersion);
      }

      db.onversionchange = () => {
        db.close();
        dbInstance = null;
      };

      dbInstance = db;
      useFallbackStorage = false;
      await seedInitialDefaultsIfNeeded();
      return dbInstance;
    } catch (err) {
      console.warn('IndexedDB unavailable, switching to fallback storage:', err);
      dbInstance = null;
      useFallbackStorage = true;
      loadFallbackFromLocalStorage();
      await seedInitialDefaultsIfNeeded();
      return null;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

async function withStore(storeName, mode, operation) {
  await initDB();

  if (useFallbackStorage) {
    const map = getFallbackMap(storeName);
    const keyPath = STORE_KEY_PATHS[storeName]?.keyPath || 'id';
    const fakeStore = {
      getAll: () => [...map.values()],
      get: (id) => map.get(id),
      put: (item) => {
        map.set(item[keyPath], item);
        persistFallbackToLocalStorage();
        return item;
      },
      delete: (id) => {
        map.delete(id);
        persistFallbackToLocalStorage();
      },
      clear: () => {
        map.clear();
        persistFallbackToLocalStorage();
      }
    };
    return operation(fakeStore);
  }

  return new Promise((resolve, reject) => {
    const tx = dbInstance.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let result;

    try {
      const req = operation(store);
      if (req && typeof req === 'object' && 'onsuccess' in req) {
        req.onsuccess = () => {
          result = req.result;
        };
        req.onerror = () => reject(req.error);
      }
    } catch (err) {
      reject(err);
      return;
    }

    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error || new Error(`Transaksi gagal pada ${storeName}`));
    tx.onabort = () => reject(tx.error || new Error(`Transaksi dibatalkan pada ${storeName}`));
  });
}

export async function getAll(storeName) {
  return (await withStore(storeName, 'readonly', (s) => s.getAll())) || [];
}

export async function getById(storeName, id) {
  return withStore(storeName, 'readonly', (s) => s.get(id));
}

export async function putItem(storeName, item) {
  await withStore(storeName, 'readwrite', (s) => s.put(item));
  return item;
}

export async function deleteById(storeName, id) {
  await withStore(storeName, 'readwrite', (s) => s.delete(id));
}

async function seedInitialDefaultsIfNeeded() {
  const seeded = await getById(STORES.META, 'seeded_v1');
  if (seeded && seeded.value === true) return;

  const now = new Date().toISOString();

  const existingProfile = await getById(STORES.PROFILE, 'main');
  if (!existingProfile) {
    await putItem(STORES.PROFILE, { ...DEFAULT_PROFILE, updatedAt: now });
  }

  const existingReminder = await getById(STORES.REMINDER_SETTINGS, 'main');
  if (!existingReminder) {
    await putItem(STORES.REMINDER_SETTINGS, { ...DEFAULT_REMINDER_SETTINGS, updatedAt: now });
  }

  const existingSubjects = await getAll(STORES.SUBJECTS);
  if (existingSubjects.length === 0) {
    for (const sub of DEFAULT_SUBJECTS) {
      await putItem(STORES.SUBJECTS, { ...sub, createdAt: now, updatedAt: now });
    }
  }

  const existingCauses = await getAll(STORES.MISTAKE_CAUSES);
  if (existingCauses.length === 0) {
    for (const c of DEFAULT_MISTAKE_CAUSES) {
      await putItem(STORES.MISTAKE_CAUSES, { ...c, createdAt: now });
    }
  }

  await putItem(STORES.META, { key: 'seeded_v1', value: true, updatedAt: now });
}

/* ==========================================================================
   Domain CRUD Operations
   ========================================================================== */

export async function getProfile() {
  const p = await getById(STORES.PROFILE, 'main');
  return p ? { ...DEFAULT_PROFILE, ...p } : { ...DEFAULT_PROFILE };
}

export async function saveProfile(data) {
  const now = new Date().toISOString();
  const current = await getProfile();
  const updated = {
    ...current,
    ...data,
    id: 'main',
    targetScore: Math.max(0, Number(data.targetScore) || 0),
    updatedAt: now
  };
  await putItem(STORES.PROFILE, updated);
  emitDataChange('profile');
  return updated;
}

export async function getSubjects(includeInactive = false) {
  const list = await getAll(STORES.SUBJECTS);
  const filtered = includeInactive ? list : list.filter((s) => s.isActive !== false);
  return filtered.sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

export async function saveSubject(subjectData) {
  const now = new Date().toISOString();
  const existing = subjectData.id ? await getById(STORES.SUBJECTS, subjectData.id) : null;
  const item = {
    id: existing ? existing.id : generateId('sub'),
    name: String(subjectData.name || '').trim(),
    icon: String(subjectData.icon || '📘').trim() || '📘',
    isActive: subjectData.isActive !== undefined ? Boolean(subjectData.isActive) : true,
    isDefault: existing ? Boolean(existing.isDefault) : false,
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now
  };
  await putItem(STORES.SUBJECTS, item);
  emitDataChange('subjects');
  return item;
}

export async function deleteSubjectSafe(subjectId) {
  const [logs, mistakes, subject] = await Promise.all([
    getAll(STORES.STUDY_LOGS),
    getAll(STORES.MISTAKES),
    getById(STORES.SUBJECTS, subjectId)
  ]);
  if (!subject) return;

  const isReferenced =
    logs.some((l) => l.subjectId === subjectId) ||
    mistakes.some((m) => m.subjectId === subjectId);

  if (isReferenced) {
    await putItem(STORES.SUBJECTS, {
      ...subject,
      isActive: false,
      updatedAt: new Date().toISOString()
    });
  } else {
    await deleteById(STORES.SUBJECTS, subjectId);
  }
  emitDataChange('subjects');
}

export async function savePhotoRecord({ dataUrl, mimeType, name, size }) {
  const item = {
    id: generateId('photo'),
    dataUrl,
    mimeType: mimeType || 'image/webp',
    name: name || 'foto.webp',
    size: Number(size) || (dataUrl ? dataUrl.length : 0),
    createdAt: new Date().toISOString()
  };
  await putItem(STORES.PHOTOS, item);
  return item;
}

export async function getPhotoById(id) {
  if (!id) return null;
  return getById(STORES.PHOTOS, id);
}

export async function getPhotosMap(ids = []) {
  const uniqueIds = [...new Set(ids.filter(Boolean))];
  const entries = await Promise.all(
    uniqueIds.map(async (id) => [id, await getById(STORES.PHOTOS, id)])
  );
  return Object.fromEntries(entries.filter(([, val]) => Boolean(val)));
}

async function cleanupUnusedPhotos(candidateIds = []) {
  if (!candidateIds.length) return;
  const allLogs = await getAll(STORES.STUDY_LOGS);
  const usedIds = new Set();
  for (const log of allLogs) {
    if (log.coverPhotoId) usedIds.add(log.coverPhotoId);
    (log.studyPhotoIds || []).forEach((id) => usedIds.add(id));
    (log.notePhotoIds || []).forEach((id) => usedIds.add(id));
  }
  for (const id of candidateIds) {
    if (id && !usedIds.has(id)) {
      await deleteById(STORES.PHOTOS, id);
    }
  }
}

export async function getStudyLogs() {
  const logs = await getAll(STORES.STUDY_LOGS);
  return logs.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

export async function saveStudyLog(logInput) {
  const now = new Date().toISOString();
  const existing = logInput.id ? await getById(STORES.STUDY_LOGS, logInput.id) : null;
  const subject = logInput.subjectId ? await getById(STORES.SUBJECTS, logInput.subjectId) : null;

  const coverPhotoId =
    logInput.coverPhotoId !== undefined
      ? logInput.coverPhotoId
      : existing
      ? existing.coverPhotoId || null
      : null;

  const studyPhotoIds =
    logInput.studyPhotoIds !== undefined
      ? [...logInput.studyPhotoIds]
      : existing
      ? [...(existing.studyPhotoIds || [])]
      : [];

  const notePhotoIds =
    logInput.notePhotoIds !== undefined
      ? [...logInput.notePhotoIds]
      : existing
      ? [...(existing.notePhotoIds || [])]
      : [];

  const oldPhotoIds = existing
    ? [existing.coverPhotoId, ...(existing.studyPhotoIds || []), ...(existing.notePhotoIds || [])].filter(Boolean)
    : [];

  const record = {
    id: existing ? existing.id : generateId('log'),
    date: logInput.date,
    duration: Math.max(0, Number(logInput.duration) || 0),
    location: String(logInput.location || '').trim(),
    subjectId: logInput.subjectId || '',
    subjectNameSnapshot:
      subject?.name || logInput.subjectNameSnapshot || existing?.subjectNameSnapshot || 'Umum',
    subjectIconSnapshot:
      subject?.icon || logInput.subjectIconSnapshot || existing?.subjectIconSnapshot || '📘',
    questionCount: Math.max(0, parseInt(logInput.questionCount, 10) || 0),
    bookTitle: String(logInput.bookTitle || '').trim(),
    chapterPages: String(logInput.chapterPages || '').trim(),
    notes: String(logInput.notes || '').trim(),
    coverPhotoId,
    studyPhotoIds,
    notePhotoIds,
    source: logInput.source || existing?.source || 'daily',
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now
  };

  await putItem(STORES.STUDY_LOGS, record);

  const newPhotoSet = new Set([coverPhotoId, ...studyPhotoIds, ...notePhotoIds].filter(Boolean));
  const removedPhotos = oldPhotoIds.filter((id) => !newPhotoSet.has(id));
  await cleanupUnusedPhotos(removedPhotos);

  emitDataChange('studyLogs');
  return record;
}

export async function deleteStudyLog(id) {
  const existing = await getById(STORES.STUDY_LOGS, id);
  if (!existing) return;
  const candidatePhotos = [
    existing.coverPhotoId,
    ...(existing.studyPhotoIds || []),
    ...(existing.notePhotoIds || [])
  ].filter(Boolean);

  await deleteById(STORES.STUDY_LOGS, id);
  await cleanupUnusedPhotos(candidatePhotos);
  emitDataChange('studyLogs');
}

export async function getMistakeCauses() {
  return getAll(STORES.MISTAKE_CAUSES);
}

export async function saveMistakeCause(name) {
  const clean = String(name || '').trim();
  if (!clean) return null;
  const all = await getMistakeCauses();
  const dup = all.find((c) => c.name.toLowerCase() === clean.toLowerCase());
  if (dup) return dup;
  const item = { id: generateId('cause'), name: clean, createdAt: new Date().toISOString() };
  await putItem(STORES.MISTAKE_CAUSES, item);
  emitDataChange('mistakeCauses');
  return item;
}

export async function deleteMistakeCause(id) {
  await deleteById(STORES.MISTAKE_CAUSES, id);
  emitDataChange('mistakeCauses');
}

export async function getMistakes() {
  const items = await getAll(STORES.MISTAKES);
  return items.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function saveMistake(input) {
  const now = new Date().toISOString();
  const existing = input.id ? await getById(STORES.MISTAKES, input.id) : null;
  const subject = input.subjectId ? await getById(STORES.SUBJECTS, input.subjectId) : null;

  const item = {
    id: existing ? existing.id : generateId('err'),
    subjectId: input.subjectId || '',
    subjectNameSnapshot:
      subject?.name || input.subjectNameSnapshot || existing?.subjectNameSnapshot || 'Umum',
    subjectIconSnapshot:
      subject?.icon || input.subjectIconSnapshot || existing?.subjectIconSnapshot || '📘',
    topic: String(input.topic || '').trim(),
    summary: String(input.summary || '').trim(),
    solution: String(input.solution || '').trim(),
    cause: String(input.cause || 'Lainnya').trim(),
    date: input.date || existing?.date || getLocalDateString(),
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now
  };
  await putItem(STORES.MISTAKES, item);
  emitDataChange('mistakes');
  return item;
}

export async function deleteMistake(id) {
  await deleteById(STORES.MISTAKES, id);
  emitDataChange('mistakes');
}

export async function getTryoutsUtbk() {
  const list = await getAll(STORES.TRYOUTS_UTBK);
  return list.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function saveTryoutUtbk(input) {
  const now = new Date().toISOString();
  const existing = input.id ? await getById(STORES.TRYOUTS_UTBK, input.id) : null;
  const keys = ['pu', 'ppu', 'pbm', 'pk', 'lbi', 'lbe', 'pm'];
  const cleanScores = {};
  let sum = 0;
  let validCount = 0;

  for (const k of keys) {
    const raw = input.scores?.[k];
    if (raw === '' || raw === null || raw === undefined) {
      cleanScores[k] = null;
    } else {
      const val = Number(raw);
      if (!Number.isNaN(val) && val >= 0) {
        cleanScores[k] = val;
        sum += val;
        validCount++;
      } else {
        cleanScores[k] = null;
      }
    }
  }

  const average = validCount > 0 ? Number((sum / validCount).toFixed(2)) : 0;

  const item = {
    id: existing ? existing.id : generateId('utbk'),
    name: String(input.name || '').trim(),
    date: input.date,
    scores: cleanScores,
    average,
    notes: String(input.notes || '').trim(),
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now
  };
  await putItem(STORES.TRYOUTS_UTBK, item);
  emitDataChange('tryoutsUtbk');
  return item;
}

export async function deleteTryoutUtbk(id) {
  await deleteById(STORES.TRYOUTS_UTBK, id);
  emitDataChange('tryoutsUtbk');
}

export async function getTryoutsInten() {
  const list = await getAll(STORES.TRYOUTS_INTEN);
  return list.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function saveTryoutInten(input) {
  const now = new Date().toISOString();
  const existing = input.id ? await getById(STORES.TRYOUTS_INTEN, input.id) : null;
  const keys = ['pu', 'pk', 'indo', 'ing', 'mat', 'fis', 'kim', 'bio'];
  const cleanScores = {};
  let total = 0;
  let filledCount = 0;

  for (const k of keys) {
    const raw = input.scores?.[k];
    if (raw === '' || raw === null || raw === undefined) {
      cleanScores[k] = null;
    } else {
      const val = Math.min(10, Math.max(0, Number(raw)));
      if (!Number.isNaN(val)) {
        cleanScores[k] = Number(val.toFixed(2));
        total += cleanScores[k];
        filledCount++;
      } else {
        cleanScores[k] = null;
      }
    }
  }

  const item = {
    id: existing ? existing.id : generateId('inten'),
    name: String(input.name || '').trim(),
    date: input.date,
    scores: cleanScores,
    total: Number(total.toFixed(2)),
    filledCount,
    notes: String(input.notes || '').trim(),
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now
  };
  await putItem(STORES.TRYOUTS_INTEN, item);
  emitDataChange('tryoutsInten');
  return item;
}

export async function deleteTryoutInten(id) {
  await deleteById(STORES.TRYOUTS_INTEN, id);
  emitDataChange('tryoutsInten');
}

export async function getUnlockedAchievements() {
  return getAll(STORES.ACHIEVEMENTS_UNLOCKED);
}

export async function markAchievementUnlocked(id) {
  const existing = await getById(STORES.ACHIEVEMENTS_UNLOCKED, id);
  if (existing) return existing;
  const record = { id, unlockedAt: new Date().toISOString() };
  await putItem(STORES.ACHIEVEMENTS_UNLOCKED, record);
  return record;
}

export async function getCustomAchievements() {
  return getAll(STORES.CUSTOM_ACHIEVEMENTS);
}

export async function saveCustomAchievement(input) {
  const now = new Date().toISOString();
  const existing = input.id ? await getById(STORES.CUSTOM_ACHIEVEMENTS, input.id) : null;
  const item = {
    id: existing ? existing.id : generateId('cach'),
    name: String(input.name || '').trim(),
    description: String(input.description || '').trim(),
    targetValue: Math.max(1, Number(input.targetValue) || 1),
    icon: String(input.icon || '🏅').trim() || '🏅',
    type: input.type || 'sessions',
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now
  };
  await putItem(STORES.CUSTOM_ACHIEVEMENTS, item);
  emitDataChange('achievements');
  return item;
}

export async function deleteCustomAchievement(id) {
  await deleteById(STORES.CUSTOM_ACHIEVEMENTS, id);
  await deleteById(STORES.ACHIEVEMENTS_UNLOCKED, `custom:${id}`);
  emitDataChange('achievements');
}

export async function getReminderSettings() {
  const res = await getById(STORES.REMINDER_SETTINGS, 'main');
  return res ? { ...DEFAULT_REMINDER_SETTINGS, ...res } : { ...DEFAULT_REMINDER_SETTINGS };
}

export async function saveReminderSettings(input) {
  const current = await getReminderSettings();
  const item = {
    ...current,
    ...input,
    id: 'main',
    times: Array.isArray(input.times) ? [...new Set(input.times)].sort() : current.times,
    days: Array.isArray(input.days) ? [...new Set(input.days)].sort((a, b) => a - b) : current.days,
    updatedAt: new Date().toISOString()
  };
  await putItem(STORES.REMINDER_SETTINGS, item);
  emitDataChange('reminders');
  return item;
}

export async function getAllDatabaseData() {
  const [
    profile,
    subjects,
    studyLogs,
    photos,
    mistakes,
    mistakeCauses,
    tryoutsUtbk,
    tryoutsInten,
    achievementsUnlocked,
    customAchievements,
    reminderSettings
  ] = await Promise.all([
    getProfile(),
    getAll(STORES.SUBJECTS),
    getStudyLogs(),
    getAll(STORES.PHOTOS),
    getMistakes(),
    getAll(STORES.MISTAKE_CAUSES),
    getTryoutsUtbk(),
    getTryoutsInten(),
    getAll(STORES.ACHIEVEMENTS_UNLOCKED),
    getAll(STORES.CUSTOM_ACHIEVEMENTS),
    getReminderSettings()
  ]);

  return {
    profile,
    subjects,
    studyLogs,
    photos,
    mistakes,
    mistakeCauses,
    tryoutsUtbk,
    tryoutsInten,
    achievementsUnlocked,
    customAchievements,
    reminderSettings
  };
}

export async function restoreDatabaseData(payload, mode = 'replace') {
  await initDB();

  const storeEntries = [
    [STORES.PROFILE, payload.profile ? [payload.profile] : []],
    [STORES.SUBJECTS, payload.subjects || []],
    [STORES.STUDY_LOGS, payload.studyLogs || []],
    [STORES.PHOTOS, payload.photos || []],
    [STORES.MISTAKES, payload.mistakes || []],
    [STORES.MISTAKE_CAUSES, payload.mistakeCauses || []],
    [STORES.TRYOUTS_UTBK, payload.tryoutsUtbk || []],
    [STORES.TRYOUTS_INTEN, payload.tryoutsInten || []],
    [STORES.ACHIEVEMENTS_UNLOCKED, payload.achievementsUnlocked || []],
    [STORES.CUSTOM_ACHIEVEMENTS, payload.customAchievements || []],
    [STORES.REMINDER_SETTINGS, payload.reminderSettings ? [payload.reminderSettings] : []]
  ];

  if (useFallbackStorage) {
    for (const [storeName, items] of storeEntries) {
      const map = getFallbackMap(storeName);
      const keyPath = STORE_KEY_PATHS[storeName]?.keyPath || 'id';
      if (mode === 'replace') map.clear();
      for (const item of items) {
        if (item && typeof item === 'object' && item[keyPath] !== undefined) {
          map.set(item[keyPath], item);
        }
      }
    }
    persistFallbackToLocalStorage();
  } else {
    const txStoreNames = storeEntries.map(([name]) => name);
    await new Promise((resolve, reject) => {
      const tx = dbInstance.transaction(txStoreNames, 'readwrite');
      for (const [storeName, items] of storeEntries) {
        const store = tx.objectStore(storeName);
        if (mode === 'replace') {
          store.clear();
        }
        for (const item of items) {
          if (item && typeof item === 'object') {
            store.put(item);
          }
        }
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Gagal memulihkan database'));
      tx.onabort = () => reject(tx.error || new Error('Pemulihan database dibatalkan'));
    });
  }

  if (payload.preferences) {
    if (payload.preferences.theme) prefs.setTheme(payload.preferences.theme);
    if (payload.preferences.sidebarCollapsed !== undefined) {
      prefs.setSidebarCollapsed(payload.preferences.sidebarCollapsed);
    }
  }

  emitDataChange('all');
}
