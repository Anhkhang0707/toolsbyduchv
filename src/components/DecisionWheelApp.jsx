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
import coinQuocHuyImg from '../assets/images/coin-quochuy.png';
import coin5000dImg from '../assets/images/coin-5000d.png';

const STORAGE_KEY = 'duchv_decision_wheels_v1';
const HISTORY_KEY = 'duchv_decision_history_v1';

// Bảng màu dịu mắt, hài hòa trên nền tối
const SLICE_COLORS = [
  '#0EA5E9', // sky
  '#10B981', // emerald
  '#6366F1', // indigo
  '#D97706', // amber-dark
  '#14B8A6', // teal
  '#8B5CF6', // violet
  '#3B82F6', // blue
  '#EC4899', // pink-soft
];

const DEFAULT_PRESETS = [
  {
    id: 'preset-food',
    name: 'Ăn gì?',
    emoji: '🍜',
    items: [
      { id: 'f1', label: 'Phở bò', weight: 1, color: '#0EA5E9' },
      { id: 'f2', label: 'Bún chả', weight: 1, color: '#10B981' },
      { id: 'f3', label: 'Cơm tấm', weight: 1, color: '#6366F1' },
      { id: 'f4', label: 'Bún bò Huế', weight: 1, color: '#D97706' },
      { id: 'f5', label: 'Lẩu Thái', weight: 1, color: '#14B8A6' },
      { id: 'f6', label: 'Bánh mì', weight: 1, color: '#8B5CF6' },
    ],
  },
  {
    id: 'preset-drink',
    name: 'Uống gì?',
    emoji: '🧋',
    items: [
      { id: 'd1', label: 'Trà sữa', weight: 1, color: '#6366F1' },
      { id: 'd2', label: 'Cà phê sữa', weight: 1, color: '#D97706' },
      { id: 'd3', label: 'Trà đào', weight: 1, color: '#0EA5E9' },
      { id: 'd4', label: 'Matcha', weight: 1, color: '#10B981' },
      { id: 'd5', label: 'Nước ép', weight: 1, color: '#14B8A6' },
    ],
  },
  {
    id: 'preset-dare',
    name: 'Thử thách',
    emoji: '🎲',
    items: [
      { id: 't1', label: 'Hát 1 đoạn', weight: 1, color: '#8B5CF6' },
      { id: 't2', label: 'Chống đẩy 10 cái', weight: 1, color: '#0EA5E9' },
      { id: 't3', label: 'Mời nước', weight: 1, color: '#D97706' },
      { id: 't4', label: 'Kể bí mật', weight: 1, color: '#14B8A6' },
      { id: 't5', label: 'Miễn phạt', weight: 1, color: '#10B981' },
    ],
  },
  {
    id: 'preset-yesno',
    name: 'Có / Không',
    emoji: '⚖️',
    items: [
      { id: 'y1', label: 'CÓ', weight: 1, color: '#10B981' },
      { id: 'y2', label: 'KHÔNG', weight: 1, color: '#6366F1' },
      { id: 'y3', label: 'ĐỢI XÍU', weight: 1, color: '#D97706' },
      { id: 'y4', label: 'QUẤT LUÔN', weight: 1, color: '#0EA5E9' },
    ],
  },
];

// Bố cục chấm trên 6 mặt xúc xắc (lưới 3x3: index 0..8)
// Mặt 1 & 4 chấm đỏ (#DC2626), mặt 2/3/5/6 chấm xanh dương (#1D4ED8)
const DICE_PIP_LAYOUT = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

// Góc xoay cuối để mặt target nằm hướng ra trước (front)
const DICE_FINAL_ROTATION = {
  1: { x: 0, y: 0 },
  2: { x: -90, y: 0 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  5: { x: 90, y: 0 },
  6: { x: 180, y: 0 },
};

function DiceFace({ value, transform }) {
  const pips = DICE_PIP_LAYOUT[value] || [];
  const isRed = value === 1 || value === 4;
  return (
    <div
      className="absolute inset-0 rounded-[14px] bg-gradient-to-br from-[#FFFFFF] via-[#F8FAFC] to-[#E2E8F0] border border-slate-300/90 p-2 grid grid-cols-3 grid-rows-3 place-items-center shadow-[inset_0_2px_4px_rgba(255,255,255,0.9),inset_0_-2px_5px_rgba(148,163,184,0.35)]"
      style={{
        transform,
        backfaceVisibility: 'hidden',
      }}
    >
      {Array.from({ length: 9 }).map((_, idx) => {
        const hasPip = pips.includes(idx);
        if (!hasPip) return <span key={idx} />;
        return (
          <span
            key={idx}
            className={`rounded-full shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] ${
              value === 1 ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'
            } ${isRed ? 'bg-[#DC2626]' : 'bg-[#1D4ED8]'}`}
          />
        );
      })}
    </div>
  );
}

function Dice3DCube({ value, rolling, rollKey, index }) {
  const target = DICE_FINAL_ROTATION[value] || DICE_FINAL_ROTATION[1];
  // Khi đang đổ, xoay nhiều vòng + thêm góc lệch ngẫu nhiên rồi nảy xuống đúng mặt
  const extraX = (3 + (index % 2)) * 360;
  const extraY = (4 + ((index + 1) % 2)) * 360;
  const finalX = target.x + (rolling ? extraX : 0);
  const finalY = target.y + (rolling ? extraY : 0);

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-28 w-20 flex items-end justify-center pb-2" style={{ perspective: '700px' }}>
        <div
          key={`dice-wrap-${rollKey}-${index}`}
          className={rolling ? `dice-bounce-anim-${index % 3}` : ''}
        >
          <div
            className="relative w-16 h-16"
            style={{
              transformStyle: 'preserve-3d',
              transform: `rotateX(${finalX}deg) rotateY(${finalY}deg)`,
              transition: rolling
                ? 'transform 2.35s cubic-bezier(0.18, 0.88, 0.25, 1)'
                : 'transform 0.35s ease-out',
            }}
          >
            <DiceFace value={1} transform="translateZ(32px)" />
            <DiceFace value={6} transform="rotateY(180deg) translateZ(32px)" />
            <DiceFace value={3} transform="rotateY(90deg) translateZ(32px)" />
            <DiceFace value={4} transform="rotateY(-90deg) translateZ(32px)" />
            <DiceFace value={2} transform="rotateX(90deg) translateZ(32px)" />
            <DiceFace value={5} transform="rotateX(-90deg) translateZ(32px)" />
          </div>
        </div>
      </div>
      <div
        key={`dice-shadow-${rollKey}-${index}`}
        className={`w-14 h-2.5 rounded-full bg-black/55 blur-[3px] ${
          rolling ? 'dice-shadow-anim' : ''
        }`}
      />
    </div>
  );
}

function playTickSound(audioCtxRef, freq = 760) {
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
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.42, ctx.currentTime + 0.035);
    gain.gain.setValueAtTime(0.075, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.04);
  } catch {
    // ignore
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
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.075;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.1, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  } catch {
    // ignore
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
  const [mode, setMode] = useState('wheel'); // 'wheel' | 'quick'
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [removeAfterWin, setRemoveAfterWin] = useState(false);
  const [backupItemsMap, setBackupItemsMap] = useState({});
  const [rotation, setRotation] = useState(0);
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
  const [coinResult, setCoinResult] = useState('heads'); // 'heads' | 'tails'
  const [coinFlipping, setCoinFlipping] = useState(false);
  const [coinFlipCount, setCoinFlipCount] = useState(0);
  const [coinStats, setCoinStats] = useState({ heads: 0, tails: 0 });
  const [diceValues, setDiceValues] = useState([6]);
  const [diceCount, setDiceCount] = useState(1);
  const [diceRolling, setDiceRolling] = useState(false);
  const [diceRollKey, setDiceRollKey] = useState(0);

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
  const backupItems = backupItemsMap[activePreset?.id];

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

  const handleToggleRemoveAfterWin = (checked) => {
    setRemoveAfterWin(checked);
    if (checked && activePreset && !backupItemsMap[activePreset.id]) {
      setBackupItemsMap((prev) => ({
        ...prev,
        [activePreset.id]: JSON.parse(JSON.stringify(activePreset.items)),
      }));
    }
  };

  const handleRestoreBackup = () => {
    if (!activePreset || !backupItems || isSpinning) return;
    updateActiveItems(JSON.parse(JSON.stringify(backupItems)));
    setWinner(null);
  };

  const handleAddItem = (labelOverride) => {
    const clean = (labelOverride ?? newItemText).trim();
    if (!clean || isSpinning) return;
    const nextColor = SLICE_COLORS[items.length % SLICE_COLORS.length];
    const newOpt = {
      id: `opt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      label: clean,
      weight: 1,
      color: nextColor,
    };
    updateActiveItems((prev) => [...prev, newOpt]);
    if (removeAfterWin && activePreset) {
      setBackupItemsMap((prev) => ({
        ...prev,
        [activePreset.id]: [...(prev[activePreset.id] || items), newOpt],
      }));
    }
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
        { id: `o-${Date.now()}-1`, label: 'Mục 1', weight: 1, color: SLICE_COLORS[0] },
        { id: `o-${Date.now()}-2`, label: 'Mục 2', weight: 1, color: SLICE_COLORS[1] },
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
    if (removeAfterWin && activePreset) {
      setBackupItemsMap((prev) => ({
        ...prev,
        [activePreset.id]: JSON.parse(JSON.stringify(contactItems)),
      }));
    }
    setWinner(null);
  };

  const spinWheel = () => {
    if (isSpinning || slices.length < 2) return;
    if (removeAfterWin && activePreset && !backupItemsMap[activePreset.id]) {
      setBackupItemsMap((prev) => ({
        ...prev,
        [activePreset.id]: JSON.parse(JSON.stringify(activePreset.items)),
      }));
    }

    setWinner(null);
    setIsSpinning(true);

    const startRot = rotationRef.current;
    const extraSpins = (7 + Math.floor(Math.random() * 4)) * 360;
    const randomOffset = Math.random() * 360;
    const targetRot = startRot + extraSpins + randomOffset;
    const duration = 7200; // ms
    const startTime = performance.now();

    let lastSliceId = null;

    // Mũi tên ở bên phải (hướng 3 giờ = 90 độ theo chiều kim đồng hồ từ 12 giờ)
    const getSliceAtRotation = (deg) => {
      const pointerAngle = ((90 - (deg % 360)) + 360) % 360;
      return slices.find((s) => pointerAngle >= s.start && pointerAngle < s.end) || slices[0];
    };

    const easeOutQuint = (t) => 1 - Math.pow(1 - t, 5);

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = easeOutQuint(progress);
      const currentDeg = startRot + (targetRot - startRot) * eased;

      rotationRef.current = currentDeg;
      setRotation(currentDeg);

      const currentSlice = getSliceAtRotation(currentDeg);
      if (currentSlice && currentSlice.id !== lastSliceId) {
        lastSliceId = currentSlice.id;
        if (soundEnabled && progress < 0.992) {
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

  const applyWinnerRemovalIfNeeded = () => {
    if (removeAfterWin && winner && items.length > 1) {
      updateActiveItems((prev) => prev.filter((it) => it.id !== winner.id));
    }
  };

  const handleAcceptWinner = () => {
    applyWinnerRemovalIfNeeded();
    setWinner(null);
  };

  const handleSpinAgainFromModal = () => {
    const remainingCount = removeAfterWin && winner ? items.length - 1 : items.length;
    applyWinnerRemovalIfNeeded();
    setWinner(null);
    if (remainingCount >= 2) {
      setTimeout(spinWheel, 100);
    }
  };

  // Tung xu 2.45 giây: bay lên cao, rơi xuống đập mặt bàn 2 lần lật qua lại rồi dừng đúng mặt
  const handleFlipCoin = () => {
    if (coinFlipping) return;
    const nextRes = Math.random() < 0.5 ? 'heads' : 'tails';
    setCoinResult(nextRes);
    setCoinFlipCount((c) => c + 1);
    setCoinFlipping(true);

    if (soundEnabled) {
      playTickSound(audioCtxRef, 920);
      setTimeout(() => playTickSound(audioCtxRef, 620), 1450);
      setTimeout(() => playTickSound(audioCtxRef, 520), 1920);
    }

    setTimeout(() => {
      setCoinFlipping(false);
      setCoinStats((prev) => ({
        ...prev,
        [nextRes]: prev[nextRes] + 1,
      }));
      if (soundEnabled) playWinSound(audioCtxRef);
    }, 2450);
  };

  // Đổ xúc xắc 2.4 giây: nảy & lăn chậm dần thực tế trên mặt bàn
  const handleRollDice = () => {
    if (diceRolling) return;
    const nextVals = Array.from({ length: diceCount }, () => Math.floor(Math.random() * 6) + 1);
    setDiceValues(nextVals);
    setDiceRollKey((k) => k + 1);
    setDiceRolling(true);

    if (soundEnabled) {
      playTickSound(audioCtxRef, 640);
      setTimeout(() => playTickSound(audioCtxRef, 540), 950);
      setTimeout(() => playTickSound(audioCtxRef, 480), 1550);
      setTimeout(() => playTickSound(audioCtxRef, 420), 1950);
    }

    setTimeout(() => {
      setDiceRolling(false);
      if (soundEnabled) playWinSound(audioCtxRef);
    }, 2450);
  };

  const titleChars = [
    { char: 'V', highlight: false },
    { char: 'ò', highlight: false },
    { char: 'n', highlight: false },
    { char: 'g', highlight: false },
    { char: '\u00A0', highlight: false },
    { char: 'Q', highlight: true },
    { char: 'u', highlight: true },
    { char: 'a', highlight: true },
    { char: 'y', highlight: true },
    { char: '\u00A0', highlight: false },
    { char: 'M', highlight: true },
    { char: 'a', highlight: true },
    { char: 'y', highlight: true },
    { char: '\u00A0', highlight: false },
    { char: 'M', highlight: true },
    { char: 'ắ', highlight: true },
    { char: 'n', highlight: true },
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
        /* Tung xu: bay lên, lật nhiều vòng, rơi xuống đập mặt nảy 2 lần rồi dừng đúng mặt */
        @keyframes coinTossHeads {
          0%   { transform: translateY(0) scale(1) rotateX(0deg) rotateZ(0deg); }
          26%  { transform: translateY(-140px) scale(1.26) rotateX(760deg) rotateZ(8deg); }
          48%  { transform: translateY(-150px) scale(1.3) rotateX(1420deg) rotateZ(-6deg); }
          66%  { transform: translateY(6px) scale(0.94) rotateX(1930deg) rotateZ(4deg); }
          78%  { transform: translateY(-38px) scale(1.06) rotateX(2065deg) rotateZ(-3deg); }
          88%  { transform: translateY(3px) scale(0.97) rotateX(2135deg) rotateZ(2deg); }
          94%  { transform: translateY(-10px) scale(1.02) rotateX(2152deg) rotateZ(0deg); }
          100% { transform: translateY(0) scale(1) rotateX(2160deg) rotateZ(0deg); }
        }
        @keyframes coinTossTails {
          0%   { transform: translateY(0) scale(1) rotateX(0deg) rotateZ(0deg); }
          26%  { transform: translateY(-140px) scale(1.26) rotateX(760deg) rotateZ(-8deg); }
          48%  { transform: translateY(-150px) scale(1.3) rotateX(1480deg) rotateZ(6deg); }
          66%  { transform: translateY(6px) scale(0.94) rotateX(2100deg) rotateZ(-4deg); }
          78%  { transform: translateY(-38px) scale(1.06) rotateX(2245deg) rotateZ(3deg); }
          88%  { transform: translateY(3px) scale(0.97) rotateX(2315deg) rotateZ(-2deg); }
          94%  { transform: translateY(-10px) scale(1.02) rotateX(2332deg) rotateZ(0deg); }
          100% { transform: translateY(0) scale(1) rotateX(2340deg) rotateZ(0deg); }
        }
        @keyframes coinShadow {
          0%   { transform: scale(1); opacity: 0.55; }
          35%  { transform: scale(0.35); opacity: 0.14; }
          66%  { transform: scale(1.1); opacity: 0.7; }
          78%  { transform: scale(0.7); opacity: 0.35; }
          88%  { transform: scale(1.04); opacity: 0.65; }
          100% { transform: scale(1); opacity: 0.55; }
        }
        .coin-toss-heads {
          animation: coinTossHeads 2.45s cubic-bezier(0.22, 0.75, 0.35, 1) forwards;
        }
        .coin-toss-tails {
          animation: coinTossTails 2.45s cubic-bezier(0.22, 0.75, 0.35, 1) forwards;
        }
        .coin-shadow-anim {
          animation: coinShadow 2.45s cubic-bezier(0.22, 0.75, 0.35, 1) forwards;
        }

        /* Xúc xắc 3D: nảy bật thực tế nhiều nhịp trên bàn */
        @keyframes diceBounce0 {
          0%   { transform: translate(0, 0) scale(1); }
          22%  { transform: translate(-8px, -78px) scale(1.15); }
          45%  { transform: translate(6px, 4px) scale(0.95); }
          62%  { transform: translate(-4px, -32px) scale(1.05); }
          78%  { transform: translate(3px, 2px) scale(0.98); }
          88%  { transform: translate(-2px, -9px) scale(1.01); }
          100% { transform: translate(0, 0) scale(1); }
        }
        @keyframes diceBounce1 {
          0%   { transform: translate(0, 0) scale(1); }
          24%  { transform: translate(9px, -85px) scale(1.16); }
          48%  { transform: translate(-5px, 4px) scale(0.95); }
          65%  { transform: translate(4px, -28px) scale(1.04); }
          80%  { transform: translate(-2px, 2px) scale(0.98); }
          90%  { transform: translate(1px, -8px) scale(1.01); }
          100% { transform: translate(0, 0) scale(1); }
        }
        @keyframes diceBounce2 {
          0%   { transform: translate(0, 0) scale(1); }
          20%  { transform: translate(4px, -72px) scale(1.14); }
          44%  { transform: translate(-7px, 4px) scale(0.95); }
          60%  { transform: translate(5px, -35px) scale(1.05); }
          76%  { transform: translate(-3px, 2px) scale(0.98); }
          88%  { transform: translate(2px, -10px) scale(1.01); }
          100% { transform: translate(0, 0) scale(1); }
        }
        @keyframes diceShadow {
          0%   { transform: scale(1); opacity: 0.55; }
          22%  { transform: scale(0.45); opacity: 0.18; }
          45%  { transform: scale(1.08); opacity: 0.65; }
          62%  { transform: scale(0.7); opacity: 0.35; }
          78%  { transform: scale(1.03); opacity: 0.6; }
          100% { transform: scale(1); opacity: 0.55; }
        }
        .dice-bounce-anim-0 { animation: diceBounce0 2.45s cubic-bezier(0.25, 0.8, 0.35, 1) forwards; }
        .dice-bounce-anim-1 { animation: diceBounce1 2.45s cubic-bezier(0.25, 0.8, 0.35, 1) forwards; }
        .dice-bounce-anim-2 { animation: diceBounce2 2.45s cubic-bezier(0.25, 0.8, 0.35, 1) forwards; }
        .dice-shadow-anim   { animation: diceShadow 2.45s cubic-bezier(0.25, 0.8, 0.35, 1) forwards; }
      `}</style>

      {/* Header */}
      <header className="px-4 pt-4 pb-3 border-b border-slate-800/80 flex items-center justify-between gap-2">
        <h1
          onClick={() => setFlipKey((k) => k + 1)}
          className="text-xl font-black tracking-tight cursor-pointer select-none flex items-center"
          style={{ perspective: '420px' }}
        >
          {titleChars.map((item, idx) => (
            <span
              key={`${flipKey}-${idx}`}
              style={{ animationDelay: `${idx * 28}ms` }}
              className={`decision-letter-drop ${
                item.highlight ? 'text-sky-400' : 'text-white'
              }`}
            >
              {item.char}
            </span>
          ))}
        </h1>

        <button
          onClick={() => setSoundEnabled((v) => !v)}
          className={`p-2 rounded-xl border transition cursor-pointer ${
            soundEnabled
              ? 'bg-sky-500/15 border-sky-400/40 text-sky-300'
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
                ? 'bg-sky-500 text-slate-950 shadow-sm'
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
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-[0_0_15px_rgba(14,165,233,0.2)]'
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
              className="px-3 py-1.5 rounded-full text-xs font-bold border border-dashed border-sky-400/40 bg-sky-500/5 hover:bg-sky-500/15 text-sky-300 shrink-0 transition cursor-pointer flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tạo mới</span>
            </button>
          </div>

          {/* Wheel Display (Pointer on the RIGHT) */}
          <div className="relative flex flex-col items-center justify-center py-2">
            <div className="relative w-[300px] h-[300px] sm:w-[320px] sm:h-[320px] rounded-full p-2 bg-gradient-to-br from-slate-700/80 via-slate-800 to-slate-900 shadow-[0_20px_50px_rgba(0,0,0,0.65),0_0_28px_rgba(14,165,233,0.16)] border border-slate-600/60">
              {/* Right-side Pointer Arrow */}
              <div
                aria-label="Kim chỉ bên phải"
                className="absolute -right-3.5 top-1/2 -translate-y-1/2 z-20 drop-shadow-[0_4px_10px_rgba(0,0,0,0.75)]"
              >
                <svg width="30" height="34" viewBox="0 0 30 34">
                  <polygon
                    points="2,17 28,3 28,31"
                    fill="#FBBF24"
                    stroke="#0F172A"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <svg
                viewBox="-150 -150 300 300"
                className="w-full h-full rounded-full"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  willChange: 'transform',
                }}
              >
                {slices.length === 0 && <circle cx="0" cy="0" r="145" fill="#1E293B" />}
                {slices.map((s) => {
                  if (slices.length === 1) {
                    return (
                      <g key={s.id}>
                        <circle cx="0" cy="0" r="145" fill={s.color} />
                        <text
                          x="72"
                          y="4"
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
                  const label = s.label.length > 13 ? `${s.label.slice(0, 12)}…` : s.label;

                  return (
                    <g key={s.id}>
                      <path d={d} fill={s.color} stroke="#0F172A" strokeWidth="2" />
                      <g transform={`rotate(${textAngle})`}>
                        <text
                          x="90"
                          y="4"
                          fill="#FFFFFF"
                          fontSize={slices.length > 8 ? '10.5' : '12'}
                          fontWeight="800"
                          textAnchor="middle"
                          style={{
                            textShadow: '0 1px 3px rgba(0,0,0,0.7)',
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
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-[#0F172A] border-4 border-sky-400 text-white font-black text-xs shadow-[0_0_24px_rgba(56,189,248,0.4)] hover:scale-105 active:scale-95 disabled:opacity-50 transition cursor-pointer flex flex-col items-center justify-center"
              >
                <Sparkles className="w-4 h-4 text-sky-300 mb-0.5" />
                <span>{isSpinning ? '...' : 'QUAY'}</span>
              </button>
            </div>

            {/* Single-spin elimination mode alert when down to 1 option */}
            {slices.length === 1 && (
              <div className="mt-3 w-full rounded-2xl bg-sky-500/15 border border-sky-400/40 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="text-xs text-sky-200">
                  Còn lại: <strong className="text-white">{slices[0].label}</strong>
                </div>
                {backupItems && (
                  <button
                    onClick={handleRestoreBackup}
                    className="px-2.5 py-1 rounded-lg bg-sky-400 text-slate-950 font-extrabold text-[11px] shrink-0 cursor-pointer"
                  >
                    Khôi phục ({backupItems.length})
                  </button>
                )}
              </div>
            )}

            {/* Spin CTA */}
            <button
              onClick={spinWheel}
              disabled={isSpinning || slices.length < 2}
              className="mt-4 w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-500 to-teal-500 hover:from-sky-400 hover:to-teal-400 disabled:opacity-45 text-slate-950 font-black text-sm shadow-[0_10px_28px_rgba(14,165,233,0.28)] hover:-translate-y-0.5 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <RotateCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
              <span>
                {slices.length < 2
                  ? 'Cần ít nhất 2 lựa chọn'
                  : isSpinning
                  ? 'Đang quay...'
                  : 'QUAY NGAY'}
              </span>
            </button>

            {/* Quick toggle: Quay 1 lần */}
            <div className="mt-2.5 w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-900/80 border border-slate-700/70">
              <label className="flex items-center gap-2 cursor-pointer flex-1">
                <input
                  type="checkbox"
                  checked={removeAfterWin}
                  onChange={(e) => handleToggleRemoveAfterWin(e.target.checked)}
                  className="accent-sky-400 w-4 h-4 cursor-pointer shrink-0"
                />
                <span className="text-xs font-semibold text-slate-200">Quay 1 lần</span>
              </label>

              {backupItems && backupItems.length > items.length && (
                <button
                  onClick={handleRestoreBackup}
                  disabled={isSpinning}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-bold text-sky-300 shrink-0 cursor-pointer transition"
                >
                  Khôi phục ({backupItems.length})
                </button>
              )}
            </div>
          </div>

          {/* Options Editor */}
          <div className="rounded-2xl bg-[#1E293B]/90 border border-slate-700/80 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ListChecks className="w-4 h-4 text-sky-400" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Lựa chọn ({items.length})
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                {contacts.length > 0 && (
                  <button
                    onClick={handleImportContacts}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-[10px] font-bold text-cyan-300 cursor-pointer transition"
                  >
                    <Users className="w-3 h-3" />
                    <span>Nhóm quen</span>
                  </button>
                )}
                {presets.length > 1 && (
                  <button
                    onClick={() => handleDeletePreset(activePreset.id)}
                    className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Add Option Input */}
            <div className="flex gap-2">
              <input
                type="text"
                value={newItemText}
                onChange={(e) => setNewItemText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddItem()}
                placeholder="Thêm lựa chọn..."
                className="flex-1 bg-slate-900/80 border border-slate-700 focus:border-sky-400 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none"
              />
              <button
                onClick={() => handleAddItem()}
                className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center gap-1 transition cursor-pointer shrink-0"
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
                      >
                        -
                      </button>
                      <span className="text-[10px] font-bold text-amber-300 w-5 text-center">
                        x{it.weight || 1}
                      </span>
                      <button
                        onClick={() => handleChangeWeight(it.id, 1)}
                        className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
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
                  <History className="w-3.5 h-3.5 text-sky-400" />
                  Lịch sử
                </span>
                <button
                  onClick={() => setHistory([])}
                  className="text-[10px] text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  Xóa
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
        /* Quick Coin (5000 VND 3D Toss) & 3D Dice Mode */
        <div className="px-4 pt-4 space-y-4">
          {/* Coin Flip */}
          <div className="rounded-3xl bg-[#1E293B]/90 border border-slate-700/80 p-5 text-center space-y-3 hover:border-amber-400/50 transition overflow-hidden">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-bold text-amber-300">
                <Coins className="w-4 h-4" />
                <span>Tung xu</span>
              </div>
              <div className="text-[11px] text-slate-400 font-semibold">
                Ngửa: <span className="text-amber-300">{coinStats.heads}</span> • Sấp:{' '}
                <span className="text-sky-300">{coinStats.tails}</span>
              </div>
            </div>

            {/* 3D Coin Stage */}
            <div
              className="relative h-56 flex flex-col items-center justify-end pb-4"
              style={{ perspective: '900px' }}
            >
              <div
                key={`coin-${coinFlipCount}`}
                onClick={handleFlipCoin}
                className={`relative w-32 h-32 cursor-pointer ${
                  coinFlipping
                    ? coinResult === 'heads'
                      ? 'coin-toss-heads'
                      : 'coin-toss-tails'
                    : ''
                }`}
                style={{
                  transformStyle: 'preserve-3d',
                  transform: !coinFlipping
                    ? coinResult === 'heads'
                      ? 'rotateX(0deg)'
                      : 'rotateX(180deg)'
                    : undefined,
                }}
              >
                <div
                  className="absolute inset-0 rounded-full shadow-[0_10px_28px_rgba(245,158,11,0.38)]"
                  style={{ backfaceVisibility: 'hidden' }}
                >
                  <img
                    src={coinQuocHuyImg}
                    alt="Ngửa"
                    className="w-full h-full object-contain rounded-full select-none"
                    draggable={false}
                  />
                </div>

                <div
                  className="absolute inset-0 rounded-full shadow-[0_10px_28px_rgba(245,158,11,0.38)]"
                  style={{
                    backfaceVisibility: 'hidden',
                    transform: 'rotateX(180deg)',
                  }}
                >
                  <img
                    src={coin5000dImg}
                    alt="Sấp"
                    className="w-full h-full object-contain rounded-full select-none"
                    draggable={false}
                  />
                </div>
              </div>

              <div
                key={`shadow-${coinFlipCount}`}
                className={`mt-2 w-24 h-3 rounded-full bg-black/60 blur-[4px] ${
                  coinFlipping ? 'coin-shadow-anim' : ''
                }`}
              />
            </div>

            <div className="text-sm font-extrabold">
              {coinFlipping ? (
                <span className="text-amber-300">Đang tung...</span>
              ) : (
                <span className="text-amber-300">
                  {coinResult === 'heads' ? 'Ngửa' : 'Sấp'}
                </span>
              )}
            </div>

            <button
              onClick={handleFlipCoin}
              disabled={coinFlipping}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 disabled:opacity-60 text-slate-950 font-extrabold text-sm cursor-pointer transition shadow-[0_8px_24px_rgba(245,158,11,0.25)]"
            >
              {coinFlipping ? 'Đang tung...' : 'Tung đồng xu'}
            </button>
          </div>

          {/* 3D Dice Roll */}
          <div className="rounded-3xl bg-[#1E293B]/90 border border-slate-700/80 p-5 text-center space-y-4 hover:border-sky-400/50 transition overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-sky-300 flex items-center gap-2">
                <Dices className="w-4 h-4" />
                <span>Xúc xắc</span>
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    onClick={() => {
                      if (diceRolling) return;
                      setDiceCount(n);
                      setDiceValues(Array.from({ length: n }, () => 6));
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                      diceCount === n
                        ? 'bg-sky-500 border-sky-400 text-slate-950'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {n} viên
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-center gap-4 pt-4 pb-1">
              {diceValues.map((val, i) => (
                <Dice3DCube
                  key={i}
                  value={val}
                  rolling={diceRolling}
                  rollKey={diceRollKey}
                  index={i}
                />
              ))}
            </div>

            <div className="text-sm font-extrabold">
              {diceRolling ? (
                <span className="text-sky-300">Đang đổ...</span>
              ) : (
                <span className="text-sky-300">
                  {diceValues.length > 1
                    ? `Tổng: ${diceValues.reduce((a, b) => a + b, 0)}`
                    : `${diceValues[0]} điểm`}
                </span>
              )}
            </div>

            <button
              onClick={handleRollDice}
              disabled={diceRolling}
              className="w-full py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-extrabold text-sm cursor-pointer transition shadow-[0_8px_24px_rgba(14,165,233,0.25)]"
            >
              {diceRolling ? 'Đang đổ...' : 'Đổ xúc xắc'}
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
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Kết quả</p>
              <h3 className="text-2xl font-black text-white break-words">{winner.label}</h3>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={handleSpinAgainFromModal}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Quay tiếp</span>
              </button>
              <button
                onClick={handleAcceptWinner}
                className="flex-1 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Chốt</span>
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
                placeholder="Tên vòng quay..."
                className="flex-1 bg-slate-900 border border-slate-700 focus:border-sky-400 rounded-xl px-3 py-2 text-sm text-white outline-none"
              />
            </div>

            <button
              onClick={handleCreatePreset}
              disabled={!newPresetName.trim()}
              className="w-full py-3 rounded-xl bg-sky-500 disabled:opacity-40 text-slate-950 font-extrabold text-sm cursor-pointer"
            >
              Tạo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
