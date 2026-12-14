import React, { useState } from 'react';
import {
  Skull,
  Heart,
  RefreshCw,
  Tag,
  History,
  X,
  Shield,
  Ban,
} from 'lucide-react';
import { FACTION_META, getRoleById } from '../../data/werewolfRoles';

export default function WerewolfBoardView({
  players,
  roles,
  historyLogs,
  onChangePlayerRole,
  onToggleAlive,
  onToggleTag,
  onUpdatePlayerNote,
}) {
  const [roleModalPlayer, setRoleModalPlayer] = useState(null);
  const [showHistory, setShowHistory] = useState(false);

  const aliveCount = players.filter((p) => p.alive).length;
  const wolfAliveCount = players.filter((p) => {
    const r = getRoleById(roles, p.roleId);
    return p.alive && r.faction === 'wolf';
  }).length;

  return (
    <div className="px-4 pt-3 pb-6 space-y-3.5">
      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-slate-800/70 border border-slate-700/70 p-2.5 text-center">
          <div className="text-[10px] text-slate-400 uppercase font-bold">Còn sống</div>
          <div className="text-base font-extrabold text-emerald-400">
            {aliveCount}/{players.length}
          </div>
        </div>
        <div className="rounded-2xl bg-slate-800/70 border border-slate-700/70 p-2.5 text-center">
          <div className="text-[10px] text-slate-400 uppercase font-bold">Sói còn lại</div>
          <div className="text-base font-extrabold text-rose-400">{wolfAliveCount}</div>
        </div>
        <button
          onClick={() => setShowHistory((v) => !v)}
          className="rounded-2xl bg-slate-800/70 hover:bg-slate-800 border border-slate-700/70 p-2.5 text-center cursor-pointer transition"
        >
          <div className="text-[10px] text-slate-400 uppercase font-bold flex items-center justify-center gap-1">
            <History className="w-3 h-3 text-cyan-400" /> Nhật ký
          </div>
          <div className="text-base font-extrabold text-cyan-300">{historyLogs.length}</div>
        </button>
      </div>

      {/* History Drawer */}
      {showHistory && (
        <div className="rounded-2xl bg-slate-900/90 border border-cyan-500/30 p-3 space-y-1.5 max-h-48 overflow-y-auto">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-cyan-300">Lịch sử biến đổi &amp; sự kiện</span>
            <button
              onClick={() => setShowHistory(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {historyLogs.length === 0 ? (
            <p className="text-xs text-slate-500">Chưa có sự kiện nào được ghi nhận.</p>
          ) : (
            historyLogs.map((log, i) => (
              <div key={i} className="text-[11px] text-slate-300 border-l-2 border-cyan-500/40 pl-2">
                <span className="text-slate-500 mr-1">[{log.phase}]</span>
                <span>{log.message}</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Player Cards */}
      <div className="space-y-2.5">
        {players.map((p) => {
          const role = getRoleById(roles, p.roleId);
          const faction = FACTION_META[role.faction] || FACTION_META.village;
          const tags = p.tags || [];

          return (
            <div
              key={p.id}
              className={`rounded-2xl border p-3 space-y-2 transition ${
                p.alive
                  ? 'bg-[#1E293B]/85 border-slate-700/80'
                  : 'bg-slate-900/60 border-slate-800/80 opacity-65'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`font-extrabold text-sm ${
                        p.alive ? 'text-white' : 'line-through text-slate-400'
                      }`}
                    >
                      {p.name}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        p.alive
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                      }`}
                    >
                      {p.alive ? 'Còn sống' : 'Đã chết'}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-lg border ${faction.badgeClass}`}
                    >
                      <span>{role.emoji}</span>
                      <span>{role.name}</span>
                    </span>
                    {p.secondaryRole && (
                      <span className="text-[11px] px-2 py-0.5 rounded-lg bg-slate-800 text-cyan-300 border border-slate-700">
                        + {p.secondaryRole}
                      </span>
                    )}
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => setRoleModalPlayer(p)}
                    title="Đổi vai trò / Phe"
                    className="px-2 py-1.5 rounded-xl bg-slate-800 hover:bg-violet-500/20 border border-slate-700 hover:border-violet-400/50 text-[11px] font-bold text-violet-300 flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Đổi vai
                  </button>
                  <button
                    onClick={() => onToggleAlive(p.id)}
                    title={p.alive ? 'Đánh dấu đã chết' : 'Hồi sinh'}
                    className={`p-1.5 rounded-xl border cursor-pointer ${
                      p.alive
                        ? 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-500/30 text-rose-300'
                        : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/30 text-emerald-300'
                    }`}
                  >
                    {p.alive ? <Skull className="w-3.5 h-3.5" /> : <Heart className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Tags / Status Badges */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/80">
                {[
                  { id: 'lover', label: '💘 Tình nhân', activeClass: 'bg-pink-500/20 border-pink-400/50 text-pink-300' },
                  { id: 'protected', label: '🛡️ Bảo vệ', activeClass: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300' },
                  { id: 'silenced', label: '🚫 Mất chức năng', activeClass: 'bg-amber-500/20 border-amber-400/50 text-amber-300' },
                ].map((tag) => {
                  const active = tags.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      onClick={() => onToggleTag(p.id, tag.id)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer ${
                        active
                          ? tag.activeClass
                          : 'bg-slate-900/70 border-slate-800 text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      {tag.label}
                    </button>
                  );
                })}
                <input
                  type="text"
                  value={p.note || ''}
                  onChange={(e) => onUpdatePlayerNote(p.id, e.target.value)}
                  placeholder="Ghi chú..."
                  className="flex-1 min-w-[90px] bg-transparent text-[11px] text-slate-300 placeholder:text-slate-600 outline-none px-1"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Change Role Modal */}
      {roleModalPlayer && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[400px] rounded-3xl bg-[#1E293B] border border-slate-700 p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-white">
                Đổi vai trò cho <span className="text-violet-300">{roleModalPlayer.name}</span>
              </h3>
              <button
                onClick={() => setRoleModalPlayer(null)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Hệ thống sẽ tự động cảnh báo nếu có sự thay đổi phe (VD: Bán Sói / Sói Nguyền hóa sói) và lưu vào nhật ký.
            </p>
            <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto">
              {roles.map((r) => {
                const isCurrent = roleModalPlayer.roleId === r.id;
                return (
                  <button
                    key={r.id}
                    onClick={() => {
                      onChangePlayerRole(roleModalPlayer.id, r.id);
                      setRoleModalPlayer(null);
                    }}
                    className={`p-2.5 rounded-xl border text-left text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                      isCurrent
                        ? 'bg-violet-500/25 border-violet-400 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <span className="text-base">{r.emoji}</span>
                    <span className="truncate">{r.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
