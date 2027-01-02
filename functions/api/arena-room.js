const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
};

const ROOM_TTL = 3600;
const VALID_GAMES = ['minesweeper', 'g2048', 'zuma', 'goldminer', 'flappy', 'bejeweled'];

const openKey = (game) => `arena_open:${game}`;
const roomKey = (game, code) => `arena_room:${game}:${code}`;
const stateKey = (game, code, uKey) => `arena_state:${game}:${code}:${uKey}`;
const chatKey = (game, code) => `arena_chat:${game}:${code}`;
const eventsKey = (game, code) => `arena_events:${game}:${code}`;

async function addOpenRoom(kv, room) {
  const key = openKey(room.game);
  const list = (await kv.get(key, { type: 'json' })) || [];
  const now = Date.now();
  const host = room.players[0] || {};
  const filtered = list.filter((r) => r.code !== room.code && now - r.createdAt < 1800 * 1000);
  filtered.unshift({
    code: room.code,
    game: room.game,
    hostName: host.name || 'Chủ phòng',
    playerCount: room.players.length,
    maxPlayers: room.maxPlayers,
    config: room.config,
    createdAt: now,
  });
  await kv.put(key, JSON.stringify(filtered.slice(0, 20)));
}

async function removeOpenRoom(kv, game, code) {
  const key = openKey(game);
  const list = (await kv.get(key, { type: 'json' })) || [];
  const next = list.filter((r) => r.code !== code);
  if (next.length !== list.length) {
    await kv.put(key, JSON.stringify(next));
  }
}

async function getActiveOpenRooms(kv, game) {
  const key = openKey(game);
  const list = (await kv.get(key, { type: 'json' })) || [];
  const now = Date.now();
  const valid = [];
  for (const item of list) {
    if (now - item.createdAt > 1800 * 1000) continue;
    const room = await kv.get(roomKey(game, item.code), { type: 'json' });
    if (room && room.status === 'waiting' && room.players.length < room.maxPlayers) {
      valid.push({ ...item, playerCount: room.players.length, maxPlayers: room.maxPlayers });
    }
  }
  if (valid.length !== list.length) {
    await kv.put(key, JSON.stringify(valid));
  }
  return valid;
}

async function attachStates(kv, room) {
  if (!Array.isArray(room?.players)) return room;
  const states = await Promise.all(
    room.players.map((p) => kv.get(stateKey(room.game, room.code, p.key), { type: 'json' }))
  );
  room.players = room.players.map((p, idx) => {
    const st = states[idx];
    if (!st) return p;
    return {
      ...p,
      score: st.score ?? p.score ?? 0,
      progress: st.progress ?? p.progress ?? 0,
      extra: st.extra ?? p.extra ?? null,
      status: p.status === 'left' ? 'left' : st.status ?? p.status ?? 'playing',
    };
  });
  return room;
}

function rankArenaPlayers(room) {
  const game = room.game;
  return [...room.players].sort((a, b) => {
    const aLeft = a.status === 'left' ? 1 : 0;
    const bLeft = b.status === 'left' ? 1 : 0;
    if (aLeft !== bLeft) return aLeft - bLeft;

    if (game === 'minesweeper' || game === 'zuma' || game === 'flappy') {
      const aLost = a.status === 'lost' ? 1 : 0;
      const bLost = b.status === 'lost' ? 1 : 0;
      if (aLost !== bLost) return aLost - bLost;
    }

    const aWon = a.status === 'won' ? 1 : 0;
    const bWon = b.status === 'won' ? 1 : 0;
    if (aWon !== bWon) return bWon - aWon;

    if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
    return (b.progress || 0) - (a.progress || 0);
  });
}

async function checkTimeoutAndFinalize(kv, room) {
  if (room.status !== 'playing' || !room.startedAt || room.pausedBy) return room;
  const dur = room.config?.durationSec || 0;
  if (dur <= 0) return room;
  const elapsed = (Date.now() - room.startedAt) / 1000;
  if (elapsed >= dur && room.players.length >= 2) {
    await attachStates(kv, room);
    const ranked = rankArenaPlayers(room);
    room.status = 'finished';
    room.winReason = 'timeout';
    room.winner = ranked[0]?.key || 'draw';
    await kv.put(roomKey(room.game, room.code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
  }
  return room;
}

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });

  const kv = env.SITE_STATS;
  if (!kv) {
    return Response.json({ error: 'SITE_STATS KV binding not configured' }, { status: 500, headers: CORS_HEADERS });
  }

  try {
    if (request.method === 'GET') {
      const url = new URL(request.url);
      const game = String(url.searchParams.get('game') || '').trim();
      if (!VALID_GAMES.includes(game)) {
        return Response.json({ error: 'Game không hợp lệ' }, { status: 400, headers: CORS_HEADERS });
      }
      const action = url.searchParams.get('action') || 'room';
      if (action === 'list') {
        const rooms = await getActiveOpenRooms(kv, game);
        return Response.json({ rooms, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      const code = String(url.searchParams.get('code') || '').trim();
      if (!code) return Response.json({ error: 'Thiếu mã phòng' }, { status: 400, headers: CORS_HEADERS });

      let room = await kv.get(roomKey(game, code), { type: 'json' });
      if (!room) {
        return Response.json({ error: 'Không tìm thấy phòng hoặc phòng đã hết hạn' }, { status: 404, headers: CORS_HEADERS });
      }

      if (room.status === 'countdown' && room.countdownEndAt && Date.now() >= room.countdownEndAt) {
        room.status = 'playing';
        room.startedAt = room.countdownEndAt;
        await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
      }

      room = await attachStates(kv, room);
      room = await checkTimeoutAndFinalize(kv, room);

      const [chat, events] = await Promise.all([
        kv.get(chatKey(game, code), { type: 'json' }),
        kv.get(eventsKey(game, code), { type: 'json' }),
      ]);
      return Response.json(
        { room, chat: chat || [], events: events || { items: [], claimedIds: [] }, serverNow: Date.now() },
        { headers: CORS_HEADERS }
      );
    }

    if (request.method === 'POST') {
      const body = await request.json();
      const action = body?.action;
      const game = String(body?.game || '').trim();
      if (!VALID_GAMES.includes(game)) {
        return Response.json({ error: 'Game không hợp lệ' }, { status: 400, headers: CORS_HEADERS });
      }

      if (action === 'create') {
        const userKey = String(body?.userKey || '');
        const userName = String(body?.userName || '').trim();
        if (!userKey || !userName) {
          return Response.json({ error: 'Vui lòng nhập tên trước' }, { status: 400, headers: CORS_HEADERS });
        }

        const maxPlayers = Math.max(2, Math.min(30, Number(body?.maxPlayers) || 5));
        const cfg = body?.config || {};
        const config = {
          durationSec: Math.max(0, Math.min(1800, Number(cfg.durationSec ?? 300))),
          levelId: cfg.levelId || 'medium',
          mode: cfg.mode || 'race', // 'race' | 'survival'
          obstacles: cfg.obstacles !== false,
        };

        let code = '';
        for (let i = 0; i < 8; i++) {
          const cand = String(1000 + Math.floor(Math.random() * 9000));
          if (!(await kv.get(roomKey(game, cand)))) {
            code = cand;
            break;
          }
        }
        if (!code) code = String(1000 + Math.floor(Math.random() * 9000));

        const room = {
          code,
          game,
          seed: Math.floor(Math.random() * 999999) + 1,
          status: 'waiting',
          maxPlayers,
          config,
          startedAt: null,
          countdownEndAt: null,
          pausedBy: null,
          pausedAt: null,
          winner: null,
          winReason: null,
          players: [
            {
              key: userKey,
              name: userName,
              isHost: true,
              ready: true,
              score: 0,
              progress: 0,
              extra: null,
              status: 'playing',
            },
          ],
        };

        await Promise.all([
          kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL }),
          kv.put(eventsKey(game, code), JSON.stringify({ items: [], claimedIds: [] }), { expirationTtl: ROOM_TTL }),
        ]);
        await addOpenRoom(kv, room);
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      const code = String(body?.code || '').trim();
      let room = code ? await kv.get(roomKey(game, code), { type: 'json' }) : null;
      if (!room) {
        await removeOpenRoom(kv, game, code);
        return Response.json({ error: 'Phòng không tồn tại hoặc đã hết hạn' }, { status: 404, headers: CORS_HEADERS });
      }

      if (action === 'join') {
        const userKey = String(body?.userKey || '');
        const userName = String(body?.userName || '').trim();
        if (!userKey || !userName) {
          return Response.json({ error: 'Vui lòng nhập tên trước' }, { status: 400, headers: CORS_HEADERS });
        }
        if (room.players.find((p) => p.key === userKey)) {
          return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
        }
        if (room.status !== 'waiting') {
          return Response.json({ error: 'Trận đấu đã bắt đầu' }, { status: 409, headers: CORS_HEADERS });
        }
        if (room.players.length >= room.maxPlayers) {
          return Response.json({ error: `Phòng đã đủ ${room.maxPlayers} người` }, { status: 409, headers: CORS_HEADERS });
        }

        room.players.push({
          key: userKey,
          name: userName,
          isHost: false,
          ready: false,
          score: 0,
          progress: 0,
          extra: null,
          status: 'playing',
        });
        await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
        await addOpenRoom(kv, room);
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'toggle_ready') {
        const userKey = String(body?.userKey || '');
        if (room.status === 'waiting') {
          room.players = room.players.map((p) =>
            p.key === userKey && !p.isHost ? { ...p, ready: !p.ready } : p
          );
          await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
        }
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'start') {
        const userKey = String(body?.userKey || '');
        const host = room.players[0];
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
          await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
          await removeOpenRoom(kv, game, code);
        }
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'chat') {
        const userKey = String(body?.userKey || '');
        const userName = String(body?.userName || '').trim();
        const text = String(body?.text || '').trim().slice(0, 200);
        if (!userKey || !text) {
          return Response.json({ error: 'Nội dung chat trống' }, { status: 400, headers: CORS_HEADERS });
        }
        const list = (await kv.get(chatKey(game, code), { type: 'json' })) || [];
        list.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderKey: userKey,
          senderName: userName || 'Người chơi',
          text,
          at: Date.now(),
        });
        const nextList = list.slice(-40);
        await kv.put(chatKey(game, code), JSON.stringify(nextList), { expirationTtl: ROOM_TTL });
        return Response.json({ chat: nextList, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'event') {
        // Used for obstacles (2048/zuma/bejeweled), shared gold claims (goldminer), or cheers (flappy)
        const evData = (await kv.get(eventsKey(game, code), { type: 'json' })) || { items: [], claimedIds: [] };
        if (body?.claimId !== undefined && body?.claimId !== null) {
          if (!evData.claimedIds.includes(body.claimId)) {
            evData.claimedIds.push(body.claimId);
          }
        }
        if (body?.item) {
          evData.items.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            fromKey: body.userKey,
            fromName: body.userName || 'Đối thủ',
            ...body.item,
            at: Date.now(),
          });
          evData.items = evData.items.slice(-30);
        }
        await kv.put(eventsKey(game, code), JSON.stringify(evData), { expirationTtl: ROOM_TTL });
        return Response.json({ events: evData, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'sync') {
        const userKey = String(body?.userKey || '');
        const score = Number(body?.score) || 0;
        const progress = Number(body?.progress) || 0;
        const extra = body?.extra ?? null;
        const status = ['playing', 'won', 'lost'].includes(body?.status) ? body.status : 'playing';

        await kv.put(
          stateKey(game, code, userKey),
          JSON.stringify({ score, progress, extra, status, updatedAt: Date.now() }),
          { expirationTtl: ROOM_TTL }
        );

        room = await attachStates(kv, room);
        room = await checkTimeoutAndFinalize(kv, room);

        if (room.status === 'playing' && !room.pausedBy && room.players.length >= 2) {
          if (status === 'won') {
            room.status = 'finished';
            room.winner = userKey;
            room.winReason = 'cleared';
            await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
          } else {
            const alive = room.players.filter((p) => p.status !== 'left' && p.status !== 'lost');
            if (alive.length === 1 && (game === 'minesweeper' || game === 'flappy' || (game === 'zuma' && room.config?.mode === 'survival'))) {
              room.status = 'finished';
              room.winner = alive[0].key;
              room.winReason = 'last_standing';
              await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
            } else if (alive.length === 0) {
              const ranked = rankArenaPlayers(room);
              room.status = 'finished';
              room.winner = ranked[0]?.key || 'draw';
              room.winReason = 'all_finished';
              await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
            }
          }
        }

        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'toggle_pause') {
        const userKey = String(body?.userKey || '');
        const userName = String(body?.userName || '').trim();
        const shouldPause = !!body?.paused;
        if (room.status === 'playing') {
          if (shouldPause && !room.pausedBy) {
            room.pausedBy = { key: userKey, name: userName || 'Người chơi' };
            room.pausedAt = Date.now();
          } else if (!shouldPause && room.pausedBy) {
            if (room.pausedAt && room.startedAt) room.startedAt += Date.now() - room.pausedAt;
            room.pausedBy = null;
            room.pausedAt = null;
          }
          await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
        }
        room = await attachStates(kv, room);
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'leave') {
        const userKey = String(body?.userKey || '');
        if (room.status === 'waiting') {
          if (room.players[0]?.key === userKey) {
            await kv.delete(roomKey(game, code));
            await removeOpenRoom(kv, game, code);
            return Response.json({ ok: true, closed: true }, { headers: CORS_HEADERS });
          }
          room.players = room.players.filter((p) => p.key !== userKey);
          await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
          await addOpenRoom(kv, room);
          return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
        }

        room = await attachStates(kv, room);
        room.players = room.players.map((p) => (p.key === userKey ? { ...p, status: 'left' } : p));
        await kv.put(stateKey(game, code, userKey), JSON.stringify({ status: 'left', updatedAt: Date.now() }), { expirationTtl: ROOM_TTL });
        const active = room.players.filter((p) => p.status !== 'left');
        if (room.status === 'playing' && active.length <= 1) {
          room.status = 'finished';
          room.winReason = 'opponent_left';
          room.winner = active[0]?.key || 'draw';
          room.pausedBy = null;
          room.pausedAt = null;
        }
        await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'rematch' || action === 'back_to_lobby') {
        const active = room.players.filter((p) => p.status !== 'left');
        if (action === 'rematch' && active.length < 2) {
          return Response.json({ error: 'Không đủ người chơi trong phòng' }, { status: 400, headers: CORS_HEADERS });
        }
        const toWaiting = action === 'back_to_lobby';
        room.seed = Math.floor(Math.random() * 999999) + 1;
        room.status = toWaiting ? 'waiting' : 'playing';
        room.startedAt = toWaiting ? null : Date.now();
        room.countdownEndAt = null;
        room.pausedBy = null;
        room.pausedAt = null;
        room.winner = null;
        room.winReason = null;
        room.players = active.map((p, idx) => ({
          ...p,
          isHost: idx === 0,
          ready: idx === 0,
          score: 0,
          progress: 0,
          extra: null,
          status: 'playing',
        }));

        await Promise.all([
          kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL }),
          kv.put(eventsKey(game, code), JSON.stringify({ items: [], claimedIds: [] }), { expirationTtl: ROOM_TTL }),
          ...room.players.map((p) =>
            kv.put(stateKey(game, code, p.key), JSON.stringify({ score: 0, progress: 0, status: 'playing', updatedAt: Date.now() }), { expirationTtl: ROOM_TTL })
          ),
        ]);
        if (toWaiting && room.players.length < room.maxPlayers) {
          await addOpenRoom(kv, room);
        }
        return Response.json({ room, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      return Response.json({ error: 'Unknown action' }, { status: 400, headers: CORS_HEADERS });
    }

    return Response.json({ error: 'Method not allowed' }, { status: 405, headers: CORS_HEADERS });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : 'Server error' }, { status: 500, headers: CORS_HEADERS });
  }
}
