import React, { useMemo, useRef, useState } from 'react';
import {
  X,
  Camera,
  Check,
  ArrowRight,
  Eye,
  EyeOff,
  QrCode,
  ArrowLeft,
  Download,
} from 'lucide-react';
import { domToBlob } from 'modern-screenshot';
import {
  calculateSessionSplit,
  formatVND,
  formatVietnamDateWithWeekday,
} from '../utils/splitLogic';
import { getMemberQr } from '../utils/qrStorage';

export default function SettlementModal({ session, memberQrs, onClose }) {
  const [captureStatus, setCaptureStatus] = useState(''); // '' | 'capturing' | 'copied' | 'saved'
  const [paidTransfers, setPaidTransfers] = useState({});
  const [showTransfers, setShowTransfers] = useState(true);
  const [showDetails, setShowDetails] = useState(true);
  const [qrScreenTarget, setQrScreenTarget] = useState(null); // null | toName string
  const captureRef = useRef(null);
  const qrCaptureRef = useRef(null);

  const result = calculateSessionSplit(session);

  const isBadminton =
    session.templateId === 'badminton' || /cầu\s*lông/i.test(session.title || '');

  // Hiển thị Tên + (Thứ, ngày/tháng/năm), tránh lặp nếu title đã chứa ngày
  const dateLabel = session.date ? formatVietnamDateWithWeekday(session.date) : '';
  const hasDateInTitle = /\d{2}\/\d{2}\/\d{4}/.test(session.title || '');
  const headerDisplayTitle =
    hasDateInTitle || !dateLabel ? session.title : `${session.title} - ${dateLabel}`;

  // Gom nhóm các giao dịch theo người nhận có mã QR đã lưu
  const qrGroups = useMemo(() => {
    const map = new Map();
    result.transfers.forEach((t) => {
      const qrUrl = getMemberQr(memberQrs, t.toName);
      if (!qrUrl) return;
      if (!map.has(t.toName)) {
        map.set(t.toName, {
          toName: t.toName,
          qrUrl,
          items: [],
          totalAmount: 0,
        });
      }
      const group = map.get(t.toName);
      group.items.push(t);
      group.totalAmount += t.amount;
    });
    return Array.from(map.values());
  }, [result.transfers, memberQrs]);

  const activeQrGroup =
    qrGroups.find((g) => g.toName === qrScreenTarget) || qrGroups[0] || null;

  const blobToDataUrl = (blob) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

  const captureElementAsImage = async (targetEl, filePrefix, action = 'copy') => {
    if (!targetEl || captureStatus === 'capturing') return;
    setCaptureStatus('capturing');

    try {
      const rect = targetEl.getBoundingClientRect();
      const targetWidth = Math.max(410, Math.round(rect.width) || 410);
      const targetHeight = Math.ceil(targetEl.scrollHeight);

      const blob = await domToBlob(targetEl, {
        width: targetWidth,
        height: targetHeight,
        scale: 2,
        backgroundColor: '#0F172A',
        style: {
          width: `${targetWidth}px`,
          minWidth: `${targetWidth}px`,
          maxWidth: `${targetWidth}px`,
          height: `${targetHeight}px`,
          overflow: 'visible',
          margin: '0',
          boxSizing: 'border-box',
        },
        filter: (node) =>
          !(node instanceof HTMLElement && node.dataset?.captureHide === 'true'),
      });

      if (!blob) {
        setCaptureStatus('');
        return;
      }

      const fileName = `${filePrefix}-${session.date || 'buoi-choi'}-${Date.now()}.png`;
      const androidBridge = typeof window !== 'undefined' ? window.AndroidBridge : null;

      if (action === 'download') {
        if (androidBridge?.saveImage) {
          const dataUrl = await blobToDataUrl(blob);
          const ok = androidBridge.saveImage(dataUrl, fileName);
          setCaptureStatus(ok ? 'saved' : '');
          setTimeout(() => setCaptureStatus(''), 2500);
          return;
        }

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);

        setCaptureStatus('saved');
        setTimeout(() => setCaptureStatus(''), 2500);
        return;
      }

      // action === 'copy'
      if (androidBridge?.copyImage) {
        const dataUrl = await blobToDataUrl(blob);
        const ok = androidBridge.copyImage(dataUrl, fileName);
        if (ok) {
          setCaptureStatus('copied');
          setTimeout(() => setCaptureStatus(''), 2500);
          return;
        }
      }

      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          setCaptureStatus('copied');
          setTimeout(() => setCaptureStatus(''), 2500);
          return;
        } catch {
          // Tiếp tục fallback bên dưới nếu trình duyệt mobile chặn ghi ảnh clipboard
        }
      }

      const file = new File([blob], fileName, { type: 'image/png' });
      if (androidBridge?.shareImage) {
        const dataUrl = await blobToDataUrl(blob);
        androidBridge.shareImage(dataUrl, fileName);
        setCaptureStatus('saved');
        setTimeout(() => setCaptureStatus(''), 2500);
        return;
      }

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
          // User hủy share
        }
      }

      // Fallback cuối: tải ảnh về máy
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);

      setCaptureStatus('saved');
      setTimeout(() => setCaptureStatus(''), 2500);
    } catch {
      setCaptureStatus('');
    }
  };

  const togglePaid = (key) => {
    setPaidTransfers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // --- MÀN HÌNH QUÉT MÃ QR KÈM SỐ TIỀN TỪNG NGƯỜI ---
  if (qrScreenTarget && activeQrGroup) {
    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm">
        <div className="w-full max-w-[440px] max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0F172A] border border-slate-700/80 shadow-2xl overflow-hidden">
          <div className="overflow-y-auto flex-1">
            <div ref={qrCaptureRef} className="bg-[#0F172A]">
              {/* Header */}
              <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    data-capture-hide="true"
                    onClick={() => setQrScreenTarget(null)}
                    className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <h2 className="font-extrabold text-sm text-white flex items-center gap-1.5 truncate">
                      {isBadminton && <span>🏸</span>}
                      <span className="truncate">Quét mã chuyển khoản</span>
                    </h2>
                    <p className="text-[11px] text-slate-400 truncate">{headerDisplayTitle}</p>
                  </div>
                </div>
                <button
                  data-capture-hide="true"
                  onClick={onClose}
                  className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-4">
                {/* Chọn nhanh người nhận nếu có nhiều người nhận có QR */}
                {qrGroups.length > 1 && (
                  <div data-capture-hide="true" className="flex gap-1.5 overflow-x-auto pb-1">
                    {qrGroups.map((g) => (
                      <button
                        key={g.toName}
                        onClick={() => setQrScreenTarget(g.toName)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 border transition cursor-pointer ${
                          activeQrGroup.toName === g.toName
                            ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        CK cho {g.toName}
                      </button>
                    ))}
                  </div>
                )}

                {/* Khung QR thu nhỏ cân đối + Danh sách số tiền từng người bên cạnh */}
                <div className="rounded-2xl bg-gradient-to-br from-cyan-500/10 via-slate-800/80 to-slate-900 border border-cyan-400/35 p-3.5">
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-700/70">
                    <div>
                      <span className="text-[11px] text-slate-400">Người nhận</span>
                      <div className="text-base font-extrabold text-cyan-300">
                        {activeQrGroup.toName}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-slate-400">Tổng nhận</span>
                      <div className="text-sm font-extrabold text-lime-400">
                        {formatVND(activeQrGroup.totalAmount)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-3">
                    {/* Ảnh QR phóng lớn rõ nét vừa màn hình điện thoại */}
                    <div className="bg-white rounded-2xl p-2.5 shadow-xl border border-slate-200 flex items-center justify-center">
                      <img
                        src={activeQrGroup.qrUrl}
                        alt={`Mã QR ${activeQrGroup.toName}`}
                        className="w-56 h-56 max-w-full object-contain rounded-xl"
                      />
                    </div>

                    {/* Ghi chú số tiền từng người cần chuyển ngay bên dưới */}
                    <div className="w-full space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center">
                        Số tiền từng người cần chuyển
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {activeQrGroup.items.map((item, i) => (
                          <div
                            key={i}
                            className="rounded-xl bg-slate-900/90 border border-slate-700/80 px-2.5 py-2 flex items-center justify-between gap-1.5 min-w-0"
                          >
                            <span className="text-xs font-bold text-white truncate">
                              {item.fromName}
                            </span>
                            <span className="text-xs font-extrabold text-lime-400 whitespace-nowrap shrink-0">
                              {formatVND(item.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer bản quyền */}
                <div className="pt-1 border-t border-slate-800/80 text-center">
                  <p className="text-[11px] font-medium text-slate-500 tracking-wide">
                    Designed &amp; Developed by{' '}
                    <span className="text-slate-300 font-semibold">Duchv</span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 border-t border-slate-800 bg-[#090D16] flex gap-2">
            <button
              onClick={() => setQrScreenTarget(null)}
              className="px-3.5 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer shrink-0"
            >
              Quay lại
            </button>
            <button
              onClick={() => captureElementAsImage(qrCaptureRef.current, 'qr-chuyen-khoan', 'download')}
              disabled={captureStatus === 'capturing'}
              className="px-4 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Tải ảnh</span>
            </button>
            <button
              onClick={() => captureElementAsImage(qrCaptureRef.current, 'qr-chuyen-khoan', 'copy')}
              disabled={captureStatus === 'capturing'}
              className="flex-1 py-3 rounded-2xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-70 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {captureStatus === 'copied' ? (
                <>
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Đã copy!</span>
                </>
              ) : captureStatus === 'saved' ? (
                <>
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Đã lưu ảnh!</span>
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4 stroke-[2.5]" />
                  <span>Copy ảnh</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- MÀN HÌNH KẾT QUẢ CHIA TIỀN CHÍNH ---
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-[440px] max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0F172A] border border-slate-700/80 shadow-2xl overflow-hidden">
        {/* Scrollable Content + Header + Footer inside captureRef */}
        <div className="overflow-y-auto flex-1">
          <div ref={captureRef} className="bg-[#0F172A]">
            {/* Header: Chỉ hiện Tên (+ icon cầu lông nếu là Cầu lông) và Thời gian trên 1 dòng */}
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-2">
              <h2 className="font-extrabold text-[13px] sm:text-sm text-white leading-snug flex items-center gap-1.5 whitespace-nowrap">
                {isBadminton && (
                  <span className="text-base shrink-0" aria-hidden="true">
                    🏸
                  </span>
                )}
                <span>{headerDisplayTitle}</span>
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
              <div className="rounded-2xl bg-gradient-to-br from-lime-400/20 via-slate-800 to-slate-900 border border-lime-400/30 p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-300">Tổng chi phí</div>
                  <div className="text-2xl font-extrabold text-lime-400 mt-0.5">
                    {formatVND(result.totalSpent)}
                  </div>
                </div>
                {isBadminton && (
                  <div className="w-11 h-11 rounded-2xl bg-lime-400/15 border border-lime-400/35 flex items-center justify-center text-2xl shrink-0">
                    🏸
                  </div>
                )}
              </div>

              {/* Optimal Transfers với nút Ẩn / Hiện */}
              <div>
                <div className="flex items-center justify-between mb-2.5 gap-2">
                  {showTransfers ? (
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap">
                      Cần chuyển khoản
                    </h3>
                  ) : (
                    <span
                      data-capture-hide="true"
                      className="text-xs font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap"
                    >
                      Cần chuyển khoản (đang ẩn)
                    </span>
                  )}

                  <button
                    data-capture-hide="true"
                    onClick={() => setShowTransfers((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-300 cursor-pointer transition"
                  >
                    {showTransfers ? (
                      <>
                        <EyeOff className="w-3 h-3" />
                        <span>Ẩn</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3 text-lime-400" />
                        <span>Hiện</span>
                      </>
                    )}
                  </button>
                </div>

                {showTransfers && (
                  <>
                    {result.transfers.length === 0 ? (
                      <div className="rounded-2xl bg-slate-800/60 border border-slate-700/70 p-4 text-center text-sm text-slate-300">
                        Mọi người đã sòng phẳng, không cần chuyển thêm!
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {result.transfers.map((t, idx) => {
                          const key = `${t.fromId}-${t.toId}`;
                          const isPaid = !!paidTransfers[key];
                          const hasQr = !!getMemberQr(memberQrs, t.toName);
                          return (
                            <div
                              key={idx}
                              onClick={() => togglePaid(key)}
                              className={`w-full rounded-2xl border p-3.5 grid grid-cols-[1fr_auto] items-center gap-3 cursor-pointer transition ${
                                isPaid
                                  ? 'bg-emerald-500/10 border-emerald-500/30 opacity-70'
                                  : 'bg-[#1E293B] border-slate-700 hover:border-lime-400/40'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-sm text-white whitespace-nowrap">
                                  {t.fromName}
                                </span>
                                <ArrowRight className="w-4 h-4 text-lime-400 shrink-0" />
                                <span className="font-bold text-sm text-cyan-300 whitespace-nowrap">
                                  {t.toName}
                                </span>
                              </div>

                              <div className="flex items-center justify-end gap-2.5 shrink-0">
                                {hasQr && (
                                  <button
                                    data-capture-hide="true"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setQrScreenTarget(t.toName);
                                    }}
                                    title={`Quét mã QR của ${t.toName}`}
                                    className="px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/40 text-[10px] font-extrabold text-cyan-300 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                  >
                                    <QrCode className="w-3 h-3" />
                                    <span>QR</span>
                                  </button>
                                )}
                                <span
                                  className={`font-extrabold text-sm whitespace-nowrap ${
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
                  </>
                )}
              </div>

              {/* Per Member Breakdown với nút Ẩn / Hiện */}
              <div>
                <div className="flex items-center justify-between mb-2.5 gap-2">
                  {showDetails ? (
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap">
                      Chi tiết
                    </h3>
                  ) : (
                    <span
                      data-capture-hide="true"
                      className="text-xs font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap"
                    >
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
                        <span>Ẩn</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3 text-lime-400" />
                        <span>Hiện</span>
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
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-white whitespace-nowrap">
                            {stat.member.name}
                          </span>
                          <span
                            className={`text-xs font-extrabold px-2 py-0.5 rounded-md whitespace-nowrap shrink-0 ${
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
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                          <span className="whitespace-nowrap">Đã ứng: {formatVND(stat.paid)}</span>
                          <span className="whitespace-nowrap">Phần chịu: {formatVND(stat.share)}</span>
                        </div>
                        {stat.breakdown.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {stat.breakdown.map((b, i) => (
                              <span
                                key={i}
                                className="text-[10px] px-2 py-0.5 rounded-md bg-slate-900/80 text-slate-300 border border-slate-700/60 whitespace-nowrap"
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

        {/* Footer Actions: Quét QR (nếu có) + Tải ảnh + Copy ảnh */}
        <div className="p-4 border-t border-slate-800 bg-[#090D16] flex gap-2">
          {qrGroups.length > 0 && (
            <button
              onClick={() => setQrScreenTarget(qrGroups[0].toName)}
              className="px-3.5 py-3.5 rounded-2xl bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/45 text-cyan-300 font-extrabold text-xs flex items-center justify-center gap-1.5 transition active:scale-[0.98] cursor-pointer shrink-0"
            >
              <QrCode className="w-4 h-4 stroke-[2.5]" />
              <span>Quét QR</span>
            </button>
          )}

          <button
            onClick={() => captureElementAsImage(captureRef.current, 'chia-tien', 'download')}
            disabled={captureStatus === 'capturing'}
            className="px-3.5 py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-[0.98] cursor-pointer shrink-0"
          >
            <Download className="w-4 h-4 stroke-[2.2]" />
            <span>Tải ảnh</span>
          </button>

          <button
            onClick={() => captureElementAsImage(captureRef.current, 'chia-tien', 'copy')}
            disabled={captureStatus === 'capturing'}
            className="flex-1 py-3.5 rounded-2xl bg-lime-400 hover:bg-lime-300 disabled:opacity-70 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
          >
            {captureStatus === 'copied' ? (
              <>
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Đã copy ảnh!</span>
              </>
            ) : captureStatus === 'saved' ? (
              <>
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Đã lưu ảnh!</span>
              </>
            ) : captureStatus === 'capturing' ? (
              <>
                <Camera className="w-4 h-4 stroke-[2.5] animate-pulse" />
                <span>Đang tạo...</span>
              </>
            ) : (
              <>
                <Camera className="w-4 h-4 stroke-[2.5]" />
                <span>Copy ảnh</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
