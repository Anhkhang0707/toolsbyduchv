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

const PROGRESS_KEY = 'duchv_appleworm_progress_v2';
const SAVE_KEY = 'duchv_appleworm_save_v2';

const APPLE_WORM_LEVELS = [
  {
    name: 'Level 1',
    diff: 'Dễ',
    rows: 7,
    cols: 10,
    walls: ['6,0','6,1','6,2','6,3','6,4','6,5','6,6','6,7','6,8','6,9','5,4','5,5'],
    rocks: [],
    apples: ['5,3', '4,5'],
    snake: [[5, 2], [5, 1], [5, 0]],
    exit: [5, 8],
  },
  {
    name: 'Level 2',
    diff: 'Dễ',
    rows: 7,
    cols: 10,
    walls: ['6,0','6,1','6,2','6,3','6,7','6,8','6,9','5,3','4,3'],
    rocks: [],
    apples: ['3,3', '5,7'],
    snake: [[5, 2], [5, 1], [5, 0]],
    exit: [5, 9],
  },
  {
    name: 'Level 3',
    diff: 'Dễ',
    rows: 8,
    cols: 10,
    walls: ['7,0','7,1','7,2','7,3','7,4','7,5','7,6','7,7','7,8','7,9','6,5','5,5','4,5','4,7','4,8','4,9'],
    rocks: [],
    apples: ['6,4', '3,5'],
    snake: [[6, 2], [6, 1], [6, 0]],
    exit: [3, 8],
  },
  {
    name: 'Level 4',
    diff: 'Dễ',
    rows: 8,
    cols: 10,
    walls: ['7,0','7,1','7,2','7,7','7,8','7,9','6,2','5,2'],
    rocks: [],
    apples: ['4,2', '5,4', '6,7'],
    snake: [[6, 1], [5, 1], [4, 1]],
    exit: [6, 9],
  },
  {
    name: 'Level 5',
    diff: 'Dễ',
    rows: 8,
    cols: 11,
    walls: ['7,0','7,1','7,2','7,3','7,4','7,5','7,6','7,7','7,8','7,9','7,10','4,4','4,5','4,6','4,7'],
    rocks: ['6,5'],
    apples: ['6,8', '3,6'],
    snake: [[6, 2], [6, 1], [6, 0]],
    exit: [6, 10],
  },
  {
    name: 'Level 6',
    diff: 'Trung bình',
    rows: 8,
    cols: 11,
    walls: ['7,0','7,1','7,2','7,3','7,4','7,8','7,9','7,10','6,4','5,4','4,4','3,4','4,7','4,8','4,9'],
    rocks: [],
    apples: ['2,4', '3,7', '6,8'],
    snake: [[6, 2], [6, 1], [6, 0]],
    exit: [6, 10],
  },
  {
    name: 'Level 7',
    diff: 'Trung bình',
    rows: 9,
    cols: 11,
    walls: ['8,0','8,1','8,2','8,3','8,4','8,5','8,6','8,7','8,8','8,9','8,10','6,3','6,4','6,5','4,6','4,7','4,8','2,2','2,3','2,4'],
    rocks: [],
    apples: ['7,2', '5,4', '3,6'],
    snake: [[7, 1], [7, 0], [6, 0]],
    exit: [1, 3],
  },
  {
    name: 'Level 8',
    diff: 'Trung bình',
    rows: 9,
    cols: 11,
    walls: ['8,0','8,1','8,2','8,3','8,8','8,9','8,10','5,5','3,7','3,8','3,9'],
    rocks: ['7,3'],
    apples: ['4,5', '6,8'],
    snake: [[7, 2], [7, 1], [7, 0]],
    exit: [2, 9],
  },
  {
    name: 'Level 9',
    diff: 'Trung bình',
    rows: 9,
    cols: 12,
    walls: ['8,0','8,1','8,2','8,3','8,9','8,10','8,11','6,4','6,5','6,6','4,8','4,9'],
    rocks: [],
    apples: ['5,4', '5,6', '7,9'],
    snake: [[7, 2], [7, 1], [7, 0]],
    exit: [3, 9],
  },
  {
    name: 'Level 10',
    diff: 'Trung bình',
    rows: 9,
    cols: 12,
    walls: ['8,0','8,1','8,2','8,3','8,4','8,5','8,6','8,7','8,8','8,9','8,10','8,11','7,5','6,5','5,5','4,5','5,8','5,9','5,10','3,2','3,3'],
    rocks: [],
    apples: ['7,4', '3,5', '4,8'],
    snake: [[7, 2], [7, 1], [7, 0]],
    exit: [2, 2],
  },
  {
    name: 'Level 11',
    diff: 'Khó',
    rows: 9,
    cols: 12,
    walls: ['8,0','8,1','8,2','8,9','8,10','8,11','6,4','6,5','4,6','4,7','6,9'],
    rocks: [],
    apples: ['7,2', '5,5', '3,7', '7,9'],
    snake: [[7, 1], [7, 0], [6, 0]],
    exit: [7, 11],
  },
  {
    name: 'Level 12',
    diff: 'Khó',
    rows: 10,
    cols: 12,
    walls: ['9,0','9,1','9,2','9,3','9,4','9,8','9,9','9,10','9,11','7,4','6,4','5,4','5,7','5,8','5,9','3,3','3,4','3,5'],
    rocks: [],
    apples: ['8,3', '4,4', '4,8', '8,9'],
    snake: [[8, 2], [8, 1], [8, 0]],
    exit: [2, 4],
  },
  {
    name: 'Level 13',
    diff: 'Khó',
    rows: 10,
    cols: 12,
    walls: ['9,0','9,1','9,2','9,3','9,4','9,5','9,6','9,7','9,8','9,9','9,10','9,11','7,2','7,3','7,4','7,7','7,8','7,9','5,5','5,6','3,8','3,9','3,10'],
    rocks: [],
    apples: ['6,3', '4,5', '6,8', '2,9'],
    snake: [[8, 2], [8, 1], [8, 0]],
    exit: [2, 10],
  },
  {
    name: 'Level 14',
    diff: 'Khó',
    rows: 10,
    cols: 12,
    walls: ['9,0','9,1','9,2','9,9','9,10','9,11','7,5','7,6','5,3','5,4','5,8','5,9','3,5','3,6'],
    rocks: [],
    apples: ['8,2', '6,5', '4,3', '4,8'],
    snake: [[8, 1], [8, 0], [7, 0]],
    exit: [2, 6],
  },
  {
    name: 'Level 15',
    diff: 'Siêu khó',
    rows: 10,
    cols: 13,
    walls: ['9,0','9,1','9,2','9,3','9,10','9,11','9,12','7,5','7,6','7,7','5,2','5,3','5,4','5,9','5,10','3,6','3,7'],
    rocks: [],
    apples: ['8,3', '6,6', '4,3', '4,9', '8,10'],
    snake: [[8, 2], [8, 1], [8, 0]],
    exit: [2, 7],
  },
  {
    name: 'Level 16',
    diff: 'Siêu khó',
    rows: 10,
    cols: 13,
    walls: [
      '8,2','8,3','8,4','8,5','8,6','8,7','8,8',
      '7,2','6,2','5,2','4,2',
      '7,8','6,8','5,8','4,8',
      '4,3','4,4','4,6','4,7','4,9','4,10',
      '6,4',
    ],
    rocks: ['5,4', '5,6'],
    apples: ['6,6'],
    snake: [[3, 2], [4, 1], [5, 1]],
    exit: [5, 10],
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

      // Apply gravity to rocks first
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

      // Check immediate exit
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

      // Gravity for worm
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

  // Build smooth continuous SVG path for the yellow worm (from tail -> head)
  const wormPathD = useMemo(() => {
    if (snake.length === 0) return '';
    const pts = [...snake].reverse().map(([r, c]) => `${c + 0.5} ${r + 0.5}`);
    if (pts.length === 1) return `M ${pts[0]} L ${pts[0]}`;
    return `M ${pts[0]} ` + pts.slice(1).map((p) => `L ${p}`).join(' ');
  }, [snake]);

  const head = snake[0] || [0, 0];
  const hx = head[1] + 0.5;
  const hy = head[0] + 0.5;

  const lipOffset =
    facing === 'right'
      ? { dx: 0.34, dy: 0.08 }
      : facing === 'left'
      ? { dx: -0.34, dy: 0.08 }
      : facing === 'up'
      ? { dx: 0, dy: -0.28 }
      : { dx: 0, dy: 0.32 };

  const eyeOffset =
    facing === 'left'
      ? { ex: -0.06, ey: -0.14 }
      : facing === 'right'
      ? { ex: 0.06, ey: -0.14 }
      : facing === 'up'
      ? { ex: 0, ey: -0.2 }
      : { ex: 0, ey: -0.06 };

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
                item.highlight ? 'text-amber-300' : 'text-white'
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
        {/* Classic Apple Worm Sky + Hills + Wood Stage */}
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
          className="relative rounded-3xl overflow-hidden border-2 border-sky-300/60 shadow-[0_18px_40px_rgba(0,0,0,0.6)] touch-none select-none"
          style={{
            background: 'linear-gradient(180deg, #43b0f1 0%, #7fd1f8 58%, #bde8fc 100%)',
          }}
        >
          {/* Top Blue Pill Level Badge */}
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 px-4 py-0.5 rounded-full bg-gradient-to-b from-[#5ca9e6] to-[#367eb9] border-2 border-[#235d90] text-white font-black text-xs sm:text-sm shadow-md pointer-events-none">
            {level.name}
          </div>

          {/* Distant Mountains + Rolling Green Hills Backdrop */}
          <svg
            viewBox="0 0 100 40"
            preserveAspectRatio="none"
            className="absolute bottom-0 left-0 right-0 w-full h-[38%] pointer-events-none z-0"
          >
            <path d="M0,40 L0,22 Q18,8 36,24 T74,18 Q90,10 100,20 L100,40 Z" fill="#7dd3c8" opacity="0.55" />
            <path d="M0,40 L0,26 Q22,14 45,28 T90,22 L100,25 L100,40 Z" fill="#4ade80" opacity="0.7" />
            <path d="M0,40 L0,30 Q15,24 30,30 T65,28 Q85,22 100,30 L100,40 Z" fill="#22c55e" />
          </svg>

          {/* Interactive SVG Game World */}
          <svg
            viewBox={`0 0 ${level.cols} ${level.rows}`}
            className="relative z-10 w-full h-auto block"
          >
            <defs>
              {/* Wood block gradient & grain */}
              <linearGradient id="woodBlockGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#935c4b" />
                <stop offset="50%" stopColor="#7b4839" />
                <stop offset="100%" stopColor="#5e3428" />
              </linearGradient>
              {/* Movable rock gradient */}
              <linearGradient id="rockBlockGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#64748b" />
                <stop offset="55%" stopColor="#334155" />
                <stop offset="100%" stopColor="#0f172a" />
              </linearGradient>
              {/* Worm yellow gradient */}
              <linearGradient id="wormYellowGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="45%" stopColor="#facc15" />
                <stop offset="100%" stopColor="#eab308" />
              </linearGradient>
              {/* Apple red gradient */}
              <radialGradient id="classicAppleGrad" cx="35%" cy="30%" r="65%">
                <stop offset="0%" stopColor="#ff7b7b" />
                <stop offset="45%" stopColor="#ef233c" />
                <stop offset="100%" stopColor="#9b0d1f" />
              </radialGradient>
            </defs>

            {/* Wooden Walls with Grain Lines */}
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
                    fill="url(#woodBlockGrad)"
                    stroke="#4b271c"
                    strokeWidth="0.04"
                  />
                  {/* Wood grain lines */}
                  <line x1={c + 0.08} y1={r + 0.25} x2={c + 0.92} y2={r + 0.25} stroke="#aa715f" strokeWidth="0.04" opacity="0.55" />
                  <line x1={c + 0.14} y1={r + 0.55} x2={c + 0.86} y2={r + 0.55} stroke="#502a1f" strokeWidth="0.04" opacity="0.6" />
                  <line x1={c + 0.06} y1={r + 0.82} x2={c + 0.94} y2={r + 0.82} stroke="#aa715f" strokeWidth="0.035" opacity="0.45" />
                </g>
              );
            })}

            {/* Pushable Dark Stone Blocks */}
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
                    stroke="#020617"
                    strokeWidth="0.05"
                  />
                  <rect
                    x={c + 0.14}
                    y={r + 0.14}
                    width={0.72}
                    height={0.72}
                    rx={0.06}
                    fill="none"
                    stroke="#94a3b8"
                    strokeWidth="0.035"
                    opacity="0.45"
                  />
                </g>
              );
            })}

            {/* Exit Vortex Portal (Black/Slate Concentric Swirl) */}
            {(() => {
              const er = level.exit[0];
              const ec = level.exit[1];
              const open = apples.size === 0;
              return (
                <g transform={`translate(${ec + 0.5}, ${er + 0.5})`}>
                  <circle r="0.44" fill="#090f1a" stroke={open ? '#38bdf8' : '#334155'} strokeWidth={open ? '0.06' : '0.04'} />
                  <circle r="0.33" fill="none" stroke={open ? '#7dd3fc' : '#475569'} strokeWidth="0.04" strokeDasharray="0.16 0.08" />
                  <circle r="0.21" fill="none" stroke={open ? '#bae6fd' : '#64748b'} strokeWidth="0.035" strokeDasharray="0.12 0.06" />
                  <circle r="0.1" fill={open ? '#e0f2fe' : '#1e293b'} />
                </g>
              );
            })()}

            {/* Red Apples */}
            {Array.from(apples).map((ak) => {
              const [r, c] = ak.split(',').map(Number);
              return (
                <g
                  key={`apple-${ak}`}
                  transform={`translate(${c + 0.5}, ${r + 0.54})`}
                  className="cursor-pointer"
                  onClick={() => {
                    const dr = r - snake[0][0];
                    const dc = c - snake[0][1];
                    if (Math.abs(dr) + Math.abs(dc) === 1) {
                      moveWorm(dr, dc, dr === -1 ? 'up' : dr === 1 ? 'down' : dc === -1 ? 'left' : 'right');
                    }
                  }}
                >
                  {/* Stem & Leaf */}
                  <path d="M 0 -0.25 Q 0.03 -0.4 0.1 -0.43" stroke="#5c2d16" strokeWidth="0.07" fill="none" strokeLinecap="round" />
                  <ellipse cx="0.14" cy="-0.36" rx="0.14" ry="0.07" transform="rotate(-24 0.14 -0.36)" fill="#22c55e" stroke="#15803d" strokeWidth="0.03" />
                  {/* Apple Body */}
                  <circle r="0.34" fill="url(#classicAppleGrad)" stroke="#7f1d1d" strokeWidth="0.04" />
                  {/* Glossy Highlight */}
                  <ellipse cx="-0.12" cy="-0.12" rx="0.09" ry="0.055" transform="rotate(-30 -0.12 -0.12)" fill="#ffffff" opacity="0.82" />
                </g>
              );
            })}

            {/* Continuous Smooth Yellow Worm Tube */}
            {snake.length > 0 && (
              <g>
                {/* 1. Outer Brown/Dark Outline */}
                <path
                  d={wormPathD}
                  fill="none"
                  stroke="#78350f"
                  strokeWidth="0.84"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* 2. Orange-Gold Shadow Tube */}
                <path
                  d={wormPathD}
                  fill="none"
                  stroke="#d97706"
                  strokeWidth="0.74"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* 3. Bright Yellow Main Tube (slightly shifted up for 3D bottom shading) */}
                <path
                  d={wormPathD}
                  transform="translate(0, -0.035)"
                  fill="none"
                  stroke="url(#wormYellowGrad)"
                  strokeWidth="0.66"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Cute Big Eyes & Red/Pink Lips on Head */}
                <g transform={`translate(${hx}, ${hy})`}>
                  {/* Thick Red-Pink Lips + Tongue */}
                  <g transform={`translate(${lipOffset.dx}, ${lipOffset.dy})`}>
                    <ellipse cx="0" cy="0" rx="0.22" ry="0.13" fill="#e11d48" stroke="#881337" strokeWidth="0.035" />
                    <ellipse cx="0.02" cy="-0.03" rx="0.16" ry="0.065" fill="#fb7185" />
                    <line x1="-0.16" y1="0" x2="0.16" y2="0" stroke="#4c0519" strokeWidth="0.03" />
                  </g>

                  {/* Two Large Oval Eyes */}
                  <g transform={`translate(${eyeOffset.ex}, ${eyeOffset.ey})`}>
                    <ellipse cx="-0.11" cy="0" rx="0.11" ry="0.135" fill="#ffffff" stroke="#1e293b" strokeWidth="0.035" />
                    <ellipse cx="0.11" cy="0" rx="0.11" ry="0.135" fill="#ffffff" stroke="#1e293b" strokeWidth="0.035" />
                    <circle
                      cx={-0.11 + (facing === 'right' ? 0.035 : facing === 'left' ? -0.035 : 0)}
                      cy={facing === 'down' ? 0.03 : facing === 'up' ? -0.03 : 0}
                      r="0.055"
                      fill="#0f172a"
                    />
                    <circle
                      cx={0.11 + (facing === 'right' ? 0.035 : facing === 'left' ? -0.035 : 0)}
                      cy={facing === 'down' ? 0.03 : facing === 'up' ? -0.03 : 0}
                      r="0.055"
                      fill="#0f172a"
                    />
                  </g>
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
                  className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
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
            <List className="w-3.5 h-3.5 text-amber-300" />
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
              className="py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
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
          <div className="w-full max-w-[330px] rounded-3xl bg-[#1E293B] border border-amber-400/50 p-6 text-center space-y-4 shadow-2xl">
            <Trophy className="w-12 h-12 text-amber-400 mx-auto" />
            <h3 className="text-xl font-black text-amber-300">Qua {level.name}!</h3>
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
                  className="flex-1 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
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
                        ? 'bg-amber-400/20 border-amber-400 text-white'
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
