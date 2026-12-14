import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Sparkles,
  Calculator,
  Trophy,
  Layers,
  Download,
  Smartphone,
  Package,
  X,
  Share,
} from 'lucide-react';

function InteractiveAppCard({ app, onOpenApp, onDownload, isStudioMode }) {
  const cardRef = useRef(null);
  const btnRef = useRef(null);
  const [spotlight, setSpotlight] = useState({ x: 0, y: 0, active: false });
  const [magOffset, setMagOffset] = useState({ x: 0, y: 0 });
  const [ripples, setRipples] = useState([]);

  const handleCardMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setSpotlight({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  const handleCardMouseLeave = () => {
    setSpotlight((prev) => ({ ...prev, active: false }));
    setMagOffset({ x: 0, y: 0 });
  };

  const handleBtnMouseMove = (e) => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.14;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.25;
    setMagOffset({
      x: Math.max(-8, Math.min(8, dx)),
      y: Math.max(-5, Math.min(5, dy)),
    });
  };

  const handleBtnMouseLeave = () => {
    setMagOffset({ x: 0, y: 0 });
  };

  const triggerRippleAndOpen = (e) => {
    e.stopPropagation();
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      const id = Date.now() + Math.random();
      const x = e.clientX ? e.clientX - rect.left : rect.width / 2;
      const y = e.clientY ? e.clientY - rect.top : rect.height / 2;
      setRipples((prev) => [...prev, { id, x, y }]);
      setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 600);
    }
    setTimeout(() => onOpenApp(app.id), 170);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleCardMouseMove}
      onMouseLeave={handleCardMouseLeave}
      onClick={triggerRippleAndOpen}
      className={`group relative overflow-hidden rounded-3xl bg-gradient-to-br border p-4 transition-all duration-300 ease-out cursor-pointer shadow-lg hover:-translate-y-1.5 hover:scale-[1.02] active:scale-[0.99] ${app.accentClass}`}
    >
      {/* Gợi ý 7: Spotlight Border & Surface Glow */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: spotlight.active ? 1 : 0,
          background: `radial-gradient(240px circle at ${spotlight.x}px ${spotlight.y}px, ${app.glowColor}, transparent 70%)`,
        }}
      />

      {/* Gợi ý 10: Ripple Pulse Waves */}
      {ripples.map((r) => (
        <span
          key={r.id}
          style={{ left: r.x, top: r.y, backgroundColor: app.rippleColor }}
          className="pointer-events-none absolute w-36 h-36 rounded-full animate-ripple-pulse"
        />
      ))}

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-950/70 border border-slate-700/80 flex items-center justify-center text-2xl shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
            {app.emoji}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-base text-white transition-colors group-hover:text-lime-200">
                {app.name}
              </h3>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-900/80 text-slate-400 border border-slate-700">
                {app.version}
              </span>
            </div>
            <span
              className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${app.badgeClass}`}
            >
              {app.category}
            </span>
          </div>
        </div>
      </div>

      <p className="relative z-10 text-xs text-slate-300/90 mt-3 leading-relaxed">
        {app.description}
      </p>

      {/* Action Buttons: Mở app (+ Download buttons chỉ hiện ở bản web) */}
      <div className="relative z-10 mt-4 space-y-2">
        <button
          ref={btnRef}
          onMouseMove={handleBtnMouseMove}
          onMouseLeave={handleBtnMouseLeave}
          onClick={triggerRippleAndOpen}
          style={{
            transform: `translate3d(${magOffset.x}px, ${magOffset.y}px, 0)`,
          }}
          className={`w-full py-2.5 px-4 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 transition-[background-color,box-shadow,transform] duration-150 ease-out group-hover:shadow-md active:scale-95 cursor-pointer ${app.buttonClass}`}
        >
          <span>Mở ứng dụng</span>
          <ArrowUpRight className="w-4 h-4 stroke-[2.5] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </button>

        {!isStudioMode && (
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDownload(app, 'android');
              }}
              className="py-2 px-2.5 rounded-xl bg-slate-900/85 hover:bg-emerald-500/20 border border-slate-700/80 hover:border-emerald-400/50 text-[11px] font-bold text-emerald-300 flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Download for Android</span>
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                onDownload(app, 'ios');
              }}
              className="py-2 px-2.5 rounded-xl bg-slate-900/85 hover:bg-sky-500/20 border border-slate-700/80 hover:border-sky-400/50 text-[11px] font-bold text-sky-300 flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Download for iOS</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AppsPortal({ onOpenApp, isStudioMode = false }) {
  const [flipKey, setFlipKey] = useState(0);
  const [downloadModal, setDownloadModal] = useState(null); // { appName, platform }

  // Tự động kích hoạt hiệu ứng lật chữ 3D mỗi 30 giây
  useEffect(() => {
    const timer = setInterval(() => {
      setFlipKey((k) => k + 1);
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const triggerFlip = () => setFlipKey((k) => k + 1);

  const brandLetters = isStudioMode
    ? [
        { char: 'S', highlight: false },
        { char: 't', highlight: false },
        { char: 'u', highlight: false },
        { char: 'd', highlight: false },
        { char: 'i', highlight: false },
        { char: 'o', highlight: false },
        { char: '\u00A0', highlight: false },
        { char: 'D', highlight: true },
        { char: 'u', highlight: true },
        { char: 'c', highlight: true },
        { char: 'h', highlight: true },
        { char: 'v', highlight: true },
      ]
    : [
        { char: 'T', highlight: false },
        { char: 'o', highlight: false },
        { char: 'o', highlight: false },
        { char: 'l', highlight: false },
        { char: 's', highlight: false },
        { char: 'b', highlight: true },
        { char: 'y', highlight: true },
        { char: 'D', highlight: true },
        { char: 'u', highlight: true },
        { char: 'c', highlight: true },
        { char: 'h', highlight: true },
        { char: 'v', highlight: true },
      ];

  const apps = [
    {
      id: 'chiabill',
      name: 'ChiaBill Pro',
      version: 'v1.0.0',
      category: 'Tài chính • Nhóm',
      description:
        'Chia tiền tự động khi chơi cầu lông, đá bóng, ăn uống, du lịch. Tách riêng người trả từng sân, lưu bản nháp từng hoạt động & tối ưu chuyển khoản.',
      emoji: '💸',
      apkUrl: '/downloads/ChiaBillPro.apk',
      apkFileName: 'ChiaBillPro.apk',
      apkSize: '3.09 MB',
      glowColor: 'rgba(132, 204, 22, 0.22)',
      rippleColor: 'rgba(132, 204, 22, 0.35)',
      accentClass:
        'from-lime-400/15 via-slate-800/90 to-slate-900 border-lime-400/40 hover:border-lime-400/90 hover:shadow-[0_18px_40px_rgba(0,0,0,0.55),0_0_28px_rgba(132,204,22,0.22)]',
      badgeClass: 'bg-lime-400/15 text-lime-300 border-lime-400/30',
      buttonClass: 'bg-lime-400 hover:bg-lime-300 text-slate-950',
      icon: Calculator,
    },
    {
      id: 'werewolf',
      name: 'Quản Trò Ma Sói',
      version: 'v1.0.0',
      category: 'Boardgame • Quản trò',
      description:
        'Thiết lập bàn chơi, gán vai trò chính/phụ, checklist dẫn Đêm/Ngày tự động theo người còn sống, cảnh báo đổi phe (Bán Sói, Sói Nguyền), Cupid & Già Làng.',
      emoji: '🐺',
      apkUrl: '/downloads/QuanTroMaSoi.apk',
      apkFileName: 'QuanTroMaSoi.apk',
      apkSize: '3.09 MB',
      glowColor: 'rgba(139, 92, 246, 0.25)',
      rippleColor: 'rgba(139, 92, 246, 0.38)',
      accentClass:
        'from-violet-500/20 via-slate-800/90 to-slate-900 border-violet-400/40 hover:border-violet-400/90 hover:shadow-[0_18px_40px_rgba(0,0,0,0.55),0_0_28px_rgba(139,92,246,0.25)]',
      badgeClass: 'bg-violet-500/20 text-violet-300 border-violet-400/30',
      buttonClass: 'bg-violet-500 hover:bg-violet-400 text-white',
      icon: Sparkles,
    },
    {
      id: 'scoreboard',
      name: 'Bảng Tỷ Số',
      version: 'v1.0.0',
      category: 'Thể thao • Trận đấu',
      description:
        'Bảng đếm điểm thi đấu cầu lông, bóng bàn, pickleball. Tùy chỉnh tên & màu nền người chơi, chế độ "Chỉ hiện điểm" toàn màn hình và giữ sáng màn hình.',
      emoji: '🏆',
      apkUrl: '/downloads/BangTySo.apk',
      apkFileName: 'BangTySo.apk',
      apkSize: '21 KB',
      glowColor: 'rgba(16, 185, 129, 0.22)',
      rippleColor: 'rgba(16, 185, 129, 0.35)',
      accentClass:
        'from-emerald-400/15 via-slate-800/90 to-slate-900 border-emerald-400/40 hover:border-emerald-400/90 hover:shadow-[0_18px_40px_rgba(0,0,0,0.55),0_0_28px_rgba(16,185,129,0.22)]',
      badgeClass: 'bg-emerald-400/15 text-emerald-300 border-emerald-400/30',
      buttonClass: 'bg-emerald-400 hover:bg-emerald-300 text-slate-950',
      icon: Trophy,
    },
    {
      id: 'cardscore',
      name: 'Tính Điểm Bài',
      version: 'v1.0.0',
      category: 'Giải trí • Ghi điểm',
      description:
        'Ghi điểm đánh bài nhanh gọn cho nhóm bạn (Tiến lên, Phỏm, Tá lả, Sâm...), lưu lịch sử từng ván, tổng kết thắng thua tự động.',
      emoji: '🃏',
      apkUrl: '/downloads/TinhDiemBai-Duchv.apk',
      apkFileName: 'TinhDiemBai-Duchv.apk',
      apkSize: '2.99 MB',
      glowColor: 'rgba(245, 158, 11, 0.22)',
      rippleColor: 'rgba(245, 158, 11, 0.35)',
      accentClass:
        'from-amber-400/15 via-slate-800/90 to-slate-900 border-amber-400/40 hover:border-amber-400/90 hover:shadow-[0_18px_40px_rgba(0,0,0,0.55),0_0_28px_rgba(245,158,11,0.22)]',
      badgeClass: 'bg-amber-400/15 text-amber-300 border-amber-400/30',
      buttonClass: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
      icon: Sparkles,
    },
  ];

  return (
    <div className="flex flex-col min-h-full">
      {/* Portal Header */}
      <header className="px-5 pt-7 pb-5 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <button
            onClick={triggerFlip}
            title="Click để chạy lại hiệu ứng lật chữ 3D"
            className="w-11 h-11 rounded-2xl bg-gradient-to-br from-lime-400/25 to-cyan-400/20 border border-lime-400/40 flex items-center justify-center shadow-[0_0_24px_rgba(132,204,22,0.2)] transition-all duration-300 hover:-translate-y-1 hover:scale-105 hover:shadow-[0_10px_25px_rgba(132,204,22,0.35)] cursor-pointer shrink-0"
          >
            <Layers className="w-5 h-5 text-lime-400" />
          </button>
          <div>
            <h1
              key={flipKey}
              onClick={triggerFlip}
              title="Click để xem hiệu ứng lật chữ 3D"
              className="text-xl font-extrabold tracking-tight text-white cursor-pointer select-none inline-flex items-baseline"
            >
              {brandLetters.map((item, idx) => (
                <span
                  key={idx}
                  style={{ animationDelay: `${idx * 45}ms` }}
                  className={`animate-letter-flip ${
                    item.highlight ? 'text-lime-400' : 'text-white'
                  }`}
                >
                  {item.char}
                </span>
              ))}
            </h1>
            <p className="text-xs text-slate-400">
              {isStudioMode
                ? 'Ứng dụng tổng hợp • Chạy offline 4 tiện ích'
                : 'Bộ công cụ tiện ích, thể thao & giải trí'}
            </p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-5 py-5 space-y-4 flex-1">
        {/* All-in-One App Banner: Studio Duchv (chỉ hiện trên web để tải APK) */}
        {!isStudioMode && (
          <section className="rounded-3xl bg-gradient-to-br from-cyan-500/20 via-slate-800/90 to-slate-900 border border-cyan-400/40 p-4 shadow-lg transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.01] hover:border-cyan-400/80 hover:shadow-[0_16px_36px_rgba(0,0,0,0.5),0_0_24px_rgba(34,211,238,0.2)]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-cyan-400/15 border border-cyan-400/40 flex items-center justify-center shrink-0">
                  <Package className="w-5 h-5 text-cyan-300" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-extrabold text-base text-white">Studio Duchv</h2>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-400/20 text-cyan-300 border border-cyan-400/30">
                      All-in-One
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                    1 ứng dụng duy nhất tích hợp trọn bộ cả 4 app nhỏ bên dưới.
                  </p>
                </div>
              </div>
            </div>

            <button
              onClick={() =>
                setDownloadModal({
                  appName: 'Studio Duchv (All-in-One)',
                  emoji: '📦',
                  version: 'v1.0.0',
                  apkUrl: '/downloads/StudioDuchv.apk',
                  apkFileName: 'StudioDuchv.apk',
                  apkSize: '3.11 MB',
                  platform: 'android',
                })
              }
              className="mt-3.5 w-full py-2.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 transition active:scale-95 cursor-pointer shadow-[0_0_20px_rgba(34,211,238,0.25)]"
            >
              <Download className="w-4 h-4 stroke-[2.5]" />
              <span>Download for Android (Studio Duchv)</span>
            </button>
          </section>
        )}

        <div className="flex items-center justify-between pt-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-lime-400" />
            {isStudioMode
              ? `Chọn ứng dụng để mở (${apps.length})`
              : `Từng ứng dụng riêng lẻ (${apps.length})`}
          </h2>
        </div>

        <div className="space-y-3.5">
          {apps.map((app) => (
            <InteractiveAppCard
              key={app.id}
              app={app}
              isStudioMode={isStudioMode}
              onOpenApp={onOpenApp}
              onDownload={(targetApp, platform) =>
                setDownloadModal({
                  appName: targetApp.name,
                  emoji: targetApp.emoji,
                  version: targetApp.version,
                  apkUrl: targetApp.apkUrl,
                  apkFileName: targetApp.apkFileName,
                  apkSize: targetApp.apkSize,
                  platform,
                })
              }
            />
          ))}

          {/* Placeholder for future apps */}
          <div className="rounded-3xl border border-dashed border-slate-700/80 bg-slate-900/40 p-4 text-center transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-[1.01] hover:border-slate-500 hover:bg-slate-900/70 hover:shadow-[0_12px_28px_rgba(0,0,0,0.45)]">
            <p className="text-xs font-semibold text-slate-400">
              + Sẵn sàng tích hợp thêm các app mới của bạn tại đây
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="px-5 py-5 border-t border-slate-800/70 text-center">
        <p className="text-[11px] font-medium text-slate-500 tracking-wide transition-transform duration-300 hover:-translate-y-0.5 hover:text-slate-300 inline-block">
          Designed &amp; Developed by <span className="text-slate-300 font-semibold">Duchv</span>
        </p>
      </footer>

      {/* Download / Install Guide Modal */}
      {downloadModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[390px] rounded-3xl bg-[#1E293B] border border-slate-700 p-5 space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-white flex items-center gap-2">
                {downloadModal.platform === 'ios' ? (
                  <Smartphone className="w-4 h-4 text-sky-400" />
                ) : (
                  <Download className="w-4 h-4 text-emerald-400" />
                )}
                <span>
                  {downloadModal.platform === 'ios' ? 'Cài đặt cho iOS' : 'Tải cho Android'} •{' '}
                  {downloadModal.appName}
                </span>
              </h3>
              <button
                onClick={() => setDownloadModal(null)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {downloadModal.platform === 'ios' ? (
              <>
                <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
                  <p>
                    iPhone/iPad không cho phép cài file `.apk` ngoài App Store, nhưng bạn có thể cài
                    trực tiếp bản web này thành ứng dụng trên màn hình chính (chạy toàn màn hình như
                    app gốc):
                  </p>
                  <div className="rounded-2xl bg-slate-900/80 border border-slate-700/80 p-3 space-y-1.5">
                    <p>
                      1. Mở trang này bằng trình duyệt <strong className="text-white">Safari</strong>.
                    </p>
                    <p className="flex items-center gap-1 flex-wrap">
                      2. Bấm nút <Share className="w-3.5 h-3.5 text-sky-400 inline" />{' '}
                      <strong className="text-white">Chia sẻ</strong> ở thanh dưới cùng.
                    </p>
                    <p>
                      3. Chọn{' '}
                      <strong className="text-sky-300">
                        Thêm vào MH chính (Add to Home Screen)
                      </strong>
                      .
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setDownloadModal(null)}
                  className="w-full py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                >
                  Đã hiểu
                </button>
              </>
            ) : (
              <>
                <div className="rounded-2xl bg-slate-900/85 border border-slate-700/80 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-2xl shrink-0">{downloadModal.emoji || '📦'}</span>
                      <div className="min-w-0">
                        <div className="font-extrabold text-sm text-white truncate">
                          {downloadModal.apkFileName}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Android APK • {downloadModal.version || 'v1.0.0'} •{' '}
                          <span className="text-emerald-300 font-semibold">
                            {downloadModal.apkSize}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-3 space-y-1 text-[11px] text-slate-300 leading-relaxed">
                  <p className="font-bold text-slate-200">Hướng dẫn cài đặt nhanh:</p>
                  <p>1. Bấm nút tải file <strong className="text-emerald-300">{downloadModal.apkFileName}</strong> bên dưới.</p>
                  <p>2. Mở file vừa tải và chọn <strong className="text-white">Cài đặt (Install)</strong>.</p>
                  <p className="text-slate-400">
                    *(Nếu Android hỏi quyền nguồn không xác định, chọn Cho phép để tiếp tục).*
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => setDownloadModal(null)}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
                  >
                    Đóng
                  </button>
                  <a
                    href={downloadModal.apkUrl}
                    download={downloadModal.apkFileName}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 transition shadow-[0_0_20px_rgba(16,185,129,0.25)]"
                  >
                    <Download className="w-4 h-4 stroke-[2.5]" />
                    <span>Tải xuống {downloadModal.apkFileName}</span>
                  </a>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
