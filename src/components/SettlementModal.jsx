import React, { useState } from 'react';
import { X, Copy, Check, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { calculateSessionSplit, formatVND, generateZaloSummary } from '../utils/splitLogic';

export default function SettlementModal({ session, onClose, onToggleSettled }) {
  const [copied, setCopied] = useState(false);
  const [paidTransfers, setPaidTransfers] = useState({});

  const result = calculateSessionSplit(session);

  const handleCopy = () => {
    const text = generateZaloSummary(session, result);
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const togglePaid = (key) => {
    setPaidTransfers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-[440px] max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0F172A] border border-slate-700/80 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-extrabold text-base text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-lime-400" />
              Kết quả chia tiền
            </h2>
            <p className="text-xs text-slate-400">{session.title}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* Summary Banner */}
          <div className="rounded-2xl bg-gradient-to-br from-lime-400/20 via-slate-800 to-slate-900 border border-lime-400/30 p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-300">Tổng chi phí buổi chơi</div>
              <div className="text-2xl font-extrabold text-lime-400 mt-0.5">
                {formatVND(result.totalSpent)}
              </div>
            </div>
            <button
              onClick={onToggleSettled}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                session.isSettled
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-slate-800 border-slate-600 text-slate-300 hover:border-lime-400/50'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {session.isSettled ? 'Đã chốt sổ' : 'Đánh dấu đã chốt'}
            </button>
          </div>

          {/* Optimal Transfers */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
              Cần chuyển khoản ({result.transfers.length} giao dịch tối ưu)
            </h3>

            {result.transfers.length === 0 ? (
              <div className="rounded-2xl bg-slate-800/60 border border-slate-700/70 p-4 text-center text-sm text-slate-300">
                Mọi người đã sòng phẳng, không cần chuyển thêm!
              </div>
            ) : (
              <div className="space-y-2">
                {result.transfers.map((t, idx) => {
                  const key = `${t.fromId}-${t.toId}`;
                  const isPaid = !!paidTransfers[key];
                  return (
                    <div
                      key={idx}
                      onClick={() => togglePaid(key)}
                      className={`rounded-2xl border p-3.5 flex items-center justify-between gap-2 cursor-pointer transition ${
                        isPaid
                          ? 'bg-emerald-500/10 border-emerald-500/30 opacity-70'
                          : 'bg-[#1E293B] border-slate-700 hover:border-lime-400/40'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-sm text-white truncate">{t.fromName}</span>
                        <ArrowRight className="w-4 h-4 text-lime-400 shrink-0" />
                        <span className="font-bold text-sm text-cyan-300 truncate">{t.toName}</span>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`font-extrabold text-sm ${
                            isPaid ? 'line-through text-slate-400' : 'text-lime-400'
                          }`}
                        >
                          {formatVND(t.amount)}
                        </span>
                        <div
                          className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                            isPaid
                              ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                              : 'border-slate-600'
                          }`}
                        >
                          {isPaid && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Per Member Breakdown */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
              Chi tiết từng thành viên
            </h3>
            <div className="space-y-2">
              {result.memberStats.map((stat) => (
                <div
                  key={stat.member.id}
                  className="rounded-2xl bg-slate-800/50 border border-slate-700/60 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-white">{stat.member.name}</span>
                    <span
                      className={`text-xs font-extrabold px-2 py-0.5 rounded-md ${
                        stat.balance > 100
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : stat.balance < -100
                          ? 'bg-rose-500/15 text-rose-400'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {stat.balance > 100
                        ? `Nhận lại ${formatVND(stat.balance)}`
                        : stat.balance < -100
                        ? `Trả thêm ${formatVND(Math.abs(stat.balance))}`
                        : 'Đủ'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Đã ứng: {formatVND(stat.paid)}</span>
                    <span>Phần chịu: {formatVND(stat.share)}</span>
                  </div>
                  {stat.breakdown.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {stat.breakdown.map((b, i) => (
                        <span
                          key={i}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-slate-900/80 text-slate-300 border border-slate-700/60"
                        >
                          {b.shortLabel}: {formatVND(b.amount)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-800 bg-[#090D16]">
          <button
            onClick={handleCopy}
            className="w-full py-3.5 rounded-2xl bg-lime-400 hover:bg-lime-300 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Đã copy tin nhắn gửi Zalo!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 stroke-[2.5]" />
                <span>Copy bảng chốt sổ gửi Zalo</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
