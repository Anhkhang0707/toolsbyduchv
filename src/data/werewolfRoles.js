export const DEFAULT_WEREWOLF_ROLES = [
  {
    id: 'cupid',
    name: 'Cupid',
    emoji: '💘',
    faction: 'village', // village | wolf | third
    nightOrder: 10,
    firstNightOnly: true,
    wakePrompt: 'Gọi Cupid dậy, chọn 2 người làm cặp Tình Nhân.',
  },
  {
    id: 'thief',
    name: 'Kẻ Trộm',
    emoji: '🎭',
    faction: 'village',
    nightOrder: 15,
    firstNightOnly: true,
    wakePrompt: 'Gọi Kẻ Trộm dậy xem 2 lá bài dư (nếu đổi vai, hãy cập nhật ở Bảng Quản Trò).',
  },
  {
    id: 'guard',
    name: 'Bảo Vệ',
    emoji: '🛡️',
    faction: 'village',
    nightOrder: 20,
    firstNightOnly: false,
    wakePrompt: 'Gọi Bảo Vệ dậy, chọn 1 người để bảo vệ đêm nay (không trùng đêm trước).',
  },
  {
    id: 'werewolf',
    name: 'Ma Sói',
    emoji: '🐺',
    faction: 'wolf',
    nightOrder: 30,
    firstNightOnly: false,
    wakePrompt: 'Gọi cả phe Ma Sói dậy, thống nhất cắn 1 nạn nhân.',
  },
  {
    id: 'alpha_wolf',
    name: 'Sói Trùm',
    emoji: '👑',
    faction: 'wolf',
    nightOrder: 30,
    firstNightOnly: false,
    wakePrompt: 'Gọi cùng phe Sói. Có thể dùng quyền hóa sói / chỉ định mục tiêu.',
  },
  {
    id: 'cursed_wolf',
    name: 'Sói Nguyền',
    emoji: '🩸',
    faction: 'wolf',
    nightOrder: 30,
    firstNightOnly: false,
    wakePrompt: 'Gọi cùng phe Sói. Có 1 lần nguyền nạn nhân thành Ma Sói.',
  },
  {
    id: 'seer',
    name: 'Tiên Tri',
    emoji: '🔮',
    faction: 'village',
    nightOrder: 40,
    firstNightOnly: false,
    wakePrompt: 'Gọi Tiên Tri dậy, chọn 1 người để soi phe (Dân / Sói).',
  },
  {
    id: 'witch',
    name: 'Phù Thủy',
    emoji: '🧪',
    faction: 'village',
    nightOrder: 50,
    firstNightOnly: false,
    wakePrompt: 'Cho Phù Thủy xem người bị Sói cắn. Hỏi dùng Bình Cứu hoặc Bình Độc.',
  },
  {
    id: 'half_wolf',
    name: 'Bán Sói',
    emoji: '🌗',
    faction: 'village',
    nightOrder: 0,
    firstNightOnly: false,
    wakePrompt: 'Bán Sói ngủ cùng Dân cho đến khi bị Sói cắn (khi đó đổi thành Ma Sói).',
  },
  {
    id: 'hunter',
    name: 'Thợ Săn',
    emoji: '🏹',
    faction: 'village',
    nightOrder: 0,
    firstNightOnly: false,
    wakePrompt: 'Ngủ ban đêm. Khi chết được bắn kéo theo 1 người.',
  },
  {
    id: 'elder',
    name: 'Già Làng',
    emoji: '👴',
    faction: 'village',
    nightOrder: 0,
    firstNightOnly: false,
    wakePrompt: 'Ngủ ban đêm. Nếu bị treo cổ, cả làng mất chức năng.',
  },
  {
    id: 'villager',
    name: 'Dân Làng',
    emoji: '🌾',
    faction: 'village',
    nightOrder: 0,
    firstNightOnly: false,
    wakePrompt: 'Ngủ suốt đêm.',
  },
];

export const SECONDARY_ROLE_SUGGESTIONS = [
  'Thị trưởng (2 phiếu)',
  'Tình nhân',
  'Mất chức năng',
  'Bị câm',
  'Kẻ phản bội',
];

export const FACTION_META = {
  village: {
    label: 'Phe Dân',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  wolf: {
    label: 'Phe Sói',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  third: {
    label: 'Phe Thứ 3',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
};

export function getRoleById(roles, id) {
  return roles.find((r) => r.id === id) || roles[roles.length - 1];
}
