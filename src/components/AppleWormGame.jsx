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

const PROGRESS_KEY = 'duchv_appleworm_progress_v1';
const SAVE_KEY = 'duchv_appleworm_save_v1';

// Legend: '#' ground/wall, ' ' air, 'A' apple, 'E' exit portal, 'H' worm head, 'B' worm body (ordered H -> B)
// Or define snake array explicitly so body order is unambiguous!
const APPLE_WORM_LEVELS = [
  {
    name: 'Màn 1',
    diff: 'Dễ',
    rows: 7,
    cols: 10,
    walls: [
      '6,0','6,1','6,2','6,3','6,4','6,5','6,6','6,7','6,8','6,9',
      '5,4','5,5',
    ],
    apples: ['5,3', '4,5'],
    snake: [[5, 2], [5, 1], [5, 0]],
    exit: [5, 8],
  },
  {
    name: 'Màn 2',
    diff: 'Dễ',
    rows: 7,
    cols: 10,
    walls: [
      '6,0','6,1','6,2','6,3','6,7','6,8','6,9',
      '5,3','4,3',
    ],
    apples: ['3,3', '5,7'],
    snake: [[5, 2], [5, 1], [5, 0]],
    exit: [5, 9],
  },
  {
    name: 'Màn 3',
    diff: 'Dễ',
    rows: 8,
    cols: 10,
    walls: [
      '7,0','7,1','7,2','7,3','7,4','7,5','7,6','7,7','7,8','7,9',
      '6,5','5,5','4,5',
      '4,7','4,8','4,9',
    ],
    apples: ['6,4', '3,5'],
    snake: [[6, 2], [6, 1], [6, 0]],
    exit: [3, 8],
  },
  {
    name: 'Màn 4',
    diff: 'Dễ',
    rows: 8,
    cols: 10,
    walls: [
      '7,0','7,1','7,2','7,7','7,8','7,9',
      '6,2','5,2',
    ],
    apples: ['4,2', '5,4', '6,7'],
    snake: [[6, 1], [5, 1], [4, 1]],
    exit: [6, 9],
  },
  {
    name: 'Màn 5',
    diff: 'Dễ',
    rows: 8,
    cols: 11,
    walls: [
      '7,0','7,1','7,2','7,3','7,8','7,9','7,10',
      '5,5','5,6',
    ],
    apples: ['6,3', '4,5', '4,6'],
    snake: [[6, 2], [6, 1], [6, 0]],
    exit: [6, 10],
  },
  {
    name: 'Màn 6',
    diff: 'Trung bình',
    rows: 8,
    cols: 11,
    walls: [
      '7,0','7,1','7,2','7,3','7,4','7,8','7,9','7,10',
      '6,4','5,4','4,4','3,4',
      '4,7','4,8','4,9',
    ],
    apples: ['2,4', '3,7', '6,8'],
    snake: [[6, 2], [6, 1], [6, 0]],
    exit: [6, 10],
  },
  {
    name: 'Màn 7',
    diff: 'Trung bình',
    rows: 9,
    cols: 11,
    walls: [
      '8,0','8,1','8,2','8,3','8,4','8,5','8,6','8,7','8,8','8,9','8,10',
      '6,3','6,4','6,5',
      '4,6','4,7','4,8',
      '2,2','2,3','2,4',
    ],
    apples: ['7,2', '5,4', '3,6'],
    snake: [[7, 1], [7, 0], [6, 0]],
    exit: [1, 3],
  },
  {
    name: 'Màn 8',
    diff: 'Trung bình',
    rows: 9,
    cols: 11,
    walls: [
      '8,0','8,1','8,2','8,3','8,8','8,9','8,10',
      '5,5',
      '3,7','3,8','3,9',
    ],
    apples: ['7,3', '4,5', '6,8'],
    snake: [[7, 2], [7, 1], [7, 0]],
    exit: [2, 9],
  },
  {
    name: 'Màn 9',
    diff: 'Trung bình',
    rows: 9,
    cols: 12,
    walls: [
      '8,0','8,1','8,2','8,3','8,9','8,10','8,11',
      '6,4','6,5','6,6',
      '4,8','4,9',
    ],
    apples: ['5,4', '5,6', '7,9'],
    snake: [[7, 2], [7, 1], [7, 0]],
    exit: [3, 9],
  },
  {
    name: 'Màn 10',
    diff: 'Trung bình',
    rows: 9,
    cols: 12,
    walls: [
      '8,0','8,1','8,2','8,3','8,4','8,5','8,6','8,7','8,8','8,9','8,10','8,11',
      '7,5','6,5','5,5','4,5',
      '5,8','5,9','5,10',
      '3,2','3,3',
    ],
    apples: ['7,4', '3,5', '4,8'],
    snake: [[7, 2], [7, 1], [7, 0]],
    exit: [2, 2],
  },
  {
    name: 'Màn 11',
    diff: 'Khó',
    rows: 9,
    cols: 12,
    walls: [
      '8,0','8,1','8,2','8,9','8,10','8,11',
      '6,4','6,5',
      '4,6','4,7',
      '6,9',
    ],
    apples: ['7,2', '5,5', '3,7', '7,9'],
    snake: [[7, 1], [7, 0], [6, 0]],
    exit: [7, 11],
  },
  {
    name: 'Màn 12',
    diff: 'Khó',
    rows: 10,
    cols: 12,
    walls: [
      '9,0','9,1','9,2','9,3','9,4','9,8','9,9','9,10','9,11',
      '7,4','6,4','5,4',
      '5,7','5,8','5,9',
      '3,3','3,4','3,5',
    ],
    apples: ['8,3', '4,4', '4,8', '8,9'],
    snake: [[8, 2], [8, 1], [8, 0]],
    exit: [2, 4],
  },
  {
    name: 'Màn 13',
    diff: 'Khó',
    rows: 10,
    cols: 12,
    walls: [
      '9,0','9,1','9,2','9,3','9,4','9,5','9,6','9,7','9,8','9,9','9,10','9,11',
      '7,2','7,3','7,4','7,7','7,8','7,9',
      '5,5','5,6',
      '3,8','3,9','3,10',
    ],
    apples: ['6,3', '4,5', '6,8', '2,9'],
    snake: [[8, 2], [8, 1], [8, 0]],
    exit: [2, 10],
  },
  {
    name: 'Màn 14',
    diff: 'Khó',
    rows: 10,
    cols: 12,
    walls: [
      '9,0','9,1','9,2','9,9','9,10','9,11',
      '7,5','7,6',
      '5,3','5,4',
      '5,8','5,9',
      '3,5','3,6',
    ],
    apples: ['8,2', '6,5', '4,3', '4,8'],
    snake: [[8, 1], [8, 0], [7, 0]],
    exit: [2, 6],
  },
  {
    name: 'Màn 15',
    diff: 'Siêu khó',
    rows: 10,
    cols: 13,
    walls: [
      '9,0','9,1','9,2','9,3','9,10','9,11','9,12',
      '7,5','7,6','7,7',
      '5,2','5,3','5,4',
      '5,9','5,10',
      '3,6','3,7',
    ],
    apples: ['8,3', '6,6', '4,3', '4,9', '8,10'],
    snake: [[8, 2], [8, 1], [8, 0]],
    exit: [2, 7],
  },
  {
    name: 'Màn 16',
    diff: 'Siêu khó',
    rows: 10,
    cols: 13,
    walls: [
      '9,0','9,1','9,2','9,3','9,4','9,5','9,6','9,7','9,8','9,9','9,10','9,11','9,12',
      '8,6','7,6','6,6','5,6',
      '6,3','6,4',
      '4,8','4,9','4,10',
      '2,4','2,5','2,6',
    ],
    apples: ['8,4', '5,3', '4,6', '3,9', '1,5'],
    snake: [[8, 2], [8, 1], [8, 0]],
    exit: [1, 6],
  },
];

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
  const [facing, setFacing] = useState(() => saved?.facing || 'right');
  const [moves, setMoves] = useState(() => saved?.moves ?? 0);
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState(() => saved?.status || 'playing'); // 'playing' | 'won' | 'fell'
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
          facing,
          moves,
          status,
        })
      );
    } catch {
      // ignore
    }
  }, [levelIdx, snake, apples, facing, moves, status]);

  const loadLevel = useCallback((idx) => {
    const safe = Math.max(0, Math.min(APPLE_WORM_LEVELS.length - 1, idx));
    const lv = APPLE_WORM_LEVELS[safe];
    setLevelIdx(safe);
    setSnake(lv.snake.map((p) => [...p]));
    setApples(new Set(lv.apples));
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

      const ateApple = apples.has(nKey);
      const bodyCheck = ateApple ? snake : snake.slice(0, -1);
      if (bodyCheck.some(([sr, sc]) => sr === nr && sc === nc)) return;

      setHistory((prev) => [
        ...prev.slice(-100),
        { snake: snake.map((p) => [...p]), apples: Array.from(apples), facing, moves },
      ]);

      let nextSnake = [[nr, nc], ...(ateApple ? snake : snake.slice(0, -1))];
      const nextApples = new Set(apples);
      if (ateApple) nextApples.delete(nKey);

      const nextMoves = moves + 1;

      // Check exit immediately
      if (nextApples.size === 0 && nr === level.exit[0] && nc === level.exit[1]) {
        setSnake(nextSnake);
        setApples(nextApples);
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

      // Gravity loop: worm falls if NO segment rests on a wall or remaining apple
      let fellOut = false;
      let reachedExit = false;
      for (let guard = 0; guard < level.rows + 2; guard++) {
        const hasSupport = nextSnake.some(([sr, sc]) => {
          const belowKey = keyOf(sr + 1, sc);
          return wallSet.has(belowKey) || nextApples.has(belowKey);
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
    [status, snake, level, wallSet, apples, facing, moves, levelIdx]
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
    setFacing(last.facing);
    setMoves(last.moves);
    setHistory((prev) => prev.slice(0, -1));
    setStatus('playing');
  };

  const titleChars = 'Sâu Ăn Táo'.split('').map((ch, i) => ({
    char: ch === ' ' ? '\u00A0' : ch,
    highlight: i >= 4,
  }));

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
          <span className="px-2.5 py-1 rounded-lg bg-lime-500/15 border border-lime-400/40 text-lime-200">
            {level.name}/{APPLE_WORM_LEVELS.length} • {level.diff}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200">
            🍎 {apples.size}
          </span>
        </div>
      </header>

      {/* Responsive Desktop 2-col / Mobile 1-col */}
      <div className="pt-3 md:grid md:grid-cols-[minmax(0,580px)_240px] md:items-start md:justify-center md:gap-6">
        {/* 3D Sky & Grass Board */}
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
          className="relative rounded-3xl bg-gradient-to-b from-[#0ea5e9]/25 via-[#0f2942] to-[#081526] border-2 border-sky-400/40 p-2.5 shadow-[0_18px_40px_rgba(0,0,0,0.65)] touch-none select-none"
        >
          <div
            className="grid gap-[2px]"
            style={{ gridTemplateColumns: `repeat(${level.cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: level.rows }).map((_, r) =>
              Array.from({ length: level.cols }).map((__, c) => {
                const k = keyOf(r, c);
                const isWall = wallSet.has(k);
                const isGrassTop = isWall && !wallSet.has(keyOf(r - 1, c));
                const isApple = apples.has(k);
                const isExit = level.exit[0] === r && level.exit[1] === c;
                const snakeIdx = snake.findIndex(([sr, sc]) => sr === r && sc === c);
                const isHead = snakeIdx === 0;
                const isBody = snakeIdx > 0;
                const portalOpen = apples.size === 0;

                return (
                  <div
                    key={k}
                    onClick={() => {
                      const dr = r - snake[0][0];
                      const dc = c - snake[0][1];
                      if (Math.abs(dr) + Math.abs(dc) === 1) {
                        moveWorm(dr, dc, dr === -1 ? 'up' : dr === 1 ? 'down' : dc === -1 ? 'left' : 'right');
                      }
                    }}
                    className={`aspect-square rounded-[6px] relative flex items-center justify-center ${
                      isWall
                        ? 'bg-gradient-to-b from-[#78492a] to-[#4a2b16] border-b-2 border-[#2a170a] shadow-md'
                        : 'bg-slate-900/25 border border-white/[0.03]'
                    }`}
                  >
                    {/* 3D Grass Cap */}
                    {isGrassTop && (
                      <div className="absolute top-0 left-0 right-0 h-[34%] rounded-t-[5px] bg-gradient-to-b from-lime-400 to-emerald-600 border-b border-emerald-800" />
                    )}

                    {/* 3D Exit Portal */}
                    {isExit && (
                      <div
                        className={`w-[84%] h-[84%] rounded-full flex items-center justify-center transition-all ${
                          portalOpen
                            ? 'bg-gradient-to-br from-violet-400 via-fuchsia-500 to-indigo-600 shadow-[0_0_16px_rgba(192,132,252,0.9)] animate-spin'
                            : 'bg-slate-800/70 border-2 border-dashed border-slate-500 opacity-55'
                        }`}
                        style={{ animationDuration: '4s' }}
                      >
                        <div className="w-[45%] h-[45%] rounded-full bg-white/80" />
                      </div>
                    )}

                    {/* 3D Red Apple */}
                    {isApple && (
                      <svg viewBox="0 0 36 36" className="w-[82%] h-[82%] drop-shadow-[0_3px_4px_rgba(0,0,0,0.6)]">
                        <defs>
                          <radialGradient id="apple3d" cx="35%" cy="30%" r="65%">
                            <stop offset="0%" stopColor="#fca5a5" />
                            <stop offset="45%" stopColor="#ef4444" />
                            <stop offset="100%" stopColor="#991b1b" />
                          </radialGradient>
                        </defs>
                        <path d="M18 9 C18 6, 22 4, 24 5" stroke="#78350f" strokeWidth="2.4" fill="none" strokeLinecap="round" />
                        <ellipse cx="22" cy="7" rx="4" ry="2" transform="rotate(-20 22 7)" fill="#4ade80" />
                        <circle cx="18" cy="20" r="10.5" fill="url(#apple3d)" stroke="#fecaca" strokeWidth="0.8" />
                        <ellipse cx="14" cy="16" rx="2.8" ry="1.8" transform="rotate(-25 14 16)" fill="#ffffff" opacity="0.78" />
                      </svg>
                    )}

                    {/* 3D Worm Head / Body */}
                    {(isHead || isBody) && (
                      <div
                        style={{
                          background: isHead
                            ? 'radial-gradient(circle at 35% 30%, #bef264 0%, #65a30d 75%, #3f6212 100%)'
                            : 'radial-gradient(circle at 35% 30%, #84cc16 0%, #4d7c0f 80%, #365314 100%)',
                          boxShadow: '0 3px 0 #1a2e05, 0 4px 8px rgba(0,0,0,0.55)',
                        }}
                        className={`w-[88%] h-[88%] rounded-full border border-lime-200/70 flex items-center justify-center relative z-10 ${
                          isHead ? 'scale-105' : 'scale-95'
                        }`}
                      >
                        {isHead && (
                          <div
                            className={`flex gap-1 ${
                              facing === 'up'
                                ? '-translate-y-1'
                                : facing === 'down'
                                ? 'translate-y-1'
                                : facing === 'left'
                                ? '-translate-x-1'
                                : 'translate-x-1'
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-white flex items-center justify-center">
                              <span className="w-1 h-1 rounded-full bg-slate-950" />
                            </span>
                            <span className="w-2 h-2 rounded-full bg-white flex items-center justify-center">
                              <span className="w-1 h-1 rounded-full bg-slate-950" />
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {status === 'fell' && (
            <div className="absolute inset-0 z-30 rounded-3xl bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4">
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
              <h3 className="font-extrabold text-sm text-white">Chọn màn Sâu Ăn Táo</h3>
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
