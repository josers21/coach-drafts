import { buildOpggUrl } from './opgg.js';

const HEALER_KEYS = new Set([
  'Aatrox', 'Briar', 'DrMundo', 'Fiora', 'Illaoi', 'Kayn', 'Maokai',
  'Nami', 'Soraka', 'Swain', 'Sylas', 'Vladimir', 'Warwick', 'Yuumi', 'Zac'
]);

function enrichRunePage(page, staticData) {
  const treePrimary = staticData.treesById[page.primaryStyleId] || null;
  const treeSub = staticData.treesById[page.subStyleId] || null;
  const perks = (page.selectedPerkIds || []).map((id, idx) => {
    if (idx >= 6) {
      const shard = staticData.statShardsById[id];
      return shard
        ? { id, name: shard.name, short: shard.short, iconUrl: shard.iconUrl, isShard: true }
        : { id, name: `Fragmento ${id}`, short: '', iconUrl: '', isShard: true };
    }
    const r = staticData.runesById[id];
    return r
      ? { id, name: r.name, shortDesc: r.shortDesc, iconUrl: r.iconUrl, isShard: false }
      : { id, name: `Runa ${id}`, shortDesc: '', iconUrl: '', isShard: false };
  });

  return {
    source: page.source || 'Recomendada',
    name: page.name || 'Runas',
    primaryStyleId: Number(page.primaryStyleId),
    primaryStyleName: treePrimary?.name || '',
    primaryStyleIcon: treePrimary?.iconUrl || '',
    subStyleId: Number(page.subStyleId),
    subStyleName: treeSub?.name || '',
    subStyleIcon: treeSub?.iconUrl || '',
    selectedPerkIds: page.selectedPerkIds.slice(0, 9).map(Number),
    stats: page.stats || null,
    isMatchupSpecific: Boolean(page.isMatchupSpecific),
    perks
  };
}

function getFallbackRunePage(champ) {
  const roles = champ.roles || [];
  if (champ.adaptiveType === 'MAGIC_DAMAGE' && (roles.includes('MAGE') || roles.includes('BURST'))) {
    return {
      source: 'Base por clase',
      name: `[LoLApp] ${champ.name} Mago`,
      primaryStyleId: 8200,
      subStyleId: 8300,
      selectedPerkIds: [8229, 8226, 8210, 8237, 8304, 8347, 5008, 5008, 5001]
    };
  }
  if (roles.includes('MARKSMAN')) {
    return {
      source: 'Base por clase',
      name: `[LoLApp] ${champ.name} Tirador`,
      primaryStyleId: 8000,
      subStyleId: 8300,
      selectedPerkIds: [8008, 9111, 9104, 8014, 8304, 8345, 5005, 5008, 5001]
    };
  }
  if (roles.includes('TANK') || roles.includes('VANGUARD') || roles.includes('WARDEN')) {
    return {
      source: 'Base por clase',
      name: `[LoLApp] ${champ.name} Tanque`,
      primaryStyleId: 8400,
      subStyleId: 8300,
      selectedPerkIds: [8437, 8446, 8429, 8451, 8345, 8347, 5007, 5008, 5001]
    };
  }
  return {
    source: 'Base por clase',
    name: `[LoLApp] ${champ.name} Luchador`,
    primaryStyleId: 8000,
    subStyleId: 8400,
    selectedPerkIds: [8010, 9111, 9104, 8299, 8473, 8451, 5005, 5008, 5001]
  };
}

function validItems(ids, staticData) {
  const seen = new Set();
  const out = [];
  for (const rawId of ids) {
    const id = String(rawId);
    if (seen.has(id)) continue;
    const item = staticData.itemsById[id];
    if (item) {
      seen.add(id);
      out.push(item);
    }
  }
  return out;
}

function getArchetype(champ, role) {
  const roles = champ.roles || [];
  const isAp = champ.adaptiveType === 'MAGIC_DAMAGE';
  if (role === 'SUPPORT') {
    if (roles.includes('ENCHANTER') || (isAp && (champ.attributeRatings?.utility ?? 0) >= 2)) {
      return 'ENCHANTER';
    }
    if (roles.includes('MAGE') && !roles.includes('TANK')) return 'MAGE_SUPPORT';
    return 'TANK_SUPPORT';
  }
  if (roles.includes('MARKSMAN')) return 'MARKSMAN';
  if (roles.includes('ASSASSIN')) return isAp ? 'AP_ASSASSIN' : 'AD_ASSASSIN';
  if (roles.includes('TANK') || roles.includes('VANGUARD') || roles.includes('WARDEN')) return 'TANK';
  if (isAp) return 'MAGE';
  return 'FIGHTER';
}

function buildMatchupItemBlocks({ champ, role, opponent, enemyChamps, staticData }) {
  const archetype = getArchetype(champ, role);
  const oppAd = opponent ? opponent.adaptiveType === 'PHYSICAL_DAMAGE' : false;
  const oppAp = opponent ? opponent.adaptiveType === 'MAGIC_DAMAGE' : false;
  const oppRanged = opponent ? opponent.attackType === 'RANGED' : false;

  const enemyAdCount = enemyChamps.filter((c) => c.adaptiveType === 'PHYSICAL_DAMAGE').length;
  const enemyApCount = enemyChamps.filter((c) => c.adaptiveType === 'MAGIC_DAMAGE').length;
  const enemyTankCount = enemyChamps.filter((c) => (c.attributeRatings?.toughness ?? 1) >= 2).length;
  const enemyCcCount = enemyChamps.filter((c) => (c.attributeRatings?.control ?? 1) >= 2).length;
  const enemyHasHealer = (opponent && HEALER_KEYS.has(opponent.key)) || enemyChamps.some((c) => HEALER_KEYS.has(c.key));

  // 1. Iniciales
  let starterIds = [];
  if (role === 'JUNGLE') {
    starterIds = archetype === 'TANK'
      ? ['1102', '2003', '3340']
      : (archetype === 'AP_ASSASSIN' || archetype === 'AD_ASSASSIN' ? ['1101', '2003', '3340'] : ['1103', '2003', '3340']);
  } else if (role === 'SUPPORT') {
    starterIds = ['3865', '2003', '3340'];
  } else if (archetype === 'MAGE' || archetype === 'AP_ASSASSIN') {
    starterIds = oppRanged && champ.attackType === 'MELEE' ? ['1054', '2003', '3340'] : ['1056', '2003', '3340'];
  } else if (archetype === 'TANK') {
    starterIds = ['1054', '2003', '3340'];
  } else if (oppRanged && champ.attackType === 'MELEE') {
    starterIds = ['1054', '2003', '3340'];
  } else {
    starterIds = ['1055', '2003', '3340'];
  }

  // 2. Botas adaptadas al matchup
  const bootIds = [];
  if (oppAd || enemyAdCount >= 3) bootIds.push('3047');
  if (oppAp || enemyCcCount >= 2 || enemyApCount >= 3) bootIds.push('3111');
  if (archetype === 'MAGE' || archetype === 'AP_ASSASSIN' || archetype === 'MAGE_SUPPORT') bootIds.push('3020');
  if (archetype === 'MARKSMAN') bootIds.push('3006');
  if (archetype === 'ENCHANTER' || archetype === 'AD_ASSASSIN') bootIds.push('3158');
  if (archetype === 'TANK_SUPPORT') bootIds.push('3009');
  bootIds.push('3047', '3111', '3158');

  // 3. Core por arquetipo (verificado contra itemsById del parche activo)
  const coreByArchetype = {
    MAGE: ['6655', '3118', '4645', '3089', '3157', '6653'],
    AP_ASSASSIN: ['3152', '4645', '3100', '3089', '3157'],
    MAGE_SUPPORT: ['3870', '6653', '4628', '3157', '3165'],
    ENCHANTER: ['3871', '6617', '3504', '3107', '3222'],
    TANK_SUPPORT: ['3869', '3190', '3050', '3109', '3075'],
    MARKSMAN: ['3031', '3087', '3094', '3046', '3036', '3072'],
    AD_ASSASSIN: ['3142', '6692', '6694', '3814', '6696'],
    TANK: ['6665', '3068', '3075', '3084', '3110', '2504'],
    FIGHTER: ['3078', '6631', '3053', '3071', '6610', '6333']
  };

  // 4. Situacionales vs matchup y equipo rival
  const situationalIds = [];
  const isApChamp = champ.adaptiveType === 'MAGIC_DAMAGE';

  if (enemyHasHealer) {
    if (isApChamp) situationalIds.push('3165'); // Morellonomicon
    else if (archetype === 'TANK' || archetype === 'TANK_SUPPORT') situationalIds.push('3075'); // Thornmail
    else if (archetype === 'MARKSMAN') situationalIds.push('3033'); // Mortal Reminder
    else situationalIds.push('6609'); // Chempunk Chainsword
  }

  if (oppAd || enemyAdCount >= 3) {
    if (isApChamp) situationalIds.push('3157'); // Zhonya
    else if (archetype === 'MARKSMAN') situationalIds.push('3026'); // GA
    else if (archetype === 'TANK' || archetype === 'TANK_SUPPORT') situationalIds.push('3110', '3143'); // Frozen Heart / Randuin
    else situationalIds.push('6333', '3026'); // Death's Dance / GA
  }

  if (oppAp || enemyApCount >= 2) {
    if (isApChamp) situationalIds.push('3102'); // Banshee
    else if (archetype === 'TANK' || archetype === 'TANK_SUPPORT') situationalIds.push('2504', '4401'); // Kaenic / Force of Nature
    else if (archetype === 'MARKSMAN') situationalIds.push('3139', '3091'); // Mercurial / Wit's End
    else situationalIds.push('3156', '3091'); // Maw / Wit's End
  }

  if (enemyTankCount >= 2) {
    if (isApChamp) situationalIds.push('3135', '3137', '6653'); // Void Staff / Cryptbloom / Liandry
    else if (archetype === 'MARKSMAN') situationalIds.push('3036', '3153'); // LDR / BotRK
    else situationalIds.push('3071', '3153'); // Black Cleaver / BotRK
  }

  if (situationalIds.length < 3) {
    if (isApChamp) situationalIds.push('3157', '3102', '3135', '3165');
    else if (archetype === 'MARKSMAN') situationalIds.push('3026', '3036', '3072', '3139');
    else if (archetype === 'TANK' || archetype === 'TANK_SUPPORT') situationalIds.push('3075', '3110', '2504', '3143');
    else situationalIds.push('6333', '3156', '3026', '3071');
  }

  const blocks = [
    { type: 'Iniciales', items: validItems(starterIds, staticData).slice(0, 4) },
    { type: opponent ? `Botas (vs ${opponent.name})` : 'Botas', items: validItems(bootIds, staticData).slice(0, 3) },
    { type: 'Core Recomendado', items: validItems(coreByArchetype[archetype] || coreByArchetype.FIGHTER, staticData).slice(0, 5) },
    { type: opponent ? `Situacionales vs ${opponent.name} y equipo` : 'Situacionales', items: validItems(situationalIds, staticData).slice(0, 5) }
  ].filter((b) => b.items.length > 0);

  return blocks;
}

export function resolveBuild({
  championId,
  role = 'MIDDLE',
  opponentId = 0,
  theirTeamIds = [],
  staticData,
  customBuilds = {},
  lcuRecommendedPages = [],
  opggBuild = null
}) {
  const champ = staticData?.championsById?.[Number(championId)];
  if (!champ) return null;

  const opp = opponentId ? staticData.championsById[Number(opponentId)] : null;
  const enemyChamps = (theirTeamIds || []).map((id) => staticData.championsById[Number(id)]).filter(Boolean);
  const normRole = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'SUPPORT'].includes(role) ? role : '';

  const matchupKey = opp ? `${champ.id}:${opp.id}` : null;
  const generalKey = `${champ.id}:ANY`;
  const customMatchup = matchupKey ? customBuilds[matchupKey] : null;
  const customGeneral = customBuilds[generalKey] || null;
  const activeCustom = customMatchup || customGeneral;

  const runeOptions = [];
  const pushRuneOption = (page) => {
    if (runeOptions.length >= 4) return;
    const sig = `${page.primaryStyleId}-${page.selectedPerkIds.join(',')}`;
    if (runeOptions.some((o) => `${o.primaryStyleId}-${o.selectedPerkIds.join(',')}` === sig)) return;
    runeOptions.push(enrichRunePage(page, staticData));
  };

  if (customMatchup && Array.isArray(customMatchup.selectedPerkIds) && customMatchup.selectedPerkIds.length >= 9) {
    pushRuneOption({ ...customMatchup, source: `Preset OTP vs ${opp.name}`, isMatchupSpecific: true });
  }

  if (opggBuild && Array.isArray(opggBuild.runePages)) {
    opggBuild.runePages.forEach((op, idx) => {
      const label = opggBuild.isMatchupSpecific && opp
        ? `OP.GG vs ${opp.name} #${idx + 1}`
        : `OP.GG #${idx + 1}`;
      pushRuneOption({
        source: label,
        name: `[LoLApp] ${champ.name}${opp ? ` vs ${opp.name}` : ''}`,
        primaryStyleId: op.primaryStyleId,
        subStyleId: op.subStyleId,
        selectedPerkIds: op.selectedPerkIds,
        isMatchupSpecific: opggBuild.isMatchupSpecific,
        stats: {
          play: op.play,
          winRate: op.winRate,
          pickRate: op.pickRate
        }
      });
    });
  }

  if (customGeneral && Array.isArray(customGeneral.selectedPerkIds) && customGeneral.selectedPerkIds.length >= 9) {
    pushRuneOption({ ...customGeneral, source: 'Preset OTP General' });
  }

  for (const page of lcuRecommendedPages || []) {
    pushRuneOption(page);
  }

  const cdList = staticData.cdragonRunesByChamp?.[champ.id] || [];
  const sortedCd = [...cdList].sort((a, b) => {
    const aMatch = normRole && a.position === normRole ? 1 : 0;
    const bMatch = normRole && b.position === normRole ? 1 : 0;
    return bMatch - aMatch;
  });

  for (let i = 0; i < sortedCd.length && runeOptions.length < 4; i++) {
    const rec = sortedCd[i];
    pushRuneOption({
      source: rec.position ? `Riot Oficial (${rec.position})` : 'Riot Oficial',
      name: `[LoLApp] ${champ.name}${opp ? ` vs ${opp.name}` : ''}`,
      primaryStyleId: rec.primaryStyleId,
      subStyleId: rec.subStyleId,
      selectedPerkIds: rec.selectedPerkIds
    });
  }

  if (runeOptions.length === 0) {
    pushRuneOption(getFallbackRunePage(champ));
  }

  let itemBlocks;
  let itemsSource = opp ? `Adaptado vs ${opp.name}` : 'Recomendado por clase';

  if (activeCustom && Array.isArray(activeCustom.itemBlocks) && activeCustom.itemBlocks.length > 0) {
    const validated = activeCustom.itemBlocks
      .map((b) => ({
        type: b.type,
        items: validItems(b.items, staticData)
      }))
      .filter((b) => b.items.length > 0);
    if (validated.length > 0) {
      itemBlocks = validated;
      itemsSource = customMatchup ? `Preset OTP vs ${opp.name}` : 'Preset OTP General';
    }
  }

  if (!itemBlocks && opggBuild && Array.isArray(opggBuild.itemBlocks) && opggBuild.itemBlocks.length > 0) {
    itemBlocks = opggBuild.itemBlocks;
    itemsSource = opggBuild.isMatchupSpecific && opp
      ? `OP.GG vs ${opp.name}`
      : `OP.GG (${normRole || champ.positions[0] || 'MIDDLE'})`;
  }

  if (!itemBlocks) {
    itemBlocks = buildMatchupItemBlocks({ champ, role: normRole || champ.positions[0] || 'MIDDLE', opponent: opp, enemyChamps, staticData });
  }

  let shardTip = '';
  if (opp) {
    if (opp.adaptiveType === 'MAGIC_DAMAGE') {
      shardTip = `Rival ${opp.name} (AP): considera Vida fija (+65) o Tenacidad si tiene mucho CC.`;
    } else if (opp.adaptiveType === 'PHYSICAL_DAMAGE') {
      shardTip = `Rival ${opp.name} (AD): Vida fija (+65) ayuda en intercambios tempranos; Botas Blindadas si escala AD.`;
    }
  }

  const effectiveRole = normRole || champ.positions[0] || 'MIDDLE';
  const toOneTricksKey = (k) => (k === 'MonkeyKing' ? 'Wukong' : k);
  const oneTricksBase = `https://www.onetricks.gg/champions/builds/${encodeURIComponent(toOneTricksKey(champ.key))}`;
  const oneTricksUrl = opp ? `${oneTricksBase}?matchup=${encodeURIComponent(toOneTricksKey(opp.key))}` : oneTricksBase;
  const opggUrl = opggBuild?.url || buildOpggUrl(champ.key, effectiveRole, opp?.key || '');

  return {
    champion: champ,
    opponent: opp,
    role: effectiveRole,
    hasCustomPreset: Boolean(activeCustom),
    customPresetScope: customMatchup ? 'matchup' : (customGeneral ? 'general' : null),
    runeOptions,
    shardTip,
    itemBlocks,
    itemsSource,
    oneTricksUrl,
    opggUrl,
    opggMatchupSpecific: Boolean(opggBuild?.isMatchupSpecific)
  };
}
