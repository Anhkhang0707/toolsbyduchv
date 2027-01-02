const PROD_API_BASE = 'https://toolsbyduchv.pages.dev';

export function getApiBase() {
  if (typeof window === 'undefined') return PROD_API_BASE;
  const { protocol, hostname } = window.location;
  if (protocol === 'file:' || hostname === 'localhost' || hostname === '127.0.0.1') {
    return PROD_API_BASE;
  }
  return '';
}

export const USER_STORAGE_KEY = 'duchv_online_user_v1';

export function loadLocalUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveLocalUser(user) {
  try {
    if (!user) localStorage.removeItem(USER_STORAGE_KEY);
    else localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // ignore
  }
}

export async function apiLoginOrRegister(name) {
  const res = await fetch(`${getApiBase()}/api/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Đăng nhập thất bại');
  return data;
}

export async function apiGetProfile(key) {
  const res = await fetch(`${getApiBase()}/api/auth?action=profile&key=${encodeURIComponent(key)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không tải được hồ sơ');
  return data.user;
}

export async function apiGetLeaderboard() {
  const res = await fetch(`${getApiBase()}/api/auth?action=leaderboard`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không tải được BXH');
  return data.leaderboard || [];
}

export async function apiPikachuRoom(payload) {
  const res = await fetch(`${getApiBase()}/api/pikachu-room`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Lỗi kết nối phòng');
  return data;
}

export async function apiGetPikachuRoom(code) {
  const res = await fetch(`${getApiBase()}/api/pikachu-room?code=${encodeURIComponent(code)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không tìm thấy phòng');
  return data;
}

export async function apiGetOpenRooms() {
  const res = await fetch(`${getApiBase()}/api/pikachu-room?action=list`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không tải được danh sách phòng');
  return data.rooms || [];
}

export async function apiPvpRoom(payload) {
  const res = await fetch(`${getApiBase()}/api/pvp-room`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Lỗi kết nối phòng PvP');
  return data;
}

export async function apiGetPvpRoom(game, code) {
  const res = await fetch(
    `${getApiBase()}/api/pvp-room?game=${encodeURIComponent(game)}&code=${encodeURIComponent(code)}`
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không tìm thấy phòng');
  return data;
}

export async function apiGetPvpOpenRooms(game) {
  const res = await fetch(`${getApiBase()}/api/pvp-room?action=list&game=${encodeURIComponent(game)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không tải được danh sách phòng');
  return data.rooms || [];
}

export async function apiArenaRoom(payload) {
  const res = await fetch(`${getApiBase()}/api/arena-room`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Lỗi kết nối phòng Arena');
  return data;
}

export async function apiGetArenaRoom(game, code) {
  const res = await fetch(
    `${getApiBase()}/api/arena-room?game=${encodeURIComponent(game)}&code=${encodeURIComponent(code)}`
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không tìm thấy phòng');
  return data;
}

export async function apiGetArenaOpenRooms(game) {
  const res = await fetch(`${getApiBase()}/api/arena-room?action=list&game=${encodeURIComponent(game)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không tải được danh sách phòng');
  return data.rooms || [];
}
