import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Undo2, Trophy, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';

const BEST_SCORE_KEY = 'duchv_2048_best_v1';

const TILE_STYLES = {
  0: 'bg-slate-900/60 text-transparent',
  2: 'bg-slate-200 text-slate-900',
  4: 'bg-amber-100 text-slate-900',
  8: 'bg-orange-300 text-slate-950',
  16: 'bg-orange-400 text-white',
  32: 'bg-rose-400 text-white',
  64: 'bg-rose-500 text-white',
  128: 'bg-amber-300 text-slate-950 shadow-[0_0_15px_rgba(252,211,77,0.35)]',
  256: 'bg-amber-400 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.45)]',
  512: 'bg-yellow-400 text-slate-950 shadow-[0_0_20px_rgba(250,204,21,0.5)]',
  1024: 'bg-emerald-400 text-slate-950 shadow-[0_0_22px_rgba(52,211,153,0.5)]',
  2048: 'bg-lime-400 text-slate-950 shadow-[0_0_26px_rgba(163,230,53,0.65)]',
};

function createEmptyGrid() {
  return Array.from({ length: 4 }, () => Array(4).fill(0));
}

function addRandomTile(grid) {
  const empties = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) empties.push([r, c]);
    }
  }
  if (empties.length === 0) return grid;
  const [r, c] = empties[Math.floor(Math.random() * empties.length)];
  const next = grid.map((row) => [...row]);
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function initGrid() {
  return addRandomTile(addRandomTile(createEmptyGrid()));
}

function slideLineLeft(line) {
  const filtered = line.filter((v) => v !== 0);
  const merged = [];
  let gained = 0;
  for (let i = 0; i < filtered.length; i++) {
    if (i + 1 < filtered.length && filtered[i] === filtered[i + 1]) {
      const val = filtered[i] * 2;
      merged.push(val);
      gained += val;
      i++;
    } else {
      merged.push(filtered[i]);
    }
  }
  while (merged.length < 4) merged.push(0);
  return { line: merged, gained };
}

function moveGrid(grid, dir) {
  let next = grid.map((r) => [...r]);
  let gained = 0;

  if (dir === 'left') {
    next = next.map((row) => {
      const res = slideLineLeft(row);
      gained += res.gained;
      return res.line;
    });
  } else if (dir === 'right') {
    next = next.map((row) => {
      const res = slideLineLeft([...row].reverse());
      gained += res.gained;
      return res.line.reverse();
    });
  } else if (dir === 'up') {
    for (let c = 0; c < 4; c++) {
      const col = [next[0][c], next[1][c], next[2][c], next[3][c]];
      const res = slideLineLeft(col);
      gained += res.gained;
      for (let r = 0; r < 4; r++) next[r][c] = res.line[r];
    }
  } else if (dir === 'down') {
    for (let c = 0; c < 4; c++) {
      const col = [next[3][c], next[2][c], next[1][c], next[0][c]];
      const res = slideLineLeft(col);
      gained += res.gained;
      const rev = res.line.reverse();
      for (let r = 0; r < 4; r++) next[r][c] = rev[r];
    }
  }

  const changed = JSON.stringify(next) !== JSON.stringify(grid);
  return { grid: next, gained, changed };
}

function canMove(grid) {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) return true;
      if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
      if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
    }
  }
  return false;
}

export default function Game2048() {
  const [grid, setGrid] = useState(() => initGrid());
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => {
    try {
      return Number(localStorage.getItem(BEST_SCORE_KEY)) || 0;
    } catch {
      return 0;
    }
  });
  const [prevState, setPrevState] = useState(null);
  const [gameOver, setGameOver] = useState(false);
  const [has2048, setHas2048] = useState(false);
  const [flipKey, setFlipKey] = useState(0);
  const touchStartRef = useRef(null);

  useEffect(() => {
    const t = setInterval(() => setFlipKey((k) => k + 1), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (score > bestScore) {
      setBestScore(score);
      try {
        localStorage.setItem(BEST_SCORE_KEY, String(score));
      } catch {
        // ignore
      }
    }
  }, [score, bestScore]);

  const handleMove = useCallback(
    (dir) => {
      if (gameOver) return;
      const res = moveGrid(grid, dir);
      if (!res.changed) return;

      setPrevState({ grid: grid.map((r) => [...r]), score });
      const withTile = addRandomTile(res.grid);
      const nextScore = score + res.gained;
      setGrid(withTile);
      setScore(nextScore);

      if (!has2048 && withTile.some((row) => row.some((v) => v >= 2048))) {
        setHas2048(true);
      }
      if (!canMove(withTile)) {
        setGameOver(true);
      }
    },
    [grid, score, gameOver, has2048]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      const map = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
        w: 'up',
        s: 'down',
        a: 'left',
        d: 'right',
      };
      const dir = map[e.key];
      if (dir) {
        e.preventDefault();
        handleMove(dir);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleMove]);

  const handleUndo = () => {
    if (!prevState) return;
    setGrid(prevState.grid);
    setScore(prevState.score);
    setPrevState(null);
    setGameOver(false);
  };

  const handleRestart = () => {
    setGrid(initGrid());
    setScore(0);
    setPrevState(null);
    setGameOver(false);
    setHas2048(false);
  };

  const titleChars = 'Game 2048'.split('').map((ch, i) => ({
    char: ch === ' ' ? '\u00A0' : ch,
    highlight: i >= 5,
  }));

  return (
    <div className="flex flex-col min-h-full pb-6 px-4 pt-3 text-slate-100">
      <style>{`
        @keyframes duchvLetterDrop {
          0% { opacity: 0; transform: translateY(-14px) rotateX(-80deg) scale(0.9); }
          65% { opacity: 1; transform: translateY(2px) rotateX(10deg) scale(1.03); }
          100% { opacity: 1; transform: translateY(0) rotateX(0deg) scale(1); }
        }
        .g2048-letter-drop {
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
              className={`g2048-letter-drop ${
                item.highlight ? 'text-amber-400' : 'text-white'
              }`}
            >
              {item.char}
            </span>
          ))}
        </h1>

        <div className="flex items-center gap-1.5">
          <div className="px-2.5 py-1 rounded-xl bg-slate-800 border border-slate-700 text-center">
            <div className="text-[9px] text-slate-400 font-bold uppercase">Điểm</div>
            <div className="text-xs font-black text-amber-300">{score}</div>
          </div>
          <div className="px-2.5 py-1 rounded-xl bg-slate-800 border border-slate-700 text-center">
            <div className="text-[9px] text-slate-400 font-bold uppercase">Kỷ lục</div>
            <div className="text-xs font-black text-lime-300">{bestScore}</div>
          </div>
        </div>
      </header>

      {/* Toolbar */}
      <div className="flex items-center justify-between pt-3 pb-3">
        <button
          onClick={handleUndo}
          disabled={!prevState}
          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 transition hover:-translate-y-0.5 cursor-pointer"
        >
          <Undo2 className="w-3.5 h-3.5" />
          <span>Lùi bước</span>
        </button>

        {has2048 && (
          <span className="text-xs font-extrabold text-lime-300 flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5" /> Đạt 2048!
          </span>
        )}

        <button
          onClick={handleRestart}
          className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition hover:-translate-y-0.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Chơi lại</span>
        </button>
      </div>

      {/* 4x4 Touch & Keyboard Board */}
      <div
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          if (!touchStartRef.current) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - touchStartRef.current.x;
          const dy = t.clientY - touchStartRef.current.y;
          touchStartRef.current = null;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          if (Math.abs(dx) > Math.abs(dy)) {
            handleMove(dx > 0 ? 'right' : 'left');
          } else {
            handleMove(dy > 0 ? 'down' : 'up');
          }
        }}
        className="relative rounded-3xl bg-[#1E293B] border border-slate-700/80 p-3 shadow-xl touch-none select-none"
      >
        <div className="grid grid-cols-4 gap-2.5">
          {grid.map((row, r) =>
            row.map((val, c) => {
              const cls = TILE_STYLES[val] || 'bg-amber-500 text-white';
              const fontSize =
                val >= 1024 ? 'text-xl' : val >= 128 ? 'text-2xl' : 'text-3xl';
              return (
                <div
                  key={`${r}-${c}`}
                  className={`aspect-square rounded-2xl flex items-center justify-center font-black transition-all duration-150 ${cls} ${fontSize}`}
                >
                  {val > 0 ? val : ''}
                </div>
              );
            })
          )}
        </div>

        {gameOver && (
          <div className="absolute inset-0 rounded-3xl bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4">
            <h3 className="text-2xl font-black text-rose-300">Hết nước đi!</h3>
            <p className="text-sm text-slate-300">
              Điểm của bạn: <strong className="text-amber-300">{score}</strong>
            </p>
            <button
              onClick={handleRestart}
              className="px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer"
            >
              Chơi lại
            </button>
          </div>
        )}
      </div>

      {/* Directional Pad for quick click/tap */}
      <div className="pt-4 flex flex-col items-center gap-1.5">
        <button
          onClick={() => handleMove('up')}
          className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center cursor-pointer active:scale-95"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
        <div className="flex gap-1.5">
          <button
            onClick={() => handleMove('left')}
            className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center cursor-pointer active:scale-95"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => handleMove('down')}
            className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center cursor-pointer active:scale-95"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            onClick={() => handleMove('right')}
            className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center cursor-pointer active:scale-95"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Footer */}
      <footer className="pt-6 pb-1 text-center">
        <p className="text-[11px] font-medium text-slate-500 tracking-wide">
          Designed &amp; Developed by <span className="text-slate-300 font-semibold">Duchv</span>
        </p>
      </footer>
    </div>
  );
}
