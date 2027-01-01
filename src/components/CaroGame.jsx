import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Clock,
  Swords,
  Pause,
  Play,
  LogOut,
} from 'lucide-react';
import PvpRoomModal from './PvpRoomModal';
import PvpChatBox from './PvpChatBox';
import ConfirmLeaveModal from './ConfirmLeaveModal';
import { apiPvpRoom, apiGetPvpRoom, loadLocalUser } from '../utils/onlineApi';

const VIEW_SIZE = 15; // 15x15 viewport window sliding across infinite grid

const TIME_PRESETS = [
  { id: 0, label: 'Không giới hạn' },
  { id: 180, label: '3 phút' },
  { id: 300, label: '5 phút' },
  { id: 600, label: '10 phút' },
  { id: 900, label: '15 phút' },
];

function formatClock(sec) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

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

function getCaroCandidates(cells) {
  const keys = Object.keys(cells);
  if (keys.length === 0) return [[7, 7]];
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
  return candidates;
}

function scoreCandidatesFor(cells, candidates, player, defWeight) {
  const opp = player === 'O' ? 'X' : 'O';
  return candidates
    .map(([r, c]) => {
      const atk = evaluatePoint(cells, r, c, player);
      const def = evaluatePoint(cells, r, c, opp);
      return { r, c, atk, def, score: atk + def * defWeight };
    })
    .sort((a, b) => b.score - a.score);
}

function minimaxCaro(cells, depth, alpha, beta, maximizing, defWeight, branchLimit) {
  const candidates = getCaroCandidates(cells);
  const player = maximizing ? 'O' : 'X';
  const ranked = scoreCandidatesFor(cells, candidates, player, defWeight).slice(0, branchLimit);
  if (ranked.length === 0) return 0;

  if (ranked[0].atk >= 100000) return maximizing ? 900000 + depth * 1000 : -900000 - depth * 1000;
  if (depth <= 1) {
    const top = ranked[0];
    return maximizing ? top.score : -top.score;
  }

  if (maximizing) {
    let best = -Infinity;
    for (const item of ranked) {
      const nk = keyOf(item.r, item.c);
      cells[nk] = 'O';
      const ev = minimaxCaro(cells, depth - 1, alpha, beta, false, defWeight, branchLimit);
      delete cells[nk];
      if (ev > best) best = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const item of ranked) {
      const nk = keyOf(item.r, item.c);
      cells[nk] = 'X';
      const ev = minimaxCaro(cells, depth - 1, alpha, beta, true, defWeight, branchLimit);
      delete cells[nk];
      if (ev < best) best = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha) break;
    }
    return best;
  }
}

function pickCaroAIMove(cells, levelId) {
  const candidates = getCaroCandidates(cells);
  if (candidates.length === 0) return [7, 7];

  const defWeight =
    levelId === 'easy'
      ? 0.72
      : levelId === 'normal'
      ? 1.05
      : levelId === 'hard'
      ? 1.15
      : levelId === 'super'
      ? 1.25
      : 1.35;

  const ranked = scoreCandidatesFor(cells, candidates, 'O', defWeight);

  // Instant win or must-block-5
  if (ranked[0].atk >= 100000) return [ranked[0].r, ranked[0].c];
  const mustBlock = ranked.find((x) => x.def >= 100000);
  if (mustBlock && levelId !== 'easy') return [mustBlock.r, mustBlock.c];

  if (levelId === 'easy') {
    const pool = ranked.slice(0, Math.min(3, ranked.length));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return [pick.r, pick.c];
  }

  if (levelId === 'normal') {
    return [ranked[0].r, ranked[0].c];
  }

  const depth = levelId === 'hard' ? 2 : levelId === 'super' ? 3 : 4;
  const branchLimit = levelId === 'hard' ? 10 : levelId === 'super' ? 8 : 7;
  const rootPool = ranked.slice(0, branchLimit);

  let bestScore = -Infinity;
  let bestMoves = [];

  for (const item of rootPool) {
    const nk = keyOf(item.r, item.c);
    cells[nk] = 'O';
    const ev =
      item.score * 0.25 +
      minimaxCaro(cells, depth - 1, -Infinity, Infinity, false, defWeight, branchLimit);
    delete cells[nk];

    if (ev > bestScore) {
      bestScore = ev;
      bestMoves = [[item.r, item.c]];
    } else if (ev === bestScore) {
      bestMoves.push([item.r, item.c]);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

const CARO_SAVE_KEY = 'duchv_caro_save_v1';

function loadSavedCaro() {
  try {
    const raw = localStorage.getItem(CARO_SAVE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p?.cells || !Array.isArray(p?.history)) return null;
    return p;
  } catch {
    return null;
  }
}

export default function CaroGame() {
  const saved = React.useMemo(() => loadSavedCaro(), []);
  const [cells, setCells] = useState(() => saved?.cells || {}); // { "r,c": "X" | "O" }
  const [turn, setTurn] = useState(() => saved?.turn || 'X');
  const [vsAI, setVsAI] = useState(() => (saved ? !!saved.vsAI : true));
  const [aiLevel, setAiLevel] = useState(() => saved?.aiLevel || 'hard');
  const [blockTwoEnds, setBlockTwoEnds] = useState(() => !!saved?.blockTwoEnds);
  const [history, setHistory] = useState(() => saved?.history || []);
  const [winLine, setWinLine] = useState(() => saved?.winLine || null);
  const [winner, setWinner] = useState(() => saved?.winner || null);
  const [timeoutReason, setTimeoutReason] = useState(() => !!saved?.timeoutReason);
  const [timeLimit, setTimeLimit] = useState(() => saved?.timeLimit ?? 300);
  const [clocks, setClocks] = useState(() => saved?.clocks || { X: 300, O: 300 });
  const [viewOffset, setViewOffset] = useState(() => saved?.viewOffset || { r: 0, c: 0 }); // top-left of 15x15 viewport
  const [flipKey, setFlipKey] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(
        CARO_SAVE_KEY,
        JSON.stringify({
          cells,
          turn,
          vsAI,
          aiLevel,
          blockTwoEnds,
          history,
          winLine,
          winner,
          timeoutReason,
          timeLimit,
          clocks,
          viewOffset,
        })
      );
    } catch {
      // ignore
    }
  }, [cells, turn, vsAI, aiLevel, blockTwoEnds, history, winLine, winner, timeoutReason, timeLimit, clocks, viewOffset]);

  const dragRef = useRef(null);
  const movedDuringDragRef = useRef(false);

  const initialPvpRoom = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const p = new URLSearchParams(window.location.search);
    return p.get('pvpGame') === 'caro' ? p.get('pvpRoom') || '' : '';
  }, []);
  const [onlineUser, setOnlineUser] = useState(() => loadLocalUser());
  const [showPvpModal, setShowPvpModal] = useState(() => !!initialPvpRoom);
  const [pvpRoom, setPvpRoom] = useState(null);
  const [pvpMoveSeq, setPvpMoveSeq] = useState(0);
  const [pvpPaused, setPvpPaused] = useState(false);
  const [pvpChat, setPvpChat] = useState([]);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);

  const mySide = useMemo(() => {
    if (!pvpRoom || !onlineUser) return null;
    if (pvpRoom.players?.host?.key === onlineUser.key) return pvpRoom.players.host.side;
    if (pvpRoom.players?.guest?.key === onlineUser.key) return pvpRoom.players.guest.side;
    return null;
  }, [pvpRoom, onlineUser]);

  const handlePvpStarted = useCallback((room) => {
    setPvpRoom(room);
    setShowPvpModal(false);
    setVsAI(false);
    setCells(room.state?.cells || {});
    setTurn(room.state?.turn || 'X');
    setPvpMoveSeq(room.state?.moveSeq || 0);
    setHistory([]);
    setWinLine(null);
    setWinner(null);
    setTimeoutReason(false);
    setPvpPaused(!!room.pausedBy);
    setViewOffset({ r: 0, c: 0 });
    const dur = room.config?.durationSec || 0;
    setTimeLimit(dur);
    setClocks({
      X: Math.ceil((room.state?.hostMs ?? dur * 1000) / 1000),
      O: Math.ceil((room.state?.guestMs ?? dur * 1000) / 1000),
    });
  }, []);

  useEffect(() => {
    if (!pvpRoom?.code) return;
    const code = pvpRoom.code;
    const timer = setInterval(async () => {
      try {
        const data = await apiGetPvpRoom('caro', code);
        if (Array.isArray(data?.chat)) setPvpChat(data.chat);
        if (data?.room) {
          const r = data.room;
          setPvpRoom(r);
          setPvpPaused(!!r.pausedBy);
          if (r.state?.cells && r.state.moveSeq !== pvpMoveSeq) {
            setCells(r.state.cells);
            setTurn(r.state.turn);
            setPvpMoveSeq(r.state.moveSeq || 0);
            if (r.state.lastMove) {
              const [lr, lc, lp] = r.state.lastMove;
              setHistory((prev) => [...prev, [lr, lc, lp]]);
              ensureVisible(lr, lc);
              const line = checkWinAt(r.state.cells, lr, lc, lp, blockTwoEnds);
              if (line) setWinLine(line);
            }
          }
          if (r.config?.durationSec > 0 && r.state) {
            const elapsed =
              !r.pausedBy && r.status === 'playing' && r.state.lastTurnAt
                ? Math.max(0, (data.serverNow || Date.now()) - r.state.lastTurnAt)
                : 0;
            const xMs = r.state.turn === 'X' ? Math.max(0, r.state.hostMs - elapsed) : r.state.hostMs;
            const oMs = r.state.turn === 'O' ? Math.max(0, r.state.guestMs - elapsed) : r.state.guestMs;
            setClocks({ X: Math.ceil(xMs / 1000), O: Math.ceil(oMs / 1000) });
          }
          if (r.status === 'finished') {
            setTimeoutReason(r.winReason === 'timeout');
            if (r.winner === r.players.host.key) setWinner(r.players.host.side);
            else if (r.winner === r.players.guest?.key) setWinner(r.players.guest.side);
          } else if (r.status === 'playing' && winner) {
            handlePvpStarted(r);
          }
        }
      } catch {}
    }, 1200);
    return () => clearInterval(timer);
  }, [pvpRoom?.code, pvpMoveSeq, winner, blockTwoEnds, handlePvpStarted]);

  useEffect(() => {
    const t = setInterval(() => setFlipKey((k) => k + 1), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (pvpRoom || vsAI || winner || timeLimit <= 0 || history.length === 0) return;
    const timer = setInterval(() => {
      setClocks((prev) => {
        const cur = prev[turn];
        if (cur <= 1) {
          setTimeoutReason(true);
          setWinner(turn === 'X' ? 'O' : 'X');
          return { ...prev, [turn]: 0 };
        }
        return { ...prev, [turn]: cur - 1 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [vsAI, winner, timeLimit, turn, history.length]);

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
    let winnerSide = null;
    let winReason = null;
    if (line) {
      setWinLine(line);
      setWinner(player);
      winnerSide = player;
      winReason = 'five';
    } else {
      setTurn(player === 'X' ? 'O' : 'X');
    }

    if (pvpRoom && onlineUser) {
      setPvpMoveSeq((s) => s + 1);
      apiPvpRoom({
        action: 'move',
        game: 'caro',
        code: pvpRoom.code,
        userKey: onlineUser.key,
        cells: nextCells,
        lastMove: [r, c, player],
        winnerSide,
        winReason,
      })
        .then((d) => {
          if (d?.room) setPvpRoom(d.room);
        })
        .catch(() => {});
    }
  };

  useEffect(() => {
    if (pvpRoom || !vsAI || turn !== 'O' || winner) return;
    const timer = setTimeout(() => {
      const [r, c] = pickCaroAIMove({ ...cells }, aiLevel);
      makeMove(r, c, 'O');
    }, 260);
    return () => clearTimeout(timer);
  });

  const handleCellClick = (r, c) => {
    if (movedDuringDragRef.current) return;
    if (winner || pvpPaused || cells[keyOf(r, c)]) return;
    if (pvpRoom) {
      if (turn !== mySide) return;
    } else if (vsAI && turn === 'O') {
      return;
    }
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

  const resetGame = (aiMode = vsAI, nextTimeLimit = timeLimit) => {
    setVsAI(aiMode);
    setTimeLimit(nextTimeLimit);
    setClocks({ X: nextTimeLimit, O: nextTimeLimit });
    setCells({});
    setTurn('X');
    setHistory([]);
    setWinLine(null);
    setWinner(null);
    setTimeoutReason(false);
    setViewOffset({ r: 0, c: 0 });
  };

  const pan = (dr, dc) => {
    setViewOffset((prev) => ({ r: prev.r + dr, c: prev.c + dc }));
  };

  const isWinCell = (r, c) => winLine?.some(([wr, wc]) => wr === r && wc === c);

  const titleChars = 'Cờ Caro'.split('').map((ch, i) => ({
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
      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-3">
        <div className="grid grid-cols-3 gap-1.5 flex-1 min-w-[230px]">
          <button
            onClick={() => {
              setPvpRoom(null);
              resetGame(true);
            }}
            className={`py-2 px-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1 cursor-pointer transition ${
              !pvpRoom && vsAI
                ? 'bg-sky-500 text-slate-950 border-sky-400'
                : 'bg-slate-800/80 border-slate-700 text-slate-300'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Đấu Máy</span>
          </button>
          <button
            onClick={() => {
              setPvpRoom(null);
              resetGame(false);
            }}
            className={`py-2 px-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1 cursor-pointer transition ${
              !pvpRoom && !vsAI
                ? 'bg-sky-500 text-slate-950 border-sky-400'
                : 'bg-slate-800/80 border-slate-700 text-slate-300'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>2 Người</span>
          </button>
          <button
            onClick={() => setShowPvpModal(true)}
            className={`py-2 px-2 rounded-xl text-xs font-extrabold border flex items-center justify-center gap-1 cursor-pointer transition ${
              pvpRoom
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-amber-400/15 hover:bg-amber-400/25 border-amber-400/40 text-amber-300'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            <span>{pvpRoom ? `#${pvpRoom.code}` : '1vs1'}</span>
          </button>
        </div>

        {!pvpRoom ? (
          <>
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
          </>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              onClick={async () => {
                const next = !pvpPaused;
                setPvpPaused(next);
                try {
                  const d = await apiPvpRoom({
                    action: 'toggle_pause',
                    game: 'caro',
                    code: pvpRoom.code,
                    userKey: onlineUser.key,
                    userName: onlineUser.name,
                    paused: next,
                  });
                  if (d?.room) setPvpRoom(d.room);
                } catch {}
              }}
              className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              {pvpPaused ? <Play className="w-3.5 h-3.5 text-emerald-300" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{pvpPaused ? 'Tiếp' : 'Dừng'}</span>
            </button>
            <button
              onClick={() => setConfirmLeaveOpen(true)}
              className="px-2.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Thoát</span>
            </button>
          </div>
        )}
      </div>

      {/* 5 AI Levels + Rule Toggle OR 2P Time Control */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2">
        {vsAI ? (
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
        ) : (
          <div className="flex flex-wrap items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-sky-300 mr-0.5" />
            {TIME_PRESETS.map((tp) => (
              <button
                key={tp.id}
                onClick={() => resetGame(false, tp.id)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                  timeLimit === tp.id
                    ? 'bg-sky-400 text-slate-950 border-sky-300'
                    : 'bg-slate-800/70 border-slate-700 text-slate-300'
                }`}
              >
                {tp.label}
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

      {!vsAI && timeLimit > 0 && (
        <div className="grid grid-cols-2 gap-2 pt-2">
          <div
            className={`px-3 py-1.5 rounded-xl border flex items-center justify-between text-xs font-bold ${
              turn === 'X' && !winner
                ? 'bg-sky-500 text-slate-950 border-sky-300 shadow-md'
                : 'bg-slate-800/80 text-slate-300 border-slate-700'
            }`}
          >
            <span>Quân X</span>
            <span className="font-mono text-sm font-black">{formatClock(clocks.X)}</span>
          </div>
          <div
            className={`px-3 py-1.5 rounded-xl border flex items-center justify-between text-xs font-bold ${
              turn === 'O' && !winner
                ? 'bg-rose-500 text-white border-rose-300 shadow-md'
                : 'bg-slate-800/80 text-slate-300 border-slate-700'
            }`}
          >
            <span>Quân O</span>
            <span className="font-mono text-sm font-black">{formatClock(clocks.O)}</span>
          </div>
        </div>
      )}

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

      {/* Draggable Infinite Viewport Grid (15x15 window) + Side Chat */}
      <div className={pvpRoom ? 'mt-2 grid grid-cols-1 lg:grid-cols-[1fr_270px] gap-4 items-start' : ''}>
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
        className="mt-2 rounded-2xl bg-[#162033] border-2 border-slate-700 p-1.5 shadow-2xl touch-none select-none w-full max-w-[560px] mx-auto"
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

      {pvpRoom && onlineUser && (
        <PvpChatBox
          messages={pvpChat}
          currentUserKey={onlineUser.key}
          title={`Chat với ${
            pvpRoom.players?.host?.key === onlineUser.key
              ? pvpRoom.players?.guest?.name || 'đối thủ'
              : pvpRoom.players?.host?.name || 'đối thủ'
          }`}
          heightClass="h-[220px] lg:h-[320px]"
          onSend={async (text) => {
            const d = await apiPvpRoom({
              action: 'chat',
              game: 'caro',
              code: pvpRoom.code,
              userKey: onlineUser.key,
              userName: onlineUser.name,
              text,
            });
            if (Array.isArray(d?.chat)) setPvpChat(d.chat);
          }}
        />
      )}
      </div>

      {/* Winner Banner */}
      {winner && (
        <div className="mt-3 rounded-2xl bg-sky-500/20 border border-sky-400/50 p-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-white">
            <Trophy className="w-4 h-4 text-amber-300" />
            <span>
              {pvpRoom?.winReason === 'opponent_left'
                ? 'Đối thủ đã thoát — Bạn thắng!'
                : `Quân ${winner} thắng!${
                    timeoutReason ? ` (Quân ${winner === 'X' ? 'O' : 'X'} hết giờ)` : ''
                  }`}
            </span>
          </div>
          {pvpRoom ? (
            <button
              onClick={async () => {
                try {
                  const d = await apiPvpRoom({
                    action: 'rematch',
                    game: 'caro',
                    code: pvpRoom.code,
                  });
                  if (d?.room) handlePvpStarted(d.room);
                } catch {}
              }}
              className="px-4 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              Đấu lại
            </button>
          ) : (
            <button
              onClick={() => resetGame(vsAI)}
              className="px-4 py-1.5 rounded-xl bg-sky-400 text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              Ván mới
            </button>
          )}
        </div>
      )}

      {pvpPaused && !winner && (
        <div className="mt-2 rounded-xl bg-amber-500/20 border border-amber-400/40 px-3 py-2 text-xs font-bold text-amber-200 text-center">
          Trận đấu đang tạm dừng bởi {pvpRoom?.pausedBy?.name || 'đối thủ'}
        </div>
      )}

      {showPvpModal && (
        <PvpRoomModal
          game="caro"
          user={onlineUser}
          onUserChange={setOnlineUser}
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
              await apiPvpRoom({
                action: 'leave',
                game: 'caro',
                code: pvpRoom.code,
                userKey: onlineUser.key,
              });
            } catch {}
          }
          setPvpRoom(null);
          resetGame(true);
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
