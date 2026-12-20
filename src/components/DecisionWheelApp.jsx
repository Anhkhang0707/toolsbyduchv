import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  RotateCw,
  Volume2,
  VolumeX,
  Sparkles,
  History,
  ListChecks,
  Users,
  Check,
  X,
  RotateCcw,
  Coins,
  Dices,
} from 'lucide-react';

const STORAGE_KEY = 'duchv_decision_wheels_v1';
const HISTORY_KEY = 'duchv_decision_history_v1';

const SLICE_COLORS = [
  '#F43F5E', // rose
  '#F59E0B', // amber
  '#10B981', // emerald
  '#06B6D4', // cyan
  '#8B5CF6', // violet
  '#EC4899', // pink
  '#84CC16', // lime
  '#3B82F6', // blue
];

const DEFAULT_PRESETS = [
  {
    id: 'preset-food',
    name: 'Hôm nay ăn gì?',
    emoji: '🍜',
    items: [
      { id: 'f1', label: 'Phở bò', weight: 1, color: '#F43F5E' },
      { id: 'f2', label: 'Bún chả', weight: 1, color: '#F59E0B' },
      { id: 'f3', label: 'Cơm tấm', weight: 1, color: '#10B981' },
      { id: 'f4', label: 'Bún bò Huế', weight: 1, color: '#06B6D4' },
      { id: 'f5', label: 'Lẩu Thái', weight: 1, color: '#8B5CF6' },
      { id: 'f6', label: 'Bánh mì', weight: 1, color: '#EC4899' },
    ],
  },
  {
    id: 'preset-drink',
    name: 'Uống gì đây?',
    emoji: '🧋',
    items: [
      { id: 'd1', label: 'Trà sữa', weight: 1, color: '#EC4899' },
      { id: 'd2', label: 'Cà phê sữa', weight: 1, color: '#F59E0B' },
      { id: 'd3', label: 'Trà đào cam sả', weight: 1, color: '#F43F5E' },
      { id: 'd4', label: 'Matcha đá xay', weight: 1, color: '#10B981' },
      { id: 'd5', label: 'Nước ép cam', weight: 1, color: '#06B6D4' },
    ],
  },
  {
    id: 'preset-dare',
    name: 'Thử thách / Phạt nhẹ',
    emoji: '🎲',
    items: [
      { id: 't1', label: 'Hát 1 đoạn', weight: 1, color: '#8B5CF6' },
      { id: 't2', label: 'Chống đẩy 10 cái', weight: 1, color: '#F43F5E' },
      { id: 't3', label: 'Mời nước cả nhóm', weight: 1, color: '#F59E0B' },
      { id: 't4', label: 'Kể 1 bí mật', weight: 1, color: '#06B6D4' },
      { id: 't5', label: 'Miễn phạt!', weight: 1, color: '#10B981' },
    ],
  },
  {
    id: 'preset-yesno',
    name: 'Có hay Không?',
    emoji: '⚖️',
    items: [
      { id: 'y1', label: 'QUẤT LUÔN!', weight: 1, color: '#10B981' },
      { id: 'y2', label: 'THÔI BỎ ĐI', weight: 1, color: '#F43F5E' },
      { id: 'y3', label: 'ĐỢI XÍU ĐÃ', weight: 1, color: '#F59E0B' },
      { id: 'y4', label: 'CHẮC CHẮN CÓ', weight: 1, color: '#06B6D4' },
    ],
  },
];

function playTickSound(audioCtxRef) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(780, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.035);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.04);
  } catch {
    // ignore audio errors
  }
}

function playWinSound(audioCtxRef) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.075;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  } catch {
    // ignore audio errors
  }
}

export default function DecisionWheelApp({ contacts = [] }) {
  const [presets, setPresets] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_PRESETS;
  });

  const [activePresetId, setActivePresetId] = useState(() => presets[0]?.id || 'preset-food');
  const [mode, setMode] = useState('wheel'); // 'wheel' | 'quick' (coin & dice)
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [removeAfterWin, setRemoveAfterWin] = useState(false);
  const [rotation, setRotation] = useState(0); // degrees
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState(null);
  const [newItemText, setNewItemText] = useState('');
  const [showNewPresetModal, setShowNewPresetModal] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetEmoji, setNewPresetEmoji] = useState('🎯');
  const [history, setHistory] = useState(() => {
    try {
      const saved = localStorage.getItem(HISTORY_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Quick Coin / Dice state
  const [coinResult, setCoinResult] = useState(null); // 'Sấp' | 'Ngửa'
  const [coinFlipping, setCoinFlipping] = useState(false);
  const [diceValues, setDiceValues] = useState([6]);
  const [diceCount, setDiceCount] = useState(1);
  const [diceRolling, setDiceRolling] = useState(false);

  // Title 3D letter drop animation (Duchv standard)
  const [flipKey, setFlipKey] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setFlipKey((k) => k + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const audioCtxRef = useRef(null);
  const animFrameRef = useRef(null);
  const rotationRef = useRef(0);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
    } catch {
      // ignore
    }
  }, [presets]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 20)));
    } catch {
      // ignore
    }
  }, [history]);

  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const activePreset = useMemo(
    () => presets.find((p) => p.id === activePresetId) || presets[0],
    [presets, activePresetId]
  );

  const items = activePreset?.items || [];
  const totalWeight = items.reduce((sum, it) => sum + Math.max(1, Number(it.weight) || 1), 0);

  // Compute slice angles [startDeg, endDeg] starting from 0 at 12 o'clock clockwise
  const slices = useMemo(() => {
    if (items.length === 0) return [];
    let currentAngle = 0;
    return items.map((it, idx) => {
      const w = Math.max(1, Number(it.weight) || 1);
      const span = (w / totalWeight) * 360;
      const start = currentAngle;
      const end = currentAngle + span;
      currentAngle = end;
      return {
        ...it,
        color: it.color || SLICE_COLORS[idx % SLICE_COLORS.length],
        start,
        end,
        mid: (start + end) / 2,
        span,
      };
    });
  }, [items, totalWeight]);

  const updateActiveItems = (updater) => {
    setPresets((prev) =>
      prev.map((p) => {
        if (p.id !== activePreset.id) return p;
        const nextItems = typeof updater === 'function' ? updater(p.items) : updater;
        return { ...p, items: nextItems };
      })
    );
  };

  const handleAddItem = (labelOverride) => {
    const clean = (labelOverride ?? newItemText).trim();
    if (!clean || isSpinning) return;
    const nextColor = SLICE_COLORS[items.length % SLICE_COLORS.length];
    updateActiveItems((prev) => [
      ...prev,
      {
        id: `opt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        label: clean,
        weight: 1,
        color: nextColor,
      },
    ]);
    if (labelOverride === undefined) setNewItemText('');
  };

  const handleRemoveItem = (id) => {
    if (isSpinning) return;
    updateActiveItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleChangeWeight = (id, delta) => {
    if (isSpinning) return;
    updateActiveItems((prev) =>
      prev.map((it) =>
        it.id === id ? { ...it, weight: Math.max(1, Math.min(5, (it.weight || 1) + delta)) } : it
      )
    );
  };

  const handleCreatePreset = () => {
    const clean = newPresetName.trim();
    if (!clean) return;
    const newId = `preset-${Date.now()}`;
    const created = {
      id: newId,
      name: clean,
      emoji: newPresetEmoji || '🎯',
      items: [
        { id: `o-${Date.now()}-1`, label: 'Lựa chọn 1', weight: 1, color: SLICE_COLORS[0] },
        { id: `o-${Date.now()}-2`, label: 'Lựa chọn 2', weight: 1, color: SLICE_COLORS[2] },
      ],
    };
    setPresets((prev) => [...prev, created]);
    setActivePresetId(newId);
    setNewPresetName('');
    setShowNewPresetModal(false);
    setWinner(null);
  };

  const handleDeletePreset = (id) => {
    if (presets.length <= 1 || isSpinning) return;
    const next = presets.filter((p) => p.id !== id);
    setPresets(next);
    if (activePresetId === id) {
      setActivePresetId(next[0].id);
    }
    setWinner(null);
  };

  const handleImportContacts = () => {
    if (!contacts.length || isSpinning) return;
    const contactItems = contacts.map((name, idx) => ({
      id: `c-${Date.now()}-${idx}`,
      label: name,
      weight: 1,
      color: SLICE_COLORS[idx % SLICE_COLORS.length],
    }));
    updateActiveItems(contactItems);
    setWinner(null);
  };

  const spinWheel = () => {
    if (isSpinning || slices.length < 2) return;
    setWinner(null);
    setIsSpinning(true);

    const startRot = rotationRef.current;
    // Spin 6 to 9 full turns + random angle
    const extraSpins = (6 + Math.floor(Math.random() * 4)) * 360;
    const randomOffset = Math.random() * 360;
    const targetRot = startRot + extraSpins + randomOffset;
    const duration = 4200; // ms
    const startTime = performance.now();

    let lastSliceId = null;

    const getSliceAtRotation = (deg) => {
      // Pointer is at top (0 deg), wheel rotates clockwise by deg
      const pointerAngle = ((360 - (deg % 360)) + 360) % 360;
      return slices.find((s) => pointerAngle >= s.start && pointerAngle < s.end) || slices[0];
    };

    const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = easeOutQuart(progress);
      const currentDeg = startRot + (targetRot - startRot) * eased;

      rotationRef.current = currentDeg;
      setRotation(currentDeg);

      const currentSlice = getSliceAtRotation(currentDeg);
      if (currentSlice && currentSlice.id !== lastSliceId) {
        lastSliceId = currentSlice.id;
        if (soundEnabled && progress < 0.99) {
          playTickSound(audioCtxRef);
        }
      }

      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        setIsSpinning(false);
        const finalSlice = getSliceAtRotation(currentDeg);
        if (finalSlice) {
          setWinner(finalSlice);
          if (soundEnabled) playWinSound(audioCtxRef);
          setHistory((prev) => [
            {
              id: `h-${Date.now()}`,
              presetName: activePreset.name,
              emoji: activePreset.emoji,
              label: finalSlice.label,
              color: finalSlice.color,
              time: new Date().toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
              }),
            },
            ...prev.slice(0, 19),
          ]);
        }
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
  };

  const handleAcceptWinner = () => {
    if (removeAfterWin && winner && items.length > 2) {
      updateActiveItems((prev) => prev.filter((it) => it.id !== winner.id));
    }
    setWinner(null);
  };

  const handleFlipCoin = () => {
    if (coinFlipping) return;
    setCoinFlipping(true);
    setTimeout(() => {
      const res = Math.random() < 0.5 ? 'Sấp' : 'Ngửa';
      setCoinResult(res);
      setCoinFlipping(false);
      if (soundEnabled) playWinSound(audioCtxRef);
    }, 650);
  };

  const handleRollDice = () => {
    if (diceRolling) return;
    setDiceRolling(true);
    setTimeout(() => {
      const vals = Array.from({ length: diceCount }, () => Math.floor(Math.random() * 6) + 1);
      setDiceValues(vals);
      setDiceRolling(false);
      if (soundEnabled) playWinSound(audioCtxRef);
    }, 550);
  };

  const titleChars = [
    { char: 'Q', highlight: false },
    { char: 'u', highlight: false },
    { char: 'a', highlight: false },
    { char: 'y', highlight: false },
    { char: '\u00A0', highlight: false },
    { char: 'Q', highlight: true },
    { char: 'u', highlight: true },
    { char: 'y', highlight: true },
    { char: 'ế', highlight: true },
    { char: 't', highlight: true },
    { char: '\u00A0', highlight: false },
    { char: 'Đ', highlight: true },
    { char: 'ị', highlight: true },
    { char: 'n', highlight: true },
    { char: 'h', highlight: true },
  ];

  return (
    <div className="flex flex-col min-h-full pb-8 text-slate-100">
      <style>{`
        @keyframes duchvLetterDrop {
          0% { opacity: 0; transform: translateY(-14px) rotateX(-80deg) scale(0.9); }
          65% { opacity: 1; transform: translateY(2px) rotateX(10deg) scale(1.03); }
          100% { opacity: 1; transform: translateY(0) rotateX(0deg) scale(1); }
        }
        .decision-letter-drop {
          display: inline-block;
          animation: duchvLetterDrop 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      {/* Header */}
      <header className="px-4 pt-4 pb-3 border-b border-slate-800/80 flex items-center justify-between gap-2">
        <div>
          <h1
            onClick={() => setFlipKey((k) => k + 1)}
            title="Chạm để phát lại hiệu ứng"
            className="text-xl font-black tracking-tight cursor-pointer select-none flex items-center"
            style={{ perspective: '420px' }}
          >
            {titleChars.map((item, idx) => (
              <span
                key={`${flipKey}-${idx}`}
                style={{ animationDelay: `${idx * 30}ms` }}
                className={`decision-letter-drop ${
                  item.highlight ? 'text-rose-400' : 'text-white'
                }`}
              >
                {item.char}
              </span>
            ))}
          </h1>
          <p className="text-[11px] text-slate-400">
            Vòng quay may mắn • Chọn nhanh không cần nghĩ
          </p>
        </div>

        <button
          onClick={() => setSoundEnabled((v) => !v)}
          title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          className={`p-2 rounded-xl border transition cursor-pointer ${
            soundEnabled
              ? 'bg-rose-500/15 border-rose-400/40 text-rose-300'
              : 'bg-slate-800 border-slate-700 text-slate-400'
          }`}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>
      </header>

      {/* Mode Switcher */}
      <div className="px-4 pt-3">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-900/90 border border-slate-800">
          <button
            onClick={() => setMode('wheel')}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
              mode === 'wheel'
                ? 'bg-rose-500 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Vòng quay</span>
          </button>
          <button
            onClick={() => setMode('quick')}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
              mode === 'quick'
                ? 'bg-amber-400 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Dices className="w-3.5 h-3.5" />
            <span>Tung xu &amp; Xúc xắc</span>
          </button>
        </div>
      </div>

      {mode === 'wheel' ? (
        <div className="px-4 pt-3 space-y-4">
          {/* Preset Selector */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {presets.map((p) => {
              const active = p.id === activePreset?.id;
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    if (isSpinning) return;
                    setActivePresetId(p.id);
                    setWinner(null);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border shrink-0 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? 'bg-rose-500/20 border-rose-400 text-rose-200 shadow-[0_0_15px_rgba(244,63,94,0.2)]'
                      : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>{p.emoji}</span>
                  <span>{p.name}</span>
                </button>
              );
            })}
            <button
              onClick={() => setShowNewPresetModal(true)}
              className="px-3 py-1.5 rounded-full text-xs font-bold border border-dashed border-rose-400/40 bg-rose-500/5 hover:bg-rose-500/15 text-rose-300 shrink-0 transition cursor-pointer flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tạo mới</span>
            </button>
          </div>

          {/* Wheel Display */}
          <div className="relative flex flex-col items-center justify-center py-2">
            {/* Pointer Triangle */}
            <div className="z-20 -mb-3 drop-shadow-[0_4px_10px_rgba(0,0,0,0.6)]">
              <svg width="32" height="28" viewBox="0 0 32 28">
                <polygon
                  points="16,27 2,2 30,2"
                  fill="#FBBF24"
                  stroke="#0F172A"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* SVG Wheel */}
            <div className="relative w-[300px] h-[300px] sm:w-[320px] sm:h-[320px] rounded-full p-2 bg-gradient-to-br from-slate-700/80 via-slate-800 to-slate-900 shadow-[0_20px_50px_rgba(0,0,0,0.65),0_0_30px_rgba(244,63,94,0.18)] border border-slate-600/60">
              <svg
                viewBox="-150 -150 300 300"
                className="w-full h-full rounded-full"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  willChange: 'transform',
                }}
              >
                {slices.length === 0 && (
                  <circle cx="0" cy="0" r="145" fill="#1E293B" />
                )}
                {slices.map((s) => {
                  if (slices.length === 1) {
                    return (
                      <g key={s.id}>
                        <circle cx="0" cy="0" r="145" fill={s.color} />
                        <text
                          x="0"
                          y="-60"
                          fill="#FFFFFF"
                          fontSize="14"
                          fontWeight="800"
                          textAnchor="middle"
                        >
                          {s.label.slice(0, 16)}
                        </text>
                      </g>
                    );
                  }
                  const startRad = ((s.start - 90) * Math.PI) / 180;
                  const endRad = ((s.end - 90) * Math.PI) / 180;
                  const x1 = 145 * Math.cos(startRad);
                  const y1 = 145 * Math.sin(startRad);
                  const x2 = 145 * Math.cos(endRad);
                  const y2 = 145 * Math.sin(endRad);
                  const largeArc = s.span > 180 ? 1 : 0;
                  const d = `M 0 0 L ${x1} ${y1} A 145 145 0 ${largeArc} 1 ${x2} ${y2} Z`;

                  const textAngle = s.mid - 90;
                  const label =
                    s.label.length > 13 ? `${s.label.slice(0, 12)}…` : s.label;

                  return (
                    <g key={s.id}>
                      <path
                        d={d}
                        fill={s.color}
                        stroke="#0F172A"
                        strokeWidth="2"
                      />
                      <g transform={`rotate(${textAngle})`}>
                        <text
                          x="92"
                          y="4"
                          fill="#FFFFFF"
                          fontSize={slices.length > 8 ? '10.5' : '12'}
                          fontWeight="800"
                          textAnchor="middle"
                          style={{
                            textShadow: '0 1px 3px rgba(0,0,0,0.65)',
                          }}
                        >
                          {label}
                        </text>
                      </g>
                    </g>
                  );
                })}
              </svg>

              {/* Center Spin Button */}
              <button
                onClick={spinWheel}
                disabled={isSpinning || slices.length < 2}
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-[#0F172A] border-4 border-amber-400 text-white font-black text-xs shadow-[0_0_25px_rgba(251,191,36,0.45)] hover:scale-105 active:scale-95 disabled:opacity-50 transition cursor-pointer flex flex-col items-center justify-center"
              >
                <Sparkles className="w-4 h-4 text-amber-300 mb-0.5" />
                <span>{isSpinning ? '...' : 'QUAY'}</span>
              </button>
            </div>

            {/* Spin CTA */}
            <button
              onClick={spinWheel}
              disabled={isSpinning || slices.length < 2}
              className="mt-4 w-full py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 disabled:opacity-45 text-white font-black text-sm shadow-[0_10px_28px_rgba(244,63,94,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <RotateCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
              <span>
                {slices.length < 2
                  ? 'Cần ít nhất 2 lựa chọn để quay'
                  : isSpinning
                  ? 'Đang quay...'
                  : 'QUAY NGAY!'}
              </span>
            </button>
          </div>

          {/* Options Editor */}
          <div className="rounded-2xl bg-[#1E293B]/90 border border-slate-700/80 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ListChecks className="w-4 h-4 text-rose-400" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Các lựa chọn ({items.length})
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                {contacts.length > 0 && (
                  <button
                    onClick={handleImportContacts}
                    title="Nạp danh sách bạn quen từ ChiaBill"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-[10px] font-bold text-cyan-300 cursor-pointer transition"
                  >
                    <Users className="w-3 h-3" />
                    <span>Lấy nhóm quen</span>
                  </button>
                )}
                {presets.length > 1 && (
                  <button
                    onClick={() => handleDeletePreset(activePreset.id)}
                    title="Xóa bộ vòng quay này"
                    className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Remove after win toggle */}
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900/70 border border-slate-700/60 cursor-pointer">
              <span className="text-[11px] font-medium text-slate-300">
                Loại bỏ lựa chọn vừa trúng ở lượt sau
              </span>
              <input
                type="checkbox"
                checked={removeAfterWin}
                onChange={(e) => setRemoveAfterWin(e.target.checked)}
                className="accent-rose-500 w-4 h-4 cursor-pointer"
              />
            </label>

            {/* Add Option Input */}
            <div className="flex gap-2">
              <input
                type="text"
                value={newItemText}
                onChange={(e) => setNewItemText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddItem()}
                placeholder="Thêm lựa chọn mới..."
                className="flex-1 bg-slate-900/80 border border-slate-700 focus:border-rose-400 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none"
              />
              <button
                onClick={() => handleAddItem()}
                className="px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs flex items-center gap-1 transition cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm
              </button>
            </div>

            {/* Option List */}
            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
              {items.map((it, idx) => {
                const color = it.color || SLICE_COLORS[idx % SLICE_COLORS.length];
                return (
                  <div
                    key={it.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900/75 border border-slate-700/60 hover:border-slate-500 transition"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <span className="text-xs font-semibold text-white truncate">{it.label}</span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleChangeWeight(it.id, -1)}
                        className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                        title="Giảm tỷ lệ"
                      >
                        -
                      </button>
                      <span className="text-[10px] font-bold text-amber-300 w-5 text-center">
                        x{it.weight || 1}
                      </span>
                      <button
                        onClick={() => handleChangeWeight(it.id, 1)}
                        className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                        title="Tăng tỷ lệ"
                      >
                        +
                      </button>
                      <button
                        onClick={() => handleRemoveItem(it.id)}
                        className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer ml-1"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* History */}
          {history.length > 0 && (
            <div className="rounded-2xl bg-[#1E293B]/60 border border-slate-800 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-amber-400" />
                  Lịch sử quay gần đây
                </span>
                <button
                  onClick={() => setHistory([])}
                  className="text-[10px] text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  Xóa hết
                </button>
              </div>
              <div className="space-y-1">
                {history.slice(0, 5).map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between text-xs py-1 border-b border-slate-800/70 last:border-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: h.color }}
                      />
                      <span className="font-bold text-slate-200 truncate">{h.label}</span>
                      <span className="text-[10px] text-slate-500 truncate">({h.presetName})</span>
                    </div>
                    <span className="text-[10px] text-slate-500 shrink-0">{h.time}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Quick Coin & Dice Mode */
        <div className="px-4 pt-4 space-y-4">
          {/* Coin Flip */}
          <div className="rounded-3xl bg-[#1E293B]/90 border border-slate-700/80 p-5 text-center space-y-4 hover:border-amber-400/50 transition">
            <div className="flex items-center justify-center gap-2 text-sm font-bold text-amber-300">
              <Coins className="w-4 h-4" />
              <span>Tung Đồng Xu (50 / 50)</span>
            </div>

            <div className="flex justify-center">
              <div
                className={`w-28 h-28 rounded-full border-4 border-amber-400 bg-gradient-to-br from-amber-300 via-amber-500 to-yellow-600 text-slate-950 font-black text-xl flex items-center justify-center shadow-[0_12px_30px_rgba(245,158,11,0.35)] transition-transform duration-500 ${
                  coinFlipping ? 'animate-spin scale-110' : ''
                }`}
              >
                {coinFlipping ? '...' : coinResult || 'SẤP / NGỬA'}
              </div>
            </div>

            <button
              onClick={handleFlipCoin}
              disabled={coinFlipping}
              className="w-full py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer transition"
            >
              {coinFlipping ? 'Đang tung...' : 'Tung đồng xu'}
            </button>
          </div>

          {/* Dice Roll */}
          <div className="rounded-3xl bg-[#1E293B]/90 border border-slate-700/80 p-5 text-center space-y-4 hover:border-rose-400/50 transition">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-rose-300 flex items-center gap-2">
                <Dices className="w-4 h-4" />
                Đổ Xúc Xắc
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    onClick={() => {
                      setDiceCount(n);
                      setDiceValues(Array.from({ length: n }, () => 6));
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                      diceCount === n
                        ? 'bg-rose-500 border-rose-400 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {n} viên
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 py-2">
              {diceValues.map((val, i) => (
                <div
                  key={i}
                  className={`w-16 h-16 rounded-2xl bg-white text-slate-950 font-black text-3xl flex items-center justify-center shadow-lg border-2 border-slate-200 transition-transform ${
                    diceRolling ? 'animate-bounce' : ''
                  }`}
                >
                  {diceRolling ? '?' : val}
                </div>
              ))}
            </div>

            {diceValues.length > 1 && !diceRolling && (
              <div className="text-xs text-slate-300">
                Tổng điểm:{' '}
                <strong className="text-amber-300">
                  {diceValues.reduce((a, b) => a + b, 0)}
                </strong>
              </div>
            )}

            <button
              onClick={handleRollDice}
              disabled={diceRolling}
              className="w-full py-3 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-sm cursor-pointer transition"
            >
              {diceRolling ? 'Đang lắc...' : 'Lắc xúc xắc'}
            </button>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="px-4 pt-6 pb-2 text-center">
        <p className="text-[11px] font-medium text-slate-500 tracking-wide">
          Designed &amp; Developed by <span className="text-slate-300 font-semibold">Duchv</span>
        </p>
      </footer>

      {/* Winner Celebration Modal */}
      {winner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[340px] rounded-3xl bg-[#1E293B] border border-slate-600 p-6 text-center space-y-4 shadow-[0_20px_60px_rgba(0,0,0,0.8)]">
            <div
              className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center text-3xl shadow-lg"
              style={{ backgroundColor: winner.color }}
            >
              🎉
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Kết quả đã chọn
              </p>
              <h3 className="text-2xl font-black text-white break-words">{winner.label}</h3>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => {
                  handleAcceptWinner();
                  setTimeout(spinWheel, 80);
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Quay lại</span>
              </button>
              <button
                onClick={handleAcceptWinner}
                className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Chốt kết quả</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Preset Modal */}
      {showNewPresetModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[360px] rounded-3xl bg-[#1E293B] border border-slate-700 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-white">Tạo vòng quay mới</h3>
              <button
                onClick={() => setShowNewPresetModal(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <select
                value={newPresetEmoji}
                onChange={(e) => setNewPresetEmoji(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-lg outline-none cursor-pointer"
              >
                <option value="🎯">🎯</option>
                <option value="🍜">🍜</option>
                <option value="🧋">🧋</option>
                <option value="💸">💸</option>
                <option value="🏸">🏸</option>
                <option value="🎲">🎲</option>
                <option value="🎁">🎁</option>
              </select>
              <input
                type="text"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreatePreset()}
                placeholder="Tên vòng quay (VD: Chia đội...)"
                className="flex-1 bg-slate-900 border border-slate-700 focus:border-rose-400 rounded-xl px-3 py-2 text-sm text-white outline-none"
              />
            </div>

            <button
              onClick={handleCreatePreset}
              disabled={!newPresetName.trim()}
              className="w-full py-3 rounded-xl bg-rose-500 disabled:opacity-40 text-white font-extrabold text-sm cursor-pointer"
            >
              Tạo vòng quay
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
