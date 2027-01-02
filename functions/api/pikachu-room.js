const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
};

const ROOM_TTL = 3600; // 1 hour
const OPEN_ROOMS_KEY = 'pika_open_rooms';

const VALID_GRAVITIES = ['auto', 'static', 'down', 'up', 'left', 'right', 'center_v', 'center_h', 'split_h'];

function sanitizeConfig(raw = {}) {
  const rows = [7, 8, 9, 10].includes(Number(raw.rows)) ? Number(raw.rows) : 9;
  const cols = [12, 14, 16, 18].includes(Number(raw.cols)) ? Number(raw.cols) : 16;
  const safeCols = (rows * cols) % 2 === 0 ? cols : 16;
  const gravity = VALID_GRAVITIES.includes(raw.gravity) ? raw.gravity : 'static';
  const durationSec = Math.max(30, Math.min(3600, Number(raw.durationSec) || 180));
  const hintsPerLevel = Math.max(0, Math.min(20, raw.hintsPerLevel !== undefined ? Number(raw.hintsPerLevel) : 1));
  const shufflesPerLevel = Math.max(0, Math.min(20, raw.shufflesPerLevel !== undefined ? Number(raw.shufflesPerLevel) : 1));
  const startLevel = Math.max(1, Math.min(8, Number(raw.startLevel) || 1));
  const rawStages = Array.isArray(raw.stages) && raw.stages.length > 0 ? raw.stages : [gravity];
  const stages = rawStages
    .slice(0, 8)
    .map((s) => (VALID_GRAVITIES.includes(s) ? s : 'static'));
  return { rows, cols: safeCols, gravity: stages[0], stages, durationSec, hintsPerLevel, shufflesPerLevel, startLevel };
}

async function addOpenRoom(kv, room) {
  const list = (await kv.get(OPEN_ROOMS_KEY, { type: 'json' })) || [];
  const now = Date.now();
  const host = room.players[0] || {};
  const filtered = list.filter((r) => r.code !== room.code && now - r.createdAt < 1800 * 1000);
  filtered.unshift({
    code: room.code,
    hostName: host.name || 'Chủ phòng',
    hostKey: host.key || '',
    playerCount: room.players.length,
    maxPlayers: room.maxPlayers,
    durationSec: room.config?.durationSec || room.durationSec || 180,
    config: room.config,
    createdAt: now,
  });
  await kv.put(OPEN_ROOMS_KEY, JSON.stringify(filtered.slice(0, 20)));
}

async function removeOpenRoom(kv, code) {
  const list = (await kv.get(OPEN_ROOMS_KEY, { type: 'json' })) || [];
  const next = list.filter((r) => r.code !== code);
  if (next.length !== list.length) {
    await kv.put(OPEN_ROOMS_KEY, JSON.stringify(next));
  }
}

async function getActiveOpenRooms(kv) {
  const list = (await kv.get(OPEN_ROOMS_KEY, { type: 'json' })) || [];
  const now = Date.now();
  const valid = [];
  for (const item of list) {
    if (now - item.createdAt > 1800 * 1000) continue;
    const room = await kv.get(`pika_room:${item.code}`, { type: 'json' });
    if (room && room.status === 'waiting' && Array.isArray(room.players) && room.players.length < room.maxPlayers) {
      valid.push({
        ...item,
        playerCount: room.players.length,
        maxPlayers: room.maxPlayers,
        config: room.config,
      });
    }
  }
  if (valid.length !== list.length) {
    await kv.put(OPEN_ROOMS_KEY, JSON.stringify(valid));
  }
  return valid;
}

async function attachPlayerStates(kv, room) {
  if (!Array.isArray(room?.players) || room.players.length === 0) return room;
  const states = await Promise.all(
    room.players.map((p) => kv.get(`pika_state:${room.code}:${p.key}`, { type: 'json' }))
  );
  room.players = room.players.map((p, idx) => {
    const st = states[idx];
    if (!st) return p;
    return {
      ...p,
      score: st.score ?? p.score,
      remaining: st.remaining ?? p.remaining,
      level: st.level ?? p.level ?? room.config?.startLevel ?? 1,
      stage: st.stage ?? p.stage ?? 1,
      status: p.status === 'left' ? 'left' : st.status ?? p.status ?? 'playing',
    };
  });
  return room;
}

function rankPlayers(players) {
  return [...players].sort((a, b) => {
    const aLeft = a.status === 'left' ? 1 : 0;
    const bLeft = b.status === 'left' ? 1 : 0;
    if (aLeft !== bLeft) return aLeft - bLeft;
    const aCleared = a.status === 'cleared' ? 1 : 0;
    const bCleared = b.status === 'cleared' ? 1 : 0;
    if (aCleared !== bCleared) return bCleared - aCleared;
    if ((b.stage || 1) !== (a.stage || 1)) return (b.stage || 1) - (a.stage || 1);
    if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
    return (a.remaining || 0) - (b.remaining || 0);
  });
}

async function recordMatchResult(kv, room) {
  if (room.statsRecorded || !Array.isArray(room.players) || room.players.length < 2) return;
  room.statsRecorded = true;

  const ranked = rankPlayers(room.players);
  const nowIso = new Date().toISOString();

  const lb = (await kv.get('pikachu_leaderboard', { type: 'json' })) || [];

  await Promise.all(
    room.players.map(async (player) => {
      const user = await kv.get(`user:${player.key}`, { type: 'json' });
      if (!user) return;
      const result =
        room.winner === 'draw'
          ? 'draw'
          : room.winner === player.key
          ? 'win'
          : 'loss';

      if (result === 'win') user.wins = (user.wins || 0) + 1;
      else if (result === 'loss') user.losses = (user.losses || 0) + 1;
      else user.draws = (user.draws || 0) + 1;

      const topOpp = ranked.find((x) => x.key !== player.key);
      user.matches = [
        {
          id: `${room.code}-${Date.now()}`,
          game: 'pikachu',
          opponent:
            room.players.length > 2
              ? `${room.players.length} người (${topOpp?.name || ''})`
              : topOpp?.name || 'Đối thủ',
          myScore: player.score || 0,
          oppScore: topOpp?.score || 0,
          result,
          at: nowIso,
        },
        ...(Array.isArray(user.matches) ? user.matches.slice(0, 19) : []),
      ];
      await kv.put(`user:${player.key}`, JSON.stringify(user));

      const idx = lb.findIndex((x) => x.key === user.key);
      const entry = {
        key: user.key,
        name: user.name,
        wins: user.wins || 0,
        losses: user.losses || 0,
        draws: user.draws || 0,
      };
      if (idx >= 0) lb[idx] = entry;
      else lb.push(entry);
    })
  );

  lb.sort((a, b) => b.wins - a.wins || a.losses - b.losses);
  await kv.put('pikachu_leaderboard', JSON.stringify(lb.slice(0, 30)));
}

async function checkTimeoutAndFinalize(kv, room) {
  if (room.status !== 'playing' || !room.startedAt || room.pausedBy) return room;
  const durationSec = room.config?.durationSec || room.durationSec || 180;
  const elapsed = (Date.now() - room.startedAt) / 1000;
  if (elapsed >= durationSec && room.players.length >= 2) {
    await attachPlayerStates(kv, room);
    const ranked = rankPlayers(room.players);
    const top1 = ranked[0];
    const top2 = ranked[1];
    room.status = 'finished';
    room.winReason = 'timeout';
    if (
      top1 &&
      top2 &&
      top1.status !== 'left' &&
      top2.status !== 'left' &&
      top1.score === top2.score &&
      top1.remaining === top2.remaining
    ) {
      room.winner = 'draw';
    } else {
      room.winner = top1?.key || 'draw';
    }
    await recordMatchResult(kv, room);
    await kv.put(`pika_room:${room.code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL });
  }
  return room;
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const kv = env.SITE_STATS;
  if (!kv) {
    return Response.json(
      { error: 'SITE_STATS KV binding not configured' },
      { status: 500, headers: CORS_HEADERS }
    );
  }

  try {
    if (request.method === 'GET') {
      const url = new URL(request.url);
      const action = url.searchParams.get('action') || 'room';

      if (action === 'list') {
        const rooms = await getActiveOpenRooms(kv);
        return Response.json({ rooms, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      const code = String(url.searchParams.get('code') || '').trim();
      if (!code) {
        return Response.json({ error: 'Thiếu mã phòng' }, { status: 400, headers: CORS_HEADERS });
      }
      let room = await kv.get(`pika_room:${code}`, { type: 'json' });
      if (!room) {
        return Response.json(
          { error: 'Không tìm thấy phòng hoặc phòng đã hết hạn' },
          { status: 404, headers: CORS_HEADERS }
        );
      }
      if (room.status === 'countdown' && room.countdownEndAt && Date.now() >= room.countdownEndAt) {
        room.status = 'playing';
        room.startedAt = room.countdownEndAt;
        await kv.put(`pika_room:${code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL });
      }
      room = await attachPlayerStates(kv, room);
      room = await checkTimeoutAndFinalize(kv, room);
      const chat = (await kv.get(`pika_chat:${code}`, { type: 'json' })) || [];
      return Response.json({ room, chat, serverNow: Date.now() }, { headers: CORS_HEADERS });
    }

    if (request.method === 'POST') {
      const body = await request.json();
      const action = body?.action;

      if (action === 'create') {
        const userKey = String(body?.userKey || '');
        const userName = String(body?.userName || '').trim();
        if (!userKey || !userName) {
          return Response.json({ error: 'Vui lòng nhập tên trước' }, { status: 400, headers: CORS_HEADERS });
        }

        const maxPlayers = Math.max(2, Math.min(50, Number(body?.maxPlayers) || 5));
        const config = sanitizeConfig({
          ...(body?.config || {}),
          durationSec: body?.config?.durationSec ?? body?.durationSec,
        });
        const totalCells = config.rows * config.cols;

        let code = '';
        for (let i = 0; i < 8; i++) {
          const cand = String(1000 + Math.floor(Math.random() * 9000));
          const exists = await kv.get(`pika_room:${cand}`);
          if (!exists) {
            code = cand;
            break;
          }
        }
        if (!code) code = String(1000 + Math.floor(Math.random() * 9000));

        const room = {
          code,
          seed: Math.floor(Math.random() * 999999) + 1,
          status: 'waiting',
          maxPlayers,
          durationSec: config.durationSec,
          config,
          startedAt: null,
          pausedBy: null,
          pausedAt: null,
          winner: null,
          winReason: null,
          statsRecorded: false,
          players: [
            {
              key: userKey,
              name: userName,
              isHost: true,
              ready: true,
              score: 0,
              remaining: totalCells,
              level: config.startLevel,
              stage: 1,
              status: 'playing',
            },
          ],
        };
        await kv.put(`pika_room:${code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL });
        await addOpenRoom(kv, room);
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      const code = String(body?.code || '').trim();
      let room = code ? await kv.get(`pika_room:${code}`, { type: 'json' }) : null;
      if (!room) {
        await removeOpenRoom(kv, code);
        return Response.json(
          { error: 'Phòng không tồn tại hoặc đã hết hạn' },
          { status: 404, headers: CORS_HEADERS }
        );
      }

      if (action === 'cancel') {
        await kv.delete(`pika_room:${code}`);
        await removeOpenRoom(kv, code);
        return Response.json({ ok: true }, { headers: CORS_HEADERS });
      }

      if (action === 'join') {
        const userKey = String(body?.userKey || '');
        const userName = String(body?.userName || '').trim();
        if (!userKey || !userName) {
          return Response.json({ error: 'Vui lòng nhập tên trước' }, { status: 400, headers: CORS_HEADERS });
        }
        const existing = room.players.find((p) => p.key === userKey);
        if (existing) {
          return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
        }
        if (room.status !== 'waiting') {
          return Response.json({ error: 'Trận đấu đã bắt đầu' }, { status: 409, headers: CORS_HEADERS });
        }
        if (room.players.length >= room.maxPlayers) {
          return Response.json(
            { error: `Phòng đã đủ ${room.maxPlayers} người chơi` },
            { status: 409, headers: CORS_HEADERS }
          );
        }

        const totalCells = (room.config?.rows || 9) * (room.config?.cols || 16);
        room.players.push({
          key: userKey,
          name: userName,
          isHost: false,
          ready: false,
          score: 0,
          remaining: totalCells,
          level: room.config?.startLevel || 1,
          stage: 1,
          status: 'playing',
        });

        await addOpenRoom(kv, room);
        await kv.put(`pika_room:${code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL });
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'toggle_ready') {
        const userKey = String(body?.userKey || '');
        if (room.status !== 'waiting') {
          return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
        }
        room.players = room.players.map((p) =>
          p.key === userKey && !p.isHost ? { ...p, ready: !p.ready } : p
        );
        await kv.put(`pika_room:${code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL });
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'chat') {
        const userKey = String(body?.userKey || '');
        const userName = String(body?.userName || '').trim();
        const text = String(body?.text || '').trim().slice(0, 200);
        if (!userKey || !text) {
          return Response.json({ error: 'Nội dung chat trống' }, { status: 400, headers: CORS_HEADERS });
        }
        const chatKey = `pika_chat:${code}`;
        const list = (await kv.get(chatKey, { type: 'json' })) || [];
        list.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderKey: userKey,
          senderName: userName || 'Người chơi',
          text,
          at: Date.now(),
        });
        const nextList = list.slice(-40);
        await kv.put(chatKey, JSON.stringify(nextList), { expirationTtl: ROOM_TTL });
        return Response.json({ chat: nextList, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'start') {
        const userKey = String(body?.userKey || '');
        const host = room.players.find((p) => p.isHost) || room.players[0];
        if (!host || host.key !== userKey) {
          return Response.json({ error: 'Chỉ chủ phòng mới có quyền bắt đầu' }, { status: 403, headers: CORS_HEADERS });
        }
        if (room.players.length < 2) {
          return Response.json({ error: 'Cần ít nhất 2 người để bắt đầu' }, { status: 400, headers: CORS_HEADERS });
        }
        const notReady = room.players.filter((p) => !p.isHost && !p.ready);
        if (notReady.length > 0) {
          return Response.json(
            { error: `Còn ${notReady.map((p) => p.name).join(', ')} chưa bấm Sẵn sàng!` },
            { status: 400, headers: CORS_HEADERS }
          );
        }
        if (room.status === 'waiting') {
          room.status = 'countdown';
          room.countdownEndAt = Date.now() + 5000;
          room.startedAt = room.countdownEndAt;
          room.pausedBy = null;
          room.pausedAt = null;
          await kv.put(`pika_room:${code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL });
          await removeOpenRoom(kv, code);
        }
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'toggle_pause') {
        const userKey = String(body?.userKey || '');
        const userName = String(body?.userName || '').trim();
        const shouldPause = !!body?.paused;
        if (room.status !== 'playing') {
          return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
        }

        if (shouldPause && !room.pausedBy) {
          room.pausedBy = { key: userKey, name: userName || 'Người chơi' };
          room.pausedAt = Date.now();
        } else if (!shouldPause && room.pausedBy) {
          if (room.pausedAt && room.startedAt) {
            room.startedAt += Date.now() - room.pausedAt;
          }
          room.pausedBy = null;
          room.pausedAt = null;
        }
        await kv.put(`pika_room:${code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL });
        room = await attachPlayerStates(kv, room);
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'leave') {
        const userKey = String(body?.userKey || '');
        if (room.status === 'waiting') {
          const isHost = room.players[0]?.key === userKey;
          if (isHost) {
            await kv.delete(`pika_room:${code}`);
            await removeOpenRoom(kv, code);
            return Response.json({ ok: true, closed: true }, { headers: CORS_HEADERS });
          }
          room.players = room.players.filter((p) => p.key !== userKey);
          await kv.put(`pika_room:${code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL });
          await addOpenRoom(kv, room);
          return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
        }

        room = await attachPlayerStates(kv, room);
        room.players = room.players.map((p) =>
          p.key === userKey ? { ...p, status: 'left' } : p
        );
        const curPlayer = room.players.find((p) => p.key === userKey);
        await kv.put(
          `pika_state:${code}:${userKey}`,
          JSON.stringify({
            score: curPlayer?.score || 0,
            remaining: curPlayer?.remaining ?? 0,
            level: curPlayer?.level || 1,
            status: 'left',
            updatedAt: Date.now(),
          }),
          { expirationTtl: ROOM_TTL }
        );

        const activePlayers = room.players.filter((p) => p.status !== 'left');
        if (room.status === 'playing' && activePlayers.length <= 1) {
          room.status = 'finished';
          room.winReason = 'opponent_left';
          room.winner = activePlayers[0]?.key || 'draw';
          room.pausedBy = null;
          room.pausedAt = null;
          await recordMatchResult(kv, room);
        }
        await kv.put(`pika_room:${code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL });
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'sync') {
        const userKey = String(body?.userKey || '');
        const score = Number(body?.score) || 0;
        const totalCells = (room.config?.rows || 9) * (room.config?.cols || 16);
        const remaining = typeof body?.remaining === 'number' ? body.remaining : totalCells;
        const level = Number(body?.level) || room.config?.startLevel || 1;
        const totalStages = Array.isArray(room.config?.stages) ? room.config.stages.length : 1;
        const stage = Math.max(1, Math.min(totalStages, Number(body?.stage) || 1));
        const allStagesCleared = stage >= totalStages && remaining <= 0;
        const status = body?.status === 'cleared' || allStagesCleared ? 'cleared' : 'playing';

        await kv.put(
          `pika_state:${code}:${userKey}`,
          JSON.stringify({ score, remaining, level, stage, status, updatedAt: Date.now() }),
          { expirationTtl: ROOM_TTL }
        );

        room = await attachPlayerStates(kv, room);
        room = await checkTimeoutAndFinalize(kv, room);

        if (room.status === 'playing' && !room.pausedBy && allStagesCleared && room.players.length >= 2) {
          room.status = 'finished';
          room.winner = userKey;
          room.winReason = 'cleared';
          await recordMatchResult(kv, room);
          await kv.put(`pika_room:${code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL });
        }
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'rematch') {
        const activePlayers = room.players.filter((p) => p.status !== 'left');
        if (activePlayers.length < 2) {
          return Response.json({ error: 'Không đủ người chơi ở lại phòng' }, { status: 400, headers: CORS_HEADERS });
        }
        const totalCells = (room.config?.rows || 9) * (room.config?.cols || 16);
        const startLevel = room.config?.startLevel || 1;

        room.seed = Math.floor(Math.random() * 999999) + 1;
        room.status = 'playing';
        room.startedAt = Date.now();
        room.pausedBy = null;
        room.pausedAt = null;
        room.winner = null;
        room.winReason = null;
        room.statsRecorded = false;
        room.players = activePlayers.map((p, idx) => ({
          ...p,
          isHost: idx === 0,
          score: 0,
          remaining: totalCells,
          level: startLevel,
          status: 'playing',
        }));

        await Promise.all([
          kv.put(`pika_room:${code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL }),
          ...room.players.map((p) =>
            kv.put(
              `pika_state:${code}:${p.key}`,
              JSON.stringify({ score: 0, remaining: totalCells, level: startLevel, stage: 1, status: 'playing', updatedAt: Date.now() }),
              { expirationTtl: ROOM_TTL }
            )
          ),
        ]);
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'back_to_lobby') {
        const activePlayers = room.players.filter((p) => p.status !== 'left');
        const totalCells = (room.config?.rows || 9) * (room.config?.cols || 16);
        const startLevel = room.config?.startLevel || 1;
        room.status = 'waiting';
        room.startedAt = null;
        room.countdownEndAt = null;
        room.pausedBy = null;
        room.pausedAt = null;
        room.winner = null;
        room.winReason = null;
        room.statsRecorded = false;
        room.players = activePlayers.map((p, idx) => ({
          ...p,
          isHost: idx === 0,
          ready: idx === 0,
          score: 0,
          remaining: totalCells,
          level: startLevel,
          stage: 1,
          status: 'playing',
        }));
        await kv.put(`pika_room:${code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL });
        if (room.players.length < room.maxPlayers) {
          await addOpenRoom(kv, room);
        }
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      return Response.json({ error: 'Unknown action' }, { status: 400, headers: CORS_HEADERS });
    }

    return Response.json({ error: 'Method not allowed' }, { status: 405, headers: CORS_HEADERS });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
