const ROLE_LABELS = {
  TOP: 'Top',
  JUNGLE: 'Jungla',
  MIDDLE: 'Mid',
  BOTTOM: 'ADC',
  SUPPORT: 'Support'
};

const state = {
  staticData: null,
  championsById: {},
  itemsById: {},
  settings: null,
  status: null,
  liveMode: false,
  role: 'MIDDLE',
  simAllies: [0, 0, 0, 0, 0], // slot 0 = local player
  simEnemies: [0, 0, 0, 0, 0],
  simBans: [],
  simOpponentSlot: -1,
  liveOpponentOverrideId: 0,
  selectedChampId: 0,
  currentBuild: null,
  selectedRuneTab: 0,
  lastRecommendations: null,
  broadcastPage: 0,
  recsViewMode: 'auto', // 'auto' | 'picks' | 'match'
  appView: 'auto', // 'auto' | 'draft' | 'live' | 'summary'
  liveGame: null,
  selectedLiveRole: '',
  postGame: null,
  selectedPostGameId: 0,
  pickerTarget: null,
  presetDraft: null,
  presetActiveBlock: 0
};

const $ = (id) => document.getElementById(id);

function showToast(msg, isError = false) {
  const el = $('toastBanner');
  el.textContent = msg;
  el.classList.toggle('error', isError);
  el.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add('hidden'), 4500);
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Error HTTP ${res.status}`);
  }
  return data;
}

function getEffectiveDraft() {
  const live = state.status?.liveDraft;
  if (live && live.inChampSelect) {
    const role = live.myRole || state.role;
    const myTeamIds = live.myTeam.map((m) => m.championId || m.championPickIntent || 0);
    const theirTeamIds = live.theirTeam.map((e) => e.championId || 0);
    const banIds = live.bans?.allBans || [];
    const myCurrentChampId = live.myChampionId || 0;
    const opponentId = state.liveOpponentOverrideId || live.inferredOpponentId || 0;
    return {
      isLive: true,
      role,
      myTeam: live.myTeam,
      theirTeam: live.theirTeam,
      myTeamIds,
      theirTeamIds,
      banIds,
      myCurrentChampId,
      myLockedIn: Boolean(live.myLockedIn),
      opponentId
    };
  }

  const opponentId = state.simOpponentSlot >= 0 ? (state.simEnemies[state.simOpponentSlot] || 0) : 0;
  return {
    isLive: false,
    role: state.role,
    myTeam: state.simAllies.map((id, i) => ({
      cellId: i,
      championId: id,
      assignedPosition: i === 0 ? state.role : '',
      isLocalPlayer: i === 0
    })),
    theirTeam: state.simEnemies.map((id, i) => ({
      cellId: i,
      championId: id,
      assignedPosition: ''
    })),
    myTeamIds: state.simAllies,
    theirTeamIds: state.simEnemies,
    banIds: state.simBans,
    myCurrentChampId: state.simAllies[0] || 0,
    myLockedIn: false,
    opponentId
  };
}

function applyTheme() {
  const theme = state.settings?.theme === 'broadcast' ? 'broadcast' : 'hextech';
  document.body.classList.toggle('theme-hextech', theme !== 'broadcast');
  document.body.classList.toggle('theme-broadcast', theme === 'broadcast');
  $('btnThemeHextech').classList.toggle('active', theme !== 'broadcast');
  $('btnThemeBroadcast').classList.toggle('active', theme === 'broadcast');
}

function formatGameClock(sec) {
  const s = Math.max(0, Math.round(Number(sec || 0)));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function fmtGold(g) {
  const n = Number(g || 0);
  const sign = n > 0 ? '+' : '';
  if (Math.abs(n) >= 1000) return `${sign}${(n / 1000).toFixed(1)}k`;
  return `${sign}${Math.round(n)}`;
}

function applyAppView() {
  const inGameNow = Boolean(state.status?.inGame);
  const showLive = state.appView === 'live' || (state.appView === 'auto' && inGameNow);
  const showSummary = state.appView === 'summary';
  const showDraft = !showLive && !showSummary;

  document.querySelector('.grid-layout').classList.toggle('hidden', !showDraft);
  $('liveGameView').classList.toggle('hidden', !showLive);
  $('postGameView').classList.toggle('hidden', !showSummary);
  $('btnAppDraft').classList.toggle('active', showDraft);
  $('btnAppLive').classList.toggle('active', showLive);
  $('btnAppSummary').classList.toggle('active', showSummary);
}

function renderHeader() {
  applyTheme();
  applyAppView();
  if (!state.status) return;
  $('patchBadge').textContent = `Parche ${state.status.patch || '...'}`;
  $('ramBadge').textContent = `${state.status.rssMB} MB RAM`;

  const lcuBadge = $('lcuBadge');
  if (state.status.inGame) {
    lcuBadge.className = 'pill pill-online';
    lcuBadge.textContent = `🎮 En Partida · ${formatGameClock(state.status.gameTime)}`;
  } else if (state.status.lcuConnected && state.status.summoner) {
    lcuBadge.className = 'pill pill-online';
    lcuBadge.textContent = `Conectado: ${state.status.summoner.displayName} (${state.status.masteryCount} maestrías)`;
  } else {
    lcuBadge.className = 'pill pill-offline';
    lcuBadge.textContent = 'Cliente LoL cerrado — Modo Simulador';
  }

  const mode = state.settings?.mode || 'tryhard';
  const useMasteries = state.settings?.useMasteries !== false;
  $('btnModeTryhard').classList.toggle('active', mode === 'tryhard');
  $('btnModeVariado').classList.toggle('active', mode === 'variado');
  $('chkUseMasteries').checked = useMasteries;
  $('chkAutoRunes').checked = Boolean(state.settings?.autoApplyRunes);
  $('chkAutoItems').checked = Boolean(state.settings?.autoApplyItems);

  $('recsTitle').textContent = mode === 'tryhard'
    ? 'Picks Recomendados — Tryhard'
    : 'Picks Recomendados — Variado';
  $('recsSubtitle').textContent = !useMasteries
    ? 'Sin maestrías: solo balance de equipo + matchup'
    : (mode === 'tryhard'
        ? 'Priorizando tu maestría + balance de equipo + matchup'
        : 'Más variedad: prioriza encaje de draft y campeones para probar');
}

function renderDraftPanel() {
  const draft = getEffectiveDraft();
  $('draftModeHint').textContent = draft.isLive
    ? 'Sincronizado en vivo con Champion Select'
    : 'Simulador libre (haz clic en cualquier hueco para probar)';
  $('btnClearSim').disabled = draft.isLive;
  $('btnAddBan').disabled = draft.isLive;

  document.querySelectorAll('#roleBar .role-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.role === draft.role);
    btn.disabled = draft.isLive && Boolean(state.status?.liveDraft?.myRole);
  });

  // Allies
  const allyContainer = $('allySlots');
  allyContainer.innerHTML = '';
  draft.myTeam.forEach((slot, idx) => {
    const cid = slot.championId || slot.championPickIntent || 0;
    const champ = state.championsById[cid];
    const div = document.createElement('div');
    div.className = `slot-card ${slot.isLocalPlayer ? 'is-me' : ''}`;
    div.innerHTML = `
      ${champ ? `<img src="${champ.iconUrl}" alt="${champ.name}" />` : ''}
      <div class="slot-info">
        <div class="slot-name">${champ ? champ.name : (slot.isLocalPlayer ? 'Tu campeón...' : `Aliado ${idx + 1}`)}</div>
        <div class="slot-meta">${slot.isLocalPlayer ? `Tú (${ROLE_LABELS[draft.role] || draft.role})` : (ROLE_LABELS[slot.assignedPosition] || 'Aliado')}</div>
      </div>
      ${!draft.isLive && cid > 0 ? `<button class="slot-clear" title="Quitar">✕</button>` : ''}
    `;
    div.addEventListener('click', (e) => {
      if (e.target.classList.contains('slot-clear')) {
        state.simAllies[idx] = 0;
        refreshAll();
        return;
      }
      if (!draft.isLive) openChampPicker({ type: 'ally', index: idx });
      else if (cid > 0) selectChampionForBuild(cid);
    });
    allyContainer.appendChild(div);
  });

  // Enemies
  const enemyContainer = $('enemySlots');
  enemyContainer.innerHTML = '';
  draft.theirTeam.forEach((slot, idx) => {
    const cid = slot.championId || 0;
    const champ = state.championsById[cid];
    const isOpp = cid > 0 && cid === draft.opponentId;
    const div = document.createElement('div');
    div.className = `slot-card ${isOpp ? 'is-opponent' : ''}`;
    div.innerHTML = `
      ${champ ? `<img src="${champ.iconUrl}" alt="${champ.name}" />` : ''}
      <div class="slot-info">
        <div class="slot-name">${champ ? champ.name : `Rival ${idx + 1}`}</div>
        <div class="slot-meta">${isOpp ? '🎯 Rival de línea' : (ROLE_LABELS[slot.assignedPosition] || (cid ? 'Clic para marcar rival' : 'Vacío'))}</div>
      </div>
      ${!draft.isLive && cid > 0 ? `<button class="slot-clear" title="Quitar">✕</button>` : ''}
    `;
    div.addEventListener('click', (e) => {
      if (e.target.classList.contains('slot-clear')) {
        state.simEnemies[idx] = 0;
        if (state.simOpponentSlot === idx) state.simOpponentSlot = -1;
        refreshAll();
        return;
      }
      if (draft.isLive) {
        if (cid > 0) {
          state.liveOpponentOverrideId = cid;
          refreshAll();
        }
      } else if (cid > 0 && state.simOpponentSlot !== idx) {
        state.simOpponentSlot = idx;
        refreshAll();
      } else {
        openChampPicker({ type: 'enemy', index: idx });
      }
    });
    enemyContainer.appendChild(div);
  });

  // Bans
  const bansContainer = $('bansList');
  bansContainer.innerHTML = '';
  if (draft.banIds.length === 0) {
    bansContainer.innerHTML = '<span class="hint-text">Sin bans seleccionados</span>';
  } else {
    draft.banIds.forEach((bid) => {
      const c = state.championsById[bid];
      if (!c) return;
      const chip = document.createElement('span');
      chip.className = 'ban-chip';
      chip.innerHTML = `<img src="${c.iconUrl}" alt="${c.name}" /><span>${c.name}</span>${draft.isLive ? '' : '<span>✕</span>'}`;
      if (!draft.isLive) {
        chip.addEventListener('click', () => {
          state.simBans = state.simBans.filter((x) => x !== bid);
          refreshAll();
        });
      }
      bansContainer.appendChild(chip);
    });
  }
}

function renderTeamSummary(summary) {
  const box = $('teamSummaryBox');
  if (!summary) {
    box.innerHTML = '';
    return;
  }
  const totalDmg = Math.max(1, (summary.ad || 0) + (summary.ap || 0));
  const adPct = Math.round(((summary.ad || 0) / totalDmg) * 100);
  const warns = (summary.warnings || [])
    .map((w) => `<span class="warning-pill">⚠ ${w}</span>`)
    .join('');

  const isBroadcast = state.settings?.theme === 'broadcast';
  if (isBroadcast) {
    box.innerHTML = `
      <div class="summary-metrics">
        <span><strong style="color:#f87171">AD ${summary.ad}</strong></span>
        <span><strong style="color:#38bdf8">AP ${summary.ap}</strong></span>
        <span><strong>Tank:</strong> ${summary.frontline}</span>
        <span><strong>CC:</strong> ${summary.ccCount}</span>
      </div>
      ${warns}
    `;
    return;
  }

  box.innerHTML = `
    <div class="summary-metrics">
      <span><strong>AD:</strong> ${summary.ad}</span>
      <span><strong>AP:</strong> ${summary.ap}</span>
      <span><strong>Frontline:</strong> ${summary.frontline}</span>
      <span><strong>CC:</strong> ${summary.ccCount}</span>
    </div>
    <div class="ad-ap-bar"><div class="ad" style="width:${adPct}%"></div><div class="ap" style="width:${100 - adPct}%"></div></div>
    <div>${warns || '<span class="hint-text">Composición equilibrada de momento</span>'}</div>
  `;
}

function getFallbackSplash(rec) {
  return rec.splashUrl || `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${rec.key}_0.jpg`;
}

function getFallbackLoading(rec) {
  return rec.loadingUrl || `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${rec.key}_0.jpg`;
}

function bindRecCardActions(container) {
  container.querySelectorAll('[data-pin]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleChampionPin(Number(btn.dataset.pin));
    });
  });
  container.querySelectorAll('[data-cid]').forEach((el) => {
    el.addEventListener('click', () => {
      selectChampionForBuild(Number(el.dataset.cid));
    });
  });
}

function getChampTraits(champ) {
  if (!champ) return [];
  const out = [];
  if (champ.adaptiveType === 'MAGIC_DAMAGE') out.push({ text: 'AP', cls: 'ap' });
  else if (champ.adaptiveType === 'PHYSICAL_DAMAGE') out.push({ text: 'AD', cls: 'ad' });
  else out.push({ text: 'MIX', cls: '' });

  const roles = champ.roles || [];
  if (roles.includes('TANK') || roles.includes('VANGUARD') || roles.includes('WARDEN') || roles.includes('JUGGERNAUT')) {
    out.push({ text: 'Tank', cls: '' });
  } else if (roles.includes('ASSASSIN')) {
    out.push({ text: 'Asesino', cls: '' });
  } else if ((champ.attributeRatings?.control ?? 0) >= 2) {
    out.push({ text: 'CC', cls: '' });
  }
  return out;
}

function renderMatchRoster(draft) {
  const list = $('recsList');
  const pager = $('recsPager');
  pager.classList.add('hidden');
  const theme = state.settings?.theme === 'broadcast' ? 'broadcast' : 'hextech';

  $('recsTitle').textContent = 'Campeones de la Partida — 5 vs 5';
  $('recsSubtitle').textContent = 'Clic en cualquier rival para cambiar tu rival de línea y actualizar OP.GG';

  const handleEnemyClick = (cid, idx) => {
    if (!cid) return;
    if (draft.isLive) state.liveOpponentOverrideId = cid;
    else state.simOpponentSlot = idx;
    refreshAll();
  };

  if (theme === 'broadcast') {
    const renderCard = (slot, idx, side) => {
      const cid = slot.championId || slot.championPickIntent || 0;
      const c = state.championsById[cid];
      if (!c) {
        return `<div class="m-card empty">${ROLE_LABELS[slot.assignedPosition] || (side === 'ally' ? 'Aliado' : 'Rival')}</div>`;
      }
      const isMe = side === 'ally' && slot.isLocalPlayer;
      const isOpp = side === 'enemy' && cid === draft.opponentId;
      const traits = getChampTraits(c).map((t) => `<span class="m-trait ${t.cls}">${t.text}</span>`).join('');
      const roleLbl = ROLE_LABELS[slot.assignedPosition] || (isMe ? ROLE_LABELS[draft.role] || draft.role : (side === 'ally' ? 'ALI' : 'RIV'));
      return `
        <div class="m-card ${isMe ? 'is-me' : ''} ${isOpp ? 'is-opp' : ''}" data-side="${side}" data-idx="${idx}" data-mcid="${cid}">
          <img src="${getFallbackLoading(c)}" alt="${c.name}" loading="lazy" />
          <div class="m-top">
            <span class="skew-pill">${roleLbl}</span>
            ${isMe ? '<span class="skew-pill good">TÚ</span>' : (isOpp ? '<span class="skew-pill" style="background:#ffd60a;color:#06070b;border:0">RIVAL</span>' : '')}
          </div>
          <div class="m-bot">
            <div class="m-name">${c.name}</div>
            <div class="m-traits">${traits}</div>
          </div>
        </div>
      `;
    };

    list.innerHTML = `
      <div class="match-stage-broadcast">
        <div class="match-team-row ally">${draft.myTeam.map((s, i) => renderCard(s, i, 'ally')).join('')}</div>
        <div class="match-vs-col">VS</div>
        <div class="match-team-row enemy">${draft.theirTeam.map((s, i) => renderCard(s, i, 'enemy')).join('')}</div>
      </div>
    `;
  } else {
    const myChamp = state.championsById[draft.myCurrentChampId];
    const oppChamp = state.championsById[draft.opponentId];
    const duelHtml = (myChamp || oppChamp) ? `
      <div class="duel-banner">
        <div class="duel-half" ${myChamp ? `data-side="ally" data-mcid="${myChamp.id}"` : ''}>
          ${myChamp ? `<img src="${getFallbackSplash(myChamp)}" alt="${myChamp.name}" />` : ''}
          <div class="dov">
            <span class="duel-label">Tu Campeón · ${ROLE_LABELS[draft.role] || draft.role}</span>
            <div class="duel-name">${myChamp ? myChamp.name : 'Sin fijar'}</div>
          </div>
        </div>
        <div class="duel-vs">VS</div>
        <div class="duel-half right" ${oppChamp ? `data-side="enemy" data-mcid="${oppChamp.id}"` : ''}>
          ${oppChamp ? `<img src="${getFallbackSplash(oppChamp)}" alt="${oppChamp.name}" />` : ''}
          <div class="dov">
            <span class="duel-label">🎯 Rival de Línea</span>
            <div class="duel-name">${oppChamp ? oppChamp.name : 'Sin detectar'}</div>
          </div>
        </div>
      </div>
    ` : '';

    const renderHexCard = (slot, idx, side) => {
      const cid = slot.championId || slot.championPickIntent || 0;
      const c = state.championsById[cid];
      if (!c) {
        return `<div class="hx-mcard empty">Esperando pick...</div>`;
      }
      const isMe = side === 'ally' && slot.isLocalPlayer;
      const isOpp = side === 'enemy' && cid === draft.opponentId;
      const traits = getChampTraits(c).map((t) => `<span class="m-trait ${t.cls}">${t.text}</span>`).join('');
      const roleLbl = ROLE_LABELS[slot.assignedPosition] || (isMe ? ROLE_LABELS[draft.role] || draft.role : (side === 'ally' ? 'Aliado' : 'Rival'));
      return `
        <div class="hx-mcard ${isMe ? 'is-me' : ''} ${isOpp ? 'is-opp' : ''}" data-side="${side}" data-idx="${idx}" data-mcid="${cid}">
          <img class="bg" src="${getFallbackSplash(c)}" alt="${c.name}" loading="lazy" />
          <div class="hx-min">
            <img class="av" src="${c.iconUrl}" alt="${c.name}" />
            <div style="min-width:0;flex:1">
              <div class="hx-mname">${c.name}${isMe ? ' (Tú)' : (isOpp ? ' 🎯' : '')}</div>
              <div class="hx-mrole">${roleLbl}</div>
              <div class="m-traits">${traits}</div>
            </div>
          </div>
        </div>
      `;
    };

    list.innerHTML = `
      <div class="match-stage-hextech">
        ${duelHtml}
        <div class="match-teams-hex">
          <div class="match-col-hex">
            <div class="team-title ally">Tu Equipo</div>
            ${draft.myTeam.map((s, i) => renderHexCard(s, i, 'ally')).join('')}
          </div>
          <div class="match-col-hex">
            <div class="team-title enemy">Equipo Rival</div>
            ${draft.theirTeam.map((s, i) => renderHexCard(s, i, 'enemy')).join('')}
          </div>
        </div>
      </div>
    `;
  }

  list.querySelectorAll('[data-mcid]').forEach((el) => {
    el.addEventListener('click', () => {
      const side = el.dataset.side;
      const cid = Number(el.dataset.mcid);
      const idx = Number(el.dataset.idx);
      if (side === 'enemy') {
        handleEnemyClick(cid, Number.isFinite(idx) ? idx : -1);
      } else if (cid > 0) {
        selectChampionForBuild(cid);
      }
    });
  });
}

function renderRecommendations(data) {
  renderTeamSummary(data.teamSummary);
  const list = $('recsList');
  const pager = $('recsPager');
  list.innerHTML = '';

  const theme = state.settings?.theme === 'broadcast' ? 'broadcast' : 'hextech';
  const mode = state.settings?.mode || 'tryhard';
  const useMasteries = data.useMasteries !== undefined ? data.useMasteries : (state.settings?.useMasteries !== false);
  const draft = getEffectiveDraft();
  const isMatchView = state.recsViewMode === 'match' || (state.recsViewMode === 'auto' && draft.isLive && draft.myLockedIn);

  $('btnViewPicks').classList.toggle('active', !isMatchView);
  $('btnViewMatch').classList.toggle('active', isMatchView);

  if (isMatchView) {
    renderMatchRoster(draft);
    return;
  }

  $('recsTitle').textContent = mode === 'tryhard'
    ? 'Picks Recomendados — Tryhard'
    : 'Picks Recomendados — Variado';

  const opp = draft.opponentId ? state.championsById[draft.opponentId] : null;
  const baseSub = !useMasteries
    ? 'Sin maestrías: solo balance de equipo + matchup'
    : (mode === 'tryhard'
        ? 'Priorizando tu maestría + balance de equipo + matchup'
        : 'Más variedad: prioriza encaje de draft y campeones para probar');
  const subParts = [baseSub];
  if (data.hasOpggTiers) subParts.push('Tier OP.GG');
  if (data.hasRealMatchupData && opp) subParts.push(`%WR real vs ${opp.name}`);
  $('recsSubtitle').textContent = subParts.join(' · ');

  const recs = data.recommendations || [];
  if (recs.length === 0) {
    pager.classList.add('hidden');
    list.innerHTML = '<div class="empty-state">No hay recomendaciones disponibles.</div>';
    return;
  }

  if (theme === 'broadcast') {
    const pageCount = Math.ceil(recs.length / 6);
    if (state.broadcastPage >= pageCount) state.broadcastPage = 0;
    if (pageCount > 1) {
      pager.classList.remove('hidden');
      pager.innerHTML = Array.from({ length: pageCount }, (_, i) => {
        const from = i * 6 + 1;
        const to = Math.min(recs.length, (i + 1) * 6);
        return `<button type="button" class="${i === state.broadcastPage ? 'active' : ''}" data-page="${i}">${from}–${to}</button>`;
      }).join('');
      pager.querySelectorAll('[data-page]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.broadcastPage = Number(btn.dataset.page);
          renderRecommendations(data);
        });
      });
    } else {
      pager.classList.add('hidden');
    }

    const slice = recs.slice(state.broadcastPage * 6, state.broadcastPage * 6 + 6);
    const row = document.createElement('div');
    row.className = 'cards-row';
    row.innerHTML = slice.map((rec, i) => {
      const rankNum = state.broadcastPage * 6 + i + 1;
      const isBad = rec.matchupWinRate !== null && rec.matchupWinRate !== undefined && rec.matchupWinRate <= 47.5;
      const isPinned = mode === 'tryhard' ? rec.isMain : rec.isWantTry;
      const ptsText = rec.masteryPoints > 0 ? `M${rec.masteryLevel} ${Math.round(rec.masteryPoints / 1000)}k` : 'Sin M.';
      const wrText = (rec.matchupWinRate !== null && rec.matchupWinRate !== undefined)
        ? `${rec.matchupWinRate.toFixed(1)}% WR${opp ? ` vs ${opp.name}` : ''}`
        : (rec.opggTierWinRate ? `${rec.opggTierWinRate}% WR global` : rec.reasons[0]?.text || '');
      const tierStr = rec.opggTierLabel ? ` ${rec.opggTierLabel}` : '';
      return `
        <div class="v-card ${state.selectedChampId === rec.championId ? 'selected' : ''} ${isBad ? 'avoid' : ''}" data-cid="${rec.championId}">
          <div class="v-sel-bar"></div>
          <img src="${getFallbackLoading(rec)}" alt="${rec.name}" loading="lazy" />
          <div class="v-top">
            <span class="skew-pill">#${rankNum}${tierStr}</span>
            <div style="display:flex;gap:3px;align-items:center">
              <button type="button" class="pin-sm ${isPinned ? 'active' : ''}" data-pin="${rec.championId}" title="Fijar">${isPinned ? '★' : '☆'}</button>
              <span class="skew-pill ${isBad ? 'bad' : 'good'}">${rec.score}</span>
            </div>
          </div>
          ${isBad ? `<div class="avoid-ribbon">AVOID · ${rec.matchupWinRate.toFixed(1)}% WR</div>` : ''}
          <div class="v-bot">
            <div class="v-name">${rec.name}</div>
            <div class="v-wr ${isBad ? 'bad' : ''}">${wrText}</div>
            <div class="v-sub">${ptsText}${rec.hasCustomBuild ? ' · OTP' : ''}</div>
            <div class="v-mini-bar"><span class="${isBad ? 'bad' : ''}" style="width:${rec.score}%"></span></div>
          </div>
        </div>
      `;
    }).join('');
    list.appendChild(row);
    bindRecCardActions(list);
    return;
  }

  // HEXTECH THEME: Hero Splash #1 + 2-column Splash Grid
  pager.classList.add('hidden');
  const top = recs[0];
  const rest = recs.slice(1);
  const topBad = top.matchupWinRate !== null && top.matchupWinRate !== undefined && top.matchupWinRate <= 47.5;
  const topPinned = mode === 'tryhard' ? top.isMain : top.isWantTry;
  const topPts = top.masteryPoints > 0 ? `M${top.masteryLevel} (${Math.round(top.masteryPoints / 1000)}k)` : 'Sin maestría';
  const topSub = top.subScores || { matchup: top.score, comp: top.score, tier: top.score };
  const circ = 2 * Math.PI * 27;
  const dash = circ * (1 - top.score / 100);
  const topTier = top.opggTierLabel ? `<span class="tier-pill tier-${top.opggTier}">${top.opggTierLabel}</span>` : '';
  const topWr = (top.matchupWinRate !== null && top.matchupWinRate !== undefined)
    ? `<span class="wr-pill ${topBad ? 'bad' : (top.matchupWinRate >= 51 ? 'good' : 'warn')}">${top.matchupWinRate.toFixed(1)}% WR${opp ? ` vs ${opp.name}` : ''}</span>`
    : '';

  const restHtml = rest.map((rec, i) => {
    const isBad = rec.matchupWinRate !== null && rec.matchupWinRate !== undefined && rec.matchupWinRate <= 47.5;
    const isPinned = mode === 'tryhard' ? rec.isMain : rec.isWantTry;
    const ptsText = rec.masteryPoints > 0 ? `M${rec.masteryLevel} ${Math.round(rec.masteryPoints / 1000)}k` : 'Sin M.';
    const tierBadge = rec.opggTierLabel ? `<span class="tier-pill tier-${rec.opggTier}">${rec.opggTierLabel}</span>` : '';
    const wrBadge = (rec.matchupWinRate !== null && rec.matchupWinRate !== undefined)
      ? `<span class="wr-pill ${isBad ? 'bad' : (rec.matchupWinRate >= 51 ? 'good' : 'warn')}">${rec.matchupWinRate.toFixed(1)}% WR</span>`
      : '';
    return `
      <div class="sp-card ${state.selectedChampId === rec.championId ? 'selected' : ''} ${isBad ? 'avoid' : ''}" data-cid="${rec.championId}">
        <img class="sp" src="${getFallbackSplash(rec)}" alt="${rec.name}" loading="lazy" />
        <div class="ov">
          <div class="sp-top">
            <span class="rank-diamond">#${i + 2}</span>
            <button type="button" class="pin-btn ${isPinned ? 'active' : ''}" data-pin="${rec.championId}" title="Fijar">${isPinned ? '★' : '☆'}</button>
          </div>
          <div>
            <div class="sp-top">
              <span class="sp-name">${rec.name}</span>
              <span class="sp-score ${isBad ? 'bad' : ''}">${rec.score}</span>
            </div>
            <div class="tags">
              ${tierBadge}
              ${wrBadge}
              <span class="reason-tag">${ptsText}</span>
              ${rec.hasCustomBuild ? '<span class="reason-tag accent">OTP</span>' : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  list.innerHTML = `
    <div class="hero-pick ${state.selectedChampId === top.championId ? 'selected' : ''} ${topBad ? 'avoid' : ''}" data-cid="${top.championId}">
      <img class="sp" src="${getFallbackSplash(top)}" alt="${top.name}" />
      <div class="overlay">
        <div>
          <div class="hero-kicker">#1 Recomendación ${topTier} <button type="button" class="pin-btn ${topPinned ? 'active' : ''}" data-pin="${top.championId}">${topPinned ? '★ Main' : '☆ Fijar'}</button></div>
          <div class="hero-name">${top.name}</div>
          <div class="hero-sub">${top.title ? `${top.title} · ` : ''}${topPts}${top.hasCustomBuild ? ' · Preset OTP' : ''}</div>
          <div class="hero-metrics">
            <div class="hm">Matchup<b>${topSub.matchup}</b><div class="trk"><div class="fil" style="width:${topSub.matchup}%"></div></div></div>
            <div class="hm">Equipo<b>${topSub.comp}</b><div class="trk"><div class="fil" style="width:${topSub.comp}%"></div></div></div>
            <div class="hm">Tier<b>${topSub.tier}</b><div class="trk"><div class="fil" style="width:${topSub.tier}%"></div></div></div>
          </div>
        </div>
        <div class="tags">
          ${topWr}
          ${top.reasons.slice(0, 2).map((r) => `<span class="reason-tag ${r.tone}">${r.text}</span>`).join('')}
        </div>
      </div>
      <div class="hero-gauge">
        <svg viewBox="0 0 66 66">
          <circle cx="33" cy="33" r="27" fill="rgba(6,14,29,.88)" stroke="rgba(200,170,110,.25)" stroke-width="5"></circle>
          <circle cx="33" cy="33" r="27" fill="none" stroke="url(#hgLive)" stroke-width="5" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dash.toFixed(1)}" stroke-linecap="round"></circle>
          <defs><linearGradient id="hgLive" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0ac8b9"></stop><stop offset="100%" stop-color="#c8aa6e"></stop></linearGradient></defs>
        </svg>
        <span>${top.score}</span>
      </div>
    </div>
    <div class="splash-grid">${restHtml}</div>
  `;
  bindRecCardActions(list);
}

async function toggleChampionPin(championId) {
  const draft = getEffectiveDraft();
  const role = draft.role || 'MIDDLE';
  const mode = state.settings?.mode || 'tryhard';
  const field = mode === 'tryhard' ? 'pinnedMains' : 'wantToTry';
  const currentMap = structuredClone(state.settings[field] || {});
  const arr = new Set(currentMap[role] || []);
  if (arr.has(championId)) arr.delete(championId);
  else arr.add(championId);
  currentMap[role] = [...arr];

  state.settings = await api('/api/settings', {
    method: 'POST',
    body: JSON.stringify({ [field]: currentMap })
  });
  await refreshRecommendations();
}

function renderMatchupInsights(insights) {
  const el = $('matchupInsightsCard');
  if (!el) return;
  if (!insights) {
    el.classList.add('hidden');
    return;
  }
  el.classList.remove('hidden');

  if (!insights.hasOpponent) {
    el.innerHTML = `
      <div class="ins-head">
        <span class="ins-title">Claves del Matchup</span>
        <span class="ins-verdict neutral">Sin rival</span>
      </div>
      <ul class="insight-list">
        ${(insights.tips || []).map((t) => `<li class="insight-item ${t.tone}">${t.text}</li>`).join('')}
      </ul>
    `;
    return;
  }

  const v = insights.verdict || { label: 'Matchup', tone: 'neutral', winRate: null, games: 0 };
  const wrStr = v.winRate !== null ? ` · ${v.winRate.toFixed(1)}% WR` : '';
  const c = insights.comparison || {};
  const rangeTxt = c.rangeDiff ? `${c.oppRange} (${c.rangeDiff > 0 ? '+' : ''}${c.rangeDiff})` : `${c.oppRange || '—'}`;
  const cdsHtml = (insights.oppCooldowns || []).map((cd) => {
    const val = cd.cd1 === cd.cdMax ? `${cd.cd1}s` : `${cd.cd1}-${cd.cdMax}s`;
    return `<span class="cd-chip" title="${cd.name}"><b>${cd.key}</b> ${val}</span>`;
  }).join('');

  el.innerHTML = `
    <div class="ins-head">
      <span class="ins-title">Claves del Matchup</span>
      <span class="ins-verdict ${v.tone}" title="${v.games ? `${v.games} partidas en OP.GG` : ''}">${v.label}${wrStr}</span>
    </div>
    <div class="ins-stats">
      <div class="ins-stat"><b>${c.oppDamageType || '—'}</b>Daño rival</div>
      <div class="ins-stat"><b>${rangeTxt}</b>Rango</div>
      <div class="ins-stat"><b>${c.oppMs || '—'}</b>Vel. Mov.</div>
      <div class="ins-stat"><b>${c.oppArmor || 0}/${c.oppMr || 0}</b>Arm/RM</div>
    </div>
    ${cdsHtml ? `<div class="ins-cds"><span class="hint-text" style="font-size:9.5px">CD rival:</span>${cdsHtml}</div>` : ''}
    <ul class="insight-list">
      ${(insights.tips || []).map((t) => `<li class="insight-item ${t.tone}">${t.text}</li>`).join('')}
    </ul>
  `;
}

function renderBuildPanel() {
  const b = state.currentBuild;
  if (!b) {
    $('buildTitle').textContent = 'Selecciona un campeón';
    $('buildSubtitle').textContent = 'Haz clic en cualquier campeón recomendado o de tu slot';
    $('btnOpgg').classList.add('disabled');
    $('btnOpgg').href = '#';
    $('btnOneTricks').classList.add('disabled');
    $('btnOneTricks').href = '#';
    $('btnOpenPresetModal').disabled = true;
    $('buildEmpty').classList.remove('hidden');
    $('buildContent').classList.add('hidden');
    return;
  }

  $('buildTitle').textContent = b.opponent ? `${b.champion.name} vs ${b.opponent.name}` : b.champion.name;
  $('buildSubtitle').textContent = `Rol: ${ROLE_LABELS[b.role] || b.role} · Grieta del Invocador`;
  $('btnOpgg').classList.remove('disabled');
  $('btnOpgg').href = b.opggUrl || '#';
  $('btnOneTricks').classList.remove('disabled');
  $('btnOneTricks').href = b.oneTricksUrl;
  $('btnOpenPresetModal').disabled = false;
  $('buildEmpty').classList.add('hidden');
  $('buildContent').classList.remove('hidden');
  renderMatchupInsights(b.matchupInsights);

  const tabs = $('runeTabs');
  tabs.innerHTML = '';
  b.runeOptions.forEach((opt, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tab-btn ${idx === state.selectedRuneTab ? 'active' : ''}`;
    btn.textContent = opt.source;
    btn.addEventListener('click', () => {
      state.selectedRuneTab = idx;
      renderBuildPanel();
    });
    tabs.appendChild(btn);
  });

  const activeRune = b.runeOptions[state.selectedRuneTab] || b.runeOptions[0];
  const statsLine = $('runeStatsLine');
  if (activeRune.stats && (activeRune.stats.play > 0 || activeRune.stats.pickRate !== null)) {
    const parts = [activeRune.isMatchupSpecific ? 'OP.GG Matchup' : 'OP.GG General'];
    if (activeRune.stats.pickRate !== null) parts.push(`${activeRune.stats.pickRate}% Pick Rate`);
    if (activeRune.stats.winRate !== null) parts.push(`${activeRune.stats.winRate}% Win Rate`);
    if (activeRune.stats.play > 0) parts.push(`${activeRune.stats.play.toLocaleString('es-ES')} partidas`);
    statsLine.textContent = parts.join(' · ');
    statsLine.classList.remove('hidden');
  } else {
    statsLine.classList.add('hidden');
  }
  const primaryPerks = activeRune.perks.slice(0, 4);
  const subPerks = activeRune.perks.slice(4, 6);
  const shards = activeRune.perks.slice(6, 9);

  $('runesDisplay').innerHTML = `
    <div class="runes-grid-view">
      <div class="rune-tree-col">
        <div class="rune-tree-head">
          ${activeRune.primaryStyleIcon ? `<img src="${activeRune.primaryStyleIcon}" alt="" />` : ''}
          <span>${activeRune.primaryStyleName}</span>
        </div>
        ${primaryPerks.map((p) => `<div class="perk-row"><img src="${p.iconUrl}" alt="${p.name}" /><span>${p.name}</span></div>`).join('')}
      </div>
      <div class="rune-tree-col">
        <div class="rune-tree-head">
          ${activeRune.subStyleIcon ? `<img src="${activeRune.subStyleIcon}" alt="" />` : ''}
          <span>${activeRune.subStyleName}</span>
        </div>
        ${subPerks.map((p) => `<div class="perk-row"><img src="${p.iconUrl}" alt="${p.name}" /><span>${p.name}</span></div>`).join('')}
      </div>
    </div>
    <div class="shards-row">
      ${shards.map((s) => `<span class="shard-pill">${s.iconUrl ? `<img src="${s.iconUrl}" alt="" />` : ''}${s.short || s.name}</span>`).join('')}
    </div>
  `;

  if (b.shardTip) {
    $('shardTip').textContent = b.shardTip;
    $('shardTip').classList.remove('hidden');
  } else {
    $('shardTip').classList.add('hidden');
  }

  $('itemsSourceBadge').textContent = `· ${b.itemsSource}`;
  const itemsDisplay = $('itemsDisplay');
  itemsDisplay.innerHTML = '';
  for (const block of b.itemBlocks) {
    const blockEl = document.createElement('div');
    blockEl.innerHTML = `
      <div class="item-block-title">${block.type}</div>
      <div class="items-row">
        ${block.items.map((it) => `
          <span class="item-chip" title="${it.name} (${it.goldTotal} de oro)">
            <img src="${it.iconUrl}" alt="${it.name}" />
            <span>${it.name}</span>
          </span>
        `).join('')}
      </div>
    `;
    itemsDisplay.appendChild(blockEl);
  }
}

async function selectChampionForBuild(championId) {
  state.selectedChampId = championId;
  state.selectedRuneTab = 0;
  const draft = getEffectiveDraft();
  const champ = state.championsById[championId];
  if (champ) {
    $('buildTitle').textContent = champ.name;
    $('buildSubtitle').textContent = 'Cargando build del matchup desde OP.GG...';
  }
  try {
    const res = await api('/api/build', {
      method: 'POST',
      body: JSON.stringify({
        championId,
        role: draft.role,
        opponentId: draft.opponentId,
        theirTeamIds: draft.theirTeamIds
      })
    });
    if (state.selectedChampId !== championId) return;
    state.currentBuild = res;
    renderBuildPanel();
    if (state.lastRecommendations) {
      renderRecommendations(state.lastRecommendations);
    }
  } catch (err) {
    showToast(err.message, true);
  }
}

async function refreshRecommendations() {
  const draft = getEffectiveDraft();
  const data = await api('/api/recommend', {
    method: 'POST',
    body: JSON.stringify({
      role: draft.role,
      myTeamIds: draft.myTeamIds,
      theirTeamIds: draft.theirTeamIds,
      banIds: draft.banIds,
      myCurrentChampId: draft.myCurrentChampId,
      opponentId: draft.opponentId,
      mode: state.settings?.mode || 'tryhard'
    })
  });
  state.lastRecommendations = data;
  renderRecommendations(data);
}

async function refreshAll() {
  renderHeader();
  renderDraftPanel();
  await refreshRecommendations();
  const draft = getEffectiveDraft();
  const targetChamp = draft.myCurrentChampId || state.selectedChampId || state.lastRecommendations?.recommendations?.[0]?.championId || 0;
  if (targetChamp > 0) {
    await selectChampionForBuild(targetChamp);
  } else {
    state.currentBuild = null;
    renderBuildPanel();
  }
}

// Champion Picker Modal
function openChampPicker(target) {
  state.pickerTarget = target;
  $('pickerTitle').textContent = target.type === 'ban'
    ? 'Añadir ban'
    : (target.type === 'ally' ? `Elegir aliado #${target.index + 1}` : `Elegir rival #${target.index + 1}`);
  $('pickerSearch').value = '';
  renderPickerGrid('');
  $('champPickerModal').classList.remove('hidden');
  $('pickerSearch').focus();
}

function renderPickerGrid(query) {
  const q = query.trim().toLowerCase();
  const grid = $('pickerGrid');
  grid.innerHTML = '';
  const list = (state.staticData?.champions || []).filter((c) => !q || c.name.toLowerCase().includes(q) || c.key.toLowerCase().includes(q));
  for (const c of list.slice(0, 60)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'picker-item';
    btn.innerHTML = `<img src="${c.iconUrl}" alt="${c.name}" /><span>${c.name}</span>`;
    btn.addEventListener('click', () => {
      const t = state.pickerTarget;
      if (t.type === 'ally') {
        state.simAllies[t.index] = c.id;
        if (t.index === 0) state.selectedChampId = c.id;
      } else if (t.type === 'enemy') {
        state.simEnemies[t.index] = c.id;
        if (state.simOpponentSlot < 0) state.simOpponentSlot = t.index;
      } else if (t.type === 'ban') {
        if (!state.simBans.includes(c.id)) state.simBans.push(c.id);
      }
      $('champPickerModal').classList.add('hidden');
      refreshAll();
    });
    grid.appendChild(btn);
  }
}

// Preset OTP Editor Modal
function openPresetModal() {
  if (!state.currentBuild) return;
  const b = state.currentBuild;
  const activeRune = b.runeOptions[state.selectedRuneTab] || b.runeOptions[0];
  const primaryId = activeRune.primaryStyleId;
  const subId = activeRune.subStyleId !== primaryId ? activeRune.subStyleId : (state.staticData.runeTrees.find((t) => t.id !== primaryId)?.id || 8300);

  state.presetDraft = {
    championId: b.champion.id,
    championName: b.champion.name,
    opponentId: b.opponent ? b.opponent.id : 0,
    opponentName: b.opponent ? b.opponent.name : '',
    role: b.role,
    primaryStyleId: primaryId,
    subStyleId: subId,
    selectedPerkIds: [...activeRune.selectedPerkIds],
    itemBlocks: b.itemBlocks.slice(0, 4).map((blk) => ({
      type: blk.type,
      items: blk.items.map((i) => i.id)
    }))
  };
  while (state.presetDraft.itemBlocks.length < 4) {
    const names = ['Iniciales', 'Botas', 'Core Recomendado', 'Situacionales'];
    state.presetDraft.itemBlocks.push({ type: names[state.presetDraft.itemBlocks.length], items: [] });
  }
  state.presetActiveBlock = 0;

  $('presetModalTitle').textContent = `Preset OTP — ${b.champion.name}${b.opponent ? ` vs ${b.opponent.name}` : ''}`;
  $('presetScope').value = b.opponent ? 'matchup' : 'general';
  $('presetScope').disabled = !b.opponent;
  $('presetName').value = `[LoLApp] ${b.champion.name}${b.opponent ? ` vs ${b.opponent.name}` : ''}`;
  $('btnDeletePreset').classList.toggle('hidden', !b.hasCustomPreset);

  const pSel = $('presetPrimaryTree');
  const sSel = $('presetSubTree');
  pSel.innerHTML = '';
  sSel.innerHTML = '';
  for (const t of state.staticData.runeTrees) {
    pSel.add(new Option(t.name, t.id));
    sSel.add(new Option(t.name, t.id));
  }
  pSel.value = String(state.presetDraft.primaryStyleId);
  sSel.value = String(state.presetDraft.subStyleId);

  renderPresetRunes();
  renderPresetItems();
  $('presetModal').classList.remove('hidden');
}

function renderPresetRunes() {
  const pd = state.presetDraft;
  const trees = state.staticData.runeTrees;
  const pTree = trees.find((t) => t.id === Number(pd.primaryStyleId)) || trees[0];
  const sTree = trees.find((t) => t.id === Number(pd.subStyleId) && t.id !== pTree.id) || trees.find((t) => t.id !== pTree.id);
  pd.primaryStyleId = pTree.id;
  pd.subStyleId = sTree.id;

  const pWrap = $('presetPrimarySlots');
  pWrap.innerHTML = '';
  pTree.slots.forEach((slot, sIdx) => {
    const row = document.createElement('div');
    row.className = 'rune-picker-row';
    for (const r of slot.runes) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `rune-opt-btn ${pd.selectedPerkIds[sIdx] === r.id ? 'selected' : ''}`;
      btn.title = r.name;
      btn.innerHTML = `<img src="${r.iconUrl}" alt="${r.name}" />`;
      btn.addEventListener('click', () => {
        pd.selectedPerkIds[sIdx] = r.id;
        renderPresetRunes();
      });
      row.appendChild(btn);
    }
    pWrap.appendChild(row);
  });

  const sWrap = $('presetSubSlots');
  sWrap.innerHTML = '';
  sTree.slots.slice(1).forEach((slot) => {
    const row = document.createElement('div');
    row.className = 'rune-picker-row';
    for (const r of slot.runes) {
      const isSelected = pd.selectedPerkIds[4] === r.id || pd.selectedPerkIds[5] === r.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `rune-opt-btn ${isSelected ? 'selected' : ''}`;
      btn.title = r.name;
      btn.innerHTML = `<img src="${r.iconUrl}" alt="${r.name}" />`;
      btn.addEventListener('click', () => {
        const sameRowIds = new Set(slot.runes.map((x) => x.id));
        if (sameRowIds.has(pd.selectedPerkIds[4])) pd.selectedPerkIds[4] = r.id;
        else if (sameRowIds.has(pd.selectedPerkIds[5])) pd.selectedPerkIds[5] = r.id;
        else {
          pd.selectedPerkIds[4] = pd.selectedPerkIds[5];
          pd.selectedPerkIds[5] = r.id;
        }
        renderPresetRunes();
      });
      row.appendChild(btn);
    }
    sWrap.appendChild(row);
  });

  const shardWrap = $('presetShardSlots');
  shardWrap.innerHTML = '';
  state.staticData.statShardRows.forEach((sRow, idx) => {
    const row = document.createElement('div');
    row.className = 'rune-picker-row';
    for (const id of sRow.ids) {
      const shard = state.staticData.statShardsById[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `rune-opt-btn ${pd.selectedPerkIds[6 + idx] === id ? 'selected' : ''}`;
      btn.title = shard.name;
      btn.innerHTML = `<img src="${shard.iconUrl}" alt="${shard.name}" />`;
      btn.addEventListener('click', () => {
        pd.selectedPerkIds[6 + idx] = id;
        renderPresetRunes();
      });
      row.appendChild(btn);
    }
    shardWrap.appendChild(row);
  });
}

function renderPresetItems() {
  const pd = state.presetDraft;
  document.querySelectorAll('#presetBlockTabs .tab-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.block) === state.presetActiveBlock);
  });

  const block = pd.itemBlocks[state.presetActiveBlock];
  const selWrap = $('presetSelectedItems');
  selWrap.innerHTML = '';
  if (!block.items.length) {
    selWrap.innerHTML = '<span class="hint-text">Haz clic en objetos abajo para añadir</span>';
  } else {
    block.items.forEach((id, idx) => {
      const it = state.itemsById[id];
      if (!it) return;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'item-chip';
      chip.innerHTML = `<img src="${it.iconUrl}" alt="${it.name}" /><span>${it.name} ✕</span>`;
      chip.addEventListener('click', () => {
        block.items.splice(idx, 1);
        renderPresetItems();
      });
      selWrap.appendChild(chip);
    });
  }

  const q = $('presetItemSearch').value.trim().toLowerCase();
  const catalog = $('presetItemCatalog');
  catalog.innerHTML = '';
  const items = (state.staticData?.items || []).filter((it) => !q || it.name.toLowerCase().includes(q));
  for (const it of items.slice(0, 48)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'catalog-item-btn';
    btn.innerHTML = `<img src="${it.iconUrl}" alt="${it.name}" /><span>${it.name}</span>`;
    btn.addEventListener('click', () => {
      if (!block.items.includes(it.id) && block.items.length < 8) {
        block.items.push(it.id);
        renderPresetItems();
      }
    });
    catalog.appendChild(btn);
  }
}

let lastLiveRenderSig = '';

function buildLiveRenderSig(g, selectedRole) {
  if (!g || !g.inGame) return 'NONE';
  return JSON.stringify([
    g.isDemo,
    g.myTeamSide,
    selectedRole,
    g.teamOverview?.allyKills,
    g.teamOverview?.enemyKills,
    g.teamOverview?.allyGold,
    g.teamOverview?.enemyGold,
    g.teamOverview?.objectives,
    (g.lanes || []).map((l) => [
      l.role,
      l.goldDiff,
      l.csDiff,
      l.lvlDiff,
      l.status?.label,
      l.opggWinRate,
      l.headlineTip,
      l.ally?.kda,
      l.ally?.cs,
      l.ally?.level,
      l.ally?.isDead,
      l.ally?.itemIds,
      l.enemy?.kda,
      l.enemy?.cs,
      l.enemy?.level,
      l.enemy?.isDead,
      l.enemy?.itemIds
    ])
  ]);
}

function renderLiveGameDashboard(force = false) {
  const root = $('liveGameView');
  const g = state.liveGame;
  if (!g || !g.inGame) {
    lastLiveRenderSig = 'NONE';
    root.innerHTML = `<div class="empty-state">No hay partida activa ahora mismo.</div>`;
    return;
  }

  const ov = g.teamOverview || {};
  const obj = ov.objectives || { ally: {}, enemy: {} };
  const gDiff = ov.goldDiff || 0;
  const gDiffCls = gDiff >= 1000 ? 'good' : (gDiff <= -1000 ? 'bad' : 'even');
  const selectedLane = (g.lanes || []).find((l) => l.role === state.selectedLiveRole)
    || (g.lanes || []).find((l) => l.isMyLane)
    || (g.lanes || [])[0];
  if (selectedLane) state.selectedLiveRole = selectedLane.role;

  const sig = buildLiveRenderSig(g, state.selectedLiveRole);
  if (!force && sig === lastLiveRenderSig) {
    const clockEl = root.querySelector('.lg-clock');
    if (clockEl) clockEl.textContent = formatGameClock(g.gameTime);
    return;
  }
  lastLiveRenderSig = sig;

  const demoBanner = g.isDemo ? `
    <div class="lg-demo-banner">
      <span>🧪 Vista Demo de Partida en Vivo (cuando entres a un game real se conectará sola a Riot Live Client Data API).</span>
      <button type="button" class="btn btn-ghost btn-xs" id="btnBackToDraft">Volver al Draft</button>
    </div>
  ` : '';

  const renderItemsHtml = (items = []) => items.slice(0, 7).map((it) => (
    `<img src="${it.iconUrl}" alt="${it.name}" title="${it.name}" />`
  )).join('');

  const lanesHtml = (g.lanes || []).map((lane) => {
    const a = lane.ally;
    const e = lane.enemy;
    const isSel = selectedLane && selectedLane.role === lane.role;
    const wrBadge = lane.opggWinRate !== null && lane.opggWinRate !== undefined
      ? `OP.GG ${lane.opggWinRate.toFixed(1)}%`
      : '';
    return `
      <div class="lg-lane-card ${lane.isMyLane ? 'is-my-lane' : ''} ${isSel ? 'selected' : ''}" data-lrole="${lane.role}">
        <div class="lg-lane-top">
          <div class="lg-side ally">
            ${a ? `
              <div class="lg-av-wrap ${a.isDead ? 'dead' : ''}">
                <img src="${a.champion.iconUrl}" alt="${a.champion.name}" />
                <span class="lg-lvl">${a.level}</span>
              </div>
              <div class="lg-pinfo">
                <div class="lg-pname">${a.champion.name}${a.isLocal ? ' (Tú)' : ''}</div>
                <div class="lg-pstats"><b>${a.kda}</b> · ${a.cs} CS · ${fmtGold(a.itemGold).replace('+', '')}g</div>
                <div class="lg-items">${renderItemsHtml(a.items)}</div>
              </div>
            ` : '<span class="hint-text">—</span>'}
          </div>
          <div class="lg-center">
            <span class="lg-role">${ROLE_LABELS[lane.role] || lane.role}</span>
            <span class="lg-status ${lane.status.tone}">${lane.status.label}</span>
            <span class="lg-diffs">${fmtGold(lane.goldDiff)}g · ${lane.csDiff > 0 ? '+' : ''}${lane.csDiff} CS</span>
            ${wrBadge ? `<span class="hint-text" style="font-size:9px">${wrBadge}</span>` : ''}
          </div>
          <div class="lg-side enemy">
            ${e ? `
              <div class="lg-av-wrap ${e.isDead ? 'dead' : ''}">
                <img src="${e.champion.iconUrl}" alt="${e.champion.name}" />
                <span class="lg-lvl">${e.level}</span>
              </div>
              <div class="lg-pinfo">
                <div class="lg-pname">${e.champion.name}</div>
                <div class="lg-pstats"><b>${e.kda}</b> · ${e.cs} CS · ${fmtGold(e.itemGold).replace('+', '')}g</div>
                <div class="lg-items">${renderItemsHtml(e.items)}</div>
              </div>
            ` : '<span class="hint-text">—</span>'}
          </div>
        </div>
        <div class="lg-headline">▸ ${lane.headlineTip}</div>
      </div>
    `;
  }).join('');

  const insCds = (selectedLane?.oppCooldowns || []).map((cd) => {
    const val = cd.cd1 === cd.cdMax ? `${cd.cd1}s` : `${cd.cd1}-${cd.cdMax}s`;
    return `<span class="cd-chip" title="${cd.name}"><b>${cd.key}</b> ${val}</span>`;
  }).join('');

  const c = selectedLane?.comparison || {};
  const inspectorHtml = selectedLane ? `
    <div class="lg-inspector">
      <div class="lg-duel-hdr">
        <div class="lg-duel-p">
          ${selectedLane.ally ? `<img src="${selectedLane.ally.champion.iconUrl}" alt="" />` : ''}
          <div>
            <div style="font-weight:800;font-size:13px">${selectedLane.ally?.champion.name || '—'}</div>
            <div class="hint-text">${selectedLane.ally?.kda || ''} · ${selectedLane.ally?.csPerMin || 0} CS/m</div>
            ${selectedLane.ally?.keystone ? `<div class="lg-duel-ks">${selectedLane.ally.keystone.iconUrl ? `<img src="${selectedLane.ally.keystone.iconUrl}" alt="" />` : ''}${selectedLane.ally.keystone.name}</div>` : ''}
          </div>
        </div>
        <div style="text-align:center">
          <div class="lg-role">${ROLE_LABELS[selectedLane.role] || selectedLane.role}</div>
          <div class="lg-status ${selectedLane.status.tone}">${selectedLane.status.label}</div>
        </div>
        <div class="lg-duel-p enemy">
          ${selectedLane.enemy ? `<img src="${selectedLane.enemy.champion.iconUrl}" alt="" />` : ''}
          <div>
            <div style="font-weight:800;font-size:13px">${selectedLane.enemy?.champion.name || '—'}</div>
            <div class="hint-text">${selectedLane.enemy?.kda || ''} · ${selectedLane.enemy?.csPerMin || 0} CS/m</div>
            ${selectedLane.enemy?.keystone ? `<div class="lg-duel-ks" style="justify-content:flex-end">${selectedLane.enemy.keystone.name}${selectedLane.enemy.keystone.iconUrl ? `<img src="${selectedLane.enemy.keystone.iconUrl}" alt="" />` : ''}</div>` : ''}
          </div>
        </div>
      </div>

      ${selectedLane.enemy ? `
        <div class="ins-stats">
          <div class="ins-stat"><b>${c.oppDamageType || '—'}</b>Daño rival</div>
          <div class="ins-stat"><b>${c.oppRange || '—'}${c.rangeDiff ? ` (${c.rangeDiff > 0 ? '+' : ''}${c.rangeDiff})` : ''}</b>Rango</div>
          <div class="ins-stat"><b>${c.oppMs || '—'}</b>Vel. Mov.</div>
          <div class="ins-stat"><b>${c.oppArmor || 0}/${c.oppMr || 0}</b>Arm/RM</div>
        </div>
        ${insCds ? `<div class="ins-cds"><span class="hint-text" style="font-size:9.5px">CD rival:</span>${insCds}</div>` : ''}
      ` : ''}

      <div class="ins-title">Claves en Vivo · ${ROLE_LABELS[selectedLane.role] || selectedLane.role}</div>
      <ul class="insight-list">
        ${(selectedLane.tips || []).map((t) => `<li class="insight-item ${t.tone}">${t.text}</li>`).join('')}
      </ul>

      <div class="ins-title" style="margin-top:4px">Notas Macro de Equipo</div>
      <ul class="insight-list">
        ${(ov.macroNotes || []).map((n) => `<li class="insight-item ${n.tone}">${n.text}</li>`).join('')}
      </ul>
    </div>
  ` : '';

  root.innerHTML = `
    ${demoBanner}
    <div class="lg-macro">
      <div class="lg-team-score ally">
        <span class="lg-kills ally">${ov.allyKills || 0}</span>
        <span class="lg-meta-pill">Oro obj: <b>${fmtGold(ov.allyGold).replace('+', '')}</b></span>
        <span class="lg-meta-pill">Drag: <b>${obj.ally?.dragons || 0}</b> · Torres: <b>${obj.ally?.turrets || 0}</b> · Barón: <b>${obj.ally?.barons || 0}</b></span>
      </div>
      <div class="lg-clock-box">
        <div class="lg-clock">${formatGameClock(g.gameTime)}</div>
        <div class="lg-gdiff ${gDiffCls}">${fmtGold(gDiff)} oro</div>
      </div>
      <div class="lg-team-score enemy">
        <span class="lg-meta-pill">Drag: <b>${obj.enemy?.dragons || 0}</b> · Torres: <b>${obj.enemy?.turrets || 0}</b> · Barón: <b>${obj.enemy?.barons || 0}</b></span>
        <span class="lg-meta-pill">Oro obj: <b>${fmtGold(ov.enemyGold).replace('+', '')}</b></span>
        <span class="lg-kills enemy">${ov.enemyKills || 0}</span>
      </div>
    </div>
    <div class="lg-key-row">
      ${ov.winCondition ? `<div class="lg-key-chip good"><img src="${ov.winCondition.iconUrl}" alt="" /><span>★ Win Condition: <b>${ov.winCondition.champName}</b> (${ov.winCondition.kda}, ${fmtGold(ov.winCondition.itemGold).replace('+', '')}g)</span></div>` : ''}
      ${ov.biggestThreat ? `<div class="lg-key-chip bad"><img src="${ov.biggestThreat.iconUrl}" alt="" /><span>⚠ Mayor Amenaza: <b>${ov.biggestThreat.champName}</b> (${ov.biggestThreat.kda}, ${fmtGold(ov.biggestThreat.itemGold).replace('+', '')}g)</span></div>` : ''}
    </div>
    <div class="lg-main">
      <div class="lg-lanes">${lanesHtml}</div>
      ${inspectorHtml}
    </div>
  `;

  root.querySelectorAll('[data-lrole]').forEach((el) => {
    el.addEventListener('click', () => {
      state.selectedLiveRole = el.dataset.lrole;
      renderLiveGameDashboard(true);
    });
  });

  const backBtn = $('btnBackToDraft');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      state.appView = 'draft';
      applyAppView();
    });
  }
}

function renderPostGameView() {
  const root = $('postGameView');
  const data = state.postGame;
  if (!data) {
    root.innerHTML = `<div class="empty-state">Cargando resumen de tu última partida...</div>`;
    return;
  }
  if (!data.available) {
    root.innerHTML = `
      <div class="pg-topbar">
        <strong>📊 Resumen de Partida</strong>
        <button type="button" class="btn btn-ghost btn-sm" id="btnReloadPostGame">↻ Reintentar</button>
      </div>
      <div class="empty-state">${data.reason || 'No hay datos disponibles.'}</div>
    `;
    const retry = $('btnReloadPostGame');
    if (retry) retry.addEventListener('click', () => loadAndRenderPostGame(state.selectedPostGameId || 0, true));
    return;
  }

  const me = data.me || {};
  const opp = data.laneOpp || null;
  const grade = data.grade || { letter: '—', score: 0 };
  const resultCls = data.win ? 'win' : 'loss';
  const resultLabel = data.remake ? 'REMAKE' : (data.win ? 'VICTORIA' : 'DERROTA');
  const goldDiffOpp = opp ? me.goldEarned - opp.goldEarned : null;
  const csDiffOpp = opp ? me.cs - opp.cs : null;
  const activeGameId = data.gameId;

  const recentHtml = (data.recentMatches || []).map((m) => `
    <button type="button" class="pg-pill ${m.win ? 'win' : 'loss'} ${m.gameId === activeGameId ? 'active' : ''}" data-pgid="${m.gameId}">
      ${m.championIcon ? `<img src="${m.championIcon}" alt="${m.championName}" />` : ''}
      <span>
        <b>${m.championName}</b> ${m.kda}<br />
        <small>${m.win ? 'V' : 'D'} · ${m.queueLabel} · ${formatGameClock(m.durationSec)}</small>
      </span>
    </button>
  `).join('');

  const badgesHtml = (data.badges || []).map((b) => `<span class="pg-badge ${b.tone || ''}">${b.label}</span>`).join('');

  const renderTeamBlock = (teamList, totals, label, isEnemy) => `
    <div class="pg-team-card ${isEnemy ? 'enemy' : 'ally'}">
      <div class="pg-team-hdr ${totals.win ? 'win' : 'loss'}">
        <strong>${label} · ${totals.win ? 'Victoria' : 'Derrota'}</strong>
        <span><b>${totals.kills}/${totals.deaths}/${totals.assists}</b> · ${(totals.gold / 1000).toFixed(1)}k oro · D:${totals.dragons} B:${totals.barons} T:${totals.towers}</span>
      </div>
      <div class="pg-rows">
        ${teamList.map((p) => {
          const dmgPctBar = Math.round((p.damageToChamps / Math.max(1, data.maxDamageInGame)) * 100);
          return `
            <div class="pg-row ${p.isLocal ? 'is-me' : ''}">
              <div class="pg-pcell">
                ${p.championIcon ? `<img class="champ" src="${p.championIcon}" alt="${p.championName}" />` : ''}
                <div class="pg-pmeta">
                  <div class="pg-pname">${p.championName}${p.isLocal ? ' (Tú)' : ''}</div>
                  <div class="pg-psub">
                    ${p.keystone?.iconUrl ? `<img class="ks" src="${p.keystone.iconUrl}" alt="" title="${p.keystone.name}" />` : ''}
                    <span>${p.name} · Nv ${p.level}</span>
                  </div>
                </div>
              </div>
              <div>
                <b>${p.kda}</b>
                <div class="hint-text" style="font-size:9.5px">${p.kdaRatio} KDA</div>
              </div>
              <div>
                <b>${p.cs}</b> CS
                <div class="hint-text" style="font-size:9.5px">${p.csPerMin}/m · ${(p.goldEarned / 1000).toFixed(1)}k</div>
              </div>
              <div class="pg-dmg-wrap">
                <span><b>${(p.damageToChamps / 1000).toFixed(1)}k</b> (${p.damageSharePct}%)</span>
                <div class="pg-dmg-bar"><div class="pg-dmg-fill" style="width:${dmgPctBar}%"></div></div>
              </div>
              <div class="pg-items-row">
                ${(p.items || []).slice(0, 7).map((it) => `<img src="${it.iconUrl}" alt="${it.name}" title="${it.name}" />`).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  root.innerHTML = `
    <div class="pg-topbar">
      <div class="pg-recent-pills">
        <span class="hint-text" style="margin-right:4px">Últimas partidas:</span>
        ${recentHtml}
      </div>
      <div style="display:flex;gap:6px">
        <button type="button" class="btn btn-ghost btn-sm" id="btnReloadPostGame">↻ Actualizar</button>
        <button type="button" class="btn btn-ghost btn-sm" id="btnPostGameToDraft">Volver al Draft</button>
      </div>
    </div>

    <div class="pg-hero ${resultCls}">
      ${me.splashUrl ? `<img class="pg-hero-bg" src="${me.splashUrl}" alt="" />` : ''}
      <div class="pg-hero-left">
        <div class="pg-result-tag">${resultLabel} · ${data.queueLabel} · ${formatGameClock(data.durationSec)}</div>
        <div class="pg-hero-title">${me.championName || 'Partida'} ${opp ? `<span style="font-size:16px;color:#cbd5e1;font-weight:600">vs ${opp.championName}</span>` : ''}</div>
        <div class="pg-hero-sub">${me.kda} (${me.kdaRatio} KDA) · ${ROLE_LABELS[me.role] || 'Grieta'} · ${me.displayName || ''}</div>
        <div class="pg-badges">${badgesHtml}</div>
      </div>
      <div class="pg-hero-right">
        <div class="pg-grade-box">
          <div class="pg-grade-letter">${grade.letter}</div>
          <div class="pg-grade-score">Nota ${grade.score}/100</div>
        </div>
      </div>
    </div>

    <div class="pg-metrics">
      <div class="pg-metric-tile">
        <div class="pg-metric-val">${me.kda}</div>
        <div class="pg-metric-lbl">K / D / A</div>
        <div class="pg-metric-sub">${me.killParticipationPct}% KP</div>
      </div>
      <div class="pg-metric-tile">
        <div class="pg-metric-val">${(me.damageToChamps / 1000).toFixed(1)}k</div>
        <div class="pg-metric-lbl">Daño a campeones</div>
        <div class="pg-metric-sub">${me.damageSharePct}% del equipo</div>
      </div>
      <div class="pg-metric-tile">
        <div class="pg-metric-val">${me.cs}</div>
        <div class="pg-metric-lbl">Farmeo (CS)</div>
        <div class="pg-metric-sub">${me.csPerMin} CS/min${csDiffOpp !== null ? ` (${csDiffOpp >= 0 ? '+' : ''}${csDiffOpp})` : ''}</div>
      </div>
      <div class="pg-metric-tile">
        <div class="pg-metric-val">${(me.goldEarned / 1000).toFixed(1)}k</div>
        <div class="pg-metric-lbl">Oro total</div>
        <div class="pg-metric-sub">${me.goldPerMin}/min${goldDiffOpp !== null ? ` (${goldDiffOpp >= 0 ? '+' : ''}${(goldDiffOpp / 1000).toFixed(1)}k)` : ''}</div>
      </div>
      <div class="pg-metric-tile">
        <div class="pg-metric-val">${me.visionScore}</div>
        <div class="pg-metric-lbl">Visión</div>
        <div class="pg-metric-sub">${me.visionPerMin} / min</div>
      </div>
      <div class="pg-metric-tile">
        <div class="pg-metric-val">${me.turretKills}</div>
        <div class="pg-metric-lbl">Torres tiradas</div>
        <div class="pg-metric-sub">${(me.damageTaken / 1000).toFixed(1)}k daño recibido</div>
      </div>
    </div>

    <div class="pg-insights-grid">
      <div class="pg-insight-card good">
        <h3>✔ Puntos fuertes</h3>
        <ul class="insight-list">
          ${(data.strengths || []).map((t) => `<li class="insight-item good">${t}</li>`).join('')}
        </ul>
      </div>
      <div class="pg-insight-card warn">
        <h3>▸ Áreas de mejora</h3>
        <ul class="insight-list">
          ${(data.improvements || []).map((t) => `<li class="insight-item warn">${t}</li>`).join('')}
        </ul>
      </div>
    </div>

    <div class="pg-teams-grid">
      ${renderTeamBlock(data.participants?.ally || [], data.teams?.ally || {}, 'Tu Equipo', false)}
      ${renderTeamBlock(data.participants?.enemy || [], data.teams?.enemy || {}, 'Equipo Rival', true)}
    </div>
  `;

  root.querySelectorAll('[data-pgid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.pgid);
      state.selectedPostGameId = id;
      loadAndRenderPostGame(id, false);
    });
  });
  const reloadBtn = $('btnReloadPostGame');
  if (reloadBtn) {
    reloadBtn.addEventListener('click', () => loadAndRenderPostGame(state.selectedPostGameId || 0, true));
  }
  const toDraftBtn = $('btnPostGameToDraft');
  if (toDraftBtn) {
    toDraftBtn.addEventListener('click', () => {
      state.appView = 'draft';
      applyAppView();
    });
  }
}

async function loadAndRenderPostGame(gameId = 0, showLoading = false) {
  if (showLoading) {
    state.postGame = null;
    renderPostGameView();
  }
  const query = gameId > 0 ? `?gameId=${encodeURIComponent(gameId)}` : '';
  const data = await api(`/api/post-game${query}`);
  state.postGame = data;
  if (data?.available && gameId === 0) {
    state.selectedPostGameId = 0;
  }
  renderPostGameView();
}

async function loadAndRenderLiveGame(allowDemo = false) {
  const url = allowDemo ? '/api/live-game?demo=1' : '/api/live-game';
  const data = await api(url);
  if (data && data.inGame) {
    state.liveGame = data;
    renderLiveGameDashboard();
  } else if (!allowDemo && state.appView === 'live') {
    const demo = await api('/api/live-game?demo=1');
    state.liveGame = demo;
    renderLiveGameDashboard();
  }
}

function bindEvents() {
  $('btnAppDraft').addEventListener('click', () => {
    state.appView = 'draft';
    applyAppView();
  });

  $('btnAppLive').addEventListener('click', async () => {
    state.appView = 'live';
    applyAppView();
    try {
      await loadAndRenderLiveGame(!state.status?.inGame);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('btnAppSummary').addEventListener('click', async () => {
    state.appView = 'summary';
    applyAppView();
    try {
      await loadAndRenderPostGame(state.selectedPostGameId || 0, !state.postGame);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('btnViewPicks').addEventListener('click', () => {
    state.recsViewMode = 'picks';
    if (state.lastRecommendations) renderRecommendations(state.lastRecommendations);
  });

  $('btnViewMatch').addEventListener('click', () => {
    state.recsViewMode = 'match';
    if (state.lastRecommendations) renderRecommendations(state.lastRecommendations);
  });

  $('btnThemeHextech').addEventListener('click', async () => {
    state.settings = await api('/api/settings', { method: 'POST', body: JSON.stringify({ theme: 'hextech' }) });
    applyTheme();
    if (state.lastRecommendations) renderRecommendations(state.lastRecommendations);
    showToast('Tema cambiado a Hextech Arcane');
  });

  $('btnThemeBroadcast').addEventListener('click', async () => {
    state.settings = await api('/api/settings', { method: 'POST', body: JSON.stringify({ theme: 'broadcast' }) });
    state.broadcastPage = 0;
    applyTheme();
    if (state.lastRecommendations) renderRecommendations(state.lastRecommendations);
    showToast('Tema cambiado a Esports Broadcast');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    if (!$('champPickerModal').classList.contains('hidden') || !$('presetModal').classList.contains('hidden')) return;
    const recs = state.lastRecommendations?.recommendations || [];
    if (recs.length === 0) return;
    const idx = recs.findIndex((r) => r.championId === state.selectedChampId);
    e.preventDefault();
    const nextIdx = e.key === 'ArrowDown'
      ? (idx + 1) % recs.length
      : (idx - 1 + recs.length) % recs.length;
    if (state.settings?.theme === 'broadcast') {
      state.broadcastPage = Math.floor(nextIdx / 6);
    }
    selectChampionForBuild(recs[nextIdx].championId);
  });

  $('btnModeTryhard').addEventListener('click', async () => {
    state.settings = await api('/api/settings', { method: 'POST', body: JSON.stringify({ mode: 'tryhard' }) });
    renderHeader();
    await refreshRecommendations();
  });

  $('btnModeVariado').addEventListener('click', async () => {
    state.settings = await api('/api/settings', { method: 'POST', body: JSON.stringify({ mode: 'variado' }) });
    renderHeader();
    await refreshRecommendations();
  });

  $('chkUseMasteries').addEventListener('change', async (e) => {
    state.settings = await api('/api/settings', { method: 'POST', body: JSON.stringify({ useMasteries: e.target.checked }) });
    renderHeader();
    showToast(`Cálculo con maestrías ${e.target.checked ? 'activado' : 'desactivado'}`);
    await refreshRecommendations();
  });

  $('chkAutoRunes').addEventListener('change', async (e) => {
    state.settings = await api('/api/settings', { method: 'POST', body: JSON.stringify({ autoApplyRunes: e.target.checked }) });
    showToast(`Auto-runas ${e.target.checked ? 'activado' : 'desactivado'}`);
  });

  $('chkAutoItems').addEventListener('change', async (e) => {
    state.settings = await api('/api/settings', { method: 'POST', body: JSON.stringify({ autoApplyItems: e.target.checked }) });
    showToast(`Auto-objetos ${e.target.checked ? 'activado' : 'desactivado'}`);
  });

  $('btnRefreshCache').addEventListener('click', async () => {
    try {
      showToast('Actualizando datos del parche...');
      await api('/api/static/refresh', { method: 'POST' });
      await initApp();
      showToast('Datos del parche actualizados');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.querySelectorAll('#roleBar .role-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.role = btn.dataset.role;
      refreshAll();
    });
  });

  $('btnClearSim').addEventListener('click', () => {
    state.simAllies = [0, 0, 0, 0, 0];
    state.simEnemies = [0, 0, 0, 0, 0];
    state.simBans = [];
    state.simOpponentSlot = -1;
    state.selectedChampId = 0;
    refreshAll();
  });

  $('btnAddBan').addEventListener('click', () => openChampPicker({ type: 'ban' }));
  $('btnClosePicker').addEventListener('click', () => $('champPickerModal').classList.add('hidden'));
  $('pickerSearch').addEventListener('input', (e) => renderPickerGrid(e.target.value));

  $('btnApplyRunes').addEventListener('click', async () => {
    if (!state.currentBuild) return;
    const r = state.currentBuild.runeOptions[state.selectedRuneTab] || state.currentBuild.runeOptions[0];
    try {
      await api('/api/apply/runes', {
        method: 'POST',
        body: JSON.stringify({
          name: `[LoLApp] ${state.currentBuild.champion.name}${state.currentBuild.opponent ? ` vs ${state.currentBuild.opponent.name}` : ''}`,
          primaryStyleId: r.primaryStyleId,
          subStyleId: r.subStyleId,
          selectedPerkIds: r.selectedPerkIds
        })
      });
      showToast(`Runas aplicadas para ${state.currentBuild.champion.name}`);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('btnApplyItems').addEventListener('click', async () => {
    if (!state.currentBuild) return;
    try {
      await api('/api/apply/items', {
        method: 'POST',
        body: JSON.stringify({
          title: `[LoLApp] ${state.currentBuild.champion.name}${state.currentBuild.opponent ? ` vs ${state.currentBuild.opponent.name}` : ''}`,
          championId: state.currentBuild.champion.id,
          blocks: state.currentBuild.itemBlocks
        })
      });
      showToast(`Set de objetos importado a la tienda para ${state.currentBuild.champion.name}`);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('btnOpenPresetModal').addEventListener('click', openPresetModal);
  $('btnClosePreset').addEventListener('click', () => $('presetModal').classList.add('hidden'));
  $('btnCancelPreset').addEventListener('click', () => $('presetModal').classList.add('hidden'));

  $('presetPrimaryTree').addEventListener('change', (e) => {
    const tId = Number(e.target.value);
    const tree = state.staticData.runeTrees.find((t) => t.id === tId);
    state.presetDraft.primaryStyleId = tId;
    tree.slots.forEach((slot, idx) => {
      state.presetDraft.selectedPerkIds[idx] = slot.runes[0].id;
    });
    if (Number($('presetSubTree').value) === tId) {
      const other = state.staticData.runeTrees.find((t) => t.id !== tId);
      $('presetSubTree').value = String(other.id);
      state.presetDraft.subStyleId = other.id;
      state.presetDraft.selectedPerkIds[4] = other.slots[1].runes[0].id;
      state.presetDraft.selectedPerkIds[5] = other.slots[2].runes[0].id;
    }
    renderPresetRunes();
  });

  $('presetSubTree').addEventListener('change', (e) => {
    const tId = Number(e.target.value);
    if (tId === Number(state.presetDraft.primaryStyleId)) return;
    const tree = state.staticData.runeTrees.find((t) => t.id === tId);
    state.presetDraft.subStyleId = tId;
    state.presetDraft.selectedPerkIds[4] = tree.slots[1].runes[0].id;
    state.presetDraft.selectedPerkIds[5] = tree.slots[2].runes[0].id;
    renderPresetRunes();
  });

  document.querySelectorAll('#presetBlockTabs .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.presetActiveBlock = Number(btn.dataset.block);
      renderPresetItems();
    });
  });

  $('presetItemSearch').addEventListener('input', renderPresetItems);

  $('btnSavePreset').addEventListener('click', async () => {
    const pd = state.presetDraft;
    const scope = $('presetScope').value;
    try {
      await api('/api/custom-builds', {
        method: 'POST',
        body: JSON.stringify({
          name: $('presetName').value.trim() || `[LoLApp] ${pd.championName}`,
          championId: pd.championId,
          opponentId: scope === 'matchup' && pd.opponentId ? pd.opponentId : 'ANY',
          role: pd.role,
          primaryStyleId: pd.primaryStyleId,
          subStyleId: pd.subStyleId,
          selectedPerkIds: pd.selectedPerkIds,
          itemBlocks: pd.itemBlocks.filter((b) => b.items.length > 0)
        })
      });
      $('presetModal').classList.add('hidden');
      showToast('Preset OTP guardado. Se usará automáticamente en este matchup.');
      await selectChampionForBuild(pd.championId);
      await refreshRecommendations();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('btnDeletePreset').addEventListener('click', async () => {
    const b = state.currentBuild;
    if (!b?.hasCustomPreset) return;
    const key = b.customPresetScope === 'matchup' && b.opponent
      ? `${b.champion.id}:${b.opponent.id}`
      : `${b.champion.id}:ANY`;
    await api(`/api/custom-builds/${encodeURIComponent(key)}`, { method: 'DELETE' });
    $('presetModal').classList.add('hidden');
    showToast('Preset eliminado');
    await selectChampionForBuild(b.champion.id);
    await refreshRecommendations();
  });
}

let lastDraftSig = '';
let lastWasInChampSelect = false;
let lastWasInGame = false;
let lastAppliedAt = 0;
let lastSeenMatchEndedAt = 0;
let lastSeenPostGameId = 0;
let isPollingStatus = false;

async function pollStatusLoop() {
  if (isPollingStatus) return;
  isPollingStatus = true;
  try {
    const st = await api('/api/status');
    state.status = st;

    const isNowInGame = Boolean(st.inGame);
    if (isNowInGame !== lastWasInGame) {
      if (isNowInGame) {
        state.appView = 'auto';
        lastLiveRenderSig = '';
      } else {
        state.selectedLiveRole = '';
        if (state.appView === 'live' || state.appView === 'auto') {
          state.appView = st.lastMatchEndedAt > 0 ? 'summary' : 'auto';
        }
      }
      lastWasInGame = isNowInGame;
    }

    if (st.lastMatchEndedAt && st.lastMatchEndedAt > lastSeenMatchEndedAt) {
      lastSeenMatchEndedAt = st.lastMatchEndedAt;
      state.appView = 'summary';
      state.selectedPostGameId = 0;
      applyAppView();
      showToast('Partida finalizada — cargando resumen...');
      await loadAndRenderPostGame(0, true).catch(() => {});
    }

    if (st.lastPostGameId && st.lastPostGameId !== lastSeenPostGameId) {
      lastSeenPostGameId = st.lastPostGameId;
      if (state.appView === 'summary' && state.selectedPostGameId === 0) {
        await loadAndRenderPostGame(0, false).catch(() => {});
      }
    }

    renderHeader();

    if (isNowInGame && (state.appView === 'auto' || state.appView === 'live')) {
      await loadAndRenderLiveGame(false).catch(() => {});
    }

    if (st.lastAutoApplied && st.lastAutoApplied.at > lastAppliedAt) {
      lastAppliedAt = st.lastAutoApplied.at;
      const a = st.lastAutoApplied;
      showToast(`Auto-aplicado (${a.applied.join(' + ')}) para ${a.championName}${a.opponentName ? ` vs ${a.opponentName}` : ''}`);
    }

    const live = st.liveDraft;
    const isNowInCs = Boolean(live && live.inChampSelect);
    if (isNowInCs !== lastWasInChampSelect) {
      state.recsViewMode = 'auto';
      if (isNowInCs && state.appView === 'summary') {
        state.appView = 'auto';
      }
      lastWasInChampSelect = isNowInCs;
    }
    const sig = live
      ? JSON.stringify([live.myRole, live.myChampionId, live.myLockedIn, live.inferredOpponentId, live.myTeam.map((m) => m.championId), live.theirTeam.map((e) => e.championId), live.bans.allBans])
      : 'OFFLINE';

    if (sig !== lastDraftSig) {
      if (sig === 'OFFLINE') state.liveOpponentOverrideId = 0;
      lastDraftSig = sig;
      await refreshAll();
    }
  } catch {
    // Ignore transient poll errors
  } finally {
    isPollingStatus = false;
  }
}

async function initApp() {
  const [st, staticData, settings] = await Promise.all([
    api('/api/status'),
    api('/api/static'),
    api('/api/settings')
  ]);
  state.status = st;
  state.staticData = staticData;
  state.settings = settings;
  lastWasInGame = Boolean(st.inGame);
  lastSeenMatchEndedAt = Number(st.lastMatchEndedAt || 0);
  lastSeenPostGameId = Number(st.lastPostGameId || 0);
  state.championsById = Object.fromEntries((staticData.champions || []).map((c) => [c.id, c]));
  state.itemsById = Object.fromEntries((staticData.items || []).map((i) => [i.id, i]));
  await refreshAll();
  if (st.inGame) {
    await loadAndRenderLiveGame(false).catch(() => {});
  }
}

bindEvents();
initApp().then(() => {
  setInterval(pollStatusLoop, 1800);
}).catch((err) => {
  showToast(`Error iniciando interfaz: ${err.message}`, true);
});
