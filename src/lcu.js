import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import { execFile } from 'node:child_process';

const DEFAULT_LOCKFILE_PATHS = [
  'C:\\Riot Games\\League of Legends\\lockfile',
  'D:\\Riot Games\\League of Legends\\lockfile',
  'E:\\Riot Games\\League of Legends\\lockfile',
  'C:\\Program Files\\Riot Games\\League of Legends\\lockfile'
];

let cachedCreds = null;

function parseLockfileContent(raw) {
  const parts = String(raw || '').trim().split(':');
  if (parts.length < 5) return null;
  const port = Number(parts[2]);
  const password = parts[3];
  if (!Number.isFinite(port) || !password) return null;
  return { port, password };
}

function tryReadLockfile(customLolPath = '') {
  const candidates = [];
  if (customLolPath) {
    const p = customLolPath.toLowerCase().endsWith('lockfile')
      ? customLolPath
      : path.join(customLolPath, 'lockfile');
    candidates.push(p);
  }
  candidates.push(...DEFAULT_LOCKFILE_PATHS);

  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        const creds = parseLockfileContent(raw);
        if (creds) return creds;
      }
    } catch {
      // Ignore locked/missing files
    }
  }
  return null;
}

function discoverFromProcess() {
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        "(Get-CimInstance Win32_Process -Filter \"Name='LeagueClientUx.exe'\" -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty CommandLine)"
      ],
      { timeout: 2500 },
      (err, stdout) => {
        if (err || !stdout) return resolve(null);
        const portMatch = stdout.match(/--app-port=(\d+)/);
        const tokenMatch = stdout.match(/--remoting-auth-token=([\w-]+)/);
        if (portMatch && tokenMatch) {
          return resolve({ port: Number(portMatch[1]), password: tokenMatch[1] });
        }
        resolve(null);
      }
    );
  });
}

export async function findLcuCredentials(customLolPath = '') {
  const fromFile = tryReadLockfile(customLolPath);
  if (fromFile) {
    cachedCreds = fromFile;
    return fromFile;
  }
  const fromProc = await discoverFromProcess();
  if (fromProc) {
    cachedCreds = fromProc;
    return fromProc;
  }
  cachedCreds = null;
  return null;
}

export function clearLcuCredentials() {
  cachedCreds = null;
}

export function lcuRequest(method, endpoint, body = null, customLolPath = '') {
  return new Promise(async (resolve, reject) => {
    try {
      let creds = cachedCreds || (await findLcuCredentials(customLolPath));
      if (!creds) {
        return reject(new Error('Cliente de LoL no detectado'));
      }

      const auth = Buffer.from(`riot:${creds.password}`).toString('base64');
      const payload = body !== null && body !== undefined ? JSON.stringify(body) : null;

      const options = {
        hostname: '127.0.0.1',
        port: creds.port,
        path: endpoint,
        method,
        rejectUnauthorized: false,
        timeout: 3500,
        headers: {
          Authorization: `Basic ${auth}`,
          Accept: 'application/json'
        }
      };

      if (payload !== null) {
        options.headers['Content-Type'] = 'application/json';
        options.headers['Content-Length'] = Buffer.byteLength(payload);
      }

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          let parsed = null;
          if (data) {
            try {
              parsed = JSON.parse(data);
            } catch {
              parsed = data;
            }
          }
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ status: res.statusCode, data: parsed });
          } else {
            const err = new Error(`LCU ${method} ${endpoint} -> ${res.statusCode}`);
            err.statusCode = res.statusCode;
            err.data = parsed;
            reject(err);
          }
        });
      });

      req.on('timeout', () => {
        req.destroy(new Error('Timeout conectando con el cliente de LoL'));
      });
      req.on('error', (err) => {
        cachedCreds = null;
        reject(err);
      });

      if (payload !== null) req.write(payload);
      req.end();
    } catch (err) {
      reject(err);
    }
  });
}

export function normalizeLcuRole(pos) {
  const p = String(pos || '').toUpperCase();
  if (p === 'UTILITY' || p === 'SUPPORT') return 'SUPPORT';
  if (p === 'MID' || p === 'MIDDLE') return 'MIDDLE';
  if (p === 'BOT' || p === 'BOTTOM') return 'BOTTOM';
  if (p === 'TOP' || p === 'JUNGLE') return p;
  return '';
}

export function toLcuRunePosition(role) {
  if (role === 'SUPPORT') return 'UTILITY';
  if (['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM'].includes(role)) return role;
  return 'NONE';
}

export async function getCurrentSummoner(customLolPath = '') {
  const res = await lcuRequest('GET', '/lol-summoner/v1/current-summoner', null, customLolPath);
  const s = res.data;
  if (!s || !s.summonerId) return null;
  return {
    summonerId: Number(s.summonerId),
    accountId: Number(s.accountId || 0),
    puuid: s.puuid || '',
    gameName: s.gameName || s.displayName || 'Invocador',
    tagLine: s.tagLine || '',
    displayName: s.gameName ? (s.tagLine ? `${s.gameName}#${s.tagLine}` : s.gameName) : (s.displayName || 'Invocador'),
    summonerLevel: Number(s.summonerLevel || 0),
    profileIconId: Number(s.profileIconId || 0)
  };
}

export async function getMasteries(customLolPath = '') {
  const res = await lcuRequest('GET', '/lol-champion-mastery/v1/local-player/champion-mastery', null, customLolPath);
  const list = Array.isArray(res.data) ? res.data : [];
  const map = {};
  for (const m of list) {
    const id = Number(m.championId);
    if (!id) continue;
    map[id] = {
      championId: id,
      championLevel: Number(m.championLevel || 0),
      championPoints: Number(m.championPoints || 0),
      lastPlayTime: Number(m.lastPlayTime || 0)
    };
  }
  return map;
}

export function inferLaneOpponentId(theirTeam, myRole, staticData) {
  if (!Array.isArray(theirTeam) || theirTeam.length === 0) return 0;
  const enemies = theirTeam.filter((p) => Number(p.championId) > 0);
  if (enemies.length === 0) return 0;

  if (myRole) {
    const exactPos = enemies.find((p) => normalizeLcuRole(p.assignedPosition) === myRole);
    if (exactPos) return Number(exactPos.championId);

    if (staticData?.championsById) {
      let bestId = 0;
      let bestScore = -1;
      for (const e of enemies) {
        const champ = staticData.championsById[Number(e.championId)];
        if (!champ || !Array.isArray(champ.positions)) continue;
        if (champ.positions.includes(myRole)) {
          // Prefer single-role specialists over flex picks
          const score = 10 - champ.positions.length + (champ.positions[0] === myRole ? 2 : 0);
          if (score > bestScore) {
            bestScore = score;
            bestId = Number(e.championId);
          }
        }
      }
      if (bestId > 0) return bestId;
    }
  }
  return 0;
}

export async function getChampSelectSession(staticData, customLolPath = '') {
  try {
    const res = await lcuRequest('GET', '/lol-champ-select/v1/session', null, customLolPath);
    const session = res.data;
    if (!session || typeof session !== 'object') return null;

    const localCellId = Number(session.localPlayerCellId);
    const myTeamRaw = Array.isArray(session.myTeam) ? session.myTeam : [];
    const theirTeamRaw = Array.isArray(session.theirTeam) ? session.theirTeam : [];

    const actionsFlat = Array.isArray(session.actions) ? session.actions.flat() : [];
    const completedPickCells = new Set();
    const completedBanIds = [];

    for (const act of actionsFlat) {
      if (act?.type === 'pick' && act.completed && Number(act.championId) > 0) {
        completedPickCells.add(Number(act.actorCellId));
      }
      if (act?.type === 'ban' && act.completed && Number(act.championId) > 0) {
        completedBanIds.push(Number(act.championId));
      }
    }

    const myTeam = myTeamRaw.map((m) => ({
      cellId: Number(m.cellId),
      championId: Number(m.championId || 0),
      championPickIntent: Number(m.championPickIntent || 0),
      assignedPosition: normalizeLcuRole(m.assignedPosition),
      isLocalPlayer: Number(m.cellId) === localCellId,
      lockedIn: Number(m.championId) > 0 && (completedPickCells.has(Number(m.cellId)) || Number(m.championPickIntent || 0) === 0)
    }));

    const theirTeam = theirTeamRaw.map((e) => ({
      cellId: Number(e.cellId),
      championId: Number(e.championId || 0),
      assignedPosition: normalizeLcuRole(e.assignedPosition)
    }));

    const localPlayer = myTeam.find((m) => m.isLocalPlayer) || {};
    const myRole = localPlayer.assignedPosition || '';
    const myChampionId = Number(localPlayer.championId || localPlayer.championPickIntent || 0);
    const myLockedIn = Boolean(localPlayer.championId > 0 && completedPickCells.has(localCellId));

    const myTeamBans = Array.isArray(session.bans?.myTeamBans) ? session.bans.myTeamBans.map(Number).filter((n) => n > 0) : [];
    const theirTeamBans = Array.isArray(session.bans?.theirTeamBans) ? session.bans.theirTeamBans.map(Number).filter((n) => n > 0) : [];
    const allBans = [...new Set([...myTeamBans, ...theirTeamBans, ...completedBanIds])];

    const inferredOpponentId = inferLaneOpponentId(theirTeam, myRole, staticData);

    return {
      inChampSelect: true,
      localPlayerCellId: localCellId,
      myRole,
      myChampionId,
      myLockedIn,
      myTeam,
      theirTeam,
      bans: {
        myTeamBans,
        theirTeamBans,
        allBans
      },
      inferredOpponentId,
      phase: session.timer?.phase || 'PLANNING'
    };
  } catch (err) {
    if (err.statusCode === 404) {
      return null;
    }
    throw err;
  }
}

export async function getRecommendedRunesFromLcu(championId, role, customLolPath = '') {
  try {
    const pos = toLcuRunePosition(role);
    const res = await lcuRequest(
      'GET',
      `/lol-perks/v1/recommended-pages/champion/${Number(championId)}/position/${pos}/map/11`,
      null,
      customLolPath
    );
    const list = Array.isArray(res.data) ? res.data : (res.data ? [res.data] : []);
    return list
      .filter((p) => p && Number(p.primaryStyleId) > 0 && Array.isArray(p.selectedPerkIds) && p.selectedPerkIds.length >= 9)
      .map((p, idx) => ({
        source: `Cliente Riot #${idx + 1}`,
        name: p.name || `Recomendada #${idx + 1}`,
        primaryStyleId: Number(p.primaryStyleId),
        subStyleId: Number(p.subStyleId),
        selectedPerkIds: p.selectedPerkIds.slice(0, 9).map(Number)
      }));
  } catch {
    return [];
  }
}

export async function applyRunePage({ name, primaryStyleId, subStyleId, selectedPerkIds }, customLolPath = '') {
  const pagesRes = await lcuRequest('GET', '/lol-perks/v1/pages', null, customLolPath);
  const pages = Array.isArray(pagesRes.data) ? pagesRes.data : [];

  for (const p of pages) {
    if (p.isDeletable && typeof p.name === 'string' && p.name.startsWith('[LoLApp]')) {
      await lcuRequest('DELETE', `/lol-perks/v1/pages/${p.id}`, null, customLolPath).catch(() => {});
    }
  }

  const payload = {
    name: String(name || '[LoLApp] Runas').slice(0, 48),
    primaryStyleId: Number(primaryStyleId),
    subStyleId: Number(subStyleId),
    selectedPerkIds: selectedPerkIds.slice(0, 9).map(Number),
    current: true
  };

  let created;
  try {
    created = await lcuRequest('POST', '/lol-perks/v1/pages', payload, customLolPath);
  } catch (err) {
    if (err.statusCode === 400) {
      const refreshed = await lcuRequest('GET', '/lol-perks/v1/pages', null, customLolPath);
      const editable = (Array.isArray(refreshed.data) ? refreshed.data : []).filter((p) => p.isDeletable && p.isEditable);
      if (editable.length > 0) {
        const victim = editable[editable.length - 1];
        await lcuRequest('DELETE', `/lol-perks/v1/pages/${victim.id}`, null, customLolPath);
        created = await lcuRequest('POST', '/lol-perks/v1/pages', payload, customLolPath);
      } else {
        throw err;
      }
    } else {
      throw err;
    }
  }

  if (created?.data?.id) {
    await lcuRequest('PUT', '/lol-perks/v1/currentpage', created.data.id, customLolPath).catch(() => {});
  }
  return created?.data || payload;
}

export async function applyItemSet(summonerId, { title, championId, blocks }, customLolPath = '') {
  if (!summonerId) throw new Error('summonerId no disponible');
  const endpoint = `/lol-item-sets/v1/item-sets/${Number(summonerId)}/sets`;

  let current = { accountId: Number(summonerId), itemSets: [] };
  try {
    const res = await lcuRequest('GET', endpoint, null, customLolPath);
    if (res.data && typeof res.data === 'object') {
      current = res.data;
    }
  } catch {
    // Initialize clean set container if empty
  }

  const existingSets = Array.isArray(current.itemSets) ? current.itemSets : [];
  const filteredSets = existingSets.filter((s) => !(typeof s?.title === 'string' && s.title.startsWith('[LoLApp]')));

  const newSet = {
    title: String(title || '[LoLApp] Build Matchup').slice(0, 60),
    type: 'custom',
    map: 'SR',
    mode: 'any',
    startedFrom: 'blank',
    sortrank: 0,
    associatedChampions: [Number(championId)],
    associatedMaps: [11],
    preferredItemSlots: [],
    timestamp: Date.now(),
    blocks: blocks.map((b) => ({
      type: String(b.type || 'Objetos'),
      recMath: false,
      items: (b.items || []).map((it) => ({
        id: String(typeof it === 'object' ? it.id : it),
        count: 1
      }))
    }))
  };

  const nextPayload = {
    accountId: Number(current.accountId || summonerId),
    timestamp: Date.now(),
    itemSets: [...filteredSets, newSet]
  };

  await lcuRequest('PUT', endpoint, nextPayload, customLolPath);
  return newSet;
}

export async function getRecentMatches(count = 5, customLolPath = '') {
  const safeEnd = Math.max(0, Math.min(19, Number(count || 5) - 1));
  const res = await lcuRequest(
    'GET',
    `/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=${safeEnd}`,
    null,
    customLolPath
  );
  const games = res.data?.games?.games || (Array.isArray(res.data?.games) ? res.data.games : []);
  return Array.isArray(games) ? games.slice(0, count) : [];
}

export async function getMatchDetails(gameId, customLolPath = '') {
  const id = Number(gameId);
  if (!Number.isFinite(id) || id <= 0) return null;
  const res = await lcuRequest('GET', `/lol-match-history/v1/games/${id}`, null, customLolPath);
  return res.data && typeof res.data === 'object' ? res.data : null;
}
