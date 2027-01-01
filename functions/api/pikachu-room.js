const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
};

const ROOM_TTL = 3600; // 1 hour
const OPEN_ROOMS_KEY = 'pika_open_rooms';

async function addOpenRoom(kv, room) {
  const list = (await kv.get(OPEN_ROOMS_KEY, { type: 'json' })) || [];
  const now = Date.now();
  const filtered = list.filter((r) => r.code !== room.code && now - r.createdAt < 1800 * 1000);
  filtered.unshift({
    code: room.code,
    hostName: room.players.host.name,
    hostKey: room.players.host.key,
    durationSec: room.durationSec,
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
    if (room && room.status === 'waiting' && !room.players.guest) {
      valid.push(item);
    }
  }
  if (valid.length !== list.length) {
    await kv.put(OPEN_ROOMS_KEY, JSON.stringify(valid));
  }
  return valid;
}

async function attachPlayerStates(kv, room) {
  if (!room?.players?.host) return room;
  const hKey = room.players.host.key;
  const gKey = room.players.guest?.key;

  const [hState, gState] = await Promise.all([
    kv.get(`pika_state:${room.code}:${hKey}`, { type: 'json' }),
    gKey ? kv.get(`pika_state:${room.code}:${gKey}`, { type: 'json' }) : Promise.resolve(null),
  ]);

  if (hState) {
    room.players.host.score = hState.score ?? room.players.host.score;
    room.players.host.remaining = hState.remaining ?? room.players.host.remaining;
  }
  if (gState && room.players.guest) {
    room.players.guest.score = gState.score ?? room.players.guest.score;
    room.players.guest.remaining = gState.remaining ?? room.players.guest.remaining;
  }
  return room;
}

async function recordMatchResult(kv, room) {
  if (room.statsRecorded || !room.players.host || !room.players.guest) return;
  room.statsRecorded = true;

  const h = room.players.host;
  const g = room.players.guest;
  const nowIso = new Date().toISOString();

  const updateOne = async (player, opponent, result) => {
    const user = await kv.get(`user:${player.key}`, { type: 'json' });
    if (!user) return null;
    if (result === 'win') user.wins = (user.wins || 0) + 1;
    else if (result === 'loss') user.losses = (user.losses || 0) + 1;
    else user.draws = (user.draws || 0) + 1;

    user.matches = [
      {
        id: `${room.code}-${Date.now()}`,
        game: 'pikachu',
        opponent: opponent.name,
        myScore: player.score,
        oppScore: opponent.score,
        result,
        at: nowIso,
      },
      ...(Array.isArray(user.matches) ? user.matches.slice(0, 19) : []),
    ];
    await kv.put(`user:${player.key}`, JSON.stringify(user));
    return user;
  };

  const hostRes = room.winner === 'draw' ? 'draw' : room.winner === h.key ? 'win' : 'loss';
  const guestRes = room.winner === 'draw' ? 'draw' : room.winner === g.key ? 'win' : 'loss';

  const [uH, uG] = await Promise.all([
    updateOne(h, g, hostRes),
    updateOne(g, h, guestRes),
  ]);

  const lb = (await kv.get('pikachu_leaderboard', { type: 'json' })) || [];
  const upsert = (u) => {
    if (!u) return;
    const idx = lb.findIndex((x) => x.key === u.key);
    const entry = {
      key: u.key,
      name: u.name,
      wins: u.wins || 0,
      losses: u.losses || 0,
      draws: u.draws || 0,
    };
    if (idx >= 0) lb[idx] = entry;
    else lb.push(entry);
  };
  upsert(uH);
  upsert(uG);
  lb.sort((a, b) => b.wins - a.wins || a.losses - b.losses);
  await kv.put('pikachu_leaderboard', JSON.stringify(lb.slice(0, 30)));
}

async function checkTimeoutAndFinalize(kv, room) {
  if (room.status !== 'playing' || !room.startedAt || room.pausedBy) return room;
  const elapsed = (Date.now() - room.startedAt) / 1000;
  if (elapsed >= room.durationSec && room.players.guest) {
    await attachPlayerStates(kv, room);
    const h = room.players.host;
    const g = room.players.guest;
    room.status = 'finished';
    room.winReason = 'timeout';
    if (h.remaining < g.remaining) room.winner = h.key;
    else if (g.remaining < h.remaining) room.winner = g.key;
    else if (h.score > g.score) room.winner = h.key;
    else if (g.score > h.score) room.winner = g.key;
    else room.winner = 'draw';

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
      room = await attachPlayerStates(kv, room);
      room = await checkTimeoutAndFinalize(kv, room);
      return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
    }

    if (request.method === 'POST') {
      const body = await request.json();
      const action = body?.action;

      if (action === 'create') {
        const userKey = String(body?.userKey || '');
        const userName = String(body?.userName || '').trim();
        const durationSec = [180, 300].includes(Number(body?.durationSec)) ? Number(body.durationSec) : 180;
        if (!userKey || !userName) {
          return Response.json({ error: 'Vui lòng nhập tên trước' }, { status: 400, headers: CORS_HEADERS });
        }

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
          durationSec,
          startedAt: null,
          pausedBy: null,
          pausedAt: null,
          winner: null,
          winReason: null,
          statsRecorded: false,
          players: {
            host: { key: userKey, name: userName, score: 0, remaining: 144 },
            guest: null,
          },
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
        if (room.players.host.key === userKey) {
          return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
        }
        if (room.players.guest && room.players.guest.key !== userKey) {
          return Response.json({ error: 'Phòng đã đủ 2 người chơi' }, { status: 409, headers: CORS_HEADERS });
        }

        room.players.guest = {
          key: userKey,
          name: userName,
          score: 0,
          remaining: 144,
        };
        if (room.status === 'waiting') {
          room.status = 'playing';
          room.startedAt = Date.now();
          room.pausedBy = null;
          room.pausedAt = null;
        }
        await kv.put(`pika_room:${code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL });
        await removeOpenRoom(kv, code);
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
          room.pausedBy = { key: userKey, name: userName || 'Đối thủ' };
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

      if (action === 'sync') {
        const userKey = String(body?.userKey || '');
        const score = Number(body?.score) || 0;
        const remaining = typeof body?.remaining === 'number' ? body.remaining : 144;

        // Write ONLY to this player's dedicated key (zero contention between 2 players!)
        await kv.put(
          `pika_state:${code}:${userKey}`,
          JSON.stringify({ score, remaining, updatedAt: Date.now() }),
          { expirationTtl: ROOM_TTL }
        );

        room = await attachPlayerStates(kv, room);
        room = await checkTimeoutAndFinalize(kv, room);

        if (room.status === 'playing' && !room.pausedBy && remaining <= 0 && room.players.guest) {
          room.status = 'finished';
          room.winner = userKey;
          room.winReason = 'cleared';
          await recordMatchResult(kv, room);
          await kv.put(`pika_room:${code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL });
        }
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'rematch') {
        if (!room.players.guest) {
          return Response.json({ error: 'Chưa có đối thủ trong phòng' }, { status: 400, headers: CORS_HEADERS });
        }
        room.seed = Math.floor(Math.random() * 999999) + 1;
        room.status = 'playing';
        room.startedAt = Date.now();
        room.pausedBy = null;
        room.pausedAt = null;
        room.winner = null;
        room.winReason = null;
        room.statsRecorded = false;
        room.players.host.score = 0;
        room.players.host.remaining = 144;
        room.players.guest.score = 0;
        room.players.guest.remaining = 144;

        await Promise.all([
          kv.put(`pika_room:${code}`, JSON.stringify(room), { expirationTtl: ROOM_TTL }),
          kv.put(
            `pika_state:${code}:${room.players.host.key}`,
            JSON.stringify({ score: 0, remaining: 144, updatedAt: Date.now() }),
            { expirationTtl: ROOM_TTL }
          ),
          kv.put(
            `pika_state:${code}:${room.players.guest.key}`,
            JSON.stringify({ score: 0, remaining: 144, updatedAt: Date.now() }),
            { expirationTtl: ROOM_TTL }
          ),
        ]);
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
