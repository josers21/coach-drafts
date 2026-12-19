function isTankLike(champ) {
  const roles = champ.roles || [];
  return (
    (champ.attributeRatings?.toughness ?? 1) >= 2 &&
    (roles.includes('TANK') || roles.includes('VANGUARD') || roles.includes('WARDEN') || roles.includes('JUGGERNAUT') || champ.tags?.includes('Tank'))
  );
}

function hasStrongCc(champ) {
  const roles = champ.roles || [];
  return (
    (champ.attributeRatings?.control ?? 1) >= 2 ||
    roles.includes('VANGUARD') ||
    roles.includes('CATCHER') ||
    roles.includes('WARDEN')
  );
}

function isDiveOrAssassin(champ) {
  const roles = champ.roles || [];
  return roles.includes('ASSASSIN') || roles.includes('DIVER') || champ.tags?.includes('Assassin');
}

function isAntiTank(champ) {
  const roles = champ.roles || [];
  return (
    roles.includes('MARKSMAN') ||
    roles.includes('SKIRMISHER') ||
    roles.includes('BATTLEMAGE') ||
    champ.tags?.includes('Marksman')
  );
}

function summarizeTeam(champIds, staticData) {
  const champs = champIds.map((id) => staticData.championsById[Number(id)]).filter(Boolean);
  let ad = 0;
  let ap = 0;
  let mixed = 0;
  let frontline = 0;
  let ccCount = 0;
  let ranged = 0;
  let melee = 0;

  for (const c of champs) {
    if (c.adaptiveType === 'MAGIC_DAMAGE') ap++;
    else if (c.adaptiveType === 'MIXED_DAMAGE') mixed++;
    else ad++;

    if (isTankLike(c)) frontline++;
    if (hasStrongCc(c)) ccCount++;
    if (c.attackType === 'RANGED') ranged++;
    else melee++;
  }

  const warnings = [];
  if (champs.length >= 2) {
    if (ap === 0 && ad >= 2) warnings.push('Falta daño AP');
    if (ad === 0 && ap >= 2) warnings.push('Falta daño AD');
    if (frontline === 0 && champs.length >= 3) warnings.push('Sin frontline clara');
    if (ccCount === 0 && champs.length >= 3) warnings.push('Poco CC / engage');
  }

  return {
    count: champs.length,
    ad,
    ap,
    mixed,
    frontline,
    ccCount,
    ranged,
    melee,
    warnings
  };
}

export function recommendPicks({
  role = 'MIDDLE',
  myTeamIds = [],
  theirTeamIds = [],
  banIds = [],
  myCurrentChampId = 0,
  opponentId = 0,
  mode = 'tryhard',
  masteries = {},
  settings = {},
  customBuilds = {},
  opggCounters = {},
  opggTiers = {},
  staticData
}) {
  if (!staticData?.championsList) {
    return {
      teamSummary: summarizeTeam([], staticData || { championsById: {} }),
      hasRealMatchupData: false,
      hasOpggTiers: false,
      recommendations: []
    };
  }

  const normalizedRole = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'SUPPORT'].includes(role) ? role : 'MIDDLE';
  const pinnedMains = new Set(settings?.pinnedMains?.[normalizedRole] || []);
  const wantToTry = new Set(settings?.wantToTry?.[normalizedRole] || []);

  const allyOtherIds = myTeamIds
    .map(Number)
    .filter((id) => id > 0 && id !== Number(myCurrentChampId));
  const enemyIds = theirTeamIds.map(Number).filter((id) => id > 0);
  const blockedIds = new Set([
    ...banIds.map(Number).filter((id) => id > 0),
    ...allyOtherIds,
    ...enemyIds
  ]);

  const allySummary = summarizeTeam(allyOtherIds, staticData);
  const enemyChamps = enemyIds.map((id) => staticData.championsById[id]).filter(Boolean);
  const laneOpponent = opponentId ? staticData.championsById[Number(opponentId)] : null;
  const hasRealMatchupData = Boolean(laneOpponent && Object.keys(opggCounters || {}).length > 0);
  const hasOpggTiers = Object.keys(opggTiers || {}).length > 0;

  const hasMasteryData = Object.keys(masteries || {}).length > 0;
  const topMasteryIds = new Set(
    Object.values(masteries || {})
      .sort((a, b) => b.championPoints - a.championPoints)
      .slice(0, 6)
      .map((m) => m.championId)
  );

  const enemyTanks = enemyChamps.filter(isTankLike).length;
  const enemyDivers = enemyChamps.filter(isDiveOrAssassin).length;
  const enemyImmobileSquishy = enemyChamps.filter(
    (c) => (c.attributeRatings?.mobility ?? 1) <= 1 && (c.attributeRatings?.toughness ?? 1) <= 1
  ).length;
  const enemyHeavyAd = enemyChamps.filter((c) => c.adaptiveType === 'PHYSICAL_DAMAGE').length >= 3;
  const enemyHeavyAp = enemyChamps.filter((c) => c.adaptiveType === 'MAGIC_DAMAGE').length >= 3;

  const isTryhard = mode !== 'variado';
  const useMasteries = settings?.useMasteries !== false;
  const weights = hasOpggTiers
    ? (!useMasteries
        ? (hasRealMatchupData
            ? { mastery: 0, matchup: 0.46, tier: 0.24, comp: 0.30 }
            : { mastery: 0, matchup: 0.22, tier: 0.40, comp: 0.38 })
        : (isTryhard
            ? (hasRealMatchupData
                ? { mastery: 0.32, matchup: 0.34, tier: 0.16, comp: 0.18 }
                : { mastery: 0.38, matchup: 0.14, tier: 0.24, comp: 0.24 })
            : (hasRealMatchupData
                ? { mastery: 0.06, matchup: 0.44, tier: 0.24, comp: 0.26 }
                : { mastery: 0.08, matchup: 0.22, tier: 0.38, comp: 0.32 })))
    : (!useMasteries
        ? (hasRealMatchupData
            ? { mastery: 0, matchup: 0.62, tier: 0, comp: 0.38 }
            : { mastery: 0, matchup: 0.42, tier: 0, comp: 0.58 })
        : (hasRealMatchupData
            ? (isTryhard
                ? { mastery: 0.36, matchup: 0.40, tier: 0, comp: 0.24 }
                : { mastery: 0.08, matchup: 0.57, tier: 0, comp: 0.35 })
            : (isTryhard
                ? { mastery: 0.46, matchup: 0.22, tier: 0, comp: 0.32 }
                : { mastery: 0.10, matchup: 0.40, tier: 0, comp: 0.50 })));

  const candidates = staticData.championsList.filter((champ) => {
    if (blockedIds.has(champ.id)) return false;
    const inRole = champ.positions.includes(normalizedRole);
    const inOpgg = Boolean(opggTiers?.[champ.id]);
    const inUserLists = pinnedMains.has(champ.id) || wantToTry.has(champ.id);
    return inRole || inOpgg || inUserLists;
  });

  const scored = candidates.map((champ) => {
    const reasons = [];
    const mInfo = masteries?.[champ.id] || { championLevel: 0, championPoints: 0 };
    const pts = mInfo.championPoints || 0;
    const lvl = mInfo.championLevel || 0;
    const isMain = pinnedMains.has(champ.id);
    const isWantTry = wantToTry.has(champ.id);

    // 1. Mastery & pool score (0-100)
    let masteryScore = 50;
    if (useMasteries && hasMasteryData) {
      const logScore = ((Math.log10(pts + 1000) - 3) / 2.4) * 85;
      masteryScore = Math.max(8, Math.min(95, logScore));
      if (lvl >= 7) masteryScore = Math.min(100, masteryScore + 8);
      else if (lvl >= 5) masteryScore = Math.min(100, masteryScore + 4);
    }

    if (useMasteries) {
      if (isMain) {
        masteryScore = Math.min(100, masteryScore + 22);
        reasons.push({ text: 'Main fijado', tone: 'good' });
      } else if (hasMasteryData && pts >= 50000) {
        reasons.push({ text: `Alta maestría (${Math.round(pts / 1000)}k)`, tone: 'good' });
      }

      if (isTryhard && hasMasteryData && pts < 15000 && !isMain) {
        masteryScore = Math.max(0, masteryScore - 22);
      }
      if (!isTryhard) {
        if (isWantTry) {
          masteryScore = Math.min(100, masteryScore + 35);
          reasons.push({ text: 'En tu lista para probar', tone: 'accent' });
        } else if (hasMasteryData && !topMasteryIds.has(champ.id)) {
          masteryScore = Math.min(100, masteryScore + 18);
        }
      }
    }

    // 2. Team composition score (0-100)
    let compScore = 54;
    const isAp = champ.adaptiveType === 'MAGIC_DAMAGE';
    const isAd = champ.adaptiveType === 'PHYSICAL_DAMAGE';

    if (allySummary.count >= 1) {
      if (allySummary.ap === 0 && allySummary.ad >= 2 && isAp) {
        compScore += 18;
        reasons.push({ text: 'Aporta daño AP que falta', tone: 'good' });
      } else if (allySummary.ad === 0 && allySummary.ap >= 2 && isAd) {
        compScore += 18;
        reasons.push({ text: 'Aporta daño AD que falta', tone: 'good' });
      } else if (allySummary.ad >= 3 && isAd) {
        compScore -= 18;
        reasons.push({ text: 'Riesgo de equipo full AD', tone: 'warn' });
      } else if (allySummary.ap >= 3 && isAp) {
        compScore -= 18;
        reasons.push({ text: 'Riesgo de equipo full AP', tone: 'warn' });
      }

      if (allySummary.frontline === 0 && ['TOP', 'JUNGLE', 'SUPPORT'].includes(normalizedRole) && isTankLike(champ)) {
        compScore += 18;
        reasons.push({ text: 'Aporta frontline', tone: 'good' });
      }

      if (allySummary.ccCount <= 1 && hasStrongCc(champ)) {
        compScore += 14;
        reasons.push({ text: 'Aporta CC / engage', tone: 'good' });
      }
    }
    compScore = Math.max(0, Math.min(100, compScore));

    // 3. Matchup & enemy draft response (0-100)
    let teamDraftScore = 54;
    if (enemyChamps.length > 0) {
      if (enemyTanks >= 2 && isAntiTank(champ)) {
        teamDraftScore += 18;
        reasons.push({ text: 'Fuerte vs tanques', tone: 'good' });
      } else if (enemyTanks >= 2 && isDiveOrAssassin(champ) && isAd) {
        teamDraftScore -= 12;
      }

      if (enemyDivers >= 2 && (hasStrongCc(champ) || isTankLike(champ) || champ.roles.includes('WARDEN'))) {
        teamDraftScore += 16;
        reasons.push({ text: 'Frena dive y asesinos', tone: 'good' });
      }

      if (enemyImmobileSquishy >= 2 && (isDiveOrAssassin(champ) || (champ.attributeRatings?.mobility ?? 1) >= 3 || champ.roles.includes('VANGUARD'))) {
        teamDraftScore += 14;
        reasons.push({ text: 'Castiga carries inmóviles', tone: 'good' });
      }

      if (enemyHeavyAd && isTankLike(champ)) {
        teamDraftScore += 8;
      }
      if (enemyHeavyAp && champ.roles.includes('WARDEN')) {
        teamDraftScore += 8;
      }
    }

    const counterEntry = laneOpponent ? opggCounters?.[champ.id] : null;
    const hasCounterWr = Boolean(counterEntry && counterEntry.play >= 25);

    if (!hasCounterWr && laneOpponent) {
      const oppMeleeImmobile = laneOpponent.attackType === 'MELEE' && (laneOpponent.attributeRatings?.mobility ?? 1) <= 1;
      const oppAssassin = isDiveOrAssassin(laneOpponent);
      if (champ.attackType === 'RANGED' && oppMeleeImmobile && normalizedRole === 'TOP') {
        teamDraftScore += 6;
        reasons.push({ text: `Presión de rango vs ${laneOpponent.name}`, tone: 'neutral' });
      }
      if (oppAssassin && (isTankLike(champ) || hasStrongCc(champ) || champ.roles.includes('BATTLEMAGE'))) {
        teamDraftScore += 10;
        reasons.push({ text: `Seguro vs ${laneOpponent.name}`, tone: 'good' });
      }
    }

    if (laneOpponent && customBuilds?.[`${champ.id}:${laneOpponent.id}`]) {
      teamDraftScore += 8;
      reasons.push({ text: `Preset OTP vs ${laneOpponent.name}`, tone: 'accent' });
    }

    if (champ.positions[0] === normalizedRole) {
      teamDraftScore += 3;
    }

    teamDraftScore = Math.max(0, Math.min(100, teamDraftScore));

    let matchupScore = teamDraftScore;
    let hardCounterPenalty = 0;

    if (hasCounterWr && laneOpponent) {
      const swr = counterEntry.smoothedWinRate;
      const rawWr = counterEntry.champWinRate;
      const laneScore = swr >= 50
        ? Math.min(100, 52 + (swr - 50) * 7.5)
        : Math.max(0, 52 - (50 - swr) * 9.5);

      matchupScore = Math.round(laneScore * 0.78 + teamDraftScore * 0.22);

      if (swr >= 52.5) {
        reasons.unshift({ text: `Counter fuerte (${rawWr.toFixed(1)}% WR vs ${laneOpponent.name})`, tone: 'good' });
      } else if (swr >= 50.8) {
        reasons.unshift({ text: `Buen matchup (${rawWr.toFixed(1)}% WR vs ${laneOpponent.name})`, tone: 'good' });
      } else if (swr <= 47.5) {
        reasons.unshift({ text: `Mal matchup (${rawWr.toFixed(1)}% WR vs ${laneOpponent.name})`, tone: 'bad' });
        hardCounterPenalty = Math.min(26, (47.5 - swr) * 5.0);
      } else if (swr < 49.0) {
        reasons.unshift({ text: `Matchup difícil (${rawWr.toFixed(1)}% WR vs ${laneOpponent.name})`, tone: 'warn' });
      }
    }

    matchupScore = Math.max(0, Math.min(100, matchupScore));

    // 4. OP.GG Tier score (0-100)
    const tierEntry = hasOpggTiers ? opggTiers?.[champ.id] : null;
    let tierScore = 50;
    if (hasOpggTiers) {
      if (tierEntry) {
        const baseByTier = { 0: 96, 1: 86, 2: 72, 3: 56, 4: 38, 5: 20 };
        const base = baseByTier[tierEntry.tier] ?? 50;
        const wrAdj = Math.max(-6, Math.min(6, (tierEntry.winRate - 50) * 1.5));
        tierScore = Math.max(0, Math.min(100, base + wrAdj));
        if (tierEntry.tier === 0) {
          reasons.push({ text: 'OP en OP.GG', tone: 'good' });
        } else if (tierEntry.tier === 1) {
          reasons.push({ text: 'Tier 1 en OP.GG', tone: 'good' });
        } else if (tierEntry.tier === 5) {
          reasons.push({ text: 'Tier 5 (flojo en el parche)', tone: 'warn' });
        }
      } else {
        tierScore = (isMain || isWantTry) ? 45 : 22;
      }
    }

    let total = Math.round(
      masteryScore * weights.mastery +
      compScore * weights.comp +
      matchupScore * weights.matchup +
      tierScore * weights.tier -
      hardCounterPenalty
    );

    if (hasCounterWr && counterEntry.smoothedWinRate < 46.5) {
      total = Math.min(total, 58);
    }

    if (reasons.length === 0) {
      reasons.push({ text: `Encaja sólido en ${normalizedRole}`, tone: 'neutral' });
    }

    return {
      championId: champ.id,
      key: champ.key,
      name: champ.name,
      title: champ.title || '',
      iconUrl: champ.iconUrl,
      splashUrl: `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${champ.key}_0.jpg`,
      loadingUrl: `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${champ.key}_0.jpg`,
      subScores: {
        matchup: Math.round(matchupScore),
        comp: Math.round(compScore),
        tier: Math.round(tierScore),
        mastery: Math.round(masteryScore)
      },
      score: Math.max(1, Math.min(99, total)),
      masteryLevel: lvl,
      masteryPoints: pts,
      isMain,
      isWantTry,
      adaptiveType: champ.adaptiveType,
      roles: champ.roles,
      matchupWinRate: hasCounterWr ? counterEntry.champWinRate : null,
      matchupGames: hasCounterWr ? counterEntry.play : 0,
      opggTier: tierEntry ? tierEntry.tier : null,
      opggTierLabel: tierEntry ? tierEntry.tierLabel : null,
      opggRank: tierEntry ? tierEntry.rank : null,
      opggTierWinRate: tierEntry ? tierEntry.winRate : null,
      hasCustomBuild: Boolean(
        (laneOpponent && customBuilds?.[`${champ.id}:${laneOpponent.id}`]) ||
        customBuilds?.[`${champ.id}:ANY`]
      ),
      reasons: reasons.slice(0, 3)
    };
  });

  scored.sort((a, b) => b.score - a.score || b.masteryPoints - a.masteryPoints);

  return {
    role: normalizedRole,
    mode: isTryhard ? 'tryhard' : 'variado',
    useMasteries,
    hasRealMatchupData,
    hasOpggTiers,
    teamSummary: allySummary,
    recommendations: scored.slice(0, 12)
  };
}
