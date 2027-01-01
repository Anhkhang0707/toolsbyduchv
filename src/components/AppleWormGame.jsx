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
import { APPLE_WORM_LEVELS } from '../data/appleWormLevels';

const PROGRESS_KEY = 'duchv_appleworm_progress_v3';
const SAVE_KEY = 'duchv_appleworm_save_v3';

const keyOf = (r, c) => `${r},${c}`;

function loadSavedWorm() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (typeof p?.levelIdx !== 'number' || !Array.isArray(p?.snake) || !Array.isArray(p?.apples)) {
      return null;
    }
    if (p.levelIdx < 0 || p.levelIdx >= APPLE_WORM_LEVELS.length) return null;
    return p;
  } catch {
    return null;
  }
}

export default function AppleWormGame() {
  const saved = useMemo(() => loadSavedWorm(), []);
  const [levelIdx, setLevelIdx] = useState(() => saved?.levelIdx ?? 0);
  const level = APPLE_WORM_LEVELS[levelIdx] || APPLE_WORM_LEVELS[0];

  const [snake, setSnake] = useState(() => saved?.snake || level.snake.map((p) => [...p]));
  const [apples, setApples] = useState(() => new Set(saved?.apples || level.apples));
  const [rocks, setRocks] = useState(() => new Set(saved?.rocks || level.rocks || []));
  const [facing, setFacing] = useState(() => saved?.facing || 'right');
  const [moves, setMoves] = useState(() => saved?.moves ?? 0);
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState(() => saved?.status || 'playing');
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

  const wallSet = useMemo(() => new Set(level.walls), [level]);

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
          snake,
          apples: Array.from(apples),
          rocks: Array.from(rocks),
          facing,
          moves,
          status,
        })
      );
    } catch {
      // ignore
    }
  }, [levelIdx, snake, apples, rocks, facing, moves, status]);

  const loadLevel = useCallback((idx) => {
    const safe = Math.max(0, Math.min(APPLE_WORM_LEVELS.length - 1, idx));
    const lv = APPLE_WORM_LEVELS[safe];
    setLevelIdx(safe);
    setSnake(lv.snake.map((p) => [...p]));
    setApples(new Set(lv.apples));
    setRocks(new Set(lv.rocks || []));
    setFacing('right');
    setMoves(0);
    setHistory([]);
    setStatus('playing');
    setShowLevelPicker(false);
  }, []);

  const moveWorm = useCallback(
    (dr, dc, dirName) => {
      if (status !== 'playing') return;
      if (dirName) setFacing(dirName);

      const [hr, hc] = snake[0];
      const nr = hr + dr;
      const nc = hc + dc;
      if (nr < 0 || nr >= level.rows || nc < 0 || nc >= level.cols) return;

      const nKey = keyOf(nr, nc);
      if (wallSet.has(nKey)) return;

      const nextRocks = new Set(rocks);
      if (nextRocks.has(nKey)) {
        const rr = nr + dr;
        const rc = nc + dc;
        const rKey = keyOf(rr, rc);
        if (
          rr < 0 ||
          rr >= level.rows ||
          rc < 0 ||
          rc >= level.cols ||
          wallSet.has(rKey) ||
          nextRocks.has(rKey) ||
          apples.has(rKey) ||
          snake.some(([sr, sc]) => sr === rr && sc === rc)
        ) {
          return;
        }
        nextRocks.delete(nKey);
        nextRocks.add(rKey);
      }

      const ateApple = apples.has(nKey);
      const bodyCheck = ateApple ? snake : snake.slice(0, -1);
      if (bodyCheck.some(([sr, sc]) => sr === nr && sc === nc)) return;

      setHistory((prev) => [
        ...prev.slice(-100),
        {
          snake: snake.map((p) => [...p]),
          apples: Array.from(apples),
          rocks: Array.from(rocks),
          facing,
          moves,
        },
      ]);

      let nextSnake = [[nr, nc], ...(ateApple ? snake : snake.slice(0, -1))];
      const nextApples = new Set(apples);
      if (ateApple) nextApples.delete(nKey);

      const nextMoves = moves + 1;

      const settledRocks = new Set();
      const rockCoords = Array.from(nextRocks).map((k) => k.split(',').map(Number));
      rockCoords.sort((a, b) => b[0] - a[0]);
      for (let [rr, rc] of rockCoords) {
        while (rr + 1 < level.rows) {
          const bk = keyOf(rr + 1, rc);
          if (
            wallSet.has(bk) ||
            settledRocks.has(bk) ||
            nextApples.has(bk) ||
            nextSnake.some(([sr, sc]) => sr === rr + 1 && sc === rc)
          ) {
            break;
          }
          rr++;
        }
        if (rr < level.rows) settledRocks.add(keyOf(rr, rc));
      }

      if (nextApples.size === 0 && nr === level.exit[0] && nc === level.exit[1]) {
        setSnake(nextSnake);
        setApples(nextApples);
        setRocks(settledRocks);
        setMoves(nextMoves);
        setStatus('won');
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
        return;
      }

      let fellOut = false;
      let reachedExit = false;
      for (let guard = 0; guard < level.rows + 2; guard++) {
        const hasSupport = nextSnake.some(([sr, sc]) => {
          const belowKey = keyOf(sr + 1, sc);
          return wallSet.has(belowKey) || nextApples.has(belowKey) || settledRocks.has(belowKey);
        });
        if (hasSupport) break;

        nextSnake = nextSnake.map(([sr, sc]) => [sr + 1, sc]);
        if (
          nextApples.size === 0 &&
          nextSnake[0][0] === level.exit[0] &&
          nextSnake[0][1] === level.exit[1]
        ) {
          reachedExit = true;
          break;
        }
        if (nextSnake.some(([sr]) => sr >= level.rows)) {
          fellOut = true;
          break;
        }
      }

      setSnake(nextSnake);
      setApples(nextApples);
      setRocks(settledRocks);
      setMoves(nextMoves);

      if (reachedExit) {
        setStatus('won');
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
      } else if (fellOut) {
        setStatus('fell');
      }
    },
    [status, snake, level, wallSet, apples, rocks, facing, moves, levelIdx]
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
        moveWorm(act[0], act[1], act[2]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moveWorm]);

  const handleUndo = () => {
    if (history.length === 0 || status === 'won') return;
    const last = history[history.length - 1];
    setSnake(last.snake);
    setApples(new Set(last.apples));
    setRocks(new Set(last.rocks || []));
    setFacing(last.facing);
    setMoves(last.moves);
    setHistory((prev) => prev.slice(0, -1));
    setStatus('playing');
  };

  const titleChars = 'Sâu Ăn Táo'.split('').map((ch, i) => ({
    char: ch === ' ' ? '\u00A0' : ch,
    highlight: i >= 4,
  }));

  // Smooth continuous SVG path for the green Poki/Gibton worm (tail -> head)
  const wormPathD = useMemo(() => {
    if (snake.length === 0) return '';
    const pts = [...snake].reverse().map(([r, c]) => `${c + 0.5} ${r + 0.5}`);
    if (pts.length === 1) return `M ${pts[0]} L ${pts[0]}`;
    return `M ${pts[0]} ` + pts.slice(1).map((p) => `L ${p}`).join(' ');
  }, [snake]);

  const head = snake[0] || [0, 0];
  const hx = head[1] + 0.5;
  const hy = head[0] + 0.5;

  const eyeShift =
    facing === 'right'
      ? { x: 0.12, y: -0.1 }
      : facing === 'left'
      ? { x: -0.12, y: -0.1 }
      : facing === 'up'
      ? { x: 0, y: -0.16 }
      : { x: 0, y: 0.08 };

  const pupilShift =
    facing === 'right'
      ? { x: 0.04, y: 0 }
      : facing === 'left'
      ? { x: -0.04, y: 0 }
      : facing === 'up'
      ? { x: 0, y: -0.04 }
      : { x: 0, y: 0.04 };

  return (
    <div className="flex flex-col min-h-full pb-6 px-3.5 pt-3 text-slate-100">
      <style>{`
        @keyframes duchvLetterDrop {
          0% { opacity: 0; transform: translateY(-14px) rotateX(-80deg) scale(0.9); }
          65% { opacity: 1; transform: translateY(2px) rotateX(10deg) scale(1.03); }
          100% { opacity: 1; transform: translateY(0) rotateX(0deg) scale(1); }
        }
        .worm-letter-drop {
          display: inline-block;
          animation: duchvLetterDrop 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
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
              style={{ animationDelay: `${idx * 28}ms` }}
              className={`worm-letter-drop ${
                item.highlight ? 'text-lime-400' : 'text-white'
              }`}
            >
              {item.char}
            </span>
          ))}
        </h1>

        <div className="flex items-center gap-1.5 text-xs font-bold">
          <span className="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200">
            {level.name}/{APPLE_WORM_LEVELS.length} • {level.diff}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200">
            🍎 {apples.size}
          </span>
        </div>
      </header>

      {/* Responsive Desktop 2-col / Mobile 1-col */}
      <div className="pt-3 md:grid md:grid-cols-[minmax(0,620px)_240px] md:items-start md:justify-center md:gap-6">
        {/* Poki / Gibton Sunburst Sky + Green Bricks + Green Worm Stage */}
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
              moveWorm(0, dx > 0 ? 1 : -1, dx > 0 ? 'right' : 'left');
            } else {
              moveWorm(dy > 0 ? 1 : -1, 0, dy > 0 ? 'down' : 'up');
            }
          }}
          className="relative rounded-3xl overflow-hidden border-2 border-sky-300/70 shadow-[0_18px_40px_rgba(0,0,0,0.6)] touch-none select-none"
          style={{
            backgroundColor: '#72b8ee',
            backgroundImage:
              'repeating-conic-gradient(from 0deg at 50% 45%, rgba(255,255,255,0.12) 0deg 12deg, transparent 12deg 24deg), linear-gradient(180deg, #5daee9 0%, #8cd0f8 65%, #bae4fc 100%)',
          }}
        >
          {/* Poki Style Bottom-Left Level Number Pill */}
          <div className="absolute bottom-2 left-2.5 z-20 px-2.5 py-0.5 rounded-lg bg-[#2563eb]/85 border border-white/60 text-white font-black text-xs shadow pointer-events-none">
            {String(levelIdx + 1).padStart(2, '0')}
          </div>

          {/* Interactive SVG Game World */}
          <svg
            viewBox={`0 0 ${level.cols} ${level.rows}`}
            className="relative z-10 w-full h-auto block"
          >
            <defs>
              {/* Green Brick Gradient (Poki Gibton style) */}
              <linearGradient id="greenBrickGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#22c55e" />
                <stop offset="55%" stopColor="#16a34a" />
                <stop offset="100%" stopColor="#15803d" />
              </linearGradient>
              <linearGradient id="rockBlockGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#94a3b8" />
                <stop offset="55%" stopColor="#475569" />
                <stop offset="100%" stopColor="#1e293b" />
              </linearGradient>
              <linearGradient id="pokiWormGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#86efac" />
                <stop offset="45%" stopColor="#4ade80" />
                <stop offset="100%" stopColor="#16a34a" />
              </linearGradient>
              <radialGradient id="classicAppleGrad" cx="35%" cy="30%" r="65%">
                <stop offset="0%" stopColor="#ff8a8a" />
                <stop offset="45%" stopColor="#ef233c" />
                <stop offset="100%" stopColor="#991b1b" />
              </radialGradient>
            </defs>

            {/* Green Bricks Terrain */}
            {level.walls.map((wk) => {
              const [r, c] = wk.split(',').map(Number);
              return (
                <g
                  key={wk}
                  onClick={() => {
                    const dr = r - snake[0][0];
                    const dc = c - snake[0][1];
                    if (Math.abs(dr) + Math.abs(dc) === 1) {
                      moveWorm(dr, dc, dr === -1 ? 'up' : dr === 1 ? 'down' : dc === -1 ? 'left' : 'right');
                    }
                  }}
                >
                  <rect
                    x={c}
                    y={r}
                    width={1}
                    height={1}
                    fill="url(#greenBrickGrad)"
                    stroke="#14532d"
                    strokeWidth="0.045"
                  />
                  {/* Top bevel highlight */}
                  <line x1={c + 0.05} y1={r + 0.06} x2={c + 0.95} y2={r + 0.06} stroke="#86efac" strokeWidth="0.05" opacity="0.6" />
                  {/* Staggered brick mortar lines */}
                  <line x1={c + 0.03} y1={r + 0.5} x2={c + 0.97} y2={r + 0.5} stroke="#14532d" strokeWidth="0.04" opacity="0.65" />
                  <line x1={c + 0.5} y1={r + 0.03} x2={c + 0.5} y2={r + 0.5} stroke="#14532d" strokeWidth="0.04" opacity="0.65" />
                  <line x1={c + 0.25} y1={r + 0.5} x2={c + 0.25} y2={r + 0.97} stroke="#14532d" strokeWidth="0.04" opacity="0.65" />
                  <line x1={c + 0.75} y1={r + 0.5} x2={c + 0.75} y2={r + 0.97} stroke="#14532d" strokeWidth="0.04" opacity="0.65" />
                </g>
              );
            })}

            {/* Pushable Stone Blocks */}
            {Array.from(rocks).map((rk) => {
              const [r, c] = rk.split(',').map(Number);
              return (
                <g key={`rock-${rk}`}>
                  <rect
                    x={c + 0.04}
                    y={r + 0.04}
                    width={0.92}
                    height={0.92}
                    rx={0.12}
                    fill="url(#rockBlockGrad)"
                    stroke="#0f172a"
                    strokeWidth="0.05"
                  />
                  <rect
                    x={c + 0.16}
                    y={r + 0.16}
                    width={0.68}
                    height={0.68}
                    rx={0.06}
                    fill="none"
                    stroke="#e2e8f0"
                    strokeWidth="0.035"
                    opacity="0.5"
                  />
                </g>
              );
            })}

            {/* Black Portal / Exit Vortex */}
            {(() => {
              const er = level.exit[0];
              const ec = level.exit[1];
              const open = apples.size === 0;
              return (
                <g transform={`translate(${ec + 0.5}, ${er + 0.5})`}>
                  <circle r="0.43" fill="#020617" stroke={open ? '#fde047' : '#334155'} strokeWidth={open ? '0.065' : '0.045'} />
                  <circle r="0.31" fill="none" stroke={open ? '#facc15' : '#475569'} strokeWidth="0.04" strokeDasharray="0.16 0.08" />
                  <circle r="0.19" fill="none" stroke={open ? '#fef08a' : '#64748b'} strokeWidth="0.035" strokeDasharray="0.12 0.06" />
                  <circle r="0.09" fill={open ? '#fef9c3' : '#0f172a'} />
                </g>
              );
            })()}

            {/* Red Apples */}
            {Array.from(apples).map((ak) => {
              const [r, c] = ak.split(',').map(Number);
              return (
                <g
                  key={`apple-${ak}`}
                  transform={`translate(${c + 0.5}, ${r + 0.55})`}
                  className="cursor-pointer"
                  onClick={() => {
                    const dr = r - snake[0][0];
                    const dc = c - snake[0][1];
                    if (Math.abs(dr) + Math.abs(dc) === 1) {
                      moveWorm(dr, dc, dr === -1 ? 'up' : dr === 1 ? 'down' : dc === -1 ? 'left' : 'right');
                    }
                  }}
                >
                  <path d="M 0 -0.25 Q 0.03 -0.4 0.1 -0.43" stroke="#78350f" strokeWidth="0.07" fill="none" strokeLinecap="round" />
                  <ellipse cx="0.14" cy="-0.36" rx="0.14" ry="0.07" transform="rotate(-24 0.14 -0.36)" fill="#4ade80" stroke="#15803d" strokeWidth="0.03" />
                  <circle r="0.34" fill="url(#classicAppleGrad)" stroke="#7f1d1d" strokeWidth="0.045" />
                  <ellipse cx="-0.11" cy="-0.12" rx="0.09" ry="0.055" transform="rotate(-30 -0.11 -0.12)" fill="#ffffff" opacity="0.85" />
                </g>
              );
            })}

            {/* Bright Green Poki/Gibton Worm */}
            {snake.length > 0 && (
              <g>
                {/* 1. Dark Green Outline */}
                <path
                  d={wormPathD}
                  fill="none"
                  stroke="#14532d"
                  strokeWidth="0.84"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* 2. Deep Green Shadow */}
                <path
                  d={wormPathD}
                  fill="none"
                  stroke="#15803d"
                  strokeWidth="0.74"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* 3. Bright Lime-Green Body */}
                <path
                  d={wormPathD}
                  transform="translate(0, -0.03)"
                  fill="none"
                  stroke="url(#pokiWormGrad)"
                  strokeWidth="0.66"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* 4. Subtle segment rings along body */}
                {snake.slice(1).map(([sr, sc], idx) => (
                  <circle
                    key={`seg-${idx}`}
                    cx={sc + 0.5}
                    cy={sr + 0.5}
                    r="0.28"
                    fill="none"
                    stroke="#16a34a"
                    strokeWidth="0.035"
                    opacity="0.38"
                  />
                ))}

                {/* Cute Head with Big Cartoon Eyes & Smile */}
                <g transform={`translate(${hx}, ${hy})`}>
                  {/* Head slight bulge */}
                  <circle r="0.41" fill="url(#pokiWormGrad)" stroke="#14532d" strokeWidth="0.05" />

                  {/* Two Big White Cartoon Eyes */}
                  <g transform={`translate(${eyeShift.x}, ${eyeShift.y})`}>
                    <ellipse cx="-0.12" cy="0" rx="0.115" ry="0.135" fill="#ffffff" stroke="#14532d" strokeWidth="0.035" />
                    <ellipse cx="0.12" cy="0" rx="0.115" ry="0.135" fill="#ffffff" stroke="#14532d" strokeWidth="0.035" />
                    <circle cx={-0.12 + pupilShift.x} cy={pupilShift.y} r="0.055" fill="#0f172a" />
                    <circle cx={0.12 + pupilShift.x} cy={pupilShift.y} r="0.055" fill="#0f172a" />
                    <circle cx={-0.135 + pupilShift.x} cy={pupilShift.y - 0.025} r="0.02" fill="#ffffff" />
                    <circle cx={0.105 + pupilShift.x} cy={pupilShift.y - 0.025} r="0.02" fill="#ffffff" />
                  </g>

                  {/* Cute Smile */}
                  <path
                    d="M -0.11 0.14 Q 0 0.24 0.11 0.14"
                    fill="none"
                    stroke="#14532d"
                    strokeWidth="0.04"
                    strokeLinecap="round"
                  />
                </g>
              </g>
            )}
          </svg>

          {status === 'fell' && (
            <div className="absolute inset-0 z-30 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4">
              <h3 className="text-xl font-black text-rose-300">Sâu rơi xuống vực!</h3>
              <div className="flex gap-2">
                <button
                  onClick={handleUndo}
                  disabled={history.length === 0}
                  className="px-4 py-2 rounded-xl bg-slate-800 border border-slate-600 text-xs font-bold text-white cursor-pointer"
                >
                  Lùi 1 bước
                </button>
                <button
                  onClick={() => loadLevel(levelIdx)}
                  className="px-4 py-2 rounded-xl bg-lime-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  Chơi lại
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="pt-3 md:pt-0 space-y-3">
          <button
            onClick={() => setShowLevelPicker(true)}
            className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <List className="w-3.5 h-3.5 text-lime-300" />
            <span>
              Chọn màn ({Object.keys(completedMap).length}/{APPLE_WORM_LEVELS.length})
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleUndo}
              disabled={history.length === 0 || status === 'won'}
              className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Lùi</span>
            </button>
            <button
              onClick={() => loadLevel(levelIdx)}
              className="py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Làm lại</span>
            </button>
          </div>

          <div className="pt-1 flex flex-col items-center gap-1.5">
            <button
              onClick={() => moveWorm(-1, 0, 'up')}
              className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center cursor-pointer active:scale-95"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
            <div className="flex gap-1.5">
              <button
                onClick={() => moveWorm(0, -1, 'left')}
                className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center cursor-pointer active:scale-95"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <button
                onClick={() => moveWorm(1, 0, 'down')}
                className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center cursor-pointer active:scale-95"
              >
                <ArrowDown className="w-5 h-5" />
              </button>
              <button
                onClick={() => moveWorm(0, 1, 'right')}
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

      {status === 'won' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[330px] rounded-3xl bg-[#1E293B] border border-lime-400/50 p-6 text-center space-y-4 shadow-2xl">
            <Trophy className="w-12 h-12 text-amber-400 mx-auto" />
            <h3 className="text-xl font-black text-lime-300">Qua {level.name}!</h3>
            <div className="flex gap-2">
              <button
                onClick={() => loadLevel(levelIdx)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs cursor-pointer"
              >
                Chơi lại
              </button>
              {levelIdx + 1 < APPLE_WORM_LEVELS.length && (
                <button
                  onClick={() => loadLevel(levelIdx + 1)}
                  className="flex-1 py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                >
                  Màn tiếp
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showLevelPicker && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[440px] rounded-3xl bg-[#1E293B] border border-slate-700 p-5 space-y-4 shadow-2xl max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-white">
                Chọn màn Sâu Ăn Táo ({APPLE_WORM_LEVELS.length} màn)
              </h3>
              <button
                onClick={() => setShowLevelPicker(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 overflow-y-auto pr-1">
              {APPLE_WORM_LEVELS.map((lv, idx) => {
                const best = completedMap[idx];
                return (
                  <button
                    key={idx}
                    onClick={() => loadLevel(idx)}
                    className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                      idx === levelIdx
                        ? 'bg-lime-400/20 border-lime-400 text-white'
                        : best
                        ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-200'
                        : 'bg-slate-900/80 border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold">{lv.name}</span>
                      {best && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{lv.diff}</div>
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
