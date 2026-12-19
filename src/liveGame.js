import https from 'node:https';
import { fetchOpggCounters } from './opgg.js';
import { buildMatchupInsights } from './matchupInsights.js';

const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'SUPPORT'];
const ANTI_HEAL_IDS = new Set(['3075', '3165', '3033', '6609', '3916', '3123', '3076']);
const ZHONYA_IDS = new Set(['3157']);
const GA_IDS = new Set(['3026']);

const matchCountersCache = new Map();
const inFlightCounters = new Set();
let lastObservedGameTime = -1;

export function clearLiveGameCountersCache() {
  matchCountersCache.clear();
  inFlightCounters.clear();
  lastObservedGameTime = -1;
}

function normalizeLiveRole(pos) {
  const p = String(pos || '').toUpperCase();
  if (p === 'UTILITY' || p === 'SUPPORT') return 'SUPPORT';
  if (p === 'MID' || p === 'MIDDLE') return 'MIDDLE';
  if (p === 'BOT' || p === 'BOTTOM' || p === 'ADC') return 'BOTTOM';
  if (p === 'TOP' || p === 'JUNGLE') return p;
  return '';
}

function formatGold(gold) {
  const n = Number(gold || 0);
  if (Math.abs(n) >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return `${Math.round(n)}`;
}

export function fetchRawLiveGame() {
  return new Promise((resolve) => {
    const req = https.request(
      {
        hostname: '127.0.0.1',
        port: 2999,
        path: '/liveclientdata/allgamedata',
        method: 'GET',
        rejectUnauthorized: false,
        timeout: 1500
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300 && data) {
            try {
              resolve(JSON.parse(data));
            } catch {
              resolve(null);
            }
          } else {
            resolve(null);
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
    req.on('error', () => resolve(null));
    req.end();
  });
}

function resolveChampion(player, staticData) {
  if (!staticData) return null;
  const raw = String(player?.rawChampionName || '')
    .replace(/^game_character_displayname_/i, '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();

  if (raw && staticData.championsByKey?.[raw]) {
    return staticData.championsByKey[raw];
  }

  const nameClean = String(player?.championName || '').toLowerCase();
  return (
    staticData.championsList?.find(
      (c) => c.key.toLowerCase() === raw || c.name.toLowerCase() === nameClean || c.key.toLowerCase() === nameClean
    ) || null
  );
}

function isLocalPlayerMatch(player, activePlayer) {
  if (!activePlayer) return false;
  const pRiot = String(player.riotId || '').toLowerCase();
  const aRiot = String(activePlayer.riotId || '').toLowerCase();
  if (pRiot && aRiot && pRiot === aRiot) return true;
  const pName = String(player.summonerName || '').toLowerCase();
  const aName = String(activePlayer.summonerName || '').toLowerCase();
  if (pName && aName && pName === aName) return true;
  const aGame = String(activePlayer.riotIdGameName || '').toLowerCase();
  if (aGame && (pName.startsWith(aGame) || pRiot.startsWith(aGame))) return true;
  return false;
}

function assignPlayersToRoles(players) {
  const result = {};
  const leftover = [];

  for (const p of players) {
    const pos = normalizeLiveRole(p.position);
    if (pos && !result[pos]) {
      result[pos] = p;
    } else {
      leftover.push(p);
    }
  }

  const openRoles = ROLES.filter((r) => !result[r]);
  for (const p of leftover) {
    const preferred = p.champion?.positions || [];
    let chosenIdx = openRoles.findIndex((r) => preferred.includes(r));
    if (chosenIdx < 0) chosenIdx = 0;
    if (openRoles.length > 0) {
      const role = openRoles.splice(chosenIdx, 1)[0];
      result[role] = p;
    }
  }

  return result;
}

function enrichPlayer(rawPlayer, activePlayer, gameTimeSec, staticData) {
  const champ = resolveChampion(rawPlayer, staticData);
  const scores = rawPlayer.scores || {};
  const kills = Number(scores.kills || 0);
  const deaths = Number(scores.deaths || 0);
  const assists = Number(scores.assists || 0);
  const cs = Number(scores.creepScore || 0);
  const mins = Math.max(1, gameTimeSec / 60);
  const csPerMin = Math.round((cs / mins) * 10) / 10;

  let itemGold = 0;
  let completedItemsCount = 0;
  const itemIdsSet = new Set();
  const items = (rawPlayer.items || [])
    .slice()
    .sort((a, b) => Number(a.slot ?? 0) - Number(b.slot ?? 0))
    .map((it) => {
      const idStr = String(it.itemID);
      const count = Math.max(1, Number(it.count || 1));
      const staticItem = staticData?.itemsById?.[idStr];
      const slot = Number(it.slot ?? 0);
      const unitGold = staticItem ? Number(staticItem.goldTotal || 0) : Number(it.price || 0);
      if (slot !== 6 || unitGold > 0) {
        itemGold += unitGold * count;
      }
      if (staticItem?.isCompleted) completedItemsCount++;
      itemIdsSet.add(idStr);
      return {
        id: idStr,
        name: staticItem?.name || it.displayName || `Item ${idStr}`,
        iconUrl: staticItem?.iconUrl || `https://ddragon.leagueoflegends.com/cdn/${staticData?.version || '16.24.1'}/img/item/${idStr}.png`,
        slot,
        isCompleted: Boolean(staticItem?.isCompleted)
      };
    });

  const ksId = Number(rawPlayer.runes?.keystone?.id || 0);
  const ksData = ksId ? staticData?.runesById?.[ksId] : null;

  const isLocal = isLocalPlayerMatch(rawPlayer, activePlayer);

  return {
    name: rawPlayer.riotIdGameName || rawPlayer.summonerName || champ?.name || 'Jugador',
    riotId: rawPlayer.riotId || rawPlayer.summonerName || '',
    team: rawPlayer.team === 'CHAOS' ? 'CHAOS' : 'ORDER',
    position: normalizeLiveRole(rawPlayer.position),
    isLocal,
    isDead: Boolean(rawPlayer.isDead),
    respawnTimer: Math.round(Number(rawPlayer.respawnTimer || 0)),
    level: Number(rawPlayer.level || 1),
    kills,
    deaths,
    assists,
    kda: `${kills}/${deaths}/${assists}`,
    cs,
    csPerMin,
    wardScore: Math.round(Number(scores.wardScore || 0)),
    itemGold: Math.round(itemGold),
    completedItemsCount,
    items,
    itemIds: [...itemIdsSet],
    powerScore: Math.round(itemGold + kills * 350 - deaths * 200 + assists * 120),
    keystone: ksData
      ? { id: ksId, name: ksData.name, iconUrl: ksData.iconUrl }
      : (rawPlayer.runes?.keystone?.displayName ? { id: ksId, name: rawPlayer.runes.keystone.displayName, iconUrl: '' } : null),
    champion: champ
      ? {
          id: champ.id,
          key: champ.key,
          name: champ.name,
          adaptiveType: champ.adaptiveType,
          positions: champ.positions,
          roles: champ.roles,
          baseStats: champ.baseStats,
          abilityCooldowns: champ.abilityCooldowns,
          attributeRatings: champ.attributeRatings,
          iconUrl: champ.iconUrl,
          splashUrl: `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${champ.key}_0.jpg`
        }
      : {
          id: 0,
          key: 'Unknown',
          name: rawPlayer.championName || 'Desconocido',
          adaptiveType: 'PHYSICAL_DAMAGE',
          positions: [],
          roles: [],
          iconUrl: ''
        }
  };
}

function getLaneStatus(goldDiff, lvlDiff, csDiff, killDiff) {
  const adv = (goldDiff / 150) + (lvlDiff * 3.5) + (csDiff * 0.18) + (killDiff * 2.2);
  if (adv >= 7) return { label: 'Dominando', tone: 'good', dir: 'ally', score: Math.round(adv) };
  if (adv >= 2.5) return { label: 'Por delante', tone: 'good', dir: 'ally', score: Math.round(adv) };
  if (adv <= -7) return { label: 'En apuros', tone: 'bad', dir: 'enemy', score: Math.round(adv) };
  if (adv <= -2.5) return { label: 'Por detrás', tone: 'bad', dir: 'enemy', score: Math.round(adv) };
  return { label: 'Igualado', tone: 'warn', dir: 'even', score: Math.round(adv) };
}

function parseObjectives(eventsList, playerTeamByName, myTeamSide) {
  const ally = { dragons: 0, barons: 0, heralds: 0, grubs: 0, turrets: 0 };
  const enemy = { dragons: 0, barons: 0, heralds: 0, grubs: 0, turrets: 0 };

  for (const ev of eventsList || []) {
    const killerName = String(ev?.KillerName || '');
    let side = playerTeamByName.get(killerName.toLowerCase()) || '';
    if (!side && killerName.includes('ORDER')) side = 'ORDER';
    if (!side && killerName.includes('CHAOS')) side = 'CHAOS';
    if (!side) continue;

    const bucket = side === myTeamSide ? ally : enemy;
    if (ev.EventName === 'DragonKill') bucket.dragons++;
    else if (ev.EventName === 'BaronKill') bucket.barons++;
    else if (ev.EventName === 'HeraldKill') bucket.heralds++;
    else if (ev.EventName === 'HordeKill') bucket.grubs++;
    else if (ev.EventName === 'TurretKilled') bucket.turrets++;
  }

  return { ally, enemy };
}

export async function analyzeLiveGameData(raw, staticData, { awaitCounters = false } = {}) {
  if (!raw || !Array.isArray(raw.allPlayers) || raw.allPlayers.length === 0) {
    return null;
  }

  const gameTime = Math.round(Number(raw.gameData?.gameTime || 0));
  const eventsList = Array.isArray(raw.events?.Events) ? raw.events.Events : [];
  const gameEnded = eventsList.some((ev) => ev?.EventName === 'GameEnd');

  // Reset per-match counter cache when a new game starts or clock resets backwards
  if (!awaitCounters && lastObservedGameTime >= 0 && gameTime + 15 < lastObservedGameTime) {
    clearLiveGameCountersCache();
  }
  if (!awaitCounters) {
    lastObservedGameTime = gameTime;
  }

  const activePlayer = raw.activePlayer || null;

  const enrichedAll = raw.allPlayers.map((p) => enrichPlayer(p, activePlayer, gameTime, staticData));
  const localPlayer = enrichedAll.find((p) => p.isLocal) || enrichedAll[0];
  const myTeamSide = localPlayer?.team || 'ORDER';

  const allyPlayers = enrichedAll.filter((p) => p.team === myTeamSide);
  const enemyPlayers = enrichedAll.filter((p) => p.team !== myTeamSide);
  const enemyChampIds = enemyPlayers.map((p) => p.champion.id).filter(Boolean);

  const allyByRole = assignPlayersToRoles(allyPlayers);
  const enemyByRole = assignPlayersToRoles(enemyPlayers);

  // Fetch OP.GG counters without blocking live polling ticks
  const countersByRole = {};
  if (awaitCounters) {
    await Promise.all(
      ROLES.map(async (role) => {
        const e = enemyByRole[role];
        if (e?.champion?.key && e.champion.id) {
          countersByRole[role] = await fetchOpggCounters({
            opponentKey: e.champion.key,
            role,
            staticData
          }).catch(() => ({}));
        } else {
          countersByRole[role] = {};
        }
      })
    );
  } else {
    for (const role of ROLES) {
      const e = enemyByRole[role];
      if (!e?.champion?.key || !e.champion.id) {
        countersByRole[role] = {};
        continue;
      }
      const cacheKey = `${e.champion.key}:${role}`;
      if (matchCountersCache.has(cacheKey)) {
        countersByRole[role] = matchCountersCache.get(cacheKey);
      } else {
        countersByRole[role] = {};
        if (!inFlightCounters.has(cacheKey)) {
          inFlightCounters.add(cacheKey);
          fetchOpggCounters({ opponentKey: e.champion.key, role, staticData })
            .then((data) => {
              matchCountersCache.set(cacheKey, data || {});
            })
            .catch(() => {
              matchCountersCache.set(cacheKey, {});
            })
            .finally(() => {
              inFlightCounters.delete(cacheKey);
            });
        }
      }
    }
  }

  const lanes = ROLES.map((role) => {
    const ally = allyByRole[role] || null;
    const enemy = enemyByRole[role] || null;
    const isMyLane = Boolean(ally?.isLocal);

    const goldDiff = (ally?.itemGold || 0) - (enemy?.itemGold || 0);
    const csDiff = (ally?.cs || 0) - (enemy?.cs || 0);
    const lvlDiff = (ally?.level || 1) - (enemy?.level || 1);
    const killDiff = ((ally?.kills || 0) - (ally?.deaths || 0)) - ((enemy?.kills || 0) - (enemy?.deaths || 0));
    const status = getLaneStatus(goldDiff, lvlDiff, csDiff, killDiff);

    const oppCounterEntry = (ally?.champion?.id && countersByRole[role]?.[ally.champion.id]) || null;
    const baseInsights = (ally?.champion?.id && enemy?.champion?.id)
      ? buildMatchupInsights({
          champ: staticData.championsById[ally.champion.id],
          opp: staticData.championsById[enemy.champion.id],
          role,
          theirTeamIds: enemyChampIds,
          opggCounterEntry: oppCounterEntry,
          staticData
        })
      : null;

    const liveTips = [];
    const pushLive = (text, tone) => liveTips.push({ text, tone });

    if (enemy && ally) {
      if (enemy.kills >= 4 && enemy.kills - enemy.deaths >= 2) {
        pushLive(`Rival feedeado (${enemy.kda}): evita 1v1 y prioriza defensa o gank coordinado.`, 'bad');
      } else if (ally.kills >= 4 && ally.kills - ally.deaths >= 2) {
        pushLive(`${ally.name} está feed (${ally.kda}): aprovecha su presión en objetivos.`, 'good');
      }

      if (lvlDiff >= 2) {
        pushLive(`Ventaja de +${lvlDiff} niveles: fuerza trades y zona de XP/objetivos.`, 'good');
      } else if (lvlDiff <= -2) {
        pushLive(`Desventaja de ${lvlDiff} niveles: juega seguro bajo torre hasta igualar.`, 'warn');
      } else if (enemy.level >= 6 && ally.level < 6) {
        pushLive(`¡${enemy.champion.name} ya tiene R (Nv ${enemy.level}) y ${ally.champion.name} no!`, 'bad');
      } else if (ally.level >= 6 && enemy.level < 6) {
        pushLive(`Ventaja de definitiva: ${ally.champion.name} (Nv ${ally.level}) vs Nv ${enemy.level}.`, 'good');
      }

      if (goldDiff >= 1000) {
        pushLive(`+${formatGold(goldDiff)} oro en objetos a favor: buen momento para pelear.`, 'good');
      } else if (goldDiff <= -1000) {
        pushLive(`Rival lleva +${formatGold(Math.abs(goldDiff))} oro en objetos: juega alrededor de tu equipo.`, 'bad');
      }

      if (enemy.itemIds.some((id) => ZHONYA_IDS.has(id))) {
        pushLive(`${enemy.champion.name} ya tiene Zhonya: no gastes todo el burst en su estasis.`, 'info');
      }
      if (enemy.itemIds.some((id) => GA_IDS.has(id))) {
        pushLive(`${enemy.champion.name} tiene Ángel de la Guarda activo/comprado.`, 'info');
      }
      if (enemy.itemIds.some((id) => ANTI_HEAL_IDS.has(id))) {
        pushLive(`${enemy.champion.name} lleva cortacuras: tenlo en cuenta en duelos largos.`, 'warn');
      }
    }

    const staticTips = (baseInsights?.tips || []).filter(
      (t) => !liveTips.some((lt) => lt.text === t.text)
    );
    const mergedTips = [...liveTips, ...staticTips].slice(0, 5);
    const headlineTip = mergedTips[0]?.text || 'Línea estable — mantén farm y visión.';

    return {
      role,
      isMyLane,
      ally,
      enemy,
      goldDiff,
      csDiff,
      lvlDiff,
      killDiff,
      status,
      opggWinRate: oppCounterEntry?.play >= 25 ? oppCounterEntry.champWinRate : null,
      opggGames: oppCounterEntry?.play || 0,
      comparison: baseInsights?.comparison || null,
      oppCooldowns: baseInsights?.oppCooldowns || [],
      headlineTip,
      tips: mergedTips
    };
  });

  // Team-wide macro summary
  const playerTeamByName = new Map();
  for (const p of enrichedAll) {
    if (p.name) playerTeamByName.set(p.name.toLowerCase(), p.team);
    if (p.riotId) playerTeamByName.set(p.riotId.toLowerCase(), p.team);
  }
  const objectives = parseObjectives(eventsList, playerTeamByName, myTeamSide);

  const allyKills = allyPlayers.reduce((s, p) => s + p.kills, 0);
  const enemyKills = enemyPlayers.reduce((s, p) => s + p.kills, 0);
  const allyGold = allyPlayers.reduce((s, p) => s + p.itemGold, 0);
  const enemyGold = enemyPlayers.reduce((s, p) => s + p.itemGold, 0);
  const allyCs = allyPlayers.reduce((s, p) => s + p.cs, 0);
  const enemyCs = enemyPlayers.reduce((s, p) => s + p.cs, 0);

  const winCondition = [...allyPlayers].sort((a, b) => b.powerScore - a.powerScore)[0] || null;
  const biggestThreat = [...enemyPlayers].sort((a, b) => b.powerScore - a.powerScore)[0] || null;

  const macroNotes = [];
  if (winCondition) {
    macroNotes.push({
      text: `Win Condition aliada: ${winCondition.champion.name} (${winCondition.kda}, ${formatGold(winCondition.itemGold)}g).`,
      tone: 'good'
    });
  }
  if (biggestThreat) {
    const dt = biggestThreat.champion.adaptiveType === 'MAGIC_DAMAGE' ? 'AP' : 'AD';
    macroNotes.push({
      text: `Mayor amenaza rival: ${biggestThreat.champion.name} (${biggestThreat.kda}, ${dt}, ${formatGold(biggestThreat.itemGold)}g).`,
      tone: 'bad'
    });
  }
  const totalGoldDiff = allyGold - enemyGold;
  if (totalGoldDiff >= 2500) {
    macroNotes.push({ text: `Ventaja global de equipo (+${formatGold(totalGoldDiff)}g): asegura visión y fuerza Barón/Dragón.`, tone: 'good' });
  } else if (totalGoldDiff <= -2500) {
    macroNotes.push({ text: `Desventaja global (${formatGold(totalGoldDiff)}g): evita peleas 5v5 forzadas, busca picks o defiende torres.`, tone: 'warn' });
  }

  if (gameEnded) {
    clearLiveGameCountersCache();
  }

  return {
    inGame: true,
    isDemo: false,
    gameEnded,
    gameTime,
    gameMode: raw.gameData?.gameMode || 'CLASSIC',
    myTeamSide,
    myRole: localPlayer?.position || 'TOP',
    teamOverview: {
      allyKills,
      enemyKills,
      allyGold,
      enemyGold,
      goldDiff: totalGoldDiff,
      allyCs,
      enemyCs,
      objectives,
      winCondition: winCondition
        ? { champName: winCondition.champion.name, iconUrl: winCondition.champion.iconUrl, kda: winCondition.kda, itemGold: winCondition.itemGold }
        : null,
      biggestThreat: biggestThreat
        ? { champName: biggestThreat.champion.name, iconUrl: biggestThreat.champion.iconUrl, kda: biggestThreat.kda, itemGold: biggestThreat.itemGold }
        : null,
      macroNotes
    },
    lanes
  };
}

export async function fetchLiveGameSnapshot(staticData) {
  const raw = await fetchRawLiveGame();
  if (!raw) return null;
  return analyzeLiveGameData(raw, staticData);
}

export async function buildDemoLiveGame(staticData) {
  const mk = (rawKey, name, team, pos, lvl, k, d, a, cs, itemIds, keystoneId, isDead = false) => ({
    rawChampionName: `game_character_displayname_${rawKey}`,
    championName: rawKey,
    riotId: `${name}#EUW`,
    riotIdGameName: name,
    summonerName: name,
    team,
    position: pos,
    level: lvl,
    isDead,
    respawnTimer: isDead ? 18 : 0,
    scores: { kills: k, deaths: d, assists: a, creepScore: cs, wardScore: 12 },
    runes: { keystone: { id: keystoneId, displayName: '' } },
    items: itemIds.map((id, slot) => ({ itemID: Number(id), count: 1, slot, price: 0 }))
  });

  const demoRaw = {
    gameData: { gameMode: 'CLASSIC', gameTime: 1005 },
    activePlayer: { riotId: 'XLR8#EUW', riotIdGameName: 'XLR8', summonerName: 'XLR8' },
    events: {
      Events: [
        { EventName: 'DragonKill', KillerName: 'Talon' },
        { EventName: 'DragonKill', KillerName: 'Fizz' },
        { EventName: 'TurretKilled', KillerName: 'XLR8' }
      ]
    },
    allPlayers: [
      mk('Mordekaiser', 'XLR8', 'ORDER', 'TOP', 11, 4, 1, 2, 146, ['1054', '3116', '4633', '3047'], 8010),
      mk('Talon', 'ShadowJgl', 'ORDER', 'JUNGLE', 10, 3, 2, 4, 118, ['1101', '3142', '3158', '6692'], 8112),
      mk('KSante', 'MidWall', 'ORDER', 'MIDDLE', 10, 1, 2, 3, 134, ['1054', '3047', '3075'], 8437),
      mk('KogMaw', 'HyperADC', 'ORDER', 'BOTTOM', 10, 5, 1, 3, 158, ['1055', '3006', '3124', '3153'], 8008),
      mk('Morgana', 'BindSup', 'ORDER', 'UTILITY', 8, 1, 3, 7, 26, ['3870', '3157', '3158'], 8229),

      mk('Malphite', 'RockTop', 'CHAOS', 'TOP', 9, 1, 4, 1, 109, ['1054', '3047', '3068'], 8229, true),
      mk('Fizz', 'FishJgl', 'CHAOS', 'JUNGLE', 11, 5, 1, 2, 112, ['1101', '3100', '3157', '3020'], 8112),
      mk('Smolder', 'BabyDrag', 'CHAOS', 'MIDDLE', 10, 2, 1, 2, 148, ['1055', '3508', '3009'], 8005),
      mk('Ezreal', 'PewBot', 'CHAOS', 'BOTTOM', 9, 1, 3, 2, 131, ['1055', '3078', '3004'], 8005),
      mk('Senna', 'MistSup', 'CHAOS', 'UTILITY', 8, 0, 5, 4, 34, ['3869', '3009'], 8005)
    ]
  };

  const analyzed = await analyzeLiveGameData(demoRaw, staticData, { awaitCounters: true });
  return { ...analyzed, isDemo: true, gameEnded: false };
}
