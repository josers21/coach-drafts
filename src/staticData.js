import { readCache, writeCache } from './storage.js';

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export const STAT_SHARDS = [
  { id: 5008, row: 0, name: 'Fuerza adaptable', short: '+9 Adaptable', icon: 'perk-images/StatMods/StatModsAdaptiveForceIcon.png' },
  { id: 5005, row: 0, name: 'Velocidad de ataque', short: '+10% Vel. Ataque', icon: 'perk-images/StatMods/StatModsAttackSpeedIcon.png' },
  { id: 5007, row: 0, name: 'Velocidad de habilidades', short: '+8 Habilidad', icon: 'perk-images/StatMods/StatModsCDRScalingIcon.png' },
  { id: 5010, row: 1, name: 'Velocidad de movimiento', short: '+2.5% Vel. Mov.', icon: 'perk-images/StatMods/StatModsMovementSpeedIcon.png' },
  { id: 5001, row: 2, name: 'Vida progresiva', short: '+10-180 Vida', icon: 'perk-images/StatMods/StatModsHealthScalingIcon.png' },
  { id: 5011, row: 2, name: 'Vida fija', short: '+65 Vida', icon: 'perk-images/StatMods/StatModsHealthPlusIcon.png' },
  { id: 5013, row: 2, name: 'Tenacidad y res. ralentización', short: '+10% Tenacidad', icon: 'perk-images/StatMods/StatModsTenacityIcon.png' }
];

export const STAT_SHARD_ROWS = [
  { label: 'Ofensivo', ids: [5008, 5005, 5007] },
  { label: 'Flexible', ids: [5008, 5010, 5001] },
  { label: 'Defensivo', ids: [5011, 5013, 5001] }
];

const SHARD_BY_ID = Object.fromEntries(
  STAT_SHARDS.map((s) => [
    s.id,
    { ...s, iconUrl: `https://ddragon.leagueoflegends.com/cdn/img/${s.icon}` }
  ])
);

let memoryState = null;

async function fetchJson(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'LoLApp-DraftCoach/1.0' }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} en ${url}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWithCache(cacheName, url, forceRefresh = false) {
  const cached = readCache(cacheName, CACHE_TTL_MS);
  if (!forceRefresh && cached?.isFresh) {
    return cached.data;
  }
  try {
    const fresh = await fetchJson(url);
    writeCache(cacheName, fresh);
    return fresh;
  } catch (err) {
    if (cached?.data) {
      return cached.data;
    }
    throw err;
  }
}

function normalizePosition(pos) {
  const p = String(pos || '').toUpperCase();
  if (p === 'UTILITY' || p === 'SUPPORT') return 'SUPPORT';
  if (p === 'MID' || p === 'MIDDLE') return 'MIDDLE';
  if (p === 'BOT' || p === 'BOTTOM' || p === 'ADC') return 'BOTTOM';
  if (p === 'TOP' || p === 'JUNGLE') return p;
  return '';
}

function inferPositionsFromTags(tags = []) {
  const set = new Set();
  if (tags.includes('Fighter') || tags.includes('Tank')) {
    set.add('TOP');
    set.add('JUNGLE');
  }
  if (tags.includes('Mage') || tags.includes('Assassin')) {
    set.add('MIDDLE');
  }
  if (tags.includes('Marksman')) {
    set.add('BOTTOM');
  }
  if (tags.includes('Support')) {
    set.add('SUPPORT');
  }
  if (set.size === 0) set.add('MIDDLE');
  return [...set];
}

function inferAdaptiveFromTags(tags = []) {
  if (tags.includes('Mage')) return 'MAGIC_DAMAGE';
  if (tags.includes('Marksman') || tags.includes('Fighter') || tags.includes('Assassin')) return 'PHYSICAL_DAMAGE';
  if (tags.includes('Tank') || tags.includes('Support')) return 'MAGIC_DAMAGE';
  return 'PHYSICAL_DAMAGE';
}

function buildChampionsCatalog(version, ddChamps, merakiChamps) {
  const merakiById = new Map();
  if (merakiChamps && typeof merakiChamps === 'object') {
    for (const c of Object.values(merakiChamps)) {
      if (c && c.id) merakiById.set(Number(c.id), c);
    }
  }

  const championsById = {};
  const championsByKey = {};
  const championsList = [];

  for (const dd of Object.values(ddChamps?.data || {})) {
    const id = Number(dd.key);
    const m = merakiById.get(id);
    const tags = Array.isArray(dd.tags) ? dd.tags : [];
    const rawPositions = Array.isArray(m?.positions) && m.positions.length > 0
      ? m.positions.map(normalizePosition).filter(Boolean)
      : inferPositionsFromTags(tags);

    const positions = [...new Set(rawPositions)];
    const roles = Array.isArray(m?.roles) && m.roles.length > 0
      ? m.roles.map((r) => String(r).toUpperCase())
      : tags.map((t) => t.toUpperCase());

    const ratings = m?.attributeRatings || {
      damage: tags.includes('Support') || tags.includes('Tank') ? 1 : 3,
      toughness: tags.includes('Tank') ? 3 : (tags.includes('Fighter') ? 2 : 1),
      control: tags.includes('Support') || tags.includes('Tank') ? 3 : (tags.includes('Mage') ? 2 : 1),
      mobility: tags.includes('Assassin') ? 3 : 1,
      utility: tags.includes('Support') ? 3 : 1,
      difficulty: dd.info?.difficulty ? Math.min(3, Math.ceil(dd.info.difficulty / 3.5)) : 2
    };

    const ds = dd.stats || {};
    const baseStats = {
      hp: Math.round(Number(m?.stats?.health?.flat ?? ds.hp ?? 0)),
      ms: Math.round(Number(m?.stats?.movespeed?.flat ?? ds.movespeed ?? 0)),
      range: Math.round(Number(m?.stats?.attackRange?.flat ?? ds.attackrange ?? 0)),
      armor: Math.round(Number(m?.stats?.armor?.flat ?? ds.armor ?? 0)),
      mr: Math.round(Number(m?.stats?.magicResistance?.flat ?? ds.spellblock ?? 0)),
      ad: Math.round(Number(m?.stats?.attackDamage?.flat ?? ds.attackdamage ?? 0))
    };

    const abilityCooldowns = [];
    for (const k of ['Q', 'W', 'E', 'R']) {
      const ab = m?.abilities?.[k]?.[0];
      const vals = ab?.cooldown?.modifiers?.[0]?.values;
      if (Array.isArray(vals) && vals.length > 0) {
        const nums = vals.map(Number).filter((n) => Number.isFinite(n) && n > 0);
        if (nums.length > 0) {
          abilityCooldowns.push({
            key: k,
            name: ab.name || k,
            cd1: Math.round(nums[0] * 10) / 10,
            cdMax: Math.round(nums[nums.length - 1] * 10) / 10,
            damageType: ab.damageType || null
          });
        }
      }
    }

    const champ = {
      id,
      key: dd.id,
      name: dd.name,
      title: dd.title,
      tags,
      positions,
      roles,
      adaptiveType: m?.adaptiveType || inferAdaptiveFromTags(tags),
      attackType: m?.attackType || (tags.includes('Marksman') || tags.includes('Mage') ? 'RANGED' : 'MELEE'),
      attributeRatings: ratings,
      baseStats,
      abilityCooldowns,
      iconUrl: `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${dd.id}.png`
    };

    championsById[id] = champ;
    championsByKey[dd.id.toLowerCase()] = champ;
    championsList.push(champ);
  }

  championsList.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return { championsById, championsByKey, championsList };
}

function buildRunesCatalog(runesRaw) {
  const runeTrees = [];
  const runesById = {};
  const treesById = {};

  for (const tree of Array.isArray(runesRaw) ? runesRaw : []) {
    const cleanSlots = (tree.slots || []).map((slot, slotIdx) => ({
      slotIndex: slotIdx,
      runes: (slot.runes || []).map((r) => {
        const entry = {
          id: Number(r.id),
          key: r.key,
          name: r.name,
          shortDesc: r.shortDesc,
          treeId: Number(tree.id),
          slotIndex: slotIdx,
          iconUrl: `https://ddragon.leagueoflegends.com/cdn/img/${r.icon}`
        };
        runesById[entry.id] = entry;
        return entry;
      })
    }));

    const treeObj = {
      id: Number(tree.id),
      key: tree.key,
      name: tree.name,
      iconUrl: `https://ddragon.leagueoflegends.com/cdn/img/${tree.icon}`,
      slots: cleanSlots
    };
    treesById[treeObj.id] = treeObj;
    runeTrees.push(treeObj);
  }

  return { runeTrees, runesById, treesById };
}

const STARTER_IDS = new Set(['1054', '1055', '1056', '1082', '1083', '1101', '1102', '1103', '3865', '2003', '2031', '3340', '3363', '3364']);
const BOOTS_IDS = new Set(['1001', '3006', '3009', '3020', '3047', '3111', '3158', '2422']);

function buildItemsCatalog(version, ddItems) {
  const itemsById = {};
  const itemsList = [];

  for (const [id, item] of Object.entries(ddItems?.data || {})) {
    if (!item?.maps || item.maps['11'] !== true) continue;
    if (item.inStore === false) continue;
    if (item.requiredChampion) continue;

    const goldTotal = Number(item.gold?.total ?? 0);
    const purchasable = item.gold?.purchasable !== false;
    if (!purchasable && !STARTER_IDS.has(id)) continue;

    const tags = Array.isArray(item.tags) ? item.tags : [];
    const isBoots = BOOTS_IDS.has(id) || tags.includes('Boots');
    const isStarter = STARTER_IDS.has(id) || tags.includes('Jungle') || tags.includes('Lane');
    const hasInto = Array.isArray(item.into) && item.into.length > 0;
    const isCompleted = (!hasInto && goldTotal >= 2000) || (tags.includes('Consumable') === false && !hasInto && goldTotal >= 1800);

    const entry = {
      id: String(id),
      name: item.name,
      plaintext: item.plaintext || '',
      goldTotal,
      tags,
      stats: item.stats || {},
      into: item.into || [],
      from: item.from || [],
      depth: Number(item.depth || 1),
      isBoots,
      isStarter,
      isCompleted,
      iconUrl: `https://ddragon.leagueoflegends.com/cdn/${version}/img/item/${id}.png`
    };
    itemsById[id] = entry;
    itemsList.push(entry);
  }

  itemsList.sort((a, b) => b.goldTotal - a.goldTotal || a.name.localeCompare(b.name, 'es'));
  return { itemsById, itemsList };
}

function buildCdragonRunesMap(raw) {
  const byChamp = {};
  const list = Array.isArray(raw) ? raw : [];
  for (const entry of list) {
    const champId = Number(entry?.championId);
    if (!champId) continue;
    const recs = (entry.runeRecommendations || [])
      .filter((r) => Number(r.mapId) === 11 && Array.isArray(r.perkIds) && r.perkIds.length >= 9)
      .map((r) => ({
        position: normalizePosition(r.position),
        isDefaultPosition: Boolean(r.isDefaultPosition),
        primaryStyleId: Number(r.primaryPerkStyleId),
        subStyleId: Number(r.secondaryPerkStyleId),
        selectedPerkIds: r.perkIds.slice(0, 9).map(Number),
        recommendationId: r.recommendationId || ''
      }));
    if (recs.length > 0) {
      byChamp[champId] = recs;
    }
  }
  return byChamp;
}

export async function initStaticData(forceRefresh = false) {
  const versions = await fetchWithCache(
    'dd-versions',
    'https://ddragon.leagueoflegends.com/api/versions.json',
    forceRefresh
  );
  const version = Array.isArray(versions) && versions[0] ? versions[0] : '15.1.1';

  const cachedVersion = readCache('dd-active-version', CACHE_TTL_MS)?.data?.version;
  const versionChanged = cachedVersion && cachedVersion !== version;
  const shouldRefresh = forceRefresh || versionChanged;

  const [ddChamps, ddRunes, ddItems, merakiChamps, cdragonRunes] = await Promise.all([
    fetchWithCache('dd-champions-es', `https://ddragon.leagueoflegends.com/cdn/${version}/data/es_ES/champion.json`, shouldRefresh),
    fetchWithCache('dd-runes-es', `https://ddragon.leagueoflegends.com/cdn/${version}/data/es_ES/runesReforged.json`, shouldRefresh),
    fetchWithCache('dd-items-es', `https://ddragon.leagueoflegends.com/cdn/${version}/data/es_ES/item.json`, shouldRefresh),
    fetchWithCache('meraki-champions', 'https://cdn.merakianalytics.com/riot/lol/resources/latest/en-US/champions.json', shouldRefresh).catch(() => ({})),
    fetchWithCache('cdragon-runes', 'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champion-rune-recommendations.json', shouldRefresh).catch(() => [])
  ]);

  writeCache('dd-active-version', { version });

  const { championsById, championsByKey, championsList } = buildChampionsCatalog(version, ddChamps, merakiChamps);
  const { runeTrees, runesById, treesById } = buildRunesCatalog(ddRunes);
  const { itemsById, itemsList } = buildItemsCatalog(version, ddItems);
  const cdragonRunesByChamp = buildCdragonRunesMap(cdragonRunes);

  memoryState = {
    version,
    loadedAt: Date.now(),
    championsById,
    championsByKey,
    championsList,
    runeTrees,
    runesById,
    treesById,
    statShardsById: SHARD_BY_ID,
    statShardRows: STAT_SHARD_ROWS,
    itemsById,
    itemsList,
    cdragonRunesByChamp
  };

  return memoryState;
}

export function getStaticData() {
  return memoryState;
}
