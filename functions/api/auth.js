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

      if (rawName.length < 2 || rawName.length > 20) {
        return Response.json(
          { error: 'Tên hiển thị phải từ 2 đến 20 ký tự' },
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

      const existing = await kv.get(`user:${key}`, { type: 'json' });
      if (existing) {
        const { pinHash, ...safeUser } = existing;
        return Response.json({ user: safeUser, isNew: false }, { headers: CORS_HEADERS });
      }

      const newUser = {
        key,
        name: rawName,
        wins: 0,
        losses: 0,
        draws: 0,
        matches: [],
        createdAt: new Date().toISOString(),
      };
      await kv.put(`user:${key}`, JSON.stringify(newUser));
      return Response.json({ user: newUser, isNew: true }, { headers: CORS_HEADERS });
    }

    return Response.json({ error: 'Method not allowed' }, { status: 405, headers: CORS_HEADERS });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
