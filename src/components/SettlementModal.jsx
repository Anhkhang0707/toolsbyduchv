import React, { useRef, useState } from 'react';
import { X, Camera, Check, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { domToBlob } from 'modern-screenshot';
import {
  calculateSessionSplit,
  formatVND,
  formatVietnamDateWithWeekday,
} from '../utils/splitLogic';

export default function SettlementModal({ session, onClose }) {
  const [captureStatus, setCaptureStatus] = useState(''); // '' | 'capturing' | 'copied' | 'saved'
  const [paidTransfers, setPaidTransfers] = useState({});
  const [showDetails, setShowDetails] = useState(true);
  const captureRef = useRef(null);

  const result = calculateSessionSplit(session);

  // Hiển thị Tên + (Thứ, ngày/tháng/năm), tránh lặp nếu title đã chứa ngày
  const dateLabel = session.date ? formatVietnamDateWithWeekday(session.date) : '';
  const hasDateInTitle = /\d{2}\/\d{2}\/\d{4}/.test(session.title || '');
  const headerDisplayTitle =
    hasDateInTitle || !dateLabel ? session.title : `${session.title} - ${dateLabel}`;

  const handleCaptureImage = async () => {
    if (!captureRef.current || captureStatus === 'capturing') return;
    setCaptureStatus('capturing');

    try {
      const blob = await domToBlob(captureRef.current, {
        scale: 3,
        backgroundColor: '#0F172A',
        filter: (node) =>
          !(node instanceof HTMLElement && node.dataset?.captureHide === 'true'),
      });

      if (!blob) {
        setCaptureStatus('');
        return;
      }

      // Ưu tiên copy trực tiếp ảnh PNG vào Clipboard (dán thẳng vào Zalo)
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        try {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob }),
          ]);
          setCaptureStatus('copied');
          setTimeout(() => setCaptureStatus(''), 2500);
          return;
        } catch {
          // WebView APK hoặc trình duyệt chưa cấp quyền clipboard ảnh -> fallback tải/chia sẻ ảnh
        }
      }

      // Fallback: Share sheet (trên điện thoại) hoặc tải file PNG sắc nét
      const fileName = `chia-tien-${session.date || 'buoi-choi'}.png`;
      const file = new File([blob], fileName, { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: headerDisplayTitle,
          });
          setCaptureStatus('saved');
          setTimeout(() => setCaptureStatus(''), 2500);
          return;
        } catch {
          // Người dùng hủy share -> chuyển sang tải file trực tiếp
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      setCaptureStatus('saved');
      setTimeout(() => setCaptureStatus(''), 2500);
    } catch {
      setCaptureStatus('');
    }
  };

  const togglePaid = (key) => {
    setPaidTransfers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-[440px] max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0F172A] border border-slate-700/80 shadow-2xl overflow-hidden">
        {/* Scrollable Content + Header + Footer inside captureRef để ảnh chụp đầy đủ & sắc nét */}
        <div className="overflow-y-auto flex-1">
          <div ref={captureRef} className="bg-[#0F172A]">
            {/* Header: Chỉ hiện Tên + Thứ, ngày tháng năm */}
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
              <h2 className="font-extrabold text-sm sm:text-base text-white leading-snug">
                {headerDisplayTitle}
              </h2>
              <button
                data-capture-hide="true"
                onClick={onClose}
                className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Summary Banner */}
              <div className="rounded-2xl bg-gradient-to-br from-lime-400/20 via-slate-800 to-slate-900 border border-lime-400/30 p-4">
                <div className="text-xs text-slate-300">Tổng chi phí</div>
                <div className="text-2xl font-extrabold text-lime-400 mt-0.5">
                  {formatVND(result.totalSpent)}
                </div>
              </div>

              {/* Optimal Transfers */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                  Cần chuyển khoản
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
                            <span className="font-bold text-sm text-white truncate">
                              {t.fromName}
                            </span>
                            <ArrowRight className="w-4 h-4 text-lime-400 shrink-0" />
                            <span className="font-bold text-sm text-cyan-300 truncate">
                              {t.toName}
                            </span>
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

              {/* Per Member Breakdown với nút Ẩn/Hiện */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  {showDetails ? (
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Chi tiết
                    </h3>
                  ) : (
                    <span data-capture-hide="true" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Chi tiết (đang ẩn)
                    </span>
                  )}

                  <button
                    data-capture-hide="true"
                    onClick={() => setShowDetails((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-300 cursor-pointer transition"
                  >
                    {showDetails ? (
                      <>
                        <EyeOff className="w-3 h-3" />
                        <span>Ẩn chi tiết</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3 text-lime-400" />
                        <span>Hiện chi tiết</span>
                      </>
                    )}
                  </button>
                </div>

                {showDetails && (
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
                              ? `Nhận ${formatVND(stat.balance)}`
                              : stat.balance < -100
                              ? `Trả ${formatVND(Math.abs(stat.balance))}`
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
                )}
              </div>

              {/* Footer bản quyền nằm trong vùng chụp ảnh */}
              <div className="pt-2 border-t border-slate-800/80 text-center">
                <p className="text-[11px] font-medium text-slate-500 tracking-wide">
                  Designed &amp; Developed by{' '}
                  <span className="text-slate-300 font-semibold">Duchv</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions: Chụp & Copy ảnh rõ nét gửi Zalo */}
        <div className="p-4 border-t border-slate-800 bg-[#090D16]">
          <button
            onClick={handleCaptureImage}
            disabled={captureStatus === 'capturing'}
            className="w-full py-3.5 rounded-2xl bg-lime-400 hover:bg-lime-300 disabled:opacity-70 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
          >
            {captureStatus === 'copied' ? (
              <>
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Đã copy ảnh! Dán vào Zalo ngay</span>
              </>
            ) : captureStatus === 'saved' ? (
              <>
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Đã xuất ảnh gửi Zalo!</span>
              </>
            ) : captureStatus === 'capturing' ? (
              <>
                <Camera className="w-4 h-4 stroke-[2.5] animate-pulse" />
                <span>Đang tạo ảnh rõ nét...</span>
              </>
            ) : (
              <>
                <Camera className="w-4 h-4 stroke-[2.5]" />
                <span>Copy ảnh gửi Zalo</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
