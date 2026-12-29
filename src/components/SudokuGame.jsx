import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Lightbulb, Pencil, Eraser, Check, Trophy } from 'lucide-react';

const BEST_TIME_KEY = 'duchv_sudoku_best_v1';
const SAVE_KEY = 'duchv_sudoku_save_v1';

function loadSavedSudoku() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.gameData?.puzzle || !parsed?.board) return null;
    return parsed;
  } catch {
    return null;
  }
}

const DIFFICULTIES = [
  { id: 'easy', label: 'Dễ', removeCount: 36 },
  { id: 'medium', label: 'Trung bình', removeCount: 46 },
  { id: 'hard', label: 'Khó', removeCount: 54 },
];

function isValidPlacement(board, row, col, num) {
  for (let i = 0; i < 9; i++) {
    if (board[row][i] === num || board[i][col] === num) return false;
  }
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let r = br; r < br + 3; r++) {
    for (let c = bc; c < bc + 3; c++) {
      if (board[r][c] === num) return false;
    }
  }
  return true;
}

function generateSolvedBoard() {
  const board = Array.from({ length: 9 }, () => Array(9).fill(0));
  const fill = (pos) => {
    if (pos === 81) return true;
    const r = Math.floor(pos / 9);
    const c = pos % 9;
    const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (let i = nums.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [nums[i], nums[j]] = [nums[j], nums[i]];
    }
    for (const num of nums) {
      if (isValidPlacement(board, r, c, num)) {
        board[r][c] = num;
        if (fill(pos + 1)) return true;
        board[r][c] = 0;
      }
    }
    return false;
  };
  fill(0);
  return board;
}

function createPuzzle(removeCount) {
  const solution = generateSolvedBoard();
  const puzzle = solution.map((row) => [...row]);
  const coords = Array.from({ length: 81 }, (_, i) => [Math.floor(i / 9), i % 9]);
  for (let i = coords.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [coords[i], coords[j]] = [coords[j], coords[i]];
  }
  for (let i = 0; i < removeCount; i++) {
    const [r, c] = coords[i];
    puzzle[r][c] = 0;
  }
  return { puzzle, solution };
}

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function SudokuGame() {
  const initialSave = useMemo(() => loadSavedSudoku(), []);
  const [difficulty, setDifficulty] = useState(() => initialSave?.difficulty || 'easy');
  const [gameData, setGameData] = useState(() => initialSave?.gameData || createPuzzle(36));
  const [board, setBoard] = useState(
    () => initialSave?.board || gameData.puzzle.map((r) => [...r])
  );
  const [notes, setNotes] = useState(() => {
    if (Array.isArray(initialSave?.notes)) {
      return initialSave.notes.map((row) => row.map((arr) => new Set(arr)));
    }
    return Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => new Set()));
  });
  const [selected, setSelected] = useState(null); // [r, c]
  const [noteMode, setNoteMode] = useState(false);
  const [mistakes, setMistakes] = useState(() => initialSave?.mistakes || 0);
  const [hintsUsed, setHintsUsed] = useState(() => initialSave?.hintsUsed || 0);
  const [seconds, setSeconds] = useState(() => initialSave?.seconds || 0);
  const [won, setWon] = useState(() => !!initialSave?.won);
  const [bestTimes, setBestTimes] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(BEST_TIME_KEY)) || {};
    } catch {
      return {};
    }
  });
  const [flipKey, setFlipKey] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          difficulty,
          gameData,
          board,
          notes: notes.map((row) => row.map((s) => Array.from(s))),
          mistakes,
          hintsUsed,
          seconds,
          won,
        })
      );
    } catch {
      // ignore
    }
  }, [difficulty, gameData, board, notes, mistakes, hintsUsed, seconds, won]);

  useEffect(() => {
    const t = setInterval(() => setFlipKey((k) => k + 1), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (won) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [won]);

  const startNewGame = (diffId = difficulty) => {
    const cfg = DIFFICULTIES.find((d) => d.id === diffId) || DIFFICULTIES[0];
    const next = createPuzzle(cfg.removeCount);
    setDifficulty(diffId);
    setGameData(next);
    setBoard(next.puzzle.map((r) => [...r]));
    setNotes(Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => new Set())));
    setSelected(null);
    setMistakes(0);
    setHintsUsed(0);
    setSeconds(0);
    setWon(false);
  };

  const checkWin = (nextBoard) => {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (nextBoard[r][c] !== gameData.solution[r][c]) return false;
      }
    }
    return true;
  };

  const handleNumberInput = (num) => {
    if (won || !selected) return;
    const [r, c] = selected;
    if (gameData.puzzle[r][c] !== 0) return;

    if (noteMode) {
      setNotes((prev) => {
        const next = prev.map((row) => row.map((set) => new Set(set)));
        if (next[r][c].has(num)) next[r][c].delete(num);
        else next[r][c].add(num);
        return next;
      });
      return;
    }

    const nextBoard = board.map((row) => [...row]);
    nextBoard[r][c] = num;
    setBoard(nextBoard);

    if (num !== 0 && num !== gameData.solution[r][c]) {
      setMistakes((m) => m + 1);
    } else if (num !== 0) {
      setNotes((prev) => {
        const next = prev.map((row) => row.map((set) => new Set(set)));
        next[r][c].clear();
        return next;
      });
    }

    if (checkWin(nextBoard)) {
      setWon(true);
      const prevBest = bestTimes[difficulty];
      if (!prevBest || seconds < prevBest) {
        const updated = { ...bestTimes, [difficulty]: seconds };
        setBestTimes(updated);
        try {
          localStorage.setItem(BEST_TIME_KEY, JSON.stringify(updated));
        } catch {
          // ignore
        }
      }
    }
  };

  const handleHint = () => {
    if (won) return;
    let target = selected;
    if (!target || board[target[0]][target[1]] === gameData.solution[target[0]][target[1]]) {
      const empties = [];
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (board[r][c] !== gameData.solution[r][c]) empties.push([r, c]);
        }
      }
      if (empties.length === 0) return;
      target = empties[Math.floor(Math.random() * empties.length)];
    }
    const [r, c] = target;
    const nextBoard = board.map((row) => [...row]);
    nextBoard[r][c] = gameData.solution[r][c];
    setBoard(nextBoard);
    setSelected([r, c]);
    setHintsUsed((h) => h + 1);
    if (checkWin(nextBoard)) setWon(true);
  };

  const selectedVal = selected ? board[selected[0]][selected[1]] : 0;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        handleNumberInput(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        handleNumberInput(0);
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setNoteMode((v) => !v);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        setSelected((prev) => {
          if (!prev) return [0, 0];
          const [r, c] = prev;
          if (e.key === 'ArrowUp') return [Math.max(0, r - 1), c];
          if (e.key === 'ArrowDown') return [Math.min(8, r + 1), c];
          if (e.key === 'ArrowLeft') return [r, Math.max(0, c - 1)];
          return [r, Math.min(8, c + 1)];
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const remainingCounts = useMemo(() => {
    const counts = Array(10).fill(9);
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const v = board[r][c];
        if (v >= 1 && v <= 9 && v === gameData.solution[r][c]) {
          counts[v]--;
        }
      }
    }
    return counts;
  }, [board, gameData.solution]);

  const titleChars = 'Sudoku'.split('').map((ch, i) => ({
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
        .sudoku-letter-drop {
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
              className={`sudoku-letter-drop ${
                item.highlight ? 'text-cyan-400' : 'text-white'
              }`}
            >
              {item.char}
            </span>
          ))}
        </h1>

        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-rose-300">
            Lỗi: {mistakes}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-cyan-300 font-mono">
            {formatDuration(seconds)}
          </span>
        </div>
      </header>

      {/* Difficulty Bar */}
      <div className="flex items-center justify-between gap-1.5 pt-3">
        <div className="flex gap-1.5">
          {DIFFICULTIES.map((d) => (
            <button
              key={d.id}
              onClick={() => startNewGame(d.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                difficulty === d.id
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                  : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => startNewGame(difficulty)}
          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
          title="Ván mới"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Main Responsive Layout: 1-col mobile, 2-col full laptop */}
      <div className="pt-3 md:grid md:grid-cols-[minmax(0,500px)_280px] md:items-start md:justify-center md:gap-6">
        {/* 9x9 Grid */}
        <div className="rounded-2xl bg-slate-900/90 border-2 border-slate-600 overflow-hidden shadow-xl">
          <div className="grid grid-cols-9">
            {board.map((row, r) =>
              row.map((val, c) => {
                const isGiven = gameData.puzzle[r][c] !== 0;
                const isSelected = selected && selected[0] === r && selected[1] === c;
                const isRelated =
                  selected &&
                  !isSelected &&
                  (selected[0] === r ||
                    selected[1] === c ||
                    (Math.floor(selected[0] / 3) === Math.floor(r / 3) &&
                      Math.floor(selected[1] / 3) === Math.floor(c / 3)));
                const isSameNum = selectedVal !== 0 && val === selectedVal && !isSelected;
                const isWrong = !isGiven && val !== 0 && val !== gameData.solution[r][c];
                const cellNotes = notes[r][c];

                const borderRight =
                  c === 2 || c === 5
                    ? 'border-r-2 border-r-slate-500'
                    : c < 8
                    ? 'border-r border-r-slate-800'
                    : '';
                const borderBottom =
                  r === 2 || r === 5
                    ? 'border-b-2 border-b-slate-500'
                    : r < 8
                    ? 'border-b border-b-slate-800'
                    : '';

                return (
                  <button
                    key={`${r}-${c}`}
                    onClick={() => setSelected([r, c])}
                    className={`aspect-square flex items-center justify-center relative select-none cursor-pointer transition-colors ${borderRight} ${borderBottom} ${
                      isSelected
                        ? 'bg-cyan-500/35 ring-2 ring-inset ring-cyan-300'
                        : isWrong
                        ? 'bg-rose-500/25'
                        : isSameNum
                        ? 'bg-cyan-500/20'
                        : isRelated
                        ? 'bg-slate-800/80'
                        : 'bg-slate-900/60 hover:bg-slate-800/60'
                    }`}
                  >
                    {val !== 0 ? (
                      <span
                        className={`text-base sm:text-xl font-extrabold ${
                          isWrong
                            ? 'text-rose-400'
                            : isGiven
                            ? 'text-white'
                            : 'text-cyan-300'
                        }`}
                      >
                        {val}
                      </span>
                    ) : cellNotes.size > 0 ? (
                      <div className="grid grid-cols-3 grid-rows-3 w-full h-full p-0.5 text-[7px] sm:text-[9px] font-bold text-slate-400 leading-none place-items-center">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                          <span key={n}>{cellNotes.has(n) ? n : ''}</span>
                        ))}
                      </div>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column on Laptop: Controls + Number Pad */}
        <div className="space-y-3 pt-3 md:pt-0">
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => setNoteMode((v) => !v)}
              className={`py-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer transition hover:-translate-y-0.5 ${
                noteMode
                  ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                  : 'bg-slate-800/80 border-slate-700 text-slate-300'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Ghi chú {noteMode ? 'Bật' : 'Tắt'}</span>
            </button>

            <button
              onClick={() => handleNumberInput(0)}
              className="py-2.5 rounded-xl text-xs font-bold bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer transition hover:-translate-y-0.5"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Xóa ô</span>
            </button>

            <button
              onClick={handleHint}
              className="py-2.5 rounded-xl text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 flex items-center justify-center gap-1.5 cursor-pointer transition hover:-translate-y-0.5"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>Gợi ý ({hintsUsed})</span>
            </button>
          </div>

          <div className="grid grid-cols-9 md:grid-cols-3 gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
              const done = remainingCounts[num] <= 0;
              return (
                <button
                  key={num}
                  onClick={() => handleNumberInput(num)}
                  className={`py-2.5 md:py-3.5 rounded-xl border font-black text-base md:text-lg flex flex-col items-center justify-center transition hover:-translate-y-0.5 cursor-pointer ${
                    done
                      ? 'bg-slate-900/50 border-slate-800 text-slate-600'
                      : 'bg-slate-800 hover:bg-cyan-500/20 border-slate-700 hover:border-cyan-400/60 text-white'
                  }`}
                >
                  <span>{num}</span>
                  <span className="text-[9px] font-semibold text-slate-400">
                    {Math.max(0, remainingCounts[num])}
                  </span>
                </button>
              );
            })}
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
          <div className="w-full max-w-[330px] rounded-3xl bg-[#1E293B] border border-cyan-400/50 p-6 text-center space-y-4 shadow-2xl">
            <Trophy className="w-12 h-12 text-amber-400 mx-auto" />
            <div className="space-y-1">
              <h3 className="text-xl font-black text-white">Hoàn thành Sudoku!</h3>
              <p className="text-xs text-slate-300">
                Thời gian: <strong className="text-cyan-300">{formatDuration(seconds)}</strong> •
                Lỗi: <strong>{mistakes}</strong>
              </p>
            </div>
            <button
              onClick={() => startNewGame(difficulty)}
              className="w-full py-3 rounded-2xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-extrabold text-sm cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>Chơi ván mới</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
