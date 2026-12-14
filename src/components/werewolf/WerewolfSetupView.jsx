import React, { useState } from 'react';
import { Plus, UserPlus, Trash2, Users, Sparkles, Play, Shuffle, X } from 'lucide-react';
import { FACTION_META, SECONDARY_ROLE_SUGGESTIONS } from '../../data/werewolfRoles';

export default function WerewolfSetupView({
  players,
  roles,
  contacts,
  onAddPlayer,
  onRemovePlayer,
  onUpdatePlayer,
  onCreateRole,
  onRandomAssign,
  onStartGame,
}) {
  const [nameInput, setNameInput] = useState('');
  const [showNewRoleModal, setShowNewRoleModal] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleEmoji, setNewRoleEmoji] = useState('✨');
  const [newRoleFaction, setNewRoleFaction] = useState('village');
  const [newRoleNightOrder, setNewRoleNightOrder] = useState('45');
  const [newRolePrompt, setNewRolePrompt] = useState('');

  const availableContacts = contacts.filter(
    (c) => !players.some((p) => p.name.toLowerCase() === c.toLowerCase())
  );

  const handleAdd = () => {
    const clean = nameInput.trim();
    if (!clean) return;
    onAddPlayer(clean);
    setNameInput('');
  };

  const handleCreateCustomRole = () => {
    const clean = newRoleName.trim();
    if (!clean) return;
    onCreateRole({
      id: `custom-${Date.now()}`,
      name: clean,
      emoji: newRoleEmoji.trim() || '✨',
      faction: newRoleFaction,
      nightOrder: Number(newRoleNightOrder) || 0,
      firstNightOnly: false,
      wakePrompt: newRolePrompt.trim() || `Gọi ${clean} dậy thực hiện chức năng.`,
      isCustom: true,
    });
    setNewRoleName('');
    setNewRoleEmoji('✨');
    setNewRolePrompt('');
    setShowNewRoleModal(false);
  };

  return (
    <div className="px-4 pt-3 pb-6 space-y-4">
      {/* Add Players */}
      <div className="rounded-2xl bg-[#1E293B]/80 border border-slate-700/80 p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Người chơi ({players.length})
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              onClick={onRandomAssign}
              disabled={players.length < 3}
              title="Chia ngẫu nhiên vai trò theo số người hiện tại"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-[11px] font-semibold text-cyan-300 cursor-pointer"
            >
              <Shuffle className="w-3 h-3" />
              Chia ngẫu nhiên
            </button>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            placeholder="Nhập tên người chơi..."
            className="flex-1 bg-slate-900 border border-slate-700 focus:border-violet-400 rounded-xl px-3 py-2 text-sm text-white outline-none"
          />
          <button
            onClick={handleAdd}
            className="px-3.5 py-2 rounded-xl bg-violet-500 hover:bg-violet-400 text-white font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            Thêm
          </button>
        </div>

        {/* Shared Contacts from ChiaBill Pro */}
        {availableContacts.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <span className="text-[11px] text-slate-400 shrink-0 flex items-center gap-1">
              <Users className="w-3 h-3 text-cyan-400" /> Danh bạ:
            </span>
            {availableContacts.map((c) => (
              <button
                key={c}
                onClick={() => onAddPlayer(c)}
                className="px-2.5 py-1 rounded-full bg-slate-900 hover:bg-violet-500/20 border border-slate-700 hover:border-violet-400/50 text-xs text-slate-300 hover:text-violet-200 shrink-0 transition cursor-pointer"
              >
                + {c}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Role Customization Button */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Gán vai trò &amp; chức năng phụ
        </span>
        <button
          onClick={() => setShowNewRoleModal(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/40 text-xs font-bold text-violet-300 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Thêm vai trò mới
        </button>
      </div>

      {/* Player Role Assignment List */}
      {players.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 p-6 text-center text-xs text-slate-400">
          Chưa có người chơi. Nhập tên hoặc chọn nhanh từ Danh bạ ở trên!
        </div>
      ) : (
        <div className="space-y-2.5">
          {players.map((p, idx) => {
            const roleObj = roles.find((r) => r.id === p.roleId) || roles[roles.length - 1];
            const faction = FACTION_META[roleObj.faction] || FACTION_META.village;

            return (
              <div
                key={p.id}
                className="rounded-2xl bg-[#1E293B]/75 border border-slate-700/70 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-300 flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="font-bold text-sm text-white truncate">{p.name}</span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${faction.badgeClass}`}>
                      {faction.label}
                    </span>
                  </div>
                  <button
                    onClick={() => onRemovePlayer(p.id)}
                    className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Vai trò chính</label>
                    <select
                      value={p.roleId}
                      onChange={(e) => onUpdatePlayer(p.id, { roleId: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-white outline-none cursor-pointer"
                    >
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.emoji} {r.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Chức năng phụ / Ghi chú</label>
                    <input
                      type="text"
                      list={`sec-roles-${p.id}`}
                      value={p.secondaryRole || ''}
                      onChange={(e) => onUpdatePlayer(p.id, { secondaryRole: e.target.value })}
                      placeholder="VD: Thị trưởng..."
                      className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                    />
                    <datalist id={`sec-roles-${p.id}`}>
                      {SECONDARY_ROLE_SUGGESTIONS.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Start Game CTA */}
      <button
        onClick={onStartGame}
        disabled={players.length < 3}
        className="w-full py-3.5 rounded-2xl bg-violet-500 hover:bg-violet-400 disabled:opacity-40 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(139,92,246,0.35)] transition cursor-pointer"
      >
        <Play className="w-4 h-4 fill-current" />
        <span>Bắt đầu ván mới (Vào Đêm 1)</span>
      </button>

      {/* Create Custom Role Modal */}
      {showNewRoleModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[400px] rounded-3xl bg-[#1E293B] border border-slate-700 p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-violet-400" />
                Thêm chức năng / vai trò mới
              </h3>
              <button
                onClick={() => setShowNewRoleModal(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newRoleEmoji}
                onChange={(e) => setNewRoleEmoji(e.target.value)}
                maxLength={4}
                className="w-14 bg-slate-900 border border-slate-700 rounded-xl px-2 py-2 text-center text-lg outline-none"
              />
              <input
                type="text"
                value={newRoleName}
                onChange={(e) => setNewRoleName(e.target.value)}
                placeholder="Tên vai trò (VD: Thầy Bói, Sói Trắng...)"
                className="flex-1 bg-slate-900 border border-slate-700 focus:border-violet-400 rounded-xl px-3 py-2 text-sm text-white outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'village', label: 'Phe Dân' },
                { id: 'wolf', label: 'Phe Sói' },
                { id: 'third', label: 'Phe Thứ 3' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setNewRoleFaction(f.id)}
                  className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    newRoleFaction === f.id
                      ? 'bg-violet-500/25 border-violet-400 text-violet-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Thứ tự gọi ban đêm (0 = không dậy đêm, 10-60 = thứ tự gọi)
              </label>
              <input
                type="number"
                value={newRoleNightOrder}
                onChange={(e) => setNewRoleNightOrder(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Lời nhắc Quản trò</label>
              <input
                type="text"
                value={newRolePrompt}
                onChange={(e) => setNewRolePrompt(e.target.value)}
                placeholder="VD: Gọi dậy chọn 1 người để..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
            </div>

            <button
              onClick={handleCreateCustomRole}
              disabled={!newRoleName.trim()}
              className="w-full py-3 rounded-xl bg-violet-500 hover:bg-violet-400 disabled:opacity-40 text-white font-extrabold text-sm cursor-pointer"
            >
              Lưu vai trò mới
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
