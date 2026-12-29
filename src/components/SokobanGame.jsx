import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RotateCcw,
  Undo2,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Trophy,
  List,
  Check,
  X,
} from 'lucide-react';
import { SOKOBAN_LEVELS } from '../data/sokobanLevels';

const PROGRESS_KEY = 'duchv_sokoban_progress_v1';
const SAVE_KEY = 'duchv_sokoban_save_v1';

function parseLevel(levelObj) {
  const rows = levelObj.map.length;
  const cols = Math.max(...levelObj.map.map((r) => r.length));
  const walls = new Set();
  const targets = new Set();
  const boxes = new Set();
  let player = [1, 1];

  for (let r = 0; r < rows; r++) {
    const line = levelObj.map[r].padEnd(cols, ' ');
    for (let c = 0; c < cols; c++) {
      const ch = line[c];
      const key = `${r},${c}`;
      if (ch === '#') walls.add(key);
      else if (ch === '.') targets.add(key);
      else if (ch === '$') boxes.add(key);
      else if (ch === '*') {
        targets.add(key);
        boxes.add(key);
      } else if (ch === '@') player = [r, c];
      else if (ch === '+') {
        targets.add(key);
        player = [r, c];
      }
    }
  }
  return { rows, cols, walls, targets, boxes, player };
}

function loadSavedSokoban() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (typeof p?.levelIdx !== 'number' || !Array.isArray(p?.boxes) || !Array.isArray(p?.player)) {
      return null;
    }
    if (p.levelIdx < 0 || p.levelIdx >= SOKOBAN_LEVELS.length) return null;
    return p;
  } catch {
    return null;
  }
}

export default function SokobanGame() {
  const saved = useMemo(() => loadSavedSokoban(), []);
  const [levelIdx, setLevelIdx] = useState(() => saved?.levelIdx ?? 0);
  const [state, setState] = useState(() => {
    const base = parseLevel(SOKOBAN_LEVELS[saved?.levelIdx ?? 0]);
    if (saved) {
      return {
        ...base,
        player: saved.player,
        boxes: new Set(saved.boxes),
      };
    }
    return base;
  });
  const [facing, setFacing] = useState(() => saved?.facing || 'down');
  const [history, setHistory] = useState([]);
  const [moves, setMoves] = useState(() => saved?.moves ?? 0);
  const [won, setWon] = useState(() => !!saved?.won);
  const [stepCount, setStepCount] = useState(0);
  const [footsteps, setFootsteps] = useState([]);
  const [pushedBoxKey, setPushedBoxKey] = useState(null);
  const [justMatchedKey, setJustMatchedKey] = useState(null);
  const [showLevelPicker, setShowLevelPicker] = useState(false);
  const [completedMap, setCompletedMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {};
    } catch {
      return {};
    }
  });
  const [flipKey, setFlipKey] = useState(0);
  const touchStartRef = useRef(null);

  useEffect(() => {
    const t = setInterval(() => setFlipKey((k) => k + 1), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          levelIdx,
          player: state.player,
          boxes: Array.from(state.boxes),
          moves,
          facing,
          won,
        })
      );
    } catch {
      // ignore
    }
  }, [levelIdx, state.player, state.boxes, moves, facing, won]);

  const loadLevel = useCallback((idx) => {
    const safeIdx = Math.max(0, Math.min(SOKOBAN_LEVELS.length - 1, idx));
    setLevelIdx(safeIdx);
    setState(parseLevel(SOKOBAN_LEVELS[safeIdx]));
    setFacing('down');
    setHistory([]);
    setMoves(0);
    setWon(false);
    setFootsteps([]);
    setPushedBoxKey(null);
    setJustMatchedKey(null);
    setShowLevelPicker(false);
  }, []);

  const movePlayer = useCallback(
    (dr, dc, dirName) => {
      if (won) return;
      if (dirName) setFacing(dirName);

      const [pr, pc] = state.player;
      const nr = pr + dr;
      const nc = pc + dc;
      const nKey = `${nr},${nc}`;

      if (state.walls.has(nKey)) return;

      const nextBoxes = new Set(state.boxes);
      let pushedKey = null;
      if (nextBoxes.has(nKey)) {
        const br = nr + dr;
        const bc = nc + dc;
        const bKey = `${br},${bc}`;
        if (state.walls.has(bKey) || nextBoxes.has(bKey)) return;
        nextBoxes.delete(nKey);
        nextBoxes.add(bKey);
        pushedKey = bKey;
      }

      // Footstep trail at previous tile
      const stepId = Date.now() + Math.random();
      const stepDir = dirName || facing;
      setFootsteps((prev) => [...prev.slice(-5), { id: stepId, key: `${pr},${pc}`, dir: stepDir }]);
      setTimeout(() => {
        setFootsteps((prev) => prev.filter((f) => f.id !== stepId));
      }, 520);

      if (pushedKey) {
        setPushedBoxKey(pushedKey);
        setTimeout(() => setPushedBoxKey(null), 260);
        if (state.targets.has(pushedKey)) {
          setJustMatchedKey(pushedKey);
          setTimeout(() => setJustMatchedKey(null), 550);
        }
      }

      setHistory((prev) => [
        ...prev.slice(-100),
        { player: [...state.player], boxes: Array.from(state.boxes), facing },
      ]);
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      setStepCount((s) => s + 1);
      setState((prev) => ({
        ...prev,
        player: [nr, nc],
        boxes: nextBoxes,
      }));

      let allMatched = true;
      for (const tKey of state.targets) {
        if (!nextBoxes.has(tKey)) {
          allMatched = false;
          break;
        }
      }
      if (allMatched) {
        setWon(true);
        setCompletedMap((prev) => {
          const prevBest = prev[levelIdx];
          const updated = {
            ...prev,
            [levelIdx]: !prevBest || nextMoves < prevBest ? nextMoves : prevBest,
          };
          try {
            localStorage.setItem(PROGRESS_KEY, JSON.stringify(updated));
          } catch {
            // ignore
          }
          return updated;
        });
      }
    },
    [state, won, facing, moves, levelIdx]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      const map = {
        ArrowUp: [-1, 0, 'up'],
        ArrowDown: [1, 0, 'down'],
        ArrowLeft: [0, -1, 'left'],
        ArrowRight: [0, 1, 'right'],
        w: [-1, 0, 'up'],
        s: [1, 0, 'down'],
        a: [0, -1, 'left'],
        d: [0, 1, 'right'],
      };
      const act = map[e.key];
      if (act) {
        e.preventDefault();
        movePlayer(act[0], act[1], act[2]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [movePlayer]);

  const handleUndo = () => {
    if (history.length === 0 || won) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setState((prev) => ({
      ...prev,
      player: last.player,
      boxes: new Set(last.boxes),
    }));
    setFacing(last.facing);
    setMoves((m) => Math.max(0, m - 1));
  };

  const currentMeta = SOKOBAN_LEVELS[levelIdx];
  const diffBadgeColor =
    currentMeta.diff === 'Dễ'
      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
      : currentMeta.diff === 'Trung bình'
      ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
      : currentMeta.diff === 'Khó'
      ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
      : 'bg-rose-500/20 text-rose-300 border-rose-400/40';

  const titleChars = 'Sokoban'.split('').map((ch, i) => ({
    char: ch === ' ' ? '\u00A0' : ch,
    highlight: i >= 4,
  }));

  const isLeftFootForward = stepCount % 2 === 0;

  return (
    <div className="flex flex-col min-h-full pb-6 px-3.5 pt-3 text-slate-100">
      <style>{`
        @keyframes duchvLetterDrop {
          0% { opacity: 0; transform: translateY(-14px) rotateX(-80deg) scale(0.9); }
          65% { opacity: 1; transform: translateY(2px) rotateX(10deg) scale(1.03); }
          100% { opacity: 1; transform: translateY(0) rotateX(0deg) scale(1); }
        }
        .soko-letter-drop {
          display: inline-block;
          animation: duchvLetterDrop 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @keyframes footstepFade {
          0% { opacity: 0.78; transform: scale(1); }
          100% { opacity: 0; transform: scale(0.7); }
        }
        .soko-footstep { animation: footstepFade 0.52s ease-out forwards; }
        @keyframes cratePushPop {
          0% { transform: scale(0.86); }
          55% { transform: scale(1.1); }
          100% { transform: scale(1); }
        }
        .soko-crate-push { animation: cratePushPop 0.24s cubic-bezier(0.22, 1, 0.36, 1); }
        @keyframes crateMatchGlow {
          0% { transform: scale(0.9); filter: drop-shadow(0 0 0 rgba(52,211,153,0)); }
          50% { transform: scale(1.16); filter: drop-shadow(0 0 18px rgba(52,211,153,0.95)); }
          100% { transform: scale(1); filter: drop-shadow(0 0 8px rgba(52,211,153,0.65)); }
        }
        .soko-crate-match { animation: crateMatchGlow 0.5s ease-out; }
        @keyframes workerStepBob {
          0% { transform: scale(0.94); }
          50% { transform: scale(1.07); }
          100% { transform: scale(1); }
        }
        .soko-worker-bob { animation: workerStepBob 0.16s ease-out; }
      `}</style>

      {/* Header */}
      <header className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
        <h1
          onClick={() => setFlipKey((k) => k + 1)}
          className="text-xl font-black tracking-tight cursor-pointer select-none flex items-center"
          style={{ perspective: '420px' }}
        >
          {titleChars.map((item, idx) => (
            <span
              key={`${flipKey}-${idx}`}
              style={{ animationDelay: `${idx * 30}ms` }}
              className={`soko-letter-drop ${
                item.highlight ? 'text-amber-400' : 'text-white'
              }`}
            >
              {item.char}
            </span>
          ))}
        </h1>

        <div className="flex items-center gap-1.5">
          <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${diffBadgeColor}`}>
            {currentMeta.name}/{SOKOBAN_LEVELS.length} • {currentMeta.diff}
          </span>
          <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200">
            {moves} bước
          </span>
        </div>
      </header>

      {/* Responsive Desktop 2-col / Mobile 1-col */}
      <div className="pt-3 md:grid md:grid-cols-[minmax(0,520px)_250px] md:items-start md:justify-center md:gap-6">
        {/* Sokoban 3D Map */}
        <div
          onTouchStart={(e) => {
            const t = e.touches[0];
            touchStartRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchMove={(e) => {
            if (touchStartRef.current) e.preventDefault();
          }}
          onTouchEnd={(e) => {
            if (!touchStartRef.current) return;
            const t = e.changedTouches[0];
            const dx = t.clientX - touchStartRef.current.x;
            const dy = t.clientY - touchStartRef.current.y;
            touchStartRef.current = null;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
            if (Math.abs(dx) > Math.abs(dy)) {
              movePlayer(0, dx > 0 ? 1 : -1, dx > 0 ? 'right' : 'left');
            } else {
              movePlayer(dy > 0 ? 1 : -1, 0, dy > 0 ? 'down' : 'up');
            }
          }}
          className="rounded-3xl bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 border-2 border-slate-600/80 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.65),inset_0_2px_4px_rgba(255,255,255,0.08)] touch-none select-none flex items-center justify-center"
        >
          <div
            className="grid gap-[2px] w-full max-w-[480px] p-1.5 rounded-2xl bg-[#0b1220] shadow-[inset_0_4px_12px_rgba(0,0,0,0.85)]"
            style={{ gridTemplateColumns: `repeat(${state.cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: state.rows }).map((_, r) =>
              Array.from({ length: state.cols }).map((__, c) => {
                const key = `${r},${c}`;
                const isWall = state.walls.has(key);
                const isTarget = state.targets.has(key);
                const isBox = state.boxes.has(key);
                const isPlayer = state.player[0] === r && state.player[1] === c;
                const boxMatched = isBox && isTarget;
                const isPushed = pushedBoxKey === key;
                const isJustMatched = justMatchedKey === key;
                const foot = footsteps.find((f) => f.key === key);

                const handleTapCell = () => {
                  const dr = r - state.player[0];
                  const dc = c - state.player[1];
                  if (Math.abs(dr) + Math.abs(dc) === 1) {
                    const dir =
                      dr === -1 ? 'up' : dr === 1 ? 'down' : dc === -1 ? 'left' : 'right';
                    movePlayer(dr, dc, dir);
                  }
                };

                const workerRot =
                  facing === 'up' ? 0 : facing === 'right' ? 90 : facing === 'down' ? 180 : 270;

                const footRot = foot
                  ? foot.dir === 'up'
                    ? 0
                    : foot.dir === 'right'
                    ? 90
                    : foot.dir === 'down'
                    ? 180
                    : 270
                  : 0;

                return (
                  <button
                    key={key}
                    onClick={handleTapCell}
                    style={
                      isWall
                        ? {
                            background: 'linear-gradient(145deg, #64748b 0%, #334155 60%, #1e293b 100%)',
                            boxShadow:
                              'inset 2px 2px 0 rgba(226,232,240,0.35), inset -2px -3px 0 rgba(2,6,23,0.85), 0 4px 6px rgba(0,0,0,0.6)',
                          }
                        : {
                            background: isTarget
                              ? 'radial-gradient(circle at 50% 50%, #0f292e 0%, #131f33 100%)'
                              : 'linear-gradient(145deg, #1b273d 0%, #131d2f 100%)',
                            boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.04)',
                          }
                    }
                    className="aspect-square rounded-[6px] relative flex items-center justify-center transition-all duration-150 cursor-pointer overflow-visible"
                  >
                    {/* Wall 3D Brick Detail */}
                    {isWall && (
                      <svg viewBox="0 0 32 32" className="w-full h-full opacity-55">
                        <line x1="0" y1="11" x2="32" y2="11" stroke="#0f172a" strokeWidth="1.5" />
                        <line x1="0" y1="22" x2="32" y2="22" stroke="#0f172a" strokeWidth="1.5" />
                        <line x1="16" y1="0" x2="16" y2="11" stroke="#0f172a" strokeWidth="1.5" />
                        <line x1="8" y1="11" x2="8" y2="22" stroke="#0f172a" strokeWidth="1.5" />
                        <line x1="24" y1="11" x2="24" y2="22" stroke="#0f172a" strokeWidth="1.5" />
                        <line x1="16" y1="22" x2="16" y2="32" stroke="#0f172a" strokeWidth="1.5" />
                      </svg>
                    )}

                    {/* Footstep Trail */}
                    {foot && !isBox && !isPlayer && (
                      <svg
                        viewBox="0 0 32 32"
                        className="absolute inset-0 w-full h-full pointer-events-none soko-footstep"
                        style={{ transform: `rotate(${footRot}deg)` }}
                      >
                        <ellipse cx="11" cy="14" rx="2.6" ry="4.4" fill="rgba(148,163,184,0.55)" />
                        <ellipse cx="21" cy="18" rx="2.6" ry="4.4" fill="rgba(148,163,184,0.55)" />
                      </svg>
                    )}

                    {/* 3D Glowing Target Pad */}
                    {isTarget && !isBox && (
                      <div className="w-[64%] h-[64%] rounded-full bg-emerald-500/20 border-2 border-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.8),inset_0_0_8px_rgba(52,211,153,0.6)] flex items-center justify-center animate-pulse">
                        <div className="w-2 h-2 rounded-full bg-emerald-300 shadow-[0_0_6px_#6ee7b7]" />
                      </div>
                    )}

                    {/* 3D Wooden Crate / Matched Emerald Crate */}
                    {isBox && (
                      <svg
                        viewBox="0 0 40 40"
                        className={`w-[92%] h-[92%] drop-shadow-[0_4px_5px_rgba(0,0,0,0.65)] transition-transform duration-150 ${
                          isJustMatched
                            ? 'soko-crate-match'
                            : isPushed
                            ? 'soko-crate-push'
                            : ''
                        }`}
                      >
                        <defs>
                          <linearGradient
                            id={`crateTop-${boxMatched ? 'ok' : 'wood'}`}
                            x1="0%"
                            y1="0%"
                            x2="100%"
                            y2="100%"
                          >
                            <stop offset="0%" stopColor={boxMatched ? '#6ee7b7' : '#fcd34d'} />
                            <stop offset="100%" stopColor={boxMatched ? '#10b981' : '#d97706'} />
                          </linearGradient>
                          <linearGradient
                            id={`crateFront-${boxMatched ? 'ok' : 'wood'}`}
                            x1="0%"
                            y1="0%"
                            x2="0%"
                            y2="100%"
                          >
                            <stop offset="0%" stopColor={boxMatched ? '#059669' : '#b45309'} />
                            <stop offset="100%" stopColor={boxMatched ? '#064e3b' : '#78350f'} />
                          </linearGradient>
                        </defs>
                        <polygon
                          points="5,10 11,4 35,4 29,10"
                          fill={`url(#crateTop-${boxMatched ? 'ok' : 'wood'})`}
                          stroke={boxMatched ? '#a7f3d0' : '#fde68a'}
                          strokeWidth="1"
                        />
                        <polygon
                          points="29,10 35,4 35,28 29,34"
                          fill={boxMatched ? '#047857' : '#92400e'}
                          stroke={boxMatched ? '#065f46' : '#451a03'}
                          strokeWidth="1"
                        />
                        <rect
                          x="5"
                          y="10"
                          width="24"
                          height="24"
                          rx="2"
                          fill={`url(#crateFront-${boxMatched ? 'ok' : 'wood'})`}
                          stroke={boxMatched ? '#34d399' : '#f59e0b'}
                          strokeWidth="1.4"
                        />
                        <rect
                          x="8.5"
                          y="13.5"
                          width="17"
                          height="17"
                          fill="none"
                          stroke={boxMatched ? '#a7f3d0' : '#fcd34d'}
                          strokeWidth="1.2"
                          opacity="0.7"
                        />
                        <line
                          x1="8.5"
                          y1="13.5"
                          x2="25.5"
                          y2="30.5"
                          stroke={boxMatched ? '#6ee7b7' : '#fbbf24'}
                          strokeWidth="2"
                          opacity="0.8"
                        />
                        <line
                          x1="25.5"
                          y1="13.5"
                          x2="8.5"
                          y2="30.5"
                          stroke={boxMatched ? '#6ee7b7' : '#fbbf24'}
                          strokeWidth="2"
                          opacity="0.8"
                        />
                        {boxMatched && (
                          <g>
                            <circle cx="17" cy="22" r="5.5" fill="#ecfdf5" opacity="0.95" />
                            <path
                              d="M14.2 22 L16.2 24.2 L20 19.8"
                              fill="none"
                              stroke="#059669"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </g>
                        )}
                      </svg>
                    )}

                    {/* 3D Worker Character with Alternating Step Animation */}
                    {isPlayer && (
                      <div
                        key={`w-${stepCount}`}
                        className="absolute inset-0 flex items-center justify-center z-20 transition-transform duration-150 soko-worker-bob"
                        style={{ transform: `rotate(${workerRot}deg)` }}
                      >
                        <svg
                          viewBox="0 0 40 40"
                          className="w-[90%] h-[90%] drop-shadow-[0_4px_5px_rgba(0,0,0,0.75)]"
                        >
                          <defs>
                            <radialGradient id="helmet3d" cx="38%" cy="32%" r="65%">
                              <stop offset="0%" stopColor="#fef08a" />
                              <stop offset="55%" stopColor="#facc15" />
                              <stop offset="100%" stopColor="#ca8a04" />
                            </radialGradient>
                            <linearGradient id="suit3d" x1="0%" y1="0%" x2="100%" y2="100%">
                              <stop offset="0%" stopColor="#38bdf8" />
                              <stop offset="100%" stopColor="#0369a1" />
                            </linearGradient>
                          </defs>
                          {/* Alternating Walking Boots */}
                          <ellipse
                            cx="13.5"
                            cy={isLeftFootForward ? 31 : 34.5}
                            rx="3.4"
                            ry="4.2"
                            fill="#1e293b"
                            stroke="#94a3b8"
                            strokeWidth="0.9"
                          />
                          <ellipse
                            cx="26.5"
                            cy={isLeftFootForward ? 34.5 : 31}
                            rx="3.4"
                            ry="4.2"
                            fill="#1e293b"
                            stroke="#94a3b8"
                            strokeWidth="0.9"
                          />
                          {/* Pushing Arms */}
                          <rect x="6" y="5" width="6" height="14" rx="3" fill="#0284c7" stroke="#bae6fd" strokeWidth="1" />
                          <rect x="28" y="5" width="6" height="14" rx="3" fill="#0284c7" stroke="#bae6fd" strokeWidth="1" />
                          <circle cx="9" cy="6" r="3" fill="#f8fafc" stroke="#64748b" strokeWidth="1" />
                          <circle cx="31" cy="6" r="3" fill="#f8fafc" stroke="#64748b" strokeWidth="1" />
                          {/* Shoulders / Body */}
                          <ellipse cx="20" cy="24" rx="12" ry="9" fill="url(#suit3d)" stroke="#7dd3fc" strokeWidth="1.2" />
                          {/* Hard Hat 3D */}
                          <circle cx="20" cy="19" r="9.2" fill="url(#helmet3d)" stroke="#fef9c3" strokeWidth="1.2" />
                          <path d="M12 13 Q20 8 28 13" fill="none" stroke="#ca8a04" strokeWidth="2.5" strokeLinecap="round" />
                          <rect x="17.5" y="10" width="5" height="3.2" rx="1.2" fill="#e0f2fe" stroke="#0284c7" strokeWidth="0.8" />
                          <ellipse cx="17" cy="17" rx="3" ry="1.8" transform="rotate(-20 17 17)" fill="#ffffff" opacity="0.7" />
                        </svg>
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Side / Bottom Controls */}
        <div className="pt-3 md:pt-0 space-y-3">
          <button
            onClick={() => setShowLevelPicker(true)}
            className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer transition hover:-translate-y-0.5"
          >
            <List className="w-3.5 h-3.5 text-amber-300" />
            <span>
              Chọn màn ({Object.keys(completedMap).length}/{SOKOBAN_LEVELS.length})
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleUndo}
              disabled={history.length === 0 || won}
              className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Lùi</span>
            </button>
            <button
              onClick={() => loadLevel(levelIdx)}
              className="py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Làm lại</span>
            </button>
          </div>

          {/* D-Pad */}
          <div className="pt-2 flex flex-col items-center gap-1.5">
            <button
              onClick={() => movePlayer(-1, 0, 'up')}
              className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center cursor-pointer active:scale-95"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
            <div className="flex gap-1.5">
              <button
                onClick={() => movePlayer(0, -1, 'left')}
                className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center cursor-pointer active:scale-95"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <button
                onClick={() => movePlayer(1, 0, 'down')}
                className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center cursor-pointer active:scale-95"
              >
                <ArrowDown className="w-5 h-5" />
              </button>
              <button
                onClick={() => movePlayer(0, 1, 'right')}
                className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center cursor-pointer active:scale-95"
              >
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="pt-6 pb-1 text-center">
        <p className="text-[11px] font-medium text-slate-500 tracking-wide">
          Designed &amp; Developed by <span className="text-slate-300 font-semibold">Duchv</span>
        </p>
      </footer>

      {/* Win Modal */}
      {won && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[330px] rounded-3xl bg-[#1E293B] border border-emerald-400/50 p-6 text-center space-y-4 shadow-2xl">
            <Trophy className="w-12 h-12 text-amber-400 mx-auto" />
            <div className="space-y-1">
              <h3 className="text-xl font-black text-emerald-300">Qua {currentMeta.name}!</h3>
              <p className="text-xs text-slate-300">
                Số bước: <strong className="text-white">{moves}</strong>
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => loadLevel(levelIdx)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs cursor-pointer"
              >
                Chơi lại
              </button>
              {levelIdx + 1 < SOKOBAN_LEVELS.length && (
                <button
                  onClick={() => loadLevel(levelIdx + 1)}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                >
                  Màn tiếp
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Level Picker Modal */}
      {showLevelPicker && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[440px] rounded-3xl bg-[#1E293B] border border-slate-700 p-5 space-y-4 shadow-2xl max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-white">
                Chọn màn Sokoban ({SOKOBAN_LEVELS.length} màn)
              </h3>
              <button
                onClick={() => setShowLevelPicker(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 overflow-y-auto pr-1">
              {SOKOBAN_LEVELS.map((lv, idx) => {
                const best = completedMap[idx];
                const isCurrent = idx === levelIdx;
                return (
                  <button
                    key={idx}
                    onClick={() => loadLevel(idx)}
                    className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                      isCurrent
                        ? 'bg-amber-400/20 border-amber-400 text-white'
                        : best
                        ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-200'
                        : 'bg-slate-900/80 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold">{lv.name}</span>
                      {best && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{lv.diff}</div>
                    {best && (
                      <div className="text-[9px] text-emerald-300 font-semibold mt-0.5">
                        {best} bước
                      </div>
                    )}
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
