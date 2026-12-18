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
    opponentId
  };
}

function renderHeader() {
  if (!state.status) return;
  $('patchBadge').textContent = `Parche ${state.status.patch || '...'}`;
  $('ramBadge').textContent = `${state.status.rssMB} MB RAM`;

  const lcuBadge = $('lcuBadge');
  if (state.status.lcuConnected && state.status.summoner) {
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
  const warns = (summary.warnings || [])
    .map((w) => `<span class="warning-pill">⚠ ${w}</span>`)
    .join('');

  box.innerHTML = `
    <div class="summary-metrics">
      <span><strong>AD:</strong> ${summary.ad}</span>
      <span><strong>AP:</strong> ${summary.ap}</span>
      <span><strong>Frontline:</strong> ${summary.frontline}</span>
      <span><strong>CC:</strong> ${summary.ccCount}</span>
    </div>
    <div>${warns || '<span class="hint-text">Composición equilibrada de momento</span>'}</div>
  `;
}

function renderRecommendations(data) {
  renderTeamSummary(data.teamSummary);
  const list = $('recsList');
  list.innerHTML = '';

  const mode = state.settings?.mode || 'tryhard';
  const useMasteries = data.useMasteries !== undefined ? data.useMasteries : (state.settings?.useMasteries !== false);
  const draft = getEffectiveDraft();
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

  if (!data.recommendations || data.recommendations.length === 0) {
    list.innerHTML = '<div class="empty-state">No hay recomendaciones disponibles.</div>';
    return;
  }

  for (const rec of data.recommendations) {
    const card = document.createElement('div');
    card.className = `rec-card ${state.selectedChampId === rec.championId ? 'selected' : ''}`;
    const ptsText = rec.masteryPoints > 0 ? `M${rec.masteryLevel} · ${Math.round(rec.masteryPoints / 1000)}k` : 'Sin maestría';
    const isPinned = mode === 'tryhard' ? rec.isMain : rec.isWantTry;
    const pinTitle = mode === 'tryhard' ? 'Marcar como Main (Tryhard)' : 'Marcar en "Quiero probar" (Variado)';

    let tierBadge = '';
    if (rec.opggTierLabel) {
      const tierTip = `OP.GG #${rec.opggRank} (${rec.opggTierWinRate}% WR global)`;
      tierBadge = `<span class="tier-pill tier-${rec.opggTier}" title="${tierTip}">${rec.opggTierLabel}</span>`;
    }

    let wrBadge = '';
    if (rec.matchupWinRate !== null && rec.matchupWinRate !== undefined) {
      const wrCls = rec.matchupWinRate >= 51 ? 'good' : (rec.matchupWinRate <= 47.5 ? 'bad' : 'warn');
      wrBadge = `<span class="wr-pill ${wrCls}" title="${rec.matchupGames} partidas en OP.GG">${rec.matchupWinRate.toFixed(1)}% WR</span>`;
    }
    const scoreCls = rec.score >= 72 ? 'score-high' : (rec.score >= 55 ? 'score-mid' : 'score-low');

    card.innerHTML = `
      <img src="${rec.iconUrl}" alt="${rec.name}" />
      <div class="rec-main">
        <div class="rec-top">
          <span class="rec-name">${rec.name}</span>
          ${tierBadge}
          <span class="mastery-badge">${ptsText}</span>
          ${wrBadge}
          ${rec.hasCustomBuild ? '<span class="reason-tag accent">Preset OTP</span>' : ''}
        </div>
        <div class="reasons-row">
          ${rec.reasons.map((r) => `<span class="reason-tag ${r.tone}">${r.text}</span>`).join('')}
        </div>
      </div>
      <div class="rec-right">
        <button class="pin-btn ${isPinned ? 'active' : ''}" type="button" title="${pinTitle}">${isPinned ? '★' : '☆'}</button>
        <div class="score-ring ${scoreCls}">${rec.score}</div>
      </div>
    `;

    card.addEventListener('click', (e) => {
      if (e.target.classList.contains('pin-btn')) {
        toggleChampionPin(rec.championId);
        return;
      }
      selectChampionForBuild(rec.championId);
    });

    list.appendChild(card);
  }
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

function bindEvents() {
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
let lastAppliedAt = 0;

async function pollStatusLoop() {
  try {
    const st = await api('/api/status');
    state.status = st;
    renderHeader();

    if (st.lastAutoApplied && st.lastAutoApplied.at > lastAppliedAt) {
      lastAppliedAt = st.lastAutoApplied.at;
      const a = st.lastAutoApplied;
      showToast(`Auto-aplicado (${a.applied.join(' + ')}) para ${a.championName}${a.opponentName ? ` vs ${a.opponentName}` : ''}`);
    }

    const live = st.liveDraft;
    const sig = live
      ? JSON.stringify([live.myRole, live.myChampionId, live.inferredOpponentId, live.myTeam.map((m) => m.championId), live.theirTeam.map((e) => e.championId), live.bans.allBans])
      : 'OFFLINE';

    if (sig !== lastDraftSig) {
      if (sig === 'OFFLINE') state.liveOpponentOverrideId = 0;
      lastDraftSig = sig;
      await refreshAll();
    }
  } catch {
    // Ignore transient poll errors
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
  state.championsById = Object.fromEntries((staticData.champions || []).map((c) => [c.id, c]));
  state.itemsById = Object.fromEntries((staticData.items || []).map((i) => [i.id, i]));
  await refreshAll();
}

bindEvents();
initApp().then(() => {
  setInterval(pollStatusLoop, 1800);
}).catch((err) => {
  showToast(`Error iniciando interfaz: ${err.message}`, true);
});
