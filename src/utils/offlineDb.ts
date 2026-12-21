import type { AppDatabase, RoleId } from '../types/inventory';
import { createDefaultRoleMatrix, createSeedDatabase } from '../data/seedData';

const DB_NAME = 'SIS_INV_OFFLINE_DB';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const RECORD_KEY = 'primary_snapshot';
const LS_FALLBACK_KEY = 'sis_inv_offline_fallback_v1';

export function normalizeDatabase(raw: AppDatabase): AppDatabase {
  const seed = createSeedDatabase();
  const defaultMatrix = createDefaultRoleMatrix();
  const roles: RoleId[] = ['admin', 'sarpras', 'kepsek', 'guru'];
  const mergedPermissions = { ...defaultMatrix };
  for (const role of roles) {
    mergedPermissions[role] = {
      ...defaultMatrix[role],
      ...(raw.rolePermissions?.[role] ?? {}),
    };
  }
  return {
    ...seed,
    ...raw,
    schoolProfile: {
      ...seed.schoolProfile,
      ...(raw.schoolProfile ?? {}),
    },
    rolePermissions: mergedPermissions,
  };
}

interface ElectronBridge {
  getRuntime: () => Promise<{ isElectron: boolean; platform: string; appVersion: string; dataPath: string }>;
  readLocalDb: () => Promise<string | null>;
  writeLocalDb: (jsonPayload: string) => Promise<{ ok: boolean; path: string }>;
  exportBackupDialog: (payload: { filename: string; content: string }) => Promise<{ canceled: boolean; filePath?: string }>;
}

declare global {
  interface Window {
    sisInvDesktop?: ElectronBridge;
  }
}

function openIndexedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadDatabase(): Promise<{ db: AppDatabase; engine: 'electron' | 'indexeddb' | 'localstorage' }> {
  // 1. Prefer native Electron local file when running inside the compiled Windows .exe
  if (typeof window !== 'undefined' && window.sisInvDesktop) {
    try {
      const raw = await window.sisInvDesktop.readLocalDb();
      if (raw) {
        const parsed = JSON.parse(raw) as AppDatabase;
        if (parsed && Array.isArray(parsed.items)) {
          return { db: normalizeDatabase(parsed), engine: 'electron' };
        }
      }
      const seeded = createSeedDatabase();
      await window.sisInvDesktop.writeLocalDb(JSON.stringify(seeded));
      return { db: seeded, engine: 'electron' };
    } catch {
      // fall through to IndexedDB
    }
  }

  // 2. Primary browser offline store: IndexedDB (SIS_INV_OFFLINE_DB)
  try {
    const idb = await openIndexedDb();
    const loaded = await new Promise<AppDatabase | undefined>((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(RECORD_KEY);
      getReq.onsuccess = () => resolve(getReq.result as AppDatabase | undefined);
      getReq.onerror = () => reject(getReq.error);
    });
    idb.close();

    if (loaded && Array.isArray(loaded.items)) {
      return { db: normalizeDatabase(loaded), engine: 'indexeddb' };
    }

    const seeded = createSeedDatabase();
    await saveDatabase(seeded);
    return { db: seeded, engine: 'indexeddb' };
  } catch {
    // 3. Fallback to localStorage
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppDatabase;
        if (parsed && Array.isArray(parsed.items)) {
          return { db: normalizeDatabase(parsed), engine: 'localstorage' };
        }
      }
    } catch {
      // ignore
    }
    const seeded = createSeedDatabase();
    try {
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(seeded));
    } catch {
      // ignore
    }
    return { db: seeded, engine: 'localstorage' };
  }
}

export async function saveDatabase(db: AppDatabase): Promise<void> {
  const payload: AppDatabase = {
    ...db,
    lastUpdatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined' && window.sisInvDesktop) {
    try {
      await window.sisInvDesktop.writeLocalDb(JSON.stringify(payload));
    } catch {
      // continue saving to browser store as mirror
    }
  }

  try {
    const idb = await openIndexedDb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(payload, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    idb.close();
  } catch {
    try {
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }
}

export async function estimateStorageBytes(db: AppDatabase): Promise<{ usedBytes: number; quotaBytes: number | null }> {
  const dbBytes = new Blob([JSON.stringify(db)]).size;
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        usedBytes: dbBytes,
        quotaBytes: est.quota ?? null,
      };
    } catch {
      return { usedBytes: dbBytes, quotaBytes: null };
    }
  }
  return { usedBytes: dbBytes, quotaBytes: null };
}
