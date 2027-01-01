const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
};

const ROOM_TTL = 3600;
const VALID_GAMES = ['chess', 'xiangqi', 'caro', 'minesweeper'];

function openKey(game) {
  return `pvp_open_rooms:${game}`;
}

function roomKey(game, code) {
  return `pvp_room:${game}:${code}`;
}

async function addOpenRoom(kv, room) {
  const key = openKey(room.game);
  const list = (await kv.get(key, { type: 'json' })) || [];
  const now = Date.now();
  const filtered = list.filter((r) => r.code !== room.code && now - r.createdAt < 1800 * 1000);
  filtered.unshift({
    code: room.code,
    game: room.game,
    hostName: room.players.host.name,
    hostKey: room.players.host.key,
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
    if (room && room.status === 'waiting' && !room.players.guest) {
      valid.push(item);
    }
  }
  if (valid.length !== list.length) {
    await kv.put(key, JSON.stringify(valid));
  }
  return valid;
}

async function attachMineStates(kv, room) {
  if (room.game !== 'minesweeper' || !room?.players?.host) return room;
  const hKey = room.players.host.key;
  const gKey = room.players.guest?.key;
  const [hSt, gSt] = await Promise.all([
    kv.get(`pvp_state:${room.game}:${room.code}:${hKey}`, { type: 'json' }),
    gKey ? kv.get(`pvp_state:${room.game}:${room.code}:${gKey}`, { type: 'json' }) : Promise.resolve(null),
  ]);
  if (hSt) room.players.host = { ...room.players.host, ...hSt };
  if (gSt && room.players.guest) room.players.guest = { ...room.players.guest, ...gSt };
  return room;
}

function getSidesForGame(game) {
  if (game === 'chess') return { host: 'w', guest: 'b', firstTurn: 'w' };
  if (game === 'xiangqi') return { host: 'r', guest: 'b', firstTurn: 'r' };
  if (game === 'caro') return { host: 'X', guest: 'O', firstTurn: 'X' };
  return { host: 'P1', guest: 'P2', firstTurn: 'P1' };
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
      const game = String(url.searchParams.get('game') || '').trim();
      if (!VALID_GAMES.includes(game)) {
        return Response.json({ error: 'Game không hợp lệ' }, { status: 400, headers: CORS_HEADERS });
      }

      if (action === 'list') {
        const rooms = await getActiveOpenRooms(kv, game);
        return Response.json({ rooms, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      const code = String(url.searchParams.get('code') || '').trim();
      if (!code) {
        return Response.json({ error: 'Thiếu mã phòng' }, { status: 400, headers: CORS_HEADERS });
      }

      let room = await kv.get(roomKey(game, code), { type: 'json' });
      if (!room) {
        return Response.json(
          { error: 'Không tìm thấy phòng hoặc phòng đã hết hạn' },
          { status: 404, headers: CORS_HEADERS }
        );
      }

      room = await attachMineStates(kv, room);

      // Check turn clock timeout for board games
      if (
        room.status === 'playing' &&
        !room.pausedBy &&
        room.game !== 'minesweeper' &&
        room.config?.durationSec > 0 &&
        room.state?.lastTurnAt
      ) {
        const elapsedMs = Date.now() - room.state.lastTurnAt;
        const isHostTurn = room.state.turn === room.players.host.side;
        const activeClock = isHostTurn ? room.state.hostMs : room.state.guestMs;
        if (activeClock - elapsedMs <= 0 && room.players.guest) {
          if (isHostTurn) room.state.hostMs = 0;
          else room.state.guestMs = 0;
          room.status = 'finished';
          room.winReason = 'timeout';
          room.winner = isHostTurn ? room.players.guest.key : room.players.host.key;
          await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
        }
      }

      const chat = (await kv.get(`pvp_chat:${game}:${code}`, { type: 'json' })) || [];
      return Response.json({ room, chat, serverNow: Date.now() }, { headers: CORS_HEADERS });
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

        const sides = getSidesForGame(game);
        const durationSec = Number(body?.config?.durationSec) || 0;
        const levelId = body?.config?.levelId || 'easy';
        const config = {
          durationSec,
          levelId,
          seed: Math.floor(Math.random() * 999999) + 1,
        };

        let code = '';
        for (let i = 0; i < 8; i++) {
          const cand = String(1000 + Math.floor(Math.random() * 9000));
          const exists = await kv.get(roomKey(game, cand));
          if (!exists) {
            code = cand;
            break;
          }
        }
        if (!code) code = String(1000 + Math.floor(Math.random() * 9000));

        const clockMs = durationSec > 0 ? durationSec * 1000 : 0;
        const room = {
          code,
          game,
          status: 'waiting',
          config,
          startedAt: null,
          pausedBy: null,
          pausedAt: null,
          winner: null,
          winReason: null,
          players: {
            host: { key: userKey, name: userName, side: sides.host, left: false, openedCount: 0, mineStatus: 'playing' },
            guest: null,
          },
          state: {
            turn: sides.firstTurn,
            moveSeq: 0,
            lastMove: null,
            board: body?.initialBoard || null,
            cells: game === 'caro' ? {} : null,
            hostMs: clockMs,
            guestMs: clockMs,
            lastTurnAt: null,
          },
        };

        await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
        await addOpenRoom(kv, room);
        const chat = (await kv.get(`pvp_chat:${game}:${code}`, { type: 'json' })) || [];
      return Response.json({ room, chat, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      const code = String(body?.code || '').trim();
      let room = code ? await kv.get(roomKey(game, code), { type: 'json' }) : null;
      if (!room) {
        await removeOpenRoom(kv, game, code);
        return Response.json(
          { error: 'Phòng không tồn tại hoặc đã hết hạn' },
          { status: 404, headers: CORS_HEADERS }
        );
      }

      if (action === 'cancel') {
        await kv.delete(roomKey(game, code));
        await removeOpenRoom(kv, game, code);
        return Response.json({ ok: true }, { headers: CORS_HEADERS });
      }

      if (action === 'chat') {
        const userKey = String(body?.userKey || '');
        const userName = String(body?.userName || '').trim();
        const text = String(body?.text || '').trim().slice(0, 200);
        if (!userKey || !text) {
          return Response.json({ error: 'Nội dung chat trống' }, { status: 400, headers: CORS_HEADERS });
        }
        const chatKey = `pvp_chat:${game}:${code}`;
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

      if (action === 'join') {
        const userKey = String(body?.userKey || '');
        const userName = String(body?.userName || '').trim();
        if (!userKey || !userName) {
          return Response.json({ error: 'Vui lòng nhập tên trước' }, { status: 400, headers: CORS_HEADERS });
        }
        if (room.players.host.key === userKey) {
          const chat = (await kv.get(`pvp_chat:${game}:${code}`, { type: 'json' })) || [];
      return Response.json({ room, chat, serverNow: Date.now() }, { headers: CORS_HEADERS });
        }
        if (room.players.guest && room.players.guest.key !== userKey) {
          return Response.json({ error: 'Phòng đã đủ 2 người chơi' }, { status: 409, headers: CORS_HEADERS });
        }

        const sides = getSidesForGame(game);
        room.players.guest = {
          key: userKey,
          name: userName,
          side: sides.guest,
          left: false,
          openedCount: 0,
          mineStatus: 'playing',
        };
        if (room.status === 'waiting') {
          room.status = 'playing';
          room.startedAt = Date.now();
          room.state.lastTurnAt = Date.now();
          room.pausedBy = null;
          room.pausedAt = null;
        }
        await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
        await removeOpenRoom(kv, game, code);
        const chat = (await kv.get(`pvp_chat:${game}:${code}`, { type: 'json' })) || [];
      return Response.json({ room, chat, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'move') {
        const userKey = String(body?.userKey || '');
        if (room.status !== 'playing' || room.pausedBy) {
          const chat = (await kv.get(`pvp_chat:${game}:${code}`, { type: 'json' })) || [];
      return Response.json({ room, chat, serverNow: Date.now() }, { headers: CORS_HEADERS });
        }
        const isHost = room.players.host.key === userKey;
        const isGuest = room.players.guest?.key === userKey;
        if (!isHost && !isGuest) {
          return Response.json({ error: 'Bạn không thuộc phòng này' }, { status: 403, headers: CORS_HEADERS });
        }

        const mySide = isHost ? room.players.host.side : room.players.guest.side;
        if (room.state.turn !== mySide) {
          const chat = (await kv.get(`pvp_chat:${game}:${code}`, { type: 'json' })) || [];
      return Response.json({ room, chat, serverNow: Date.now() }, { headers: CORS_HEADERS });
        }

        const now = Date.now();
        if (room.config?.durationSec > 0 && room.state.lastTurnAt) {
          const spent = now - room.state.lastTurnAt;
          if (isHost) room.state.hostMs = Math.max(0, room.state.hostMs - spent);
          else room.state.guestMs = Math.max(0, room.state.guestMs - spent);
        }

        room.state.turn = isHost ? room.players.guest.side : room.players.host.side;
        room.state.moveSeq = (room.state.moveSeq || 0) + 1;
        room.state.lastMove = body?.lastMove || null;
        if (body?.board !== undefined) room.state.board = body.board;
        if (body?.cells !== undefined) room.state.cells = body.cells;
        room.state.lastTurnAt = now;

        if (body?.winnerSide) {
          room.status = 'finished';
          room.winReason = body?.winReason || 'win';
          if (body.winnerSide === 'draw') room.winner = 'draw';
          else if (body.winnerSide === room.players.host.side) room.winner = room.players.host.key;
          else room.winner = room.players.guest.key;
        }

        await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
        return Response.json({ room, serverNow: now }, { headers: CORS_HEADERS });
      }

      if (action === 'sync_mine') {
        const userKey = String(body?.userKey || '');
        const openedCount = Number(body?.openedCount) || 0;
        const mineStatus = ['playing', 'won', 'lost'].includes(body?.mineStatus) ? body.mineStatus : 'playing';

        await kv.put(
          `pvp_state:${game}:${code}:${userKey}`,
          JSON.stringify({ openedCount, mineStatus, updatedAt: Date.now() }),
          { expirationTtl: ROOM_TTL }
        );

        room = await attachMineStates(kv, room);
        if (room.status === 'playing' && !room.pausedBy && room.players.guest) {
          if (mineStatus === 'won') {
            room.status = 'finished';
            room.winner = userKey;
            room.winReason = 'cleared';
            await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
          } else if (mineStatus === 'lost') {
            const oppKey =
              room.players.host.key === userKey ? room.players.guest.key : room.players.host.key;
            room.status = 'finished';
            room.winner = oppKey;
            room.winReason = 'exploded';
            await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
          }
        }
        const chat = (await kv.get(`pvp_chat:${game}:${code}`, { type: 'json' })) || [];
      return Response.json({ room, chat, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'toggle_pause') {
        const userKey = String(body?.userKey || '');
        const userName = String(body?.userName || '').trim();
        const shouldPause = !!body?.paused;
        if (room.status !== 'playing') {
          const chat = (await kv.get(`pvp_chat:${game}:${code}`, { type: 'json' })) || [];
      return Response.json({ room, chat, serverNow: Date.now() }, { headers: CORS_HEADERS });
        }

        if (shouldPause && !room.pausedBy) {
          room.pausedBy = { key: userKey, name: userName || 'Đối thủ' };
          room.pausedAt = Date.now();
          if (room.config?.durationSec > 0 && room.state?.lastTurnAt) {
            const spent = room.pausedAt - room.state.lastTurnAt;
            if (room.state.turn === room.players.host.side) {
              room.state.hostMs = Math.max(0, room.state.hostMs - spent);
            } else {
              room.state.guestMs = Math.max(0, room.state.guestMs - spent);
            }
          }
        } else if (!shouldPause && room.pausedBy) {
          const now = Date.now();
          if (room.pausedAt && room.startedAt) room.startedAt += now - room.pausedAt;
          if (room.state) room.state.lastTurnAt = now;
          room.pausedBy = null;
          room.pausedAt = null;
        }
        await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
        room = await attachMineStates(kv, room);
        const chat = (await kv.get(`pvp_chat:${game}:${code}`, { type: 'json' })) || [];
      return Response.json({ room, chat, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'leave') {
        const userKey = String(body?.userKey || '');
        if (room.status === 'waiting') {
          await kv.delete(roomKey(game, code));
          await removeOpenRoom(kv, game, code);
          return Response.json({ ok: true, closed: true }, { headers: CORS_HEADERS });
        }

        if (room.players.host.key === userKey) room.players.host.left = true;
        if (room.players.guest?.key === userKey) room.players.guest.left = true;

        if (room.status === 'playing' && room.players.guest) {
          room.status = 'finished';
          room.winReason = 'opponent_left';
          room.winner =
            room.players.host.key === userKey ? room.players.guest.key : room.players.host.key;
          room.pausedBy = null;
          room.pausedAt = null;
        }
        await kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL });
        const chat = (await kv.get(`pvp_chat:${game}:${code}`, { type: 'json' })) || [];
      return Response.json({ room, chat, serverNow: Date.now() }, { headers: CORS_HEADERS });
      }

      if (action === 'rematch') {
        if (!room.players.guest) {
          return Response.json({ error: 'Chưa có đối thủ trong phòng' }, { status: 400, headers: CORS_HEADERS });
        }
        const sides = getSidesForGame(game);
        const clockMs = room.config?.durationSec > 0 ? room.config.durationSec * 1000 : 0;
        room.config.seed = Math.floor(Math.random() * 999999) + 1;
        room.status = 'playing';
        room.startedAt = Date.now();
        room.pausedBy = null;
        room.pausedAt = null;
        room.winner = null;
        room.winReason = null;
        room.players.host.left = false;
        room.players.host.openedCount = 0;
        room.players.host.mineStatus = 'playing';
        room.players.guest.left = false;
        room.players.guest.openedCount = 0;
        room.players.guest.mineStatus = 'playing';
        room.state = {
          turn: sides.firstTurn,
          moveSeq: 0,
          lastMove: null,
          board: body?.initialBoard || null,
          cells: game === 'caro' ? {} : null,
          hostMs: clockMs,
          guestMs: clockMs,
          lastTurnAt: Date.now(),
        };

        await Promise.all([
          kv.put(roomKey(game, code), JSON.stringify(room), { expirationTtl: ROOM_TTL }),
          ...(game === 'minesweeper'
            ? [
                kv.put(
                  `pvp_state:${game}:${code}:${room.players.host.key}`,
                  JSON.stringify({ openedCount: 0, mineStatus: 'playing', updatedAt: Date.now() }),
                  { expirationTtl: ROOM_TTL }
                ),
                kv.put(
                  `pvp_state:${game}:${code}:${room.players.guest.key}`,
                  JSON.stringify({ openedCount: 0, mineStatus: 'playing', updatedAt: Date.now() }),
                  { expirationTtl: ROOM_TTL }
                ),
              ]
            : []),
        ]);
        const chat = (await kv.get(`pvp_chat:${game}:${code}`, { type: 'json' })) || [];
      return Response.json({ room, chat, serverNow: Date.now() }, { headers: CORS_HEADERS });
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
