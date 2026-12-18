import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  loadSettings,
  saveSettings,
  loadCustomBuilds,
  saveCustomBuild,
  deleteCustomBuild
} from './src/storage.js';
import { initStaticData, getStaticData } from './src/staticData.js';
import {
  findLcuCredentials,
  clearLcuCredentials,
  getCurrentSummoner,
  getMasteries,
  getChampSelectSession,
  getRecommendedRunesFromLcu,
  applyRunePage,
  applyItemSet
} from './src/lcu.js';
import { recommendPicks } from './src/recommender.js';
import { resolveBuild } from './src/builds.js';
import { fetchOpggMatchupBuild, fetchOpggCounters, fetchOpggTierList } from './src/opgg.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 4747);
const HOST = '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};

const runtimeState = {
  lcuConnected: false,
  summoner: null,
  masteries: {},
  masteriesLoadedAt: 0,
  liveDraft: null,
  lastAutoApplied: null,
  appliedSignature: '',
  isPolling: false
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

async function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        req.destroy(new Error('Payload demasiado grande'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

async function maybeAutoApply(session, settings, staticData) {
  if (!session || !session.inChampSelect || !session.myLockedIn || !session.myChampionId) {
    return;
  }
  if (!settings.autoApplyRunes && !settings.autoApplyItems) {
    return;
  }

  const oppId = session.inferredOpponentId || 0;
  const sig = `${session.myChampionId}:${oppId}:${session.myRole}:${settings.autoApplyRunes ? 1 : 0}:${settings.autoApplyItems ? 1 : 0}`;
  if (runtimeState.appliedSignature === sig) {
    return;
  }

  const customBuilds = loadCustomBuilds();
  const champ = staticData?.championsById?.[Number(session.myChampionId)];
  const opp = oppId ? staticData?.championsById?.[Number(oppId)] : null;
  const [lcuRecs, opggBuild] = await Promise.all([
    getRecommendedRunesFromLcu(session.myChampionId, session.myRole, settings.customLolPath),
    champ ? fetchOpggMatchupBuild({ champKey: champ.key, role: session.myRole, opponentKey: opp?.key || '', staticData }) : Promise.resolve(null)
  ]);
  const resolved = resolveBuild({
    championId: session.myChampionId,
    role: session.myRole,
    opponentId: oppId,
    theirTeamIds: session.theirTeam.map((t) => t.championId),
    staticData,
    customBuilds,
    lcuRecommendedPages: lcuRecs,
    opggBuild
  });
  if (!resolved) return;

  const actionsDone = [];
  const errors = [];

  if (settings.autoApplyRunes && resolved.runeOptions[0]) {
    try {
      const r = resolved.runeOptions[0];
      await applyRunePage({
        name: `[LoLApp] ${resolved.champion.name}${resolved.opponent ? ` vs ${resolved.opponent.name}` : ''}`,
        primaryStyleId: r.primaryStyleId,
        subStyleId: r.subStyleId,
        selectedPerkIds: r.selectedPerkIds
      }, settings.customLolPath);
      actionsDone.push('Runas');
    } catch (e) {
      errors.push(`Runas: ${e.message}`);
    }
  }

  if (settings.autoApplyItems && runtimeState.summoner?.summonerId && resolved.itemBlocks?.length) {
    try {
      await applyItemSet(runtimeState.summoner.summonerId, {
        title: `[LoLApp] ${resolved.champion.name}${resolved.opponent ? ` vs ${resolved.opponent.name}` : ''}`,
        championId: resolved.champion.id,
        blocks: resolved.itemBlocks
      }, settings.customLolPath);
      actionsDone.push('Objetos');
    } catch (e) {
      errors.push(`Objetos: ${e.message}`);
    }
  }

  if (actionsDone.length > 0) {
    runtimeState.appliedSignature = sig;
    runtimeState.lastAutoApplied = {
      championId: resolved.champion.id,
      championName: resolved.champion.name,
      opponentName: resolved.opponent?.name || '',
      applied: actionsDone,
      errors,
      at: Date.now()
    };
  }
}

async function pollLcuTick() {
  if (runtimeState.isPolling) return;
  runtimeState.isPolling = true;
  try {
    const settings = loadSettings();
    const staticData = getStaticData();
    const creds = await findLcuCredentials(settings.customLolPath);
    if (!creds) {
      runtimeState.lcuConnected = false;
      runtimeState.summoner = null;
      runtimeState.liveDraft = null;
      runtimeState.appliedSignature = '';
      return;
    }

    if (!runtimeState.lcuConnected || !runtimeState.summoner) {
      const summoner = await getCurrentSummoner(settings.customLolPath);
      if (summoner) {
        runtimeState.lcuConnected = true;
        runtimeState.summoner = summoner;
      }
    }

    if (runtimeState.lcuConnected && (Date.now() - runtimeState.masteriesLoadedAt > 5 * 60 * 1000 || Object.keys(runtimeState.masteries).length === 0)) {
      const masteries = await getMasteries(settings.customLolPath).catch(() => null);
      if (masteries) {
        runtimeState.masteries = masteries;
        runtimeState.masteriesLoadedAt = Date.now();
      }
    }

    if (runtimeState.lcuConnected) {
      const session = await getChampSelectSession(staticData, settings.customLolPath).catch(() => null);
      runtimeState.liveDraft = session;
      if (!session) {
        runtimeState.appliedSignature = '';
      } else if (staticData) {
        await maybeAutoApply(session, settings, staticData);
      }
    }
  } catch {
    clearLcuCredentials();
    runtimeState.lcuConnected = false;
    runtimeState.liveDraft = null;
  } finally {
    runtimeState.isPolling = false;
  }
}

function serveStaticFile(reqPath, res) {
  const safePath = reqPath === '/' ? '/index.html' : reqPath;
  const normalized = path.normalize(safePath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, normalized);
  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('No encontrado');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;
  const staticData = getStaticData();

  if (req.method === 'GET' && pathname === '/api/status') {
    const rssMB = Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10;
    return sendJson(res, 200, {
      ok: true,
      patch: staticData?.version || null,
      rssMB,
      lcuConnected: runtimeState.lcuConnected,
      summoner: runtimeState.summoner,
      masteryCount: Object.keys(runtimeState.masteries).length,
      liveDraft: runtimeState.liveDraft,
      lastAutoApplied: runtimeState.lastAutoApplied
    });
  }

  if (req.method === 'GET' && pathname === '/api/static') {
    if (!staticData) return sendJson(res, 503, { error: 'Datos estáticos cargándose...' });
    return sendJson(res, 200, {
      version: staticData.version,
      champions: staticData.championsList,
      runeTrees: staticData.runeTrees,
      statShardsById: staticData.statShardsById,
      statShardRows: staticData.statShardRows,
      items: staticData.itemsList,
      masteries: runtimeState.masteries
    });
  }

  if (req.method === 'POST' && pathname === '/api/static/refresh') {
    const refreshed = await initStaticData(true);
    return sendJson(res, 200, { ok: true, version: refreshed.version, championCount: refreshed.championsList.length });
  }

  if (req.method === 'GET' && pathname === '/api/settings') {
    return sendJson(res, 200, loadSettings());
  }

  if (req.method === 'POST' && pathname === '/api/settings') {
    const body = await readBody(req);
    const updated = saveSettings(body);
    return sendJson(res, 200, updated);
  }

  if (req.method === 'POST' && pathname === '/api/recommend') {
    if (!staticData) return sendJson(res, 503, { error: 'Datos estáticos no disponibles aún' });
    const body = await readBody(req);
    const settings = loadSettings();
    const customBuilds = loadCustomBuilds();
    const masteriesToUse = (body.mockMasteries && typeof body.mockMasteries === 'object')
      ? body.mockMasteries
      : runtimeState.masteries;

    const role = body.role || 'MIDDLE';
    const opponentId = Number(body.opponentId || 0);
    const opp = opponentId ? staticData.championsById[opponentId] : null;
    const [opggCounters, opggTiers] = await Promise.all([
      opp ? fetchOpggCounters({ opponentKey: opp.key, role, staticData }) : Promise.resolve({}),
      fetchOpggTierList({ role, staticData })
    ]);

    const result = recommendPicks({
      role,
      myTeamIds: body.myTeamIds || [],
      theirTeamIds: body.theirTeamIds || [],
      banIds: body.banIds || [],
      myCurrentChampId: body.myCurrentChampId || 0,
      opponentId,
      mode: body.mode || settings.mode,
      masteries: masteriesToUse,
      settings,
      customBuilds,
      opggCounters,
      opggTiers,
      staticData
    });
    return sendJson(res, 200, result);
  }

  if (req.method === 'POST' && pathname === '/api/build') {
    if (!staticData) return sendJson(res, 503, { error: 'Datos estáticos no disponibles aún' });
    const body = await readBody(req);
    const settings = loadSettings();
    const customBuilds = loadCustomBuilds();
    const championId = Number(body.championId);
    if (!championId) return sendJson(res, 400, { error: 'championId requerido' });

    const role = body.role || 'MIDDLE';
    const opponentId = Number(body.opponentId || 0);
    const champ = staticData.championsById[championId];
    if (!champ) return sendJson(res, 404, { error: 'Campeón no encontrado' });
    const opp = opponentId ? staticData.championsById[opponentId] : null;

    const [lcuRecs, opggBuild] = await Promise.all([
      runtimeState.lcuConnected
        ? getRecommendedRunesFromLcu(championId, role, settings.customLolPath)
        : Promise.resolve([]),
      fetchOpggMatchupBuild({
        champKey: champ.key,
        role,
        opponentKey: opp?.key || '',
        staticData
      })
    ]);

    const resolved = resolveBuild({
      championId,
      role,
      opponentId,
      theirTeamIds: body.theirTeamIds || [],
      staticData,
      customBuilds,
      lcuRecommendedPages: lcuRecs,
      opggBuild
    });
    if (!resolved) return sendJson(res, 404, { error: 'Campeón no encontrado' });
    return sendJson(res, 200, resolved);
  }

  if (req.method === 'GET' && pathname === '/api/custom-builds') {
    return sendJson(res, 200, loadCustomBuilds());
  }

  if (req.method === 'POST' && pathname === '/api/custom-builds') {
    const body = await readBody(req);
    const saved = saveCustomBuild(body);
    return sendJson(res, 200, saved);
  }

  if (req.method === 'DELETE' && pathname.startsWith('/api/custom-builds/')) {
    const key = decodeURIComponent(pathname.replace('/api/custom-builds/', ''));
    const deleted = deleteCustomBuild(key);
    return sendJson(res, deleted ? 200 : 404, { ok: deleted, key });
  }

  if (req.method === 'POST' && pathname === '/api/apply/runes') {
    if (!runtimeState.lcuConnected) {
      return sendJson(res, 409, { error: 'El cliente de LoL no está abierto o conectado.' });
    }
    const body = await readBody(req);
    const settings = loadSettings();
    const applied = await applyRunePage({
      name: body.name || '[LoLApp] Runas',
      primaryStyleId: body.primaryStyleId,
      subStyleId: body.subStyleId,
      selectedPerkIds: body.selectedPerkIds
    }, settings.customLolPath);
    return sendJson(res, 200, { ok: true, page: applied });
  }

  if (req.method === 'POST' && pathname === '/api/apply/items') {
    if (!runtimeState.lcuConnected || !runtimeState.summoner?.summonerId) {
      return sendJson(res, 409, { error: 'El cliente de LoL no está abierto o conectado.' });
    }
    const body = await readBody(req);
    const settings = loadSettings();
    const applied = await applyItemSet(runtimeState.summoner.summonerId, {
      title: body.title || '[LoLApp] Set Matchup',
      championId: body.championId,
      blocks: body.blocks || []
    }, settings.customLolPath);
    return sendJson(res, 200, { ok: true, itemSet: applied });
  }

  sendJson(res, 404, { error: 'Endpoint no encontrado' });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
    } else {
      serveStaticFile(url.pathname, res);
    }
  } catch (err) {
    sendJson(res, 500, { error: err?.message || 'Error interno del servidor' });
  }
});

async function start() {
  loadSettings();
  try {
    const data = await initStaticData(false);
    console.log(`[LoLApp] Datos cargados (Parche ${data.version}, ${data.championsList.length} campeones, ${data.itemsList.length} objetos).`);
  } catch (err) {
    console.error('[LoLApp] Aviso cargando datos estáticos:', err.message);
  }

  server.listen(PORT, HOST, () => {
    console.log(`[LoLApp] Servidor activo en http://${HOST}:${PORT}`);
  });

  await pollLcuTick();
  setInterval(pollLcuTick, 1500);
}

start();
