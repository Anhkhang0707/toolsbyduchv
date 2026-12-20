import { getStore } from '@netlify/blobs';
import type { Context } from '@netlify/functions';

const STORE_NAME = 'site-stats';
const KEY_TOTAL = 'total_visits';

function getVietnamDateKey(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export default async (req: Request, _context: Context) => {
  try {
    const store = getStore({ name: STORE_NAME, consistency: 'strong' });
    const raw = await store.get(KEY_TOTAL, { type: 'json' });
    const todayDate = getVietnamDateKey();

    const currentTotal =
      typeof raw?.total === 'number' && Number.isFinite(raw.total) ? raw.total : 0;
    const currentToday =
      raw?.todayDate === todayDate &&
      typeof raw?.todayCount === 'number' &&
      Number.isFinite(raw.todayCount)
        ? raw.todayCount
        : 0;

    if (req.method === 'POST') {
      const nextTotal = currentTotal + 1;
      const nextToday = currentToday + 1;
      await store.setJSON(KEY_TOTAL, {
        total: nextTotal,
        todayDate,
        todayCount: nextToday,
        updatedAt: new Date().toISOString(),
      });
      return Response.json(
        { today: nextToday, total: nextTotal },
        {
          headers: {
            'Cache-Control': 'no-store',
          },
        }
      );
    }

    return Response.json(
      { today: currentToday, total: currentTotal },
      {
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (error) {
    return Response.json(
      { today: null, total: null, error: error instanceof Error ? error.message : 'Unknown error' },
      {
        status: 500,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }
};
