import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Users,
  RotateCcw,
  Undo2,
  Trophy,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Crosshair,
} from 'lucide-react';

const VIEW_SIZE = 15; // 15x15 viewport window sliding across infinite grid

const AI_LEVELS = [
  { id: 'easy', label: 'Dễ' },
  { id: 'normal', label: 'Bình thường' },
  { id: 'hard', label: 'Khó' },
  { id: 'super', label: 'Siêu khó' },
  { id: 'grandmaster', label: 'Đại Kiện Tướng' },
];

const keyOf = (r, c) => `${r},${c}`;

function checkWinAt(cells, r, c, player, blockTwoEnds) {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (const [dr, dc] of dirs) {
    const line = [[r, c]];
    let nr = r + dr;
    let nc = c + dc;
    while (cells[keyOf(nr, nc)] === player) {
      line.push([nr, nc]);
      nr += dr;
      nc += dc;
    }
    const end1 = keyOf(nr, nc);

    nr = r - dr;
    nc = c - dc;
    while (cells[keyOf(nr, nc)] === player) {
      line.unshift([nr, nc]);
      nr -= dr;
      nc -= dc;
    }
    const end2 = keyOf(nr, nc);

    if (line.length >= 5) {
      if (blockTwoEnds && line.length === 5) {
        const opp = player === 'X' ? 'O' : 'X';
        if (cells[end1] === opp && cells[end2] === opp) continue;
      }
      return line;
    }
  }
  return null;
}

function evaluatePoint(cells, r, c, player) {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  let total = 0;
  for (const [dr, dc] of dirs) {
    let count = 1;
    let openEnds = 0;

    let nr = r + dr;
    let nc = c + dc;
    while (cells[keyOf(nr, nc)] === player) {
      count++;
      nr += dr;
      nc += dc;
    }
    if (!cells[keyOf(nr, nc)]) openEnds++;

    nr = r - dr;
    nc = c - dc;
    while (cells[keyOf(nr, nc)] === player) {
      count++;
      nr -= dr;
      nc -= dc;
    }
    if (!cells[keyOf(nr, nc)]) openEnds++;

    if (count >= 5) total += 100000;
    else if (count === 4 && openEnds === 2) total += 20000;
    else if (count === 4 && openEnds === 1) total += 4000;
    else if (count === 3 && openEnds === 2) total += 2500;
    else if (count === 3 && openEnds === 1) total += 350;
    else if (count === 2 && openEnds === 2) total += 180;
    else if (count === 2 && openEnds === 1) total += 35;
    else total += openEnds * 4;
  }
  return total;
}

function pickCaroAIMove(cells, levelId) {
  const keys = Object.keys(cells);
  if (keys.length === 0) return [7, 7];

  const candidateSet = new Set();
  const candidates = [];

  for (const k of keys) {
    const [r, c] = k.split(',').map(Number);
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const nr = r + dr;
        const nc = c + dc;
        const nk = keyOf(nr, nc);
        if (!cells[nk] && !candidateSet.has(nk)) {
          candidateSet.add(nk);
          candidates.push([nr, nc]);
        }
      }
    }
  }

  if (candidates.length === 0) return [7, 7];
  if (levelId === 'easy' && Math.random() < 0.4) {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  const defWeight =
    levelId === 'easy'
      ? 0.55
      : levelId === 'normal'
      ? 0.85
      : levelId === 'hard'
      ? 1.05
      : levelId === 'super'
      ? 1.15
      : 1.25;

  let bestScore = -Infinity;
  let bestMoves = [];

  for (const [r, c] of candidates) {
    const atk = evaluatePoint(cells, r, c, 'O');
    const def = evaluatePoint(cells, r, c, 'X');
    let score = atk + def * defWeight;

    if (levelId === 'grandmaster' || levelId === 'super') {
      const nk = keyOf(r, c);
      cells[nk] = 'O';
      const nextAtk = evaluatePoint(cells, r, c, 'O');
      delete cells[nk];
      score += nextAtk * 0.25;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [[r, c]];
    } else if (score === bestScore) {
      bestMoves.push([r, c]);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

export default function CaroGame() {
  const [cells, setCells] = useState({}); // { "r,c": "X" | "O" }
  const [turn, setTurn] = useState('X');
  const [vsAI, setVsAI] = useState(true);
  const [aiLevel, setAiLevel] = useState('hard');
  const [blockTwoEnds, setBlockTwoEnds] = useState(false);
  const [history, setHistory] = useState([]);
  const [winLine, setWinLine] = useState(null);
  const [winner, setWinner] = useState(null);
  const [viewOffset, setViewOffset] = useState({ r: 0, c: 0 }); // top-left of 15x15 viewport
  const [flipKey, setFlipKey] = useState(0);

  const dragRef = useRef(null);
  const movedDuringDragRef = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setFlipKey((k) => k + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const lastMove = history[history.length - 1] || null;

  const ensureVisible = (r, c) => {
    setViewOffset((prev) => {
      let nr = prev.r;
      let nc = prev.c;
      if (r < prev.r + 1) nr = r - 2;
      else if (r > prev.r + VIEW_SIZE - 2) nr = r - VIEW_SIZE + 3;
      if (c < prev.c + 1) nc = c - 2;
      else if (c > prev.c + VIEW_SIZE - 2) nc = c - VIEW_SIZE + 3;
      if (nr === prev.r && nc === prev.c) return prev;
      return { r: nr, c: nc };
    });
  };

  const makeMove = (r, c, player) => {
    const nextCells = { ...cells, [keyOf(r, c)]: player };
    const nextHist = [...history, [r, c, player]];
    setCells(nextCells);
    setHistory(nextHist);
    ensureVisible(r, c);

    const line = checkWinAt(nextCells, r, c, player, blockTwoEnds);
    if (line) {
      setWinLine(line);
      setWinner(player);
      return;
    }
    setTurn(player === 'X' ? 'O' : 'X');
  };

  useEffect(() => {
    if (!vsAI || turn !== 'O' || winner) return;
    const timer = setTimeout(() => {
      const [r, c] = pickCaroAIMove({ ...cells }, aiLevel);
      makeMove(r, c, 'O');
    }, 260);
    return () => clearTimeout(timer);
  });

  const handleCellClick = (r, c) => {
    if (movedDuringDragRef.current) return;
    if (winner || cells[keyOf(r, c)] || (vsAI && turn === 'O')) return;
    makeMove(r, c, turn);
  };

  const handleUndo = () => {
    if (history.length === 0 || winner) return;
    const stepsBack = vsAI && turn === 'X' && history.length >= 2 ? 2 : 1;
    const nextHist = history.slice(0, history.length - stepsBack);
    const nextCells = {};
    nextHist.forEach(([r, c, p]) => {
      nextCells[keyOf(r, c)] = p;
    });
    setCells(nextCells);
    setHistory(nextHist);
    setTurn(nextHist.length % 2 === 0 ? 'X' : 'O');
  };

  const resetGame = (aiMode = vsAI) => {
    setVsAI(aiMode);
    setCells({});
    setTurn('X');
    setHistory([]);
    setWinLine(null);
    setWinner(null);
    setViewOffset({ r: 0, c: 0 });
  };

  const pan = (dr, dc) => {
    setViewOffset((prev) => ({ r: prev.r + dr, c: prev.c + dc }));
  };

  const isWinCell = (r, c) => winLine?.some(([wr, wc]) => wr === r && wc === c);

  const titleChars = 'Cờ Caro Vô Hạn'.split('').map((ch, i) => ({
    char: ch === ' ' ? '\u00A0' : ch,
    highlight: i >= 3,
  }));

  return (
    <div className="flex flex-col min-h-full pb-6 px-3 pt-3 text-slate-100">
      <style>{`
        @keyframes duchvLetterDrop {
          0% { opacity: 0; transform: translateY(-14px) rotateX(-80deg) scale(0.9); }
          65% { opacity: 1; transform: translateY(2px) rotateX(10deg) scale(1.03); }
          100% { opacity: 1; transform: translateY(0) rotateX(0deg) scale(1); }
        }
        .caro-letter-drop {
          display: inline-block;
          animation: duchvLetterDrop 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @keyframes caroPopIn {
          0% { transform: scale(0.4); opacity: 0.2; }
          70% { transform: scale(1.15); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        .caro-pop { animation: caroPopIn 0.22s ease-out both; }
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
              style={{ animationDelay: `${idx * 26}ms` }}
              className={`caro-letter-drop ${
                item.highlight ? 'text-sky-400' : 'text-white'
              }`}
            >
              {item.char}
            </span>
          ))}
        </h1>

        <span
          className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
            turn === 'X'
              ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
              : 'bg-rose-500/20 border-rose-400/50 text-rose-300'
          }`}
        >
          Lượt {turn}
        </span>
      </header>

      {/* Controls */}
      <div className="flex items-center justify-between gap-1.5 pt-3">
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          <button
            onClick={() => resetGame(true)}
            className={`py-2 px-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer transition ${
              vsAI
                ? 'bg-sky-500 text-slate-950 border-sky-400'
                : 'bg-slate-800/80 border-slate-700 text-slate-300'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Đấu Máy</span>
          </button>
          <button
            onClick={() => resetGame(false)}
            className={`py-2 px-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer transition ${
              !vsAI
                ? 'bg-sky-500 text-slate-950 border-sky-400'
                : 'bg-slate-800/80 border-slate-700 text-slate-300'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>2 Người</span>
          </button>
        </div>

        <button
          onClick={handleUndo}
          disabled={history.length === 0 || !!winner}
          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-slate-200 cursor-pointer"
          title="Lùi bước"
        >
          <Undo2 className="w-4 h-4" />
        </button>

        <button
          onClick={() => resetGame(vsAI)}
          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
          title="Ván mới"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* 5 AI Levels + Rule Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2">
        {vsAI && (
          <div className="flex flex-wrap gap-1">
            {AI_LEVELS.map((lv) => (
              <button
                key={lv.id}
                onClick={() => setAiLevel(lv.id)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                  aiLevel === lv.id
                    ? lv.id === 'grandmaster'
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-sky-400 text-slate-950 border-sky-300'
                    : 'bg-slate-800/70 border-slate-700 text-slate-300'
                }`}
              >
                {lv.label}
              </button>
            ))}
          </div>
        )}

        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-300 cursor-pointer ml-auto">
          <input
            type="checkbox"
            checked={blockTwoEnds}
            onChange={(e) => setBlockTwoEnds(e.target.checked)}
            className="accent-sky-400 w-3.5 h-3.5 cursor-pointer"
          />
          <span>Chặn 2 đầu</span>
        </label>
      </div>

      {/* Infinite Pan Controls */}
      <div className="flex items-center justify-between gap-1.5 pt-2">
        <div className="flex items-center gap-1">
          <button
            onClick={() => pan(0, -3)}
            title="Kéo sang trái"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => pan(-3, 0)}
            title="Kéo lên trên"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => pan(3, 0)}
            title="Kéo xuống dưới"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => pan(0, 3)}
            title="Kéo sang phải"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          onClick={() => setViewOffset({ r: 0, c: 0 })}
          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-sky-300 flex items-center gap-1 cursor-pointer"
        >
          <Crosshair className="w-3 h-3" />
          <span>Về tâm ({viewOffset.c}, {viewOffset.r})</span>
        </button>
      </div>

      {/* Draggable Infinite Viewport Grid (15x15 window) */}
      <div
        onPointerDown={(e) => {
          movedDuringDragRef.current = false;
          dragRef.current = { x: e.clientX, y: e.clientY, startR: viewOffset.r, startC: viewOffset.c };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          const dx = e.clientX - dragRef.current.x;
          const dy = e.clientY - dragRef.current.y;
          if (Math.hypot(dx, dy) > 14) {
            movedDuringDragRef.current = true;
            const stepPx = 24;
            const dc = -Math.round(dx / stepPx);
            const dr = -Math.round(dy / stepPx);
            setViewOffset({
              r: dragRef.current.startR + dr,
              c: dragRef.current.startC + dc,
            });
          }
        }}
        onPointerUp={() => {
          dragRef.current = null;
          setTimeout(() => {
            movedDuringDragRef.current = false;
          }, 30);
        }}
        onPointerCancel={() => {
          dragRef.current = null;
          movedDuringDragRef.current = false;
        }}
        className="mt-2 rounded-2xl bg-[#162033] border-2 border-slate-700 p-1.5 shadow-2xl touch-none select-none"
      >
        <div
          className="grid bg-slate-700/50 gap-[1px]"
          style={{ gridTemplateColumns: `repeat(${VIEW_SIZE}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: VIEW_SIZE }).map((_, ri) => {
            const r = viewOffset.r + ri;
            return Array.from({ length: VIEW_SIZE }).map((__, ci) => {
              const c = viewOffset.c + ci;
              const cell = cells[keyOf(r, c)];
              const isLast = lastMove && lastMove[0] === r && lastMove[1] === c;
              const winCell = isWinCell(r, c);
              return (
                <button
                  key={`${r}-${c}`}
                  onClick={() => handleCellClick(r, c)}
                  className={`aspect-square flex items-center justify-center relative select-none cursor-pointer transition-colors ${
                    winCell
                      ? 'bg-amber-400/35'
                      : isLast
                      ? 'bg-slate-800'
                      : 'bg-[#0F172A] hover:bg-slate-800/80'
                  }`}
                >
                  {cell === 'X' && (
                    <svg viewBox="0 0 24 24" className="w-[76%] h-[76%] caro-pop">
                      <line
                        x1="5"
                        y1="5"
                        x2="19"
                        y2="19"
                        stroke="#38BDF8"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                      <line
                        x1="19"
                        y1="5"
                        x2="5"
                        y2="19"
                        stroke="#38BDF8"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                    </svg>
                  )}
                  {cell === 'O' && (
                    <svg viewBox="0 0 24 24" className="w-[76%] h-[76%] caro-pop">
                      <circle
                        cx="12"
                        cy="12"
                        r="7"
                        fill="none"
                        stroke="#FB7185"
                        strokeWidth="3.2"
                      />
                    </svg>
                  )}
                  {isLast && (
                    <span className="absolute inset-0 ring-1 ring-inset ring-amber-400/70 pointer-events-none" />
                  )}
                </button>
              );
            });
          })}
        </div>
      </div>

      {/* Winner Banner */}
      {winner && (
        <div className="mt-3 rounded-2xl bg-sky-500/20 border border-sky-400/50 p-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-white">
            <Trophy className="w-4 h-4 text-amber-300" />
            <span>Quân {winner} thắng!</span>
          </div>
          <button
            onClick={() => resetGame(vsAI)}
            className="px-4 py-1.5 rounded-xl bg-sky-400 text-slate-950 font-extrabold text-xs cursor-pointer"
          >
            Ván mới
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
