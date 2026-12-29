import React, { useEffect, useState } from 'react';
import { Flag, Shovel, Trophy, X } from 'lucide-react';

const LEVELS = [
  { id: 'easy', label: 'Dễ (9×9)', rows: 9, cols: 9, mines: 10 },
  { id: 'medium', label: 'Vừa (12×12)', rows: 12, cols: 12, mines: 22 },
  { id: 'hard', label: 'Khó (14×14)', rows: 14, cols: 14, mines: 35 },
];

const NUM_COLORS = {
  1: 'text-sky-400',
  2: 'text-emerald-400',
  3: 'text-rose-400',
  4: 'text-violet-400',
  5: 'text-amber-400',
  6: 'text-cyan-400',
  7: 'text-pink-400',
  8: 'text-slate-200',
};

function MineGraphic({ exploded }) {
  return (
    <svg viewBox="0 0 36 36" className={`w-[72%] h-[72%] ${exploded ? 'scale-110' : ''}`}>
      {exploded && (
        <circle cx="18" cy="18" r="16" fill="#FACC15" opacity="0.35" />
      )}
      <g stroke={exploded ? '#FFFBEB' : '#0F172A'} strokeWidth="2.8" strokeLinecap="round">
        <line x1="18" y1="3" x2="18" y2="33" />
        <line x1="3" y1="18" x2="33" y2="18" />
        <line x1="7.5" y1="7.5" x2="28.5" y2="28.5" />
        <line x1="28.5" y1="7.5" x2="7.5" y2="28.5" />
      </g>
      <circle cx="18" cy="18" r="9" fill="#0F172A" stroke={exploded ? '#FEF08A' : '#334155'} strokeWidth="1.5" />
      <circle cx="14.5" cy="14.5" r="2.5" fill="#FFFFFF" opacity="0.85" />
    </svg>
  );
}

function createEmptyGrid(rows, cols) {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({
      mine: false,
      revealed: false,
      flagged: false,
      exploded: false,
      adj: 0,
    }))
  );
}

function placeMines(grid, rows, cols, mines, safeR, safeC) {
  const next = grid.map((row) => row.map((cell) => ({ ...cell })));
  let placed = 0;
  while (placed < mines) {
    const r = Math.floor(Math.random() * rows);
    const c = Math.floor(Math.random() * cols);
    if (next[r][c].mine) continue;
    if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
    next[r][c].mine = true;
    placed++;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (next[r][c].mine) continue;
      let count = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && next[nr][nc].mine) {
            count++;
          }
        }
      }
      next[r][c].adj = count;
    }
  }
  return next;
}

function revealFlood(grid, rows, cols, startR, startC) {
  const next = grid.map((row) => row.map((cell) => ({ ...cell })));
  const stack = [[startR, startC]];
  while (stack.length > 0) {
    const [r, c] = stack.pop();
    if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
    const cell = next[r][c];
    if (cell.revealed || cell.flagged) continue;
    cell.revealed = true;
    if (cell.adj === 0 && !cell.mine) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr !== 0 || dc !== 0) stack.push([r + dr, c + dc]);
        }
      }
    }
  }
  return next;
}

export default function MinesweeperGame() {
  const [levelId, setLevelId] = useState('easy');
  const level = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
  const [grid, setGrid] = useState(() => createEmptyGrid(level.rows, level.cols));
  const [firstClick, setFirstClick] = useState(true);
  const [flagMode, setFlagMode] = useState(false);
  const [status, setStatus] = useState('playing'); // 'playing' | 'won' | 'lost'
  const [seconds, setSeconds] = useState(0);
  const [flipKey, setFlipKey] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setFlipKey((k) => k + 1), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (status !== 'playing' || firstClick) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [status, firstClick]);

  const startNewGame = (nextId = levelId) => {
    const cfg = LEVELS.find((l) => l.id === nextId) || LEVELS[0];
    setLevelId(nextId);
    setGrid(createEmptyGrid(cfg.rows, cfg.cols));
    setFirstClick(true);
    setStatus('playing');
    setSeconds(0);
  };

  const checkWin = (board) => {
    for (let r = 0; r < level.rows; r++) {
      for (let c = 0; c < level.cols; c++) {
        if (!board[r][c].mine && !board[r][c].revealed) return false;
      }
    }
    return true;
  };

  const toggleFlag = (r, c) => {
    if (status !== 'playing' || grid[r][c].revealed) return;
    setGrid((prev) =>
      prev.map((row, ri) =>
        row.map((cell, ci) => (ri === r && ci === c ? { ...cell, flagged: !cell.flagged } : cell))
      )
    );
  };

  const handleCellClick = (r, c) => {
    if (status !== 'playing') return;
    if (flagMode) {
      toggleFlag(r, c);
      return;
    }

    let currentGrid = grid;
    if (currentGrid[r][c].flagged || currentGrid[r][c].revealed) return;

    if (firstClick) {
      currentGrid = placeMines(currentGrid, level.rows, level.cols, level.mines, r, c);
      setFirstClick(false);
    }

    if (currentGrid[r][c].mine) {
      const revealedAll = currentGrid.map((row, ri) =>
        row.map((cell, ci) => {
          if (ri === r && ci === c) return { ...cell, revealed: true, exploded: true };
          if (cell.mine && !cell.flagged) return { ...cell, revealed: true };
          if (!cell.mine && cell.flagged) return { ...cell, revealed: true };
          return cell;
        })
      );
      setGrid(revealedAll);
      setStatus('lost');
      return;
    }

    const nextGrid = revealFlood(currentGrid, level.rows, level.cols, r, c);
    setGrid(nextGrid);
    if (checkWin(nextGrid)) {
      setStatus('won');
    }
  };

  const flagsUsed = grid.reduce(
    (sum, row) => sum + row.filter((cell) => cell.flagged).length,
    0
  );
  const minesLeft = level.mines - flagsUsed;

  const titleChars = 'Dò Mìn'.split('').map((ch, i) => ({
    char: ch === ' ' ? '\u00A0' : ch,
    highlight: i >= 3,
  }));

  return (
    <div className="flex flex-col min-h-full pb-6 px-3.5 pt-3 text-slate-100">
      <style>{`
        @keyframes duchvLetterDrop {
          0% { opacity: 0; transform: translateY(-14px) rotateX(-80deg) scale(0.9); }
          65% { opacity: 1; transform: translateY(2px) rotateX(10deg) scale(1.03); }
          100% { opacity: 1; transform: translateY(0) rotateX(0deg) scale(1); }
        }
        .mine-letter-drop {
          display: inline-block;
          animation: duchvLetterDrop 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @keyframes mineBoardShake {
          0%, 100% { transform: translate(0, 0); }
          15% { transform: translate(-5px, -3px); }
          30% { transform: translate(5px, 3px); }
          45% { transform: translate(-4px, 2px); }
          60% { transform: translate(4px, -2px); }
          75% { transform: translate(-2px, 1px); }
        }
        @keyframes mineCellPop {
          0% { transform: scale(0.75); opacity: 0.5; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes mineBlastPulse {
          0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.9); }
          70% { box-shadow: 0 0 0 14px rgba(239, 68, 68, 0); }
          100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
        }
        .mine-board-shake { animation: mineBoardShake 0.45s ease-out; }
        .mine-cell-pop { animation: mineCellPop 0.16s ease-out; }
        .mine-blast { animation: mineBlastPulse 1s ease-out infinite; }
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
              style={{ animationDelay: `${idx * 32}ms` }}
              className={`mine-letter-drop ${
                item.highlight ? 'text-rose-400' : 'text-white'
              }`}
            >
              {item.char}
            </span>
          ))}
        </h1>

        <div className="flex gap-1.5">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              onClick={() => startNewGame(l.id)}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                levelId === l.id
                  ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                  : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </header>

      {/* Classic Minesweeper LED Counter + Smiley Face */}
      <div className="mt-3 rounded-2xl bg-slate-900/95 border border-slate-700 px-4 py-2.5 flex items-center justify-between shadow-inner">
        <div className="px-2.5 py-1 rounded-lg bg-black border border-slate-700 font-mono text-lg font-black text-rose-500 tracking-widest min-w-[58px] text-center">
          {String(Math.max(-99, Math.min(999, minesLeft))).padStart(3, '0')}
        </div>

        <button
          onClick={() => startNewGame(levelId)}
          title="Chơi ván mới"
          className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border-t-2 border-l-2 border-slate-500 border-b-2 border-r-2 border-b-slate-950 border-r-slate-950 text-xl flex items-center justify-center active:scale-95 transition cursor-pointer"
        >
          {status === 'won' ? '😎' : status === 'lost' ? '😵' : '🙂'}
        </button>

        <div className="px-2.5 py-1 rounded-lg bg-black border border-slate-700 font-mono text-lg font-black text-rose-500 tracking-widest min-w-[58px] text-center">
          {String(Math.min(999, seconds)).padStart(3, '0')}
        </div>
      </div>

      {/* Mode toggle for mobile (Dig / Flag) */}
      <div className="grid grid-cols-2 gap-2 pt-3">
        <button
          onClick={() => setFlagMode(false)}
          className={`py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer transition ${
            !flagMode
              ? 'bg-sky-500/20 border-sky-400 text-sky-300'
              : 'bg-slate-800/70 border-slate-700 text-slate-400'
          }`}
        >
          <Shovel className="w-3.5 h-3.5" />
          <span>Mở ô</span>
        </button>
        <button
          onClick={() => setFlagMode(true)}
          className={`py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer transition ${
            flagMode
              ? 'bg-rose-500/20 border-rose-400 text-rose-300'
              : 'bg-slate-800/70 border-slate-700 text-slate-400'
          }`}
        >
          <Flag className="w-3.5 h-3.5" />
          <span>Cắm cờ</span>
        </button>
      </div>

      {/* Board */}
      <div
        className={`mt-3 rounded-2xl bg-slate-950/90 border-2 border-slate-700 p-2 shadow-2xl ${
          status === 'lost' ? 'mine-board-shake' : ''
        }`}
      >
        <div
          className="grid gap-[2px]"
          style={{ gridTemplateColumns: `repeat(${level.cols}, minmax(0, 1fr))` }}
        >
          {grid.map((row, r) =>
            row.map((cell, c) => {
              const wrongFlag = status === 'lost' && cell.flagged && !cell.mine;
              return (
                <button
                  key={`${r}-${c}`}
                  onClick={() => handleCellClick(r, c)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    toggleFlag(r, c);
                  }}
                  className={`aspect-square rounded-[4px] flex items-center justify-center font-black select-none transition cursor-pointer relative ${
                    level.cols >= 14 ? 'text-[10px]' : 'text-xs sm:text-sm'
                  } ${
                    cell.exploded
                      ? 'bg-gradient-to-br from-orange-500 via-red-600 to-rose-700 border border-amber-300 mine-blast z-10'
                      : cell.revealed
                      ? cell.mine
                        ? 'bg-rose-950/70 border border-rose-500/50 mine-cell-pop'
                        : wrongFlag
                        ? 'bg-rose-900/50 border border-rose-500/40'
                        : 'bg-[#0F172A] border border-slate-800/80 mine-cell-pop'
                      : 'bg-slate-600 hover:bg-slate-500 border-t-2 border-l-2 border-slate-400/75 border-b-[3px] border-r-[3px] border-b-slate-900 border-r-slate-900 active:scale-95'
                  }`}
                >
                  {cell.revealed ? (
                    wrongFlag ? (
                      <X className="w-4 h-4 text-rose-400 stroke-[3]" />
                    ) : cell.mine ? (
                      <MineGraphic exploded={cell.exploded} />
                    ) : cell.adj > 0 ? (
                      <span className={NUM_COLORS[cell.adj] || 'text-white'}>{cell.adj}</span>
                    ) : null
                  ) : cell.flagged ? (
                    <Flag className="w-3.5 h-3.5 text-rose-400 fill-rose-400 drop-shadow" />
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Status Banner */}
      {status !== 'playing' && (
        <div
          className={`mt-3 rounded-2xl border p-3.5 flex items-center justify-between gap-2 ${
            status === 'won'
              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
              : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-extrabold">
            {status === 'won' ? (
              <Trophy className="w-4 h-4 text-amber-300" />
            ) : (
              <span className="text-base">💥</span>
            )}
            <span>{status === 'won' ? `Chiến thắng! (${seconds}s)` : 'Nổ mìn rồi!'}</span>
          </div>
          <button
            onClick={() => startNewGame(levelId)}
            className="px-3.5 py-1.5 rounded-xl bg-white text-slate-950 font-extrabold text-xs cursor-pointer"
          >
            Chơi lại
          </button>
        </div>
      )}

      {/* Footer */}
      <footer className="pt-6 pb-1 text-center">
        <p className="text-[11px] font-medium text-slate-500 tracking-wide">
          Designed &amp; Developed by <span className="text-slate-300 font-semibold">Duchv</span>
        </p>
      </footer>
    </div>
  );
}
