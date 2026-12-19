import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(ROOT_DIR, 'data');
export const CACHE_DIR = path.join(DATA_DIR, 'cache');
const SETTINGS_PATH = path.join(DATA_DIR, 'settings.json');
const CUSTOM_BUILDS_PATH = path.join(DATA_DIR, 'custom-builds.json');

export const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'SUPPORT'];

export const DEFAULT_SETTINGS = {
  mode: 'tryhard',
  theme: 'hextech',
  useMasteries: true,
  autoApplyRunes: true,
  autoApplyItems: true,
  customLolPath: '',
  pinnedMains: {
    TOP: [],
    JUNGLE: [],
    MIDDLE: [],
    BOTTOM: [],
    SUPPORT: []
  },
  wantToTry: {
    TOP: [],
    JUNGLE: [],
    MIDDLE: [],
    BOTTOM: [],
    SUPPORT: []
  }
};

export function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJsonSafe(filePath, data) {
  ensureDirs();
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function normalizeRoleLists(input, fallback) {
  const out = {};
  for (const role of ROLES) {
    const arr = Array.isArray(input?.[role]) ? input[role] : fallback[role];
    out[role] = [...new Set(arr.map(Number).filter((n) => Number.isFinite(n) && n > 0))];
  }
  return out;
}

export function loadSettings() {
  ensureDirs();
  const saved = readJsonSafe(SETTINGS_PATH, {});
  const merged = {
    mode: saved.mode === 'variado' ? 'variado' : 'tryhard',
    theme: saved.theme === 'broadcast' ? 'broadcast' : 'hextech',
    useMasteries: typeof saved.useMasteries === 'boolean' ? saved.useMasteries : DEFAULT_SETTINGS.useMasteries,
    autoApplyRunes: typeof saved.autoApplyRunes === 'boolean' ? saved.autoApplyRunes : DEFAULT_SETTINGS.autoApplyRunes,
    autoApplyItems: typeof saved.autoApplyItems === 'boolean' ? saved.autoApplyItems : DEFAULT_SETTINGS.autoApplyItems,
    customLolPath: typeof saved.customLolPath === 'string' ? saved.customLolPath.trim() : '',
    pinnedMains: normalizeRoleLists(saved.pinnedMains, DEFAULT_SETTINGS.pinnedMains),
    wantToTry: normalizeRoleLists(saved.wantToTry, DEFAULT_SETTINGS.wantToTry)
  };
  if (!fs.existsSync(SETTINGS_PATH)) {
    writeJsonSafe(SETTINGS_PATH, merged);
  }
  return merged;
}

export function saveSettings(patch) {
  const current = loadSettings();
  const next = {
    mode: patch?.mode === 'variado' ? 'variado' : (patch?.mode === 'tryhard' ? 'tryhard' : current.mode),
    theme: patch?.theme === 'broadcast' ? 'broadcast' : (patch?.theme === 'hextech' ? 'hextech' : current.theme),
    useMasteries: typeof patch?.useMasteries === 'boolean' ? patch.useMasteries : current.useMasteries,
    autoApplyRunes: typeof patch?.autoApplyRunes === 'boolean' ? patch.autoApplyRunes : current.autoApplyRunes,
    autoApplyItems: typeof patch?.autoApplyItems === 'boolean' ? patch.autoApplyItems : current.autoApplyItems,
    customLolPath: typeof patch?.customLolPath === 'string' ? patch.customLolPath.trim() : current.customLolPath,
    pinnedMains: patch?.pinnedMains ? normalizeRoleLists(patch.pinnedMains, current.pinnedMains) : current.pinnedMains,
    wantToTry: patch?.wantToTry ? normalizeRoleLists(patch.wantToTry, current.wantToTry) : current.wantToTry
  };
  writeJsonSafe(SETTINGS_PATH, next);
  return next;
}

export function loadCustomBuilds() {
  ensureDirs();
  const data = readJsonSafe(CUSTOM_BUILDS_PATH, {});
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}

export function saveCustomBuild(build) {
  const all = loadCustomBuilds();
  const championId = Number(build?.championId);
  if (!Number.isFinite(championId) || championId <= 0) {
    throw new Error('championId inválido');
  }
  const oppRaw = build?.opponentId;
  const oppKey = oppRaw && oppRaw !== 'ANY' && Number(oppRaw) > 0 ? String(Number(oppRaw)) : 'ANY';
  const key = `${championId}:${oppKey}`;

  const cleanPerks = Array.isArray(build?.selectedPerkIds)
    ? build.selectedPerkIds.map(Number).filter((n) => Number.isFinite(n) && n > 0).slice(0, 9)
    : [];

  const cleanBlocks = Array.isArray(build?.itemBlocks)
    ? build.itemBlocks
        .map((b) => ({
          type: String(b?.type || 'Objetos').slice(0, 48),
          items: Array.isArray(b?.items)
            ? [...new Set(b.items.map((id) => String(id).trim()).filter(Boolean))].slice(0, 10)
            : []
        }))
        .filter((b) => b.items.length > 0)
    : [];

  const entry = {
    key,
    name: String(build?.name || '[LoLApp] Preset OTP').slice(0, 48),
    championId,
    opponentId: oppKey === 'ANY' ? 'ANY' : Number(oppKey),
    role: ROLES.includes(build?.role) ? build.role : '',
    source: 'Preset OTP / Personalizado',
    primaryStyleId: Number(build?.primaryStyleId) || 0,
    subStyleId: Number(build?.subStyleId) || 0,
    selectedPerkIds: cleanPerks,
    itemBlocks: cleanBlocks,
    updatedAt: Date.now()
  };

  all[key] = entry;
  writeJsonSafe(CUSTOM_BUILDS_PATH, all);
  return entry;
}

export function deleteCustomBuild(key) {
  const all = loadCustomBuilds();
  if (!(key in all)) return false;
  delete all[key];
  writeJsonSafe(CUSTOM_BUILDS_PATH, all);
  return true;
}

export function readCache(name, maxAgeMs = 24 * 60 * 60 * 1000) {
  ensureDirs();
  const filePath = path.join(CACHE_DIR, `${name}.json`);
  if (!fs.existsSync(filePath)) return null;
  try {
    const stat = fs.statSync(filePath);
    const isFresh = (Date.now() - stat.mtimeMs) < maxAgeMs;
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return { data, isFresh, mtimeMs: stat.mtimeMs };
  } catch {
    return null;
  }
}

export function writeCache(name, data) {
  ensureDirs();
  const filePath = path.join(CACHE_DIR, `${name}.json`);
  writeJsonSafe(filePath, data);
}
