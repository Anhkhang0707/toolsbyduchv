function getVietnamDateKey() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export async function onRequest(context) {
  const { request, env } = context;
  const kv = env.SITE_STATS;
  if (!kv) {
    return Response.json(
      { today: null, total: null, error: 'SITE_STATS KV binding not configured' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const raw = await kv.get('total_visits', { type: 'json' });
    const todayDate = getVietnamDateKey();

    const currentTotal =
      typeof raw?.total === 'number' && Number.isFinite(raw.total) ? raw.total : 0;
    const currentToday =
      raw?.todayDate === todayDate &&
      typeof raw?.todayCount === 'number' &&
      Number.isFinite(raw.todayCount)
        ? raw.todayCount
        : 0;

    if (request.method === 'POST') {
      const nextTotal = currentTotal + 1;
      const nextToday = currentToday + 1;
      await kv.put(
        'total_visits',
        JSON.stringify({
          total: nextTotal,
          todayDate,
          todayCount: nextToday,
          updatedAt: new Date().toISOString(),
        })
      );
      return Response.json(
        { today: nextToday, total: nextTotal },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return Response.json(
      { today: currentToday, total: currentTotal },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    return Response.json(
      { today: null, total: null, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
