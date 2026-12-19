import fs from 'node:fs';
import path from 'node:path';
import { CACHE_DIR } from './storage.js';

const OPGG_CACHE_DIR = path.join(CACHE_DIR, 'opgg');
const OPGG_TTL_MS = 6 * 60 * 60 * 1000;
const OPGG_NEGATIVE_TTL_MS = 30 * 60 * 1000;
const memoryCache = new Map();

export function toOpggChampSlug(champKey) {
  const raw = String(champKey || '').trim();
  if (!raw) return '';
  if (raw === 'MonkeyKing') return 'wukong';
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function toOpggRole(role) {
  const r = String(role || '').toUpperCase();
  if (r === 'TOP') return 'top';
  if (r === 'JUNGLE') return 'jungle';
  if (r === 'MIDDLE' || r === 'MID') return 'mid';
  if (r === 'BOTTOM' || r === 'ADC') return 'adc';
  if (r === 'SUPPORT' || r === 'UTILITY') return 'support';
  return 'mid';
}

export function buildOpggUrl(champKey, role, opponentKey = '') {
  const slug = toOpggChampSlug(champKey);
  const opggRole = toOpggRole(role);
  const oppSlug = toOpggChampSlug(opponentKey);
  const base = `https://www.op.gg/champions/${slug}/build/${opggRole}`;
  return oppSlug ? `${base}?target_champion=${oppSlug}` : base;
}

function readOpggCache(cacheKey) {
  const mem = memoryCache.get(cacheKey);
  if (mem && (Date.now() - mem.savedAt) < (mem.ttl || OPGG_TTL_MS)) {
    return mem.data;
  }
  const filePath = path.join(OPGG_CACHE_DIR, `${cacheKey}.json`);
  try {
    if (!fs.existsSync(filePath)) return null;
    const stat = fs.statSync(filePath);
    if ((Date.now() - stat.mtimeMs) >= OPGG_TTL_MS) return null;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    memoryCache.set(cacheKey, { savedAt: stat.mtimeMs, data: parsed });
    return parsed;
  } catch {
    return null;
  }
}

function writeOpggCache(cacheKey, data) {
  memoryCache.set(cacheKey, { savedAt: Date.now(), data });
  try {
    fs.mkdirSync(OPGG_CACHE_DIR, { recursive: true });
    const filePath = path.join(OPGG_CACHE_DIR, `${cacheKey}.json`);
    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data), 'utf8');
    fs.renameSync(tmp, filePath);
  } catch {
    // Ignore disk cache write errors
  }
}

function extractFlightChunks(html) {
  return [...html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)]
    .map((m) => {
      try {
        return JSON.parse(`"${m[1]}"`);
      } catch {
        return '';
      }
    })
    .join('\n');
}

function extractBalancedBlock(text, startIdx, openChar = '{', closeChar = '}') {
  if (startIdx < 0 || startIdx >= text.length) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = startIdx; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
    } else {
      if (ch === '"') inStr = true;
      else if (ch === openChar) depth++;
      else if (ch === closeChar) {
        depth--;
        if (depth === 0) return text.slice(startIdx, i + 1);
      }
    }
  }
  return null;
}

function extractTrRows(chunks, prefix, maxRows = 3) {
  const rows = [];
  for (let i = 0; i < maxRows; i++) {
    const marker = `["$","tr","${prefix}_${i}"`;
    const startIdx = chunks.indexOf(marker);
    if (startIdx < 0) break;
    const slice = extractBalancedBlock(chunks, startIdx, '[', ']');
    if (!slice) break;
    const ids = [...slice.matchAll(/"metaType":"item","metaId":(\d+)/g)].map((m) => m[1]);
    if (ids.length > 0) rows.push(ids);
  }
  return rows;
}

function toPct(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return null;
  const n = Number(val);
  const pct = n <= 1 ? n * 100 : n;
  return Math.round(pct * 10) / 10;
}

function validUniqueItems(ids, staticData, excludeSet = null, limit = 6) {
  const seen = new Set();
  const out = [];
  for (const raw of ids) {
    const id = String(raw);
    if (seen.has(id)) continue;
    if (excludeSet && excludeSet.has(id)) continue;
    const item = staticData?.itemsById?.[id];
    if (item) {
      seen.add(id);
      out.push(item);
      if (out.length >= limit) break;
    }
  }
  return out;
}

export function parseOpggHtml(html, staticData) {
  const chunks = extractFlightChunks(html);

  if (!chunks) return null;

  const runePages = [];
  const marker = '{"data":{"rune_pages":';
  const startIdx = chunks.indexOf(marker);
  if (startIdx >= 0) {
    const jsonStr = extractBalancedBlock(chunks, startIdx, '{', '}');
    if (jsonStr) {
      try {
        const parsed = JSON.parse(jsonStr);
        const rawPages = Array.isArray(parsed?.data?.rune_pages) ? parsed.data.rune_pages : [];
        const pickActive = (rows) => (rows || []).flat().filter((x) => x && x.isActive).map((x) => Number(x.id));

        for (const page of rawPages.slice(0, 3)) {
          const b = page?.builds?.[0];
          if (!b) continue;
          const mainIds = pickActive(b.main_runes);
          const subIds = pickActive(b.sub_runes);
          const shardIds = pickActive(b.shards);
          const selectedPerkIds = [...mainIds, ...subIds, ...shardIds];
          if (selectedPerkIds.length === 9 && b.primary_perk_style?.id && b.perk_sub_style?.id) {
            runePages.push({
              primaryStyleId: Number(b.primary_perk_style.id),
              subStyleId: Number(b.perk_sub_style.id),
              selectedPerkIds,
              play: Number(page.play || 0),
              winRate: toPct(page.win_rate),
              pickRate: toPct(page.pick_rate)
            });
          }
        }
      } catch {
        // Ignore malformed rune JSON
      }
    }
  }

  const starterRows = extractTrRows(chunks, 'starter_items', 2);
  const bootRows = extractTrRows(chunks, 'boots', 2);
  const coreRows = extractTrRows(chunks, 'core_items', 3);
  const depth4Rows = extractTrRows(chunks, 'depth_4_item', 4);
  const depth5Rows = extractTrRows(chunks, 'depth_5_item', 4);

  const starterIds = [...(starterRows[0] || [])];
  if (starterIds.length > 0 && !starterIds.some((id) => ['3340', '3363', '3364'].includes(id))) {
    starterIds.push('3340');
  }
  const starters = validUniqueItems(starterIds, staticData, null, 4);

  const bootIds = [...(bootRows[0] || []), ...(bootRows[1] || [])];
  const boots = validUniqueItems(bootIds, staticData, null, 3);

  const primaryCoreIds = [...(coreRows[0] || []), ...(coreRows[1] || []), ...(coreRows[2] || [])];
  const core = validUniqueItems(primaryCoreIds, staticData, null, 5);
  const coreSet = new Set(core.map((i) => i.id));

  const sitIds = [...depth4Rows.flat(), ...depth5Rows.flat()];
  const situational = validUniqueItems(sitIds, staticData, coreSet, 6);

  const itemBlocks = [
    { type: 'Iniciales (OP.GG)', items: starters },
    { type: 'Botas (OP.GG)', items: boots },
    { type: 'Core (OP.GG)', items: core },
    { type: 'Situacionales 4º/5º (OP.GG)', items: situational }
  ].filter((b) => b.items.length > 0);

  if (runePages.length === 0 && itemBlocks.length === 0) {
    return null;
  }

  return { runePages, itemBlocks };
}

async function fetchOpggPage(url, staticData) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'text/html',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      }
    });
    if (!res.ok) return null;
    const html = await res.text();
    return parseOpggHtml(html, staticData);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchOpggMatchupBuild({ champKey, role, opponentKey = '', staticData }) {
  const slug = toOpggChampSlug(champKey);
  if (!slug) return null;
  const opggRole = toOpggRole(role);
  const oppSlug = toOpggChampSlug(opponentKey);

  const cacheKey = `${slug}_${opggRole}_${oppSlug || 'all'}`;
  const cached = readOpggCache(cacheKey);
  if (cached) return cached;

  if (oppSlug) {
    const matchupUrl = buildOpggUrl(champKey, role, opponentKey);
    const matchupParsed = await fetchOpggPage(matchupUrl, staticData);
    if (matchupParsed && matchupParsed.runePages.length > 0) {
      const result = {
        ...matchupParsed,
        url: matchupUrl,
        isMatchupSpecific: true,
        fetchedAt: Date.now()
      };
      writeOpggCache(cacheKey, result);
      return result;
    }
  }

  const generalUrl = buildOpggUrl(champKey, role, '');
  const generalParsed = await fetchOpggPage(generalUrl, staticData);
  if (generalParsed) {
    const result = {
      ...generalParsed,
      url: oppSlug ? buildOpggUrl(champKey, role, opponentKey) : generalUrl,
      isMatchupSpecific: false,
      fetchedAt: Date.now()
    };
    writeOpggCache(cacheKey, result);
    return result;
  }

  return null;
}

export async function fetchOpggCounters({ opponentKey, role, staticData }) {
  const oppSlug = toOpggChampSlug(opponentKey);
  if (!oppSlug || !staticData?.championsList) return {};

  const opggRole = toOpggRole(role);
  const cacheKey = `counters_${oppSlug}_${opggRole}`;
  const cached = readOpggCache(cacheKey);
  if (cached) return cached;

  const url = `https://www.op.gg/champions/${oppSlug}/counters/${opggRole}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'text/html',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      }
    });
    if (!res.ok) {
      memoryCache.set(cacheKey, { savedAt: Date.now(), ttl: OPGG_NEGATIVE_TTL_MS, data: {} });
      return {};
    }
    const html = await res.text();
    const chunks = extractFlightChunks(html);

    if (!chunks) {
      memoryCache.set(cacheKey, { savedAt: Date.now(), ttl: OPGG_NEGATIVE_TTL_MS, data: {} });
      return {};
    }

    const slugToChampId = new Map();
    for (const c of staticData.championsList) {
      slugToChampId.set(toOpggChampSlug(c.key), c.id);
    }

    const counters = {};
    const regex = /\{"play":(\d+),"win":(\d+),"win_rate":([0-9.]+),"champion":\{"image_url":"[^"]+","name":"([^"]+)","key":"([^"]+)"\}\}/g;
    for (const m of chunks.matchAll(regex)) {
      const play = Number(m[1]);
      const oppWinRate = Number(m[3]);
      const slug = toOpggChampSlug(m[5]);
      const championId = slugToChampId.get(slug);
      if (!championId || !Number.isFinite(oppWinRate)) continue;

      const champWinRate = Math.round((100 - oppWinRate) * 100) / 100;
      const smoothedWinRate = Math.round(((champWinRate * play + 50 * 80) / (play + 80)) * 100) / 100;
      counters[championId] = {
        championId,
        play,
        champWinRate,
        oppWinRate,
        smoothedWinRate
      };
    }

    if (Object.keys(counters).length > 0) {
      writeOpggCache(cacheKey, counters);
    } else {
      memoryCache.set(cacheKey, { savedAt: Date.now(), ttl: OPGG_NEGATIVE_TTL_MS, data: {} });
    }
    return counters;
  } catch {
    memoryCache.set(cacheKey, { savedAt: Date.now(), ttl: OPGG_NEGATIVE_TTL_MS, data: {} });
    return {};
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchOpggTierList({ role, staticData }) {
  if (!staticData?.championsList) return {};

  const opggRole = toOpggRole(role);
  const cacheKey = `tiers_${opggRole}`;
  const cached = readOpggCache(cacheKey);
  if (cached) return cached;

  const url = `https://www.op.gg/champions?position=${opggRole}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'text/html',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      }
    });
    if (!res.ok) return {};
    const html = await res.text();
    const chunks = extractFlightChunks(html);
    if (!chunks) return {};

    const slugToChampId = new Map();
    for (const c of staticData.championsList) {
      slugToChampId.set(toOpggChampSlug(c.key), c.id);
    }

    const tiers = {};
    const rx = /\{"key":"([^"]+)","name":"[^"]+","image_url":"[^"]+","positionName":"([^"]+)","positionWinRate":([0-9.]+),"positionPickRate":([0-9.]+),"positionBanRate":([0-9.]+),"positionRoleRate":([0-9.]+),"positionTierData":\{[^}]+\},"positionTier":(\d+),"positionRank":(\d+)/g;
    for (const m of chunks.matchAll(rx)) {
      const slug = toOpggChampSlug(m[1]);
      const championId = slugToChampId.get(slug);
      if (!championId) continue;

      const tier = Number(m[7]);
      const rank = Number(m[8]);
      tiers[championId] = {
        championId,
        tier,
        tierLabel: tier === 0 ? 'OP' : `T${tier}`,
        rank,
        winRate: Math.round(Number(m[3]) * 10) / 10,
        pickRate: Math.round(Number(m[4]) * 10) / 10,
        banRate: Math.round(Number(m[5]) * 10) / 10
      };
    }

    if (Object.keys(tiers).length > 0) {
      writeOpggCache(cacheKey, tiers);
    }
    return tiers;
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}
