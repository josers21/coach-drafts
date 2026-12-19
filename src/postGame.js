const QUEUE_LABELS = {
  400: 'Normal Reclut.',
  420: 'Solo/Duo',
  430: 'Normal Oculta',
  440: 'Flex',
  450: 'ARAM',
  490: 'Partida Rápida',
  700: 'Clash',
  870: 'Co-op IA',
  880: 'Co-op IA',
  890: 'Co-op IA',
  900: 'URF',
  1700: 'Arena',
  1900: 'URF'
};

const ROLE_ORDER = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'SUPPORT'];

function normalizeTimelineRole(lane, role) {
  const l = String(lane || '').toUpperCase();
  const r = String(role || '').toUpperCase();
  if (l === 'TOP') return 'TOP';
  if (l === 'JUNGLE') return 'JUNGLE';
  if (l === 'MIDDLE' || l === 'MID') return 'MIDDLE';
  if (l === 'BOTTOM' || l === 'BOT') {
    if (r === 'SUPPORT' || r === 'DUO_SUPPORT') return 'SUPPORT';
    return 'BOTTOM';
  }
  if (r === 'SUPPORT' || r === 'DUO_SUPPORT') return 'SUPPORT';
  if (r === 'CARRY' || r === 'DUO_CARRY') return 'BOTTOM';
  return '';
}

function multikillLabel(val) {
  const n = Number(val || 0);
  if (n >= 5) return 'Pentakill';
  if (n === 4) return 'Cuadrakill';
  if (n === 3) return 'Triplekill';
  if (n === 2) return 'Doblekill';
  return '';
}

function matchIsLocal(playerInfo, summoner) {
  if (!playerInfo || !summoner) return false;
  if (summoner.puuid && playerInfo.puuid && String(playerInfo.puuid).toLowerCase() === String(summoner.puuid).toLowerCase()) {
    return true;
  }
  if (summoner.summonerId && Number(playerInfo.summonerId) === Number(summoner.summonerId)) {
    return true;
  }
  const pName = String(playerInfo.gameName || playerInfo.summonerName || '').toLowerCase();
  const sName = String(summoner.gameName || '').toLowerCase();
  if (pName && sName && pName === sName) {
    return true;
  }
  return false;
}

function computePerformanceGrade({ win, kdaRatio, kpPct, csPerMin, dmgSharePct, visionPerMin, role, deaths, durationMin }) {
  const isSupport = role === 'SUPPORT';
  const kdaScore = Math.min(35, (kdaRatio / 4.5) * 28);
  const kpScore = Math.min(20, (kpPct / 65) * 18);
  const csTarget = isSupport ? 1.8 : 7.5;
  const csScore = isSupport ? Math.min(10, (csPerMin / csTarget) * 8) : Math.min(18, (csPerMin / csTarget) * 16);
  const dmgTarget = isSupport ? 14 : 26;
  const dmgScore = isSupport ? Math.min(12, (dmgSharePct / dmgTarget) * 10) : Math.min(18, (dmgSharePct / dmgTarget) * 16);
  const visTarget = isSupport ? 1.8 : 0.85;
  const visScore = isSupport ? Math.min(20, (visionPerMin / visTarget) * 18) : Math.min(10, (visionPerMin / visTarget) * 8);
  const winBonus = win ? 6 : 0;
  const deathsPer10 = (deaths / Math.max(1, durationMin)) * 10;
  const deathPenalty = Math.max(0, (deathsPer10 - 2.2) * 3.5);

  const score = Math.round(Math.max(0, Math.min(100, kdaScore + kpScore + csScore + dmgScore + visScore + winBonus - deathPenalty)));
  let letter = 'D';
  if (score >= 86) letter = 'S+';
  else if (score >= 76) letter = 'S';
  else if (score >= 62) letter = 'A';
  else if (score >= 48) letter = 'B';
  else if (score >= 34) letter = 'C';

  return { letter, score };
}

function buildInsights({ me, laneOpp, myTeamTotals, enemyTeamTotals, durationMin, allyTeam, enemyTeam }) {
  const strengths = [];
  const improvements = [];
  const badges = [];
  const isSupport = me.role === 'SUPPORT';

  if (me.win) badges.push({ label: 'Victoria', tone: 'good' });
  if (me.multikillLabel) badges.push({ label: me.multikillLabel, tone: 'gold' });

  const bestAllyScore = [...allyTeam].sort((a, b) => b.impactScore - a.impactScore)[0];
  if (bestAllyScore && bestAllyScore.participantId === me.participantId) {
    badges.push({ label: me.win ? 'MVP de tu equipo' : 'Mejor de tu equipo', tone: 'gold' });
  }

  const maxDmgAll = Math.max(...[...allyTeam, ...enemyTeam].map((p) => p.damageToChamps), 1);
  if (me.damageToChamps === maxDmgAll && me.damageToChamps > 0) {
    badges.push({ label: 'Máximo daño', tone: 'accent' });
  }

  const maxVisAll = Math.max(...[...allyTeam, ...enemyTeam].map((p) => p.visionScore), 1);
  if (me.visionScore === maxVisAll && me.visionScore >= 20) {
    badges.push({ label: 'Control de visión', tone: 'accent' });
  }

  const maxCsTeam = Math.max(...allyTeam.map((p) => p.cs), 1);
  if (!isSupport && me.cs === maxCsTeam && me.csPerMin >= 6.8) {
    badges.push({ label: 'Mejor farm', tone: 'good' });
  }

  if (me.kdaRatio >= 4.5 && me.deaths <= 3) {
    badges.push({ label: 'KDA limpio', tone: 'good' });
    strengths.push(`Gran eficiencia en peleas (${me.kda}, KDA ${me.kdaRatio}) muriendo muy poco.`);
  } else if (me.kdaRatio >= 3.0) {
    strengths.push(`Buen balance ofensivo/defensivo con KDA de ${me.kdaRatio}.`);
  }

  if (me.damageSharePct >= (isSupport ? 14 : 26)) {
    strengths.push(`Alto impacto de daño: aportaste el ${me.damageSharePct}% del daño total de tu equipo.`);
  } else if (!isSupport && me.damageSharePct < 15 && durationMin >= 18) {
    improvements.push(`Participación de daño baja (${me.damageSharePct}% del equipo): busca más pokes y trades antes de objetivos.`);
  }

  if (me.killParticipationPct >= 60) {
    strengths.push(`Gran presencia en el mapa: ${me.killParticipationPct}% de participación en kills.`);
  } else if (me.killParticipationPct < 38 && durationMin >= 18) {
    improvements.push(`Poca presencia en peleas (${me.killParticipationPct}% KP): intenta rotar antes a dragones y escaramuzas.`);
  }

  if (!isSupport) {
    if (me.csPerMin >= 7.2) {
      strengths.push(`Ritmo de farmeo excelente (${me.csPerMin} CS/min, ${me.cs} total).`);
    } else if (me.csPerMin < 5.2 && durationMin >= 15) {
      improvements.push(`Farmeo mejorable (${me.csPerMin} CS/min): recoge olas laterales entre objetivos para no perder oro.`);
    }
  }

  const visTarget = isSupport ? 1.5 : 0.75;
  if (me.visionPerMin >= visTarget) {
    strengths.push(`Buena visión (${me.visionScore} pts · ${me.visionPerMin}/min).`);
  } else if (durationMin >= 15) {
    improvements.push(`Visión baja (${me.visionScore} pts · ${me.visionPerMin}/min): recuerda comprar control wards y usar el trinket.`);
  }

  const deathsPer10 = (me.deaths / Math.max(1, durationMin)) * 10;
  if (deathsPer10 >= 2.8) {
    improvements.push(`Demasiadas muertes (${me.deaths} en ${Math.round(durationMin)} min): cuida el posicionamiento y respeta CDs rivales.`);
  }

  if (me.turretKills >= 2) {
    strengths.push(`Buena presión de estructura (${me.turretKills} torres destruidas).`);
  }

  if (laneOpp) {
    const goldDiff = me.goldEarned - laneOpp.goldEarned;
    const csDiff = me.cs - laneOpp.cs;
    if (goldDiff >= 1500) {
      strengths.push(`Superaste a ${laneOpp.championName} por +${(goldDiff / 1000).toFixed(1)}k de oro${csDiff > 0 ? ` y +${csDiff} CS` : ''}.`);
    } else if (goldDiff <= -1500) {
      improvements.push(`${laneOpp.championName} te sacó +${(Math.abs(goldDiff) / 1000).toFixed(1)}k de oro${csDiff < -10 ? ` y ${Math.abs(csDiff)} CS` : ''}: revisa los primeros 10 minutos de línea.`);
    }
  }

  if (enemyTeamTotals.barons > myTeamTotals.barons && !me.win) {
    improvements.push(`El rival controló más Barones (${enemyTeamTotals.barons} vs ${myTeamTotals.barons}).`);
  }

  if (strengths.length === 0) {
    strengths.push(`Partida sólida con ${me.championName} (${me.kda}, ${me.goldEarned.toLocaleString('es-ES')}g).`);
  }
  if (improvements.length === 0) {
    improvements.push('Rendimiento muy completo. Mantén esta consistencia en visión y control de oleadas.');
  }

  return {
    strengths: strengths.slice(0, 4),
    improvements: improvements.slice(0, 4),
    badges: badges.slice(0, 5)
  };
}

function mapRecentSummary(g, summoner, staticData) {
  const identities = new Map();
  for (const pi of g?.participantIdentities || []) {
    identities.set(pi.participantId, pi.player || {});
  }
  const participants = Array.isArray(g?.participants) ? g.participants : [];
  let me = participants.find((p) => matchIsLocal(identities.get(p.participantId), summoner));
  if (!me) me = participants[0];
  if (!me) return null;

  const champ = staticData?.championsById?.[Number(me.championId)];
  const stats = me.stats || {};
  return {
    gameId: Number(g.gameId),
    queueId: Number(g.queueId || 0),
    queueLabel: QUEUE_LABELS[Number(g.queueId)] || 'Grieta',
    durationSec: Number(g.gameDuration || 0),
    gameCreationDate: g.gameCreationDate || '',
    championId: Number(me.championId || 0),
    championName: champ?.name || `Champ ${me.championId}`,
    championIcon: champ?.iconUrl || '',
    win: Boolean(stats.win),
    kda: `${Number(stats.kills || 0)}/${Number(stats.deaths || 0)}/${Number(stats.assists || 0)}`
  };
}

export function buildPostGameSummary(fullGame, summoner, staticData, recentList = []) {
  if (!fullGame || !Array.isArray(fullGame.participants) || fullGame.participants.length === 0) {
    return null;
  }

  const durationSec = Number(fullGame.gameDuration || 0);
  const durationMin = Math.max(1, durationSec / 60);

  const identityByPid = new Map();
  for (const pi of fullGame.participantIdentities || []) {
    identityByPid.set(pi.participantId, pi.player || {});
  }

  const rawParticipants = fullGame.participants.map((p) => {
    const info = identityByPid.get(p.participantId) || {};
    const stats = p.stats || {};
    const champ = staticData?.championsById?.[Number(p.championId)] || null;
    const kills = Number(stats.kills || 0);
    const deaths = Number(stats.deaths || 0);
    const assists = Number(stats.assists || 0);
    const kdaRatio = deaths === 0 ? Number((kills + assists).toFixed(2)) : Number(((kills + assists) / deaths).toFixed(2));
    const cs = Number(stats.totalMinionsKilled || 0) + Number(stats.neutralMinionsKilled || 0);
    const csPerMin = Number((cs / durationMin).toFixed(1));
    const goldEarned = Number(stats.goldEarned || 0);
    const goldPerMin = Math.round(goldEarned / durationMin);
    const damageToChamps = Number(stats.totalDamageDealtToChampions || 0);
    const damageTaken = Number(stats.totalDamageTaken || 0);
    const visionScore = Number(stats.visionScore || 0);
    const visionPerMin = Number((visionScore / durationMin).toFixed(2));
    const turretKills = Number(stats.turretKills || 0);
    const ksId = Number(stats.perk0 || 0);
    const ks = ksId ? staticData?.runesById?.[ksId] : null;
    const role = normalizeTimelineRole(p.timeline?.lane, p.timeline?.role);

    const items = [];
    for (let i = 0; i <= 6; i++) {
      const id = Number(stats[`item${i}`] || 0);
      if (id <= 0) continue;
      const staticItem = staticData?.itemsById?.[String(id)];
      items.push({
        id: String(id),
        name: staticItem?.name || `Item ${id}`,
        iconUrl: staticItem?.iconUrl || `https://ddragon.leagueoflegends.com/cdn/${staticData?.version || '16.24.1'}/img/item/${id}.png`,
        isTrinket: i === 6
      });
    }

    const displayName = info.gameName
      ? (info.tagLine ? `${info.gameName}#${info.tagLine}` : info.gameName)
      : (info.summonerName || champ?.name || 'Invocador');

    return {
      participantId: Number(p.participantId),
      teamId: Number(p.teamId || 100),
      name: info.gameName || info.summonerName || champ?.name || 'Invocador',
      displayName,
      isLocal: matchIsLocal(info, summoner),
      championId: Number(p.championId || 0),
      championKey: champ?.key || '',
      championName: champ?.name || `Champ ${p.championId}`,
      championIcon: champ?.iconUrl || '',
      splashUrl: champ ? `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${champ.key}_0.jpg` : '',
      role,
      level: Number(stats.champLevel || 1),
      win: Boolean(stats.win),
      kills,
      deaths,
      assists,
      kda: `${kills}/${deaths}/${assists}`,
      kdaRatio,
      cs,
      csPerMin,
      goldEarned,
      goldPerMin,
      damageToChamps,
      damageTaken,
      visionScore,
      visionPerMin,
      turretKills,
      multikillLabel: multikillLabel(stats.largestMultiKill),
      keystone: ks ? { id: ksId, name: ks.name, iconUrl: ks.iconUrl } : null,
      items
    };
  });

  const localPlayer = rawParticipants.find((p) => p.isLocal) || rawParticipants[0];
  const myTeamId = localPlayer.teamId;

  const teamStatsMap = new Map();
  for (const t of fullGame.teams || []) {
    teamStatsMap.set(Number(t.teamId), t);
  }

  const aggregateTeam = (list, teamId) => {
    const tObj = teamStatsMap.get(teamId) || {};
    return {
      teamId,
      win: String(tObj.win || '').toLowerCase() === 'win' || Boolean(list[0]?.win),
      kills: list.reduce((s, p) => s + p.kills, 0),
      deaths: list.reduce((s, p) => s + p.deaths, 0),
      assists: list.reduce((s, p) => s + p.assists, 0),
      gold: list.reduce((s, p) => s + p.goldEarned, 0),
      damage: list.reduce((s, p) => s + p.damageToChamps, 0),
      dragons: Number(tObj.dragonKills || 0),
      barons: Number(tObj.baronKills || 0),
      towers: Number(tObj.towerKills || 0),
      heralds: Number(tObj.riftHeraldKills || 0),
      grubs: Number(tObj.hordeKills || 0)
    };
  };

  const sortTeam = (list) => list.slice().sort((a, b) => {
    const ia = ROLE_ORDER.indexOf(a.role);
    const ib = ROLE_ORDER.indexOf(b.role);
    if (ia >= 0 && ib >= 0 && ia !== ib) return ia - ib;
    return b.damageToChamps - a.damageToChamps;
  });

  const allyTeam = sortTeam(rawParticipants.filter((p) => p.teamId === myTeamId));
  const enemyTeam = sortTeam(rawParticipants.filter((p) => p.teamId !== myTeamId));
  const myTeamTotals = aggregateTeam(allyTeam, myTeamId);
  const enemyTeamTotals = aggregateTeam(enemyTeam, myTeamId === 100 ? 200 : 100);
  const maxDamageInGame = Math.max(...rawParticipants.map((p) => p.damageToChamps), 1);

  const decorate = (p, teamTotals) => {
    const damageSharePct = teamTotals.damage > 0 ? Math.round((p.damageToChamps / teamTotals.damage) * 100) : 0;
    const killParticipationPct = teamTotals.kills > 0 ? Math.round(((p.kills + p.assists) / teamTotals.kills) * 100) : 0;
    const impactScore = p.kdaRatio * 12 + damageSharePct * 1.1 + killParticipationPct * 0.45 + p.visionPerMin * 8 + p.csPerMin * 1.4;
    return {
      ...p,
      damageSharePct,
      killParticipationPct,
      impactScore: Math.round(impactScore)
    };
  };

  const allyDecorated = allyTeam.map((p) => decorate(p, myTeamTotals));
  const enemyDecorated = enemyTeam.map((p) => decorate(p, enemyTeamTotals));
  const me = allyDecorated.find((p) => p.participantId === localPlayer.participantId) || allyDecorated[0];
  const laneOpp = me.role ? enemyDecorated.find((p) => p.role === me.role) || null : null;

  const grade = computePerformanceGrade({
    win: me.win,
    kdaRatio: me.kdaRatio,
    kpPct: me.killParticipationPct,
    csPerMin: me.csPerMin,
    dmgSharePct: me.damageSharePct,
    visionPerMin: me.visionPerMin,
    role: me.role,
    deaths: me.deaths,
    durationMin
  });

  const insights = buildInsights({
    me,
    laneOpp,
    myTeamTotals,
    enemyTeamTotals,
    durationMin,
    allyTeam: allyDecorated,
    enemyTeam: enemyDecorated
  });

  const recentMatches = (Array.isArray(recentList) ? recentList : [])
    .slice(0, 5)
    .map((g) => mapRecentSummary(g, summoner, staticData))
    .filter(Boolean);

  return {
    available: true,
    gameId: Number(fullGame.gameId),
    queueId: Number(fullGame.queueId || 0),
    queueLabel: QUEUE_LABELS[Number(fullGame.queueId)] || 'Grieta',
    gameMode: fullGame.gameMode || 'CLASSIC',
    durationSec,
    gameCreationDate: fullGame.gameCreationDate || '',
    win: Boolean(me.win),
    remake: durationSec > 0 && durationSec < 300,
    maxDamageInGame,
    me,
    laneOpp,
    grade,
    badges: insights.badges,
    strengths: insights.strengths,
    improvements: insights.improvements,
    teams: {
      ally: myTeamTotals,
      enemy: enemyTeamTotals
    },
    participants: {
      ally: allyDecorated,
      enemy: enemyDecorated
    },
    recentMatches
  };
}
