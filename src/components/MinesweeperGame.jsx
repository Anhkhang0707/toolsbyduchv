import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Flag, Shovel, Trophy, X, Swords, Pause, Play, LogOut } from 'lucide-react';
import ArenaLobbyModal from './ArenaLobbyModal';
import ConfirmLeaveModal from './ConfirmLeaveModal';
import { apiArenaRoom, apiGetArenaRoom, loadLocalUser } from '../utils/onlineApi';

const LEVELS = [
  { id: 'easy', label: 'Dễ (9×9)', rows: 9, cols: 9, mines: 14 },
  { id: 'medium', label: 'Vừa (12×12)', rows: 12, cols: 12, mines: 32 },
  { id: 'hard', label: 'Khó (16×16)', rows: 16, cols: 16, mines: 58 },
  { id: 'extreme', label: 'Siêu khó (16×22)', rows: 16, cols: 22, mines: 85 },
];

const NUM_COLORS = {
  1: 'text-sky-400 drop-shadow-[0_1px_2px_rgba(56,189,248,0.5)]',
  2: 'text-emerald-400 drop-shadow-[0_1px_2px_rgba(52,211,153,0.5)]',
  3: 'text-rose-400 drop-shadow-[0_1px_2px_rgba(251,113,133,0.5)]',
  4: 'text-violet-400 drop-shadow-[0_1px_2px_rgba(167,139,250,0.5)]',
  5: 'text-amber-400 drop-shadow-[0_1px_2px_rgba(251,191,36,0.5)]',
  6: 'text-cyan-300 drop-shadow-[0_1px_2px_rgba(103,232,249,0.5)]',
  7: 'text-pink-400 drop-shadow-[0_1px_2px_rgba(244,114,182,0.5)]',
  8: 'text-slate-100 drop-shadow-[0_1px_2px_rgba(255,255,255,0.45)]',
};

function Mine3DGraphic({ exploded }) {
  const spikes = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  return (
    <svg viewBox="0 0 44 44" className={`w-[86%] h-[86%] overflow-visible ${exploded ? 'scale-115' : ''}`}>
      <defs>
        <radialGradient id="mineSphere3d" cx="34%" cy="28%" r="68%">
          <stop offset="0%" stopColor="#cbd5e1" />
          <stop offset="28%" stopColor="#475569" />
          <stop offset="70%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#020617" />
        </radialGradient>
        <linearGradient id="spikeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={exploded ? '#fef08a' : '#94a3b8'} />
          <stop offset="50%" stopColor={exploded ? '#f97316' : '#334155'} />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>
        <radialGradient id="blastFireGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="30%" stopColor="#fde047" />
          <stop offset="65%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#dc2626" stopOpacity="0" />
        </radialGradient>
      </defs>

      {exploded && <circle cx="22" cy="22" r="22" fill="url(#blastFireGrad)" />}

      {/* Shadow */}
      <ellipse cx="23" cy="35.5" rx="11" ry="3.6" fill="rgba(0,0,0,0.5)" />

      {/* 12 Sharp 3D Naval Mine Spikes */}
      {spikes.map((deg) => (
        <g key={deg} transform={`rotate(${deg} 22 22)`}>
          <polygon
            points="20.2,11 22,2.2 23.8,11"
            fill="url(#spikeGrad)"
            stroke={exploded ? '#fef9c3' : '#1e293b'}
            strokeWidth="0.6"
          />
          <circle cx="22" cy="2.6" r="1.05" fill={exploded ? '#ffffff' : '#e2e8f0'} />
        </g>
      ))}

      {/* Main 3D Metallic Hull */}
      <circle
        cx="22"
        cy="22"
        r="11.2"
        fill="url(#mineSphere3d)"
        stroke={exploded ? '#fde047' : '#64748b'}
        strokeWidth="1.2"
      />
      {/* Equatorial Rivet Band */}
      <ellipse cx="22" cy="22" rx="10.8" ry="3.2" fill="none" stroke="rgba(148,163,184,0.35)" strokeWidth="1" />
      <circle cx="16" cy="23.8" r="0.9" fill="#94a3b8" />
      <circle cx="22" cy="25" r="0.9" fill="#94a3b8" />
      <circle cx="28" cy="23.8" r="0.9" fill="#94a3b8" />

      {/* Specular Gloss & Danger Core */}
      <ellipse cx="17.5" cy="17.2" rx="3.8" ry="2.3" transform="rotate(-28 17.5 17.2)" fill="#ffffff" opacity="0.88" />
      <circle cx="24" cy="20.5" r="2.2" fill={exploded ? '#fef08a' : '#ef4444'} opacity={exploded ? 1 : 0.78} />
    </svg>
  );
}

function Flag3DGraphic() {
  return (
    <svg viewBox="0 0 36 36" className="w-[74%] h-[74%] drop-shadow-[0_2px_3px_rgba(0,0,0,0.55)]">
      <defs>
        <linearGradient id="flagCloth3d" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fb7185" />
          <stop offset="55%" stopColor="#e11d48" />
          <stop offset="100%" stopColor="#881337" />
        </linearGradient>
      </defs>
      {/* Base shadow */}
      <ellipse cx="18" cy="30" rx="8" ry="2.4" fill="rgba(0,0,0,0.45)" />
      {/* 3D Pedestal */}
      <path d="M10 29 L26 29 L23 26 L13 26 Z" fill="#1e293b" stroke="#475569" strokeWidth="1" />
      {/* Pole */}
      <rect x="13" y="6" width="2.6" height="21" rx="1.3" fill="#e2e8f0" />
      {/* Flag Cloth */}
      <path d="M15.5 7 L29 12.5 L15.5 18.5 Z" fill="url(#flagCloth3d)" stroke="#fecdd3" strokeWidth="0.8" />
      {/* Pole Top Ball */}
      <circle cx="14.3" cy="6" r="2" fill="#facc15" />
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

function createSeededRng(seed) {
  let s = (seed >>> 0) || 123456;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function placeMines(grid, rows, cols, mines, safeR, safeC, seed = null) {
  const rng = seed ? createSeededRng(seed) : Math.random;
  const next = grid.map((row) => row.map((cell) => ({ ...cell })));
  let placed = 0;
  while (placed < mines) {
    const r = Math.floor(rng() * rows);
    const c = Math.floor(rng() * cols);
    if (next[r][c].mine) continue;
    if (safeR >= 0 && safeC >= 0 && Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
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

const MINE_SAVE_KEY = 'duchv_minesweeper_save_v1';

function loadSavedMines() {
  try {
    const raw = localStorage.getItem(MINE_SAVE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p?.levelId || !Array.isArray(p.grid)) return null;
    return p;
  } catch {
    return null;
  }
}

export default function MinesweeperGame() {
  const saved = React.useMemo(() => loadSavedMines(), []);
  const [levelId, setLevelId] = useState(() => saved?.levelId || 'easy');
  const level = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
  const [grid, setGrid] = useState(() => saved?.grid || createEmptyGrid(level.rows, level.cols));
  const [firstClick, setFirstClick] = useState(() => (saved ? !!saved.firstClick : true));
  const [flagMode, setFlagMode] = useState(false);
  const [status, setStatus] = useState(() => saved?.status || 'playing');
  const [seconds, setSeconds] = useState(() => saved?.seconds || 0);
  const [flipKey, setFlipKey] = useState(0);

  const initialPvpRoom = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const p = new URLSearchParams(window.location.search);
    return p.get('arenaGame') === 'minesweeper' ? p.get('arenaRoom') || '' : '';
  }, []);
  const [onlineUser, setOnlineUser] = useState(() => loadLocalUser());
  const [showPvpModal, setShowPvpModal] = useState(() => !!initialPvpRoom);
  const [pvpRoom, setPvpRoom] = useState(null);
  const [pvpPaused, setPvpPaused] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [pvpTimeLeft, setPvpTimeLeft] = useState(0);

  const handlePvpStarted = useCallback((room, serverNow) => {
    const lvId = room.config?.levelId || 'medium';
    const lv = LEVELS.find((l) => l.id === lvId) || LEVELS[1];
    const seededBoard = placeMines(
      createEmptyGrid(lv.rows, lv.cols),
      lv.rows,
      lv.cols,
      lv.mines,
      -1,
      -1,
      room.seed || 12345
    );
    setPvpRoom(room);
    setShowPvpModal(false);
    setLevelId(lv.id);
    setGrid(seededBoard);
    setFirstClick(false);
    setStatus('playing');
    setSeconds(0);
    setPvpPaused(!!room.pausedBy);
    const dur = room.config?.durationSec || 300;
    const skew = serverNow ? Date.now() - serverNow : 0;
    const elapsed = room.startedAt ? Math.floor((Date.now() - skew - room.startedAt) / 1000) : 0;
    setPvpTimeLeft(Math.max(0, dur - elapsed));
  }, []);

  useEffect(() => {
    if (!pvpRoom?.code) return;
    const code = pvpRoom.code;
    const curSeed = pvpRoom.seed;
    const timer = setInterval(async () => {
      try {
        const data = await apiGetArenaRoom('minesweeper', code);
        if (data?.room) {
          const r = data.room;
          if (r.seed !== curSeed && r.status === 'playing') {
            handlePvpStarted(r, data.serverNow);
            return;
          }
          if (r.status === 'waiting') {
            setPvpRoom(r);
            setShowPvpModal(true);
            return;
          }
          setPvpRoom(r);
          setPvpPaused(!!r.pausedBy);
          if (!r.pausedBy && r.startedAt && data.serverNow && r.config?.durationSec > 0) {
            const elapsed = Math.floor((data.serverNow - r.startedAt) / 1000);
            setPvpTimeLeft(Math.max(0, r.config.durationSec - elapsed));
          }
          if (r.status === 'finished' && status === 'playing') {
            setStatus(r.winner === onlineUser?.key ? 'won' : 'lost');
          }
        }
      } catch {}
    }, 1200);
    return () => clearInterval(timer);
  }, [pvpRoom?.code, pvpRoom?.seed, status, onlineUser?.key, handlePvpStarted]);

  useEffect(() => {
    try {
      localStorage.setItem(
        MINE_SAVE_KEY,
        JSON.stringify({ levelId, grid, firstClick, status, seconds })
      );
    } catch {
      // ignore
    }
  }, [levelId, grid, firstClick, status, seconds]);

  useEffect(() => {
    const t = setInterval(() => setFlipKey((k) => k + 1), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (status !== 'playing' || firstClick || pvpPaused) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [status, firstClick, pvpPaused]);

  const startNewGame = (newLevelId = levelId) => {
    const lv = LEVELS.find((l) => l.id === newLevelId) || LEVELS[0];
    setLevelId(lv.id);
    setGrid(createEmptyGrid(lv.rows, lv.cols));
    setFirstClick(true);
    setStatus('playing');
    setSeconds(0);
  };

  const checkWin = (board, rows, cols, mines) => {
    let hiddenSafe = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!board[r][c].revealed && !board[r][c].mine) hiddenSafe++;
      }
    }
    return hiddenSafe === 0;
  };

  const toggleFlag = (r, c) => {
    if (status !== 'playing') return;
    setGrid((prev) => {
      if (prev[r][c].revealed) return prev;
      const next = prev.map((row) => row.map((cell) => ({ ...cell })));
      next[r][c].flagged = !next[r][c].flagged;
      return next;
    });
  };

  const handleCellClick = (r, c) => {
    if (status !== 'playing' || pvpPaused) return;
    if (flagMode) {
      toggleFlag(r, c);
      return;
    }

    let working = grid;
    if (firstClick) {
      working = placeMines(grid, level.rows, level.cols, level.mines, r, c);
      setFirstClick(false);
    }

    const target = working[r][c];
    if (target.flagged || target.revealed) return;

    if (target.mine) {
      const lostBoard = working.map((row, rr) =>
        row.map((cell, cc) => ({
          ...cell,
          revealed: cell.mine ? true : cell.revealed,
          exploded: rr === r && cc === c,
        }))
      );
      setGrid(lostBoard);
      setStatus('lost');
      if (pvpRoom && onlineUser) {
        const opened = lostBoard.flat().filter((x) => x.revealed && !x.mine).length;
        apiArenaRoom({
          action: 'sync',
          game: 'minesweeper',
          code: pvpRoom.code,
          userKey: onlineUser.key,
          score: opened,
          progress: opened,
          status: 'lost',
        })
          .then((d) => d?.room && setPvpRoom(d.room))
          .catch(() => {});
      }
      return;
    }

    const next = revealFlood(working, level.rows, level.cols, r, c);
    setGrid(next);
    const won = checkWin(next, level.rows, level.cols, level.mines);
    if (won) setStatus('won');

    if (pvpRoom && onlineUser) {
      const openedCount = next.flat().filter((x) => x.revealed && !x.mine).length;
      apiArenaRoom({
        action: 'sync',
        game: 'minesweeper',
        code: pvpRoom.code,
        userKey: onlineUser.key,
        score: openedCount,
        progress: openedCount,
        status: won ? 'won' : 'playing',
      })
        .then((d) => d?.room && setPvpRoom(d.room))
        .catch(() => {});
    }
  };

  const flagCount = grid.flat().filter((c) => c.flagged).length;
  const minesLeft = level.mines - flagCount;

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
          15% { transform: translate(-6px, -4px); }
          30% { transform: translate(6px, 4px); }
          45% { transform: translate(-5px, 3px); }
          60% { transform: translate(5px, -3px); }
          75% { transform: translate(-3px, 2px); }
        }
        @keyframes mineCellPop {
          0% { transform: scale(0.75); opacity: 0.5; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes mineBlastPulse {
          0% { box-shadow: 0 0 0 0 rgba(249, 115, 22, 0.95); transform: scale(1.05); }
          70% { box-shadow: 0 0 0 18px rgba(239, 68, 68, 0); transform: scale(1.12); }
          100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); transform: scale(1.05); }
        }
        .mine-board-shake { animation: mineBoardShake 0.48s ease-out; }
        .mine-cell-pop { animation: mineCellPop 0.16s ease-out; }
        .mine-blast { animation: mineBlastPulse 0.9s ease-out infinite; }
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

        <div className="flex flex-wrap items-center gap-1.5">
          {!pvpRoom &&
            LEVELS.map((l) => (
              <button
                key={l.id}
                onClick={() => startNewGame(l.id)}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                  levelId === l.id
                    ? 'bg-emerald-400 text-slate-950 border-emerald-300 shadow-[0_3px_0_#047857]'
                    : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                {l.label}
              </button>
            ))}
          <button
            onClick={() => setShowPvpModal(true)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border flex items-center gap-1 cursor-pointer transition ${
              pvpRoom
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-amber-400/15 hover:bg-amber-400/25 border-amber-400/40 text-amber-300'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            <span>{pvpRoom ? `PvP #${pvpRoom.code}` : 'PvP'}</span>
          </button>
          {pvpRoom && (
            <>
              <button
                onClick={async () => {
                  const next = !pvpPaused;
                  setPvpPaused(next);
                  try {
                    const d = await apiArenaRoom({
                      action: 'toggle_pause',
                      game: 'minesweeper',
                      code: pvpRoom.code,
                      userKey: onlineUser.key,
                      userName: onlineUser.name,
                      paused: next,
                    });
                    if (d?.room) setPvpRoom(d.room);
                  } catch {}
                }}
                className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
              >
                {pvpPaused ? <Play className="w-3 h-3 text-emerald-300" /> : <Pause className="w-3 h-3" />}
                <span>{pvpPaused ? 'Tiếp' : 'Dừng'}</span>
              </button>
              <button
                onClick={() => setConfirmLeaveOpen(true)}
                className="px-2 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-[11px] font-bold text-rose-200 flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                <span>Thoát</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Live Multi-Player PvP Scoreboard */}
      {pvpRoom && Array.isArray(pvpRoom.players) && (
        <div className="mt-2 rounded-xl bg-slate-900/90 border border-amber-400/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {pvpRoom.players.map((p) => {
              const totalSafe = level.rows * level.cols - level.mines;
              const isMe = p.key === onlineUser?.key;
              return (
                <span
                  key={p.key}
                  className={`px-2 py-0.5 rounded-lg border font-bold ${
                    p.status === 'left' || p.status === 'lost'
                      ? 'bg-rose-950/60 border-rose-500/40 text-rose-300'
                      : isMe
                      ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                      : 'bg-slate-800 border-slate-700 text-slate-200'
                  }`}
                >
                  {p.name}: {p.status === 'left' ? 'Đã thoát' : p.status === 'lost' ? '💥 Nổ mìn' : `${p.score || 0}/${totalSafe}`}
                </span>
              );
            })}
          </div>
          {pvpRoom.config?.durationSec > 0 && (
            <span className="font-mono font-black text-amber-300">
              {String(Math.floor(pvpTimeLeft / 60)).padStart(2, '0')}:{String(pvpTimeLeft % 60).padStart(2, '0')}
            </span>
          )}
        </div>
      )}

      {/* 3D Console Header */}
      <div className="mt-3 rounded-2xl bg-gradient-to-b from-slate-800 to-slate-900 border-t border-slate-600/70 border-b-4 border-b-slate-950 px-4 py-2.5 flex items-center justify-between shadow-lg">
        <div className="px-2.5 py-1 rounded-lg bg-black border border-slate-700 shadow-[inset_0_2px_6px_rgba(0,0,0,0.9)] font-mono text-lg font-black text-rose-500 tracking-widest min-w-[58px] text-center">
          {String(Math.max(-99, Math.min(999, minesLeft))).padStart(3, '0')}
        </div>

        <button
          onClick={() => startNewGame(levelId)}
          title="Chơi ván mới"
          className="w-11 h-11 rounded-xl bg-gradient-to-b from-slate-600 to-slate-800 border-t-2 border-l-2 border-slate-400/80 border-b-4 border-r-2 border-b-slate-950 border-r-slate-950 text-xl flex items-center justify-center active:translate-y-0.5 active:border-b-2 transition cursor-pointer shadow-md"
        >
          {status === 'won' ? '😎' : status === 'lost' ? '😵' : '🙂'}
        </button>

        <div className="px-2.5 py-1 rounded-lg bg-black border border-slate-700 shadow-[inset_0_2px_6px_rgba(0,0,0,0.9)] font-mono text-lg font-black text-rose-500 tracking-widest min-w-[58px] text-center">
          {String(Math.min(999, seconds)).padStart(3, '0')}
        </div>
      </div>

      {/* Mode toggle for mobile (Dig / Flag) */}
      <div className="grid grid-cols-2 gap-2 pt-3">
        <button
          onClick={() => setFlagMode(false)}
          className={`py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer transition ${
            !flagMode
              ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-[0_3px_0_#0369a1]'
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
              ? 'bg-rose-500/25 border-rose-400 text-rose-200 shadow-[0_3px_0_#9f1239]'
              : 'bg-slate-800/70 border-slate-700 text-slate-400'
          }`}
        >
          <Flag className="w-3.5 h-3.5" />
          <span>Cắm cờ</span>
        </button>
      </div>

      {/* 3D Board */}
      <div
        className={`mt-3 rounded-2xl bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 border-2 border-slate-600/80 p-2.5 shadow-[0_16px_34px_rgba(0,0,0,0.65),inset_0_2px_4px_rgba(255,255,255,0.1)] w-full max-w-[560px] mx-auto ${
          status === 'lost' ? 'mine-board-shake' : ''
        }`}
      >
        <div
          className="grid gap-[3px] p-1 rounded-xl bg-slate-950/90 shadow-[inset_0_4px_10px_rgba(0,0,0,0.85)]"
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
                  style={
                    !cell.revealed && !cell.exploded
                      ? {
                          background: 'linear-gradient(145deg, #64748b 0%, #475569 55%, #334155 100%)',
                          boxShadow:
                            'inset 1.5px 1.5px 0 rgba(255,255,255,0.45), inset -1.5px -2px 0 rgba(15,23,42,0.8), 0 2px 3px rgba(0,0,0,0.45)',
                        }
                      : cell.revealed && !cell.exploded && !cell.mine && !wrongFlag
                      ? {
                          background: 'linear-gradient(145deg, #0b1220 0%, #162238 100%)',
                          boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.75)',
                        }
                      : undefined
                  }
                  className={`aspect-square rounded-[5px] flex items-center justify-center font-black select-none transition-all duration-100 cursor-pointer relative ${
                    level.cols >= 14 ? 'text-[10px]' : 'text-xs sm:text-sm'
                  } ${
                    cell.exploded
                      ? 'bg-gradient-to-br from-amber-400 via-orange-600 to-rose-700 border border-amber-200 mine-blast z-10'
                      : cell.revealed
                      ? cell.mine
                        ? 'bg-rose-950/85 border border-rose-500/60 mine-cell-pop shadow-inner'
                        : wrongFlag
                        ? 'bg-rose-900/60 border border-rose-500/50'
                        : 'border border-slate-800/80 mine-cell-pop'
                      : 'hover:brightness-110 active:translate-y-[1px] active:brightness-95'
                  }`}
                >
                  {cell.revealed ? (
                    wrongFlag ? (
                      <X className="w-4 h-4 text-rose-400 stroke-[3]" />
                    ) : cell.mine ? (
                      <Mine3DGraphic exploded={cell.exploded} />
                    ) : cell.adj > 0 ? (
                      <span className={NUM_COLORS[cell.adj] || 'text-white'}>{cell.adj}</span>
                    ) : null
                  ) : cell.flagged ? (
                    <Flag3DGraphic />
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
            <span>
              {pvpRoom?.winReason === 'opponent_left'
                ? 'Đối thủ đã thoát — Bạn thắng!'
                : status === 'won'
                ? `Chiến thắng! (${seconds}s)`
                : pvpRoom?.winReason === 'cleared'
                ? 'Đối thủ đã mở xong trước!'
                : 'Nổ mìn rồi!'}
            </span>
          </div>
          {pvpRoom ? (
            <div className="flex gap-1.5">
              <button
                onClick={async () => {
                  try {
                    const d = await apiArenaRoom({ action: 'back_to_lobby', game: 'minesweeper', code: pvpRoom.code });
                    if (d?.room) {
                      setPvpRoom(d.room);
                      setShowPvpModal(true);
                    }
                  } catch {}
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs cursor-pointer"
              >
                Về phòng
              </button>
              <button
                onClick={async () => {
                  try {
                    const d = await apiArenaRoom({ action: 'rematch', game: 'minesweeper', code: pvpRoom.code });
                    if (d?.room) handlePvpStarted(d.room, d.serverNow);
                  } catch {}
                }}
                className="px-3.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer"
              >
                Đấu lại
              </button>
            </div>
          ) : (
            <button
              onClick={() => startNewGame(levelId)}
              className="px-3.5 py-1.5 rounded-xl bg-white text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              Chơi lại
            </button>
          )}
        </div>
      )}

      {pvpPaused && status === 'playing' && (
        <div className="mt-2 rounded-xl bg-amber-500/20 border border-amber-400/40 px-3 py-2 text-xs font-bold text-amber-200 text-center">
          Trận đấu đang tạm dừng bởi {pvpRoom?.pausedBy?.name || 'đối thủ'}
        </div>
      )}

      {showPvpModal && (
        <ArenaLobbyModal
          game="minesweeper"
          user={onlineUser}
          onUserChange={setOnlineUser}
          room={pvpRoom}
          initialRoomCode={initialPvpRoom}
          onRoomStarted={handlePvpStarted}
          onClose={() => setShowPvpModal(false)}
        />
      )}

      <ConfirmLeaveModal
        open={confirmLeaveOpen}
        onCancel={() => setConfirmLeaveOpen(false)}
        onConfirm={async () => {
          setConfirmLeaveOpen(false);
          if (pvpRoom && onlineUser) {
            try {
              await apiArenaRoom({
                action: 'leave',
                game: 'minesweeper',
                code: pvpRoom.code,
                userKey: onlineUser.key,
              });
            } catch {}
          }
          setPvpRoom(null);
          startNewGame(levelId);
        }}
      />

      {/* Footer */}
      <footer className="pt-6 pb-1 text-center">
        <p className="text-[11px] font-medium text-slate-500 tracking-wide">
          Designed &amp; Developed by <span className="text-slate-300 font-semibold">Duchv</span>
        </p>
      </footer>
    </div>
  );
}
