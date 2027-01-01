const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
};

function normalizeUserKey(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]/g, '');
}

async function hashPin(pin, key) {
  const data = new TextEncoder().encode(`duchv:${key}:${pin}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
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
      const action = url.searchParams.get('action') || 'profile';
      if (action === 'leaderboard') {
        const list = (await kv.get('pikachu_leaderboard', { type: 'json' })) || [];
        return Response.json({ leaderboard: list }, { headers: CORS_HEADERS });
      }
      const key = url.searchParams.get('key');
      if (!key) {
        return Response.json({ error: 'Missing key' }, { status: 400, headers: CORS_HEADERS });
      }
      const user = await kv.get(`user:${key}`, { type: 'json' });
      if (!user) {
        return Response.json({ error: 'User not found' }, { status: 404, headers: CORS_HEADERS });
      }
      const { pinHash, ...safeUser } = user;
      return Response.json({ user: safeUser }, { headers: CORS_HEADERS });
    }

    if (request.method === 'POST') {
      const body = await request.json();
      const rawName = String(body?.name || '').trim();
      const pin = String(body?.pin || '').trim();

      if (rawName.length < 2 || rawName.length > 20) {
        return Response.json(
          { error: 'Tên hiển thị phải từ 2 đến 20 ký tự' },
          { status: 400, headers: CORS_HEADERS }
        );
      }
      if (!/^\d{4}$/.test(pin)) {
        return Response.json(
          { error: 'Mã PIN phải gồm đúng 4 chữ số' },
          { status: 400, headers: CORS_HEADERS }
        );
      }

      const key = normalizeUserKey(rawName);
      if (key.length < 2) {
        return Response.json(
          { error: 'Tên không hợp lệ, vui lòng dùng chữ cái hoặc số' },
          { status: 400, headers: CORS_HEADERS }
        );
      }

      const pinHash = await hashPin(pin, key);
      const existing = await kv.get(`user:${key}`, { type: 'json' });

      if (existing) {
        if (existing.pinHash !== pinHash) {
          return Response.json(
            { error: 'Tên này đã tồn tại nhưng mã PIN không đúng!' },
            { status: 401, headers: CORS_HEADERS }
          );
        }
        const { pinHash: _ignored, ...safeUser } = existing;
        return Response.json({ user: safeUser, isNew: false }, { headers: CORS_HEADERS });
      }

      const newUser = {
        key,
        name: rawName,
        pinHash,
        wins: 0,
        losses: 0,
        draws: 0,
        matches: [],
        createdAt: new Date().toISOString(),
      };
      await kv.put(`user:${key}`, JSON.stringify(newUser));
      const { pinHash: _ignored, ...safeUser } = newUser;
      return Response.json({ user: safeUser, isNew: true }, { headers: CORS_HEADERS });
    }

    return Response.json({ error: 'Method not allowed' }, { status: 405, headers: CORS_HEADERS });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
