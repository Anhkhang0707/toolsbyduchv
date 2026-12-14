import React, { useEffect, useState } from 'react';
import { Plus, Users, Trash2, CheckCircle2, Clock, ChevronRight, Sparkles, Calendar } from 'lucide-react';
import { SESSION_TEMPLATES } from '../data/templates';
import {
  calculateSessionSplit,
  formatVND,
  formatVietnamDateWithWeekday,
  getVietnamDateISO,
  getVietnamTimeStr,
} from '../utils/splitLogic';

export default function HomeView({
  sessions,
  onSelectSession,
  onCreateFromTemplate,
  onDeleteSession,
  onOpenContacts,
}) {
  const [vnNow, setVnNow] = useState(() => ({
    dateLabel: formatVietnamDateWithWeekday(getVietnamDateISO()),
    timeLabel: getVietnamTimeStr(),
  }));

  useEffect(() => {
    const timer = setInterval(() => {
      setVnNow({
        dateLabel: formatVietnamDateWithWeekday(getVietnamDateISO()),
        timeLabel: getVietnamTimeStr(),
      });
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex flex-col min-h-full pb-8">
      {/* Top Header */}
      <header className="px-5 pt-6 pb-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-lime-400/15 border border-lime-400/30 flex items-center justify-center shadow-[0_0_20px_rgba(132,204,22,0.18)]">
            <span className="text-xl">⚡</span>
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-white flex items-center gap-1.5">
              ChiaBill <span className="text-lime-400">Pro</span>
            </h1>
            <p className="text-xs text-slate-400">Chia tiền nhóm đa năng • Chuẩn từng đồng</p>
          </div>
        </div>

        <button
          onClick={onOpenContacts}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-xs font-semibold text-slate-200 transition active:scale-95 cursor-pointer"
        >
          <Users className="w-3.5 h-3.5 text-cyan-400" />
          <span>Danh bạ</span>
        </button>
      </header>

      {/* Vietnam Time Banner */}
      <div className="px-5 pb-3">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800/70 border border-slate-700/70 text-xs text-slate-300">
          <Calendar className="w-3.5 h-3.5 text-lime-400" />
          <span className="font-semibold text-white">{vnNow.dateLabel}</span>
          <span className="text-slate-500">•</span>
          <span className="font-bold text-cyan-400">{vnNow.timeLabel}</span>
          <span className="text-[10px] text-slate-500">(VN)</span>
        </div>
      </div>

      {/* Quick Start Templates */}
      <section className="px-5 mt-1">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-lime-400" />
            Tạo buổi mới theo mẫu
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {SESSION_TEMPLATES.map((tpl, idx) => {
            const isBadminton = tpl.id === 'badminton';
            return (
              <button
                key={tpl.id}
                onClick={() => onCreateFromTemplate(tpl)}
                className={`group text-left p-3.5 rounded-2xl border transition-all active:scale-[0.98] cursor-pointer ${
                  isBadminton
                    ? 'col-span-2 bg-gradient-to-br from-lime-400/15 via-slate-800/90 to-slate-900 border-lime-400/40 hover:border-lime-400/70 shadow-[0_0_24px_rgba(132,204,22,0.1)]'
                    : 'bg-slate-800/60 border-slate-700/70 hover:bg-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-start justify-between">
                  <span className="text-2xl leading-none">{tpl.emoji}</span>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition ${
                      isBadminton
                        ? 'bg-lime-400 text-slate-950'
                        : 'bg-slate-700/70 text-slate-300 group-hover:bg-slate-600'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  </span>
                </div>
                <div className="mt-2.5">
                  <div className="font-bold text-sm text-white flex items-center gap-2">
                    {tpl.name}
                    {isBadminton && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-lime-400/20 text-lime-300 border border-lime-400/30">
                        Phổ biến
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2 leading-relaxed">
                    {tpl.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Sessions */}
      <section className="px-5 mt-6 flex-1">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Các buổi gần đây ({sessions.length})
          </h2>
        </div>

        {sessions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700/80 bg-slate-800/30 p-8 text-center">
            <p className="text-sm text-slate-400">Chưa có buổi nào.</p>
            <p className="text-xs text-slate-500 mt-1">Chọn một mẫu ở trên để bắt đầu chia tiền nhé!</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {sessions.map((session) => {
              const tpl = SESSION_TEMPLATES.find((t) => t.id === session.templateId) || SESSION_TEMPLATES[4];
              const result = calculateSessionSplit(session);
              return (
                <div
                  key={session.id}
                  onClick={() => onSelectSession(session.id)}
                  className="group relative rounded-2xl bg-slate-800/70 hover:bg-slate-800 border border-slate-700/70 hover:border-slate-600 p-3.5 transition-all cursor-pointer active:scale-[0.99]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-slate-900/90 border border-slate-700/80 flex items-center justify-center text-xl shrink-0">
                        {tpl.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-sm text-white truncate">{session.title}</h3>
                          {session.isSettled ? (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                              <CheckCircle2 className="w-2.5 h-2.5" /> Đã chốt
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
                              <Clock className="w-2.5 h-2.5" /> Bản nháp
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>{session.members.length} người</span>
                          <span>•</span>
                          <span>{session.expenses.length} khoản</span>
                          <span>•</span>
                          <span className="text-slate-300">
                            {formatVietnamDateWithWeekday(session.date)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div className="text-sm font-extrabold text-lime-400">
                          {formatVND(result.totalSpent)}
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSession(session.id);
                        }}
                        title="Xóa buổi này"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-300 transition" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Footer */}
      <footer className="px-5 pt-8 pb-2 text-center">
        <p className="text-[11px] font-medium text-slate-500 tracking-wide">
          Designed &amp; Developed by <span className="text-slate-300 font-semibold">Duchv</span>
        </p>
      </footer>
    </div>
  );
}
