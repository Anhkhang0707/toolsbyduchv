import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RotateCcw, Bot, Users, Trophy, Undo2, Clock, Swords, Pause, Play, LogOut } from 'lucide-react';
import PvpRoomModal from './PvpRoomModal';
import PvpChatBox from './PvpChatBox';
import ConfirmLeaveModal from './ConfirmLeaveModal';
import { apiPvpRoom, apiGetPvpRoom, loadLocalUser } from '../utils/onlineApi';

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

// r: Red (bottom, rows 5..9), b: Black (top, rows 0..4)
// Types: K (Tuong), A (Si), E (Tuong/Ele), R (Xe), H (Ma), C (Phao), P (Tot)
const PIECE_LABELS = {
  rK: '帥',
  rA: '仕',
  rE: '相',
  rR: '俥',
  rH: '傌',
  rC: '炮',
  rP: '兵',
  bK: '將',
  bA: '士',
  bE: '象',
  bR: '車',
  bH: '馬',
  bC: '砲',
  bP: '卒',
};

const PIECE_VALUES = { K: 10000, R: 900, C: 450, H: 400, E: 200, A: 200, P: 100 };

function createInitialBoard() {
  return [
    ['bR', 'bH', 'bE', 'bA', 'bK', 'bA', 'bE', 'bH', 'bR'],
    [null, null, null, null, null, null, null, null, null],
    [null, 'bC', null, null, null, null, null, 'bC', null],
    ['bP', null, 'bP', null, 'bP', null, 'bP', null, 'bP'],
    [null, null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null, null],
    ['rP', null, 'rP', null, 'rP', null, 'rP', null, 'rP'],
    [null, 'rC', null, null, null, null, null, 'rC', null],
    [null, null, null, null, null, null, null, null, null],
    ['rR', 'rH', 'rE', 'rA', 'rK', 'rA', 'rE', 'rH', 'rR'],
  ];
}

const inBounds = (r, c) => r >= 0 && r < 10 && c >= 0 && c < 9;
const inPalace = (r, c, color) =>
  c >= 3 && c <= 5 && (color === 'r' ? r >= 7 && r <= 9 : r >= 0 && r <= 2);

function getPseudoMoves(board, r, c) {
  const piece = board[r][c];
  if (!piece) return [];
  const color = piece[0];
  const type = piece[1];
  const moves = [];

  if (type === 'K') {
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inPalace(nr, nc, color) && (!board[nr][nc] || board[nr][nc][0] !== color)) {
        moves.push([nr, nc]);
      }
    }
  } else if (type === 'A') {
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inPalace(nr, nc, color) && (!board[nr][nc] || board[nr][nc][0] !== color)) {
        moves.push([nr, nc]);
      }
    }
  } else if (type === 'E') {
    for (const [dr, dc] of [[-2, -2], [-2, 2], [2, -2], [2, 2]]) {
      const nr = r + dr;
      const nc = c + dc;
      const mr = r + dr / 2;
      const mc = c + dc / 2;
      if (!inBounds(nr, nc)) continue;
      if (color === 'r' && nr < 5) continue;
      if (color === 'b' && nr > 4) continue;
      if (!board[mr][mc] && (!board[nr][nc] || board[nr][nc][0] !== color)) {
        moves.push([nr, nc]);
      }
    }
  } else if (type === 'H') {
    const horseSteps = [
      [-2, -1, -1, 0], [-2, 1, -1, 0],
      [2, -1, 1, 0], [2, 1, 1, 0],
      [-1, -2, 0, -1], [1, -2, 0, -1],
      [-1, 2, 0, 1], [1, 2, 0, 1],
    ];
    for (const [dr, dc, lr, lc] of horseSteps) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && !board[r + lr][c + lc] && (!board[nr][nc] || board[nr][nc][0] !== color)) {
        moves.push([nr, nc]);
      }
    }
  } else if (type === 'R') {
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        if (!board[nr][nc]) {
          moves.push([nr, nc]);
        } else {
          if (board[nr][nc][0] !== color) moves.push([nr, nc]);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (type === 'C') {
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      let nr = r + dr;
      let nc = c + dc;
      let jumped = false;
      while (inBounds(nr, nc)) {
        if (!jumped) {
          if (!board[nr][nc]) {
            moves.push([nr, nc]);
          } else {
            jumped = true;
          }
        } else if (board[nr][nc]) {
          if (board[nr][nc][0] !== color) moves.push([nr, nc]);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (type === 'P') {
    const forward = color === 'r' ? -1 : 1;
    const crossedRiver = color === 'r' ? r <= 4 : r >= 5;
    if (inBounds(r + forward, c) && (!board[r + forward][c] || board[r + forward][c][0] !== color)) {
      moves.push([r + forward, c]);
    }
    if (crossedRiver) {
      for (const dc of [-1, 1]) {
        const nc = c + dc;
        if (inBounds(r, nc) && (!board[r][nc] || board[r][nc][0] !== color)) {
          moves.push([r, nc]);
        }
      }
    }
  }

  return moves;
}

function applyMove(board, r1, c1, r2, c2) {
  const next = board.map((row) => [...row]);
  next[r2][c2] = next[r1][c1];
  next[r1][c1] = null;
  return next;
}

function kingsFacing(board) {
  let rK = null;
  let bK = null;
  for (let r = 0; r < 10; r++) {
    for (let c = 3; c <= 5; c++) {
      if (board[r][c] === 'rK') rK = [r, c];
      if (board[r][c] === 'bK') bK = [r, c];
    }
  }
  if (!rK || !bK || rK[1] !== bK[1]) return false;
  const col = rK[1];
  for (let r = bK[0] + 1; r < rK[0]; r++) {
    if (board[r][col]) return false;
  }
  return true;
}

function isKingInCheck(board, color) {
  if (kingsFacing(board)) return true;
  let kr = -1;
  let kc = -1;
  for (let r = 0; r < 10; r++) {
    for (let c = 3; c <= 5; c++) {
      if (board[r][c] === `${color}K`) {
        kr = r;
        kc = c;
      }
    }
  }
  if (kr === -1) return true;
  const opp = color === 'r' ? 'b' : 'r';
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c]?.[0] === opp) {
        const moves = getPseudoMoves(board, r, c);
        if (moves.some(([mr, mc]) => mr === kr && mc === kc)) return true;
      }
    }
  }
  return false;
}

function getLegalMoves(board, r, c) {
  const piece = board[r][c];
  if (!piece) return [];
  const color = piece[0];
  return getPseudoMoves(board, r, c).filter(([nr, nc]) => {
    const next = applyMove(board, r, c, nr, nc);
    return !isKingInCheck(next, color);
  });
}

function getAllLegalMoves(board, color) {
  const list = [];
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c]?.[0] === color) {
        getLegalMoves(board, r, c).forEach(([nr, nc]) =>
          list.push({ r1: r, c1: c, r2: nr, c2: nc })
        );
      }
    }
  }
  return list;
}

function evaluateBoard(board) {
  let score = 0;
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p) continue;
      let val = PIECE_VALUES[p[1]] || 0;
      if (p[1] === 'P') {
        const crossed = p[0] === 'b' ? r >= 5 : r <= 4;
        if (crossed) val += 95 + (p[0] === 'b' ? (r - 5) * 12 : (4 - r) * 12);
      } else if (p[1] === 'R' || p[1] === 'C') {
        if (c === 4) val += 18;
      }
      const centerBonus = (4 - Math.abs(4 - c)) * 5;
      score += p[0] === 'b' ? val + centerBonus : -(val + centerBonus);
    }
  }
  return score;
}

const AI_LEVELS = [
  { id: 'easy', label: 'Dễ' },
  { id: 'normal', label: 'Bình thường' },
  { id: 'hard', label: 'Khó' },
  { id: 'super', label: 'Siêu khó' },
  { id: 'grandmaster', label: 'Đại Kiện Tướng' },
];

function orderXqMoves(board, moves) {
  return [...moves].sort((a, b) => {
    const va = board[a.r2][a.c2] ? PIECE_VALUES[board[a.r2][a.c2][1]] || 0 : 0;
    const vb = board[b.r2][b.c2] ? PIECE_VALUES[board[b.r2][b.c2][1]] || 0 : 0;
    return vb - va;
  });
}

function minimaxXiangqi(board, depth, alpha, beta, maximizing, branchLimit = 24) {
  const color = maximizing ? 'b' : 'r';
  const moves = getAllLegalMoves(board, color);
  if (moves.length === 0) {
    return maximizing ? -50000 - depth : 50000 + depth;
  }
  if (depth === 0) return evaluateBoard(board);

  const ordered = orderXqMoves(board, moves);
  const candidates = depth >= 3 ? ordered.slice(0, branchLimit) : ordered.slice(0, Math.max(branchLimit, 28));

  if (maximizing) {
    let maxEval = -Infinity;
    for (const m of candidates) {
      const next = applyMove(board, m.r1, m.c1, m.r2, m.c2);
      const ev = minimaxXiangqi(next, depth - 1, alpha, beta, false, branchLimit);
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const m of candidates) {
      const next = applyMove(board, m.r1, m.c1, m.r2, m.c2);
      const ev = minimaxXiangqi(next, depth - 1, alpha, beta, true, branchLimit);
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

function pickBestAIMove(board, levelId = 'normal') {
  const moves = getAllLegalMoves(board, 'b');
  if (moves.length === 0) return null;

  const ordered = orderXqMoves(board, moves);

  if (levelId === 'easy') {
    const scored = ordered.slice(0, 18).map((m) => {
      const next = applyMove(board, m.r1, m.c1, m.r2, m.c2);
      return { m, s: evaluateBoard(next) };
    });
    scored.sort((a, b) => b.s - a.s);
    const pool = scored.slice(0, Math.min(4, scored.length));
    return pool[Math.floor(Math.random() * pool.length)].m;
  }

  let depth = 2;
  let branchLimit = 24;
  let rootCandidates = ordered;

  if (levelId === 'normal') {
    depth = 2;
    branchLimit = 24;
  } else if (levelId === 'hard') {
    depth = 3;
    branchLimit = 18;
    rootCandidates = ordered.slice(0, 22);
  } else if (levelId === 'super') {
    depth = 3;
    branchLimit = 26;
    rootCandidates = ordered.slice(0, 28);
  } else if (levelId === 'grandmaster') {
    depth = 4;
    branchLimit = 14;
    rootCandidates = ordered.slice(0, 18);
  }

  let bestScore = -Infinity;
  let bestMoves = [];

  for (const m of rootCandidates) {
    const next = applyMove(board, m.r1, m.c1, m.r2, m.c2);
    let score = minimaxXiangqi(next, depth - 1, -Infinity, Infinity, false, branchLimit);
    if ((levelId === 'super' || levelId === 'grandmaster') && isKingInCheck(next, 'r')) {
      score += 55;
    }
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [m];
    } else if (score === bestScore) {
      bestMoves.push(m);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

const XQ_SAVE_KEY = 'duchv_xiangqi_save_v1';

function loadSavedXiangqi() {
  try {
    const raw = localStorage.getItem(XQ_SAVE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!Array.isArray(p?.board) || p.board.length !== 10) return null;
    return p;
  } catch {
    return null;
  }
}

export default function XiangqiGame() {
  const saved = useMemo(() => loadSavedXiangqi(), []);
  const [board, setBoard] = useState(() => saved?.board || createInitialBoard());
  const [turn, setTurn] = useState(() => saved?.turn || 'r'); // 'r' (Red bottom) | 'b' (Black top)
  const [vsAI, setVsAI] = useState(() => (saved ? !!saved.vsAI : true));
  const [aiLevel, setAiLevel] = useState(() => saved?.aiLevel || 'normal');
  const [selected, setSelected] = useState(null);
  const [lastMove, setLastMove] = useState(() => saved?.lastMove || null);
  const [history, setHistory] = useState(() => saved?.history || []);
  const [winner, setWinner] = useState(() => saved?.winner || null);
  const [timeoutReason, setTimeoutReason] = useState(() => !!saved?.timeoutReason);
  const [timeLimit, setTimeLimit] = useState(() => saved?.timeLimit ?? 300);
  const [clocks, setClocks] = useState(() => saved?.clocks || { r: 300, b: 300 });
  const [flipKey, setFlipKey] = useState(0);

  const initialPvpRoom = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const p = new URLSearchParams(window.location.search);
    return p.get('pvpGame') === 'xiangqi' ? p.get('pvpRoom') || '' : '';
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
    setBoard(room.state?.board || createInitialBoard());
    setTurn(room.state?.turn || 'r');
    setLastMove(room.state?.lastMove || null);
    setPvpMoveSeq(room.state?.moveSeq || 0);
    setSelected(null);
    setHistory([]);
    setWinner(null);
    setTimeoutReason(false);
    setPvpPaused(!!room.pausedBy);
    const dur = room.config?.durationSec || 0;
    setTimeLimit(dur);
    setClocks({
      r: Math.ceil((room.state?.hostMs ?? dur * 1000) / 1000),
      b: Math.ceil((room.state?.guestMs ?? dur * 1000) / 1000),
    });
  }, []);

  useEffect(() => {
    if (!pvpRoom?.code) return;
    const code = pvpRoom.code;
    const timer = setInterval(async () => {
      try {
        const data = await apiGetPvpRoom('xiangqi', code);
        if (Array.isArray(data?.chat)) setPvpChat(data.chat);
        if (data?.room) {
          const r = data.room;
          setPvpRoom(r);
          setPvpPaused(!!r.pausedBy);
          if (r.state?.board && r.state.moveSeq !== pvpMoveSeq) {
            setBoard(r.state.board);
            setTurn(r.state.turn);
            setLastMove(r.state.lastMove || null);
            setPvpMoveSeq(r.state.moveSeq || 0);
            setSelected(null);
          }
          if (r.config?.durationSec > 0 && r.state) {
            const elapsed =
              !r.pausedBy && r.status === 'playing' && r.state.lastTurnAt
                ? Math.max(0, (data.serverNow || Date.now()) - r.state.lastTurnAt)
                : 0;
            const rMs = r.state.turn === 'r' ? Math.max(0, r.state.hostMs - elapsed) : r.state.hostMs;
            const bMs = r.state.turn === 'b' ? Math.max(0, r.state.guestMs - elapsed) : r.state.guestMs;
            setClocks({ r: Math.ceil(rMs / 1000), b: Math.ceil(bMs / 1000) });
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
  }, [pvpRoom?.code, pvpMoveSeq, winner, handlePvpStarted]);

  useEffect(() => {
    try {
      localStorage.setItem(
        XQ_SAVE_KEY,
        JSON.stringify({
          board,
          turn,
          vsAI,
          aiLevel,
          lastMove,
          history: history.slice(-30),
          winner,
          timeoutReason,
          timeLimit,
          clocks,
        })
      );
    } catch {
      // ignore
    }
  }, [board, turn, vsAI, aiLevel, lastMove, history, winner, timeoutReason, timeLimit, clocks]);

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
          setWinner(turn === 'r' ? 'b' : 'r');
          return { ...prev, [turn]: 0 };
        }
        return { ...prev, [turn]: cur - 1 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [vsAI, winner, timeLimit, turn, history.length]);

  const legalMoves = useMemo(() => {
    if (!selected) return [];
    return getLegalMoves(board, selected[0], selected[1]);
  }, [board, selected]);

  const inCheck = useMemo(() => isKingInCheck(board, turn), [board, turn]);

  const executeMove = (r1, c1, r2, c2) => {
    setHistory((prev) => [
      ...prev,
      {
        board: board.map((row) => [...row]),
        turn,
        lastMove,
      },
    ]);
    const nextBoard = applyMove(board, r1, c1, r2, c2);
    const nextTurn = turn === 'r' ? 'b' : 'r';
    setBoard(nextBoard);
    setLastMove([r1, c1, r2, c2]);
    setSelected(null);

    const nextMoves = getAllLegalMoves(nextBoard, nextTurn);
    let winnerSide = null;
    let winReason = null;
    if (nextMoves.length === 0) {
      winnerSide = turn;
      winReason = 'checkmate';
      setWinner(turn);
    } else {
      setTurn(nextTurn);
    }

    if (pvpRoom && onlineUser) {
      setPvpMoveSeq((s) => s + 1);
      apiPvpRoom({
        action: 'move',
        game: 'xiangqi',
        code: pvpRoom.code,
        userKey: onlineUser.key,
        board: nextBoard,
        lastMove: [r1, c1, r2, c2],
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
    if (pvpRoom || !vsAI || turn !== 'b' || winner) return;
    const timer = setTimeout(() => {
      const move = pickBestAIMove(board, aiLevel);
      if (move) {
        executeMove(move.r1, move.c1, move.r2, move.c2);
      }
    }, 320);
    return () => clearTimeout(timer);
  });

  const handleCellClick = (r, c) => {
    if (winner || pvpPaused) return;
    if (pvpRoom) {
      if (turn !== mySide) return;
    } else if (vsAI && turn === 'b') {
      return;
    }
    const piece = board[r][c];

    if (selected) {
      const ok = legalMoves.some(([mr, mc]) => mr === r && mc === c);
      if (ok) {
        executeMove(selected[0], selected[1], r, c);
        return;
      }
    }

    if (piece && piece[0] === turn) {
      setSelected([r, c]);
    } else {
      setSelected(null);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || winner) return;
    if (vsAI && turn === 'b') return;
    const stepsBack = vsAI && turn === 'r' && history.length >= 2 ? 2 : 1;
    const targetIdx = history.length - stepsBack;
    const snap = history[targetIdx];
    setBoard(snap.board);
    setTurn(snap.turn);
    setLastMove(snap.lastMove);
    setHistory(history.slice(0, targetIdx));
    setSelected(null);
  };

  const resetGame = (aiMode = vsAI, nextTimeLimit = timeLimit) => {
    setVsAI(aiMode);
    setTimeLimit(nextTimeLimit);
    setClocks({ r: nextTimeLimit, b: nextTimeLimit });
    setBoard(createInitialBoard());
    setTurn('r');
    setSelected(null);
    setLastMove(null);
    setHistory([]);
    setWinner(null);
    setTimeoutReason(false);
  };

  const titleChars = 'Cờ Tướng'.split('').map((ch, i) => ({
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
        .xq-letter-drop {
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
              style={{ animationDelay: `${idx * 32}ms` }}
              className={`xq-letter-drop ${
                item.highlight ? 'text-rose-400' : 'text-white'
              }`}
            >
              {item.char}
            </span>
          ))}
        </h1>

        <span
          className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
            inCheck
              ? 'bg-amber-500/25 border-amber-400 text-amber-200 animate-pulse'
              : turn === 'r'
              ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
              : 'bg-slate-800 border-slate-600 text-slate-200'
          }`}
        >
          {inCheck ? 'Chiếu tướng!' : turn === 'r' ? 'Lượt Đỏ' : 'Lượt Đen'}
        </span>
      </header>

      {/* Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
        <div className="grid grid-cols-3 gap-1.5 flex-1 min-w-[230px]">
          <button
            onClick={() => {
              setPvpRoom(null);
              resetGame(true);
            }}
            className={`py-2 px-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1 cursor-pointer transition ${
              !pvpRoom && vsAI
                ? 'bg-rose-500 text-white border-rose-400'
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
                ? 'bg-rose-500 text-white border-rose-400'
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
          <button
            onClick={handleUndo}
            disabled={history.length === 0 || !!winner || (vsAI && turn === 'b')}
            title="Lùi nước"
            className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Lùi</span>
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              onClick={async () => {
                const next = !pvpPaused;
                setPvpPaused(next);
                try {
                  const d = await apiPvpRoom({
                    action: 'toggle_pause',
                    game: 'xiangqi',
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

        <button
          onClick={() => resetGame(vsAI)}
          title="Ván mới"
          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* 5 Difficulty Levels (vsAI) or Time Control (2P) */}
      {vsAI ? (
        <div className="flex flex-wrap gap-1.5 pt-2">
          {AI_LEVELS.map((lv) => (
            <button
              key={lv.id}
              onClick={() => setAiLevel(lv.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                aiLevel === lv.id
                  ? lv.id === 'grandmaster'
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-rose-400 text-slate-950 border-rose-300'
                  : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              {lv.label}
            </button>
          ))}
        </div>
      ) : (
        <div className="pt-2 space-y-2">
          <div className="flex flex-wrap items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-rose-300 mr-0.5" />
            {TIME_PRESETS.map((tp) => (
              <button
                key={tp.id}
                onClick={() => resetGame(false, tp.id)}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                  timeLimit === tp.id
                    ? 'bg-rose-400 text-slate-950 border-rose-300'
                    : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                {tp.label}
              </button>
            ))}
          </div>
          {timeLimit > 0 && (
            <div className="grid grid-cols-2 gap-2">
              <div
                className={`px-3 py-1.5 rounded-xl border flex items-center justify-between text-xs font-bold ${
                  turn === 'r' && !winner
                    ? 'bg-rose-500 text-white border-rose-300 shadow-md'
                    : 'bg-slate-800/80 text-slate-300 border-slate-700'
                }`}
              >
                <span>Đỏ</span>
                <span className="font-mono text-sm font-black">{formatClock(clocks.r)}</span>
              </div>
              <div
                className={`px-3 py-1.5 rounded-xl border flex items-center justify-between text-xs font-bold ${
                  turn === 'b' && !winner
                    ? 'bg-slate-200 text-slate-950 border-white shadow-md'
                    : 'bg-slate-800/80 text-slate-300 border-slate-700'
                }`}
              >
                <span>Đen</span>
                <span className="font-mono text-sm font-black">{formatClock(clocks.b)}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Wooden 9x10 Xiangqi Board + Side Chat */}
      <div className={pvpRoom ? 'mt-3 grid grid-cols-1 lg:grid-cols-[1fr_270px] gap-4 items-start' : ''}>
      <div className={`${pvpRoom ? '' : 'mt-3 '}relative rounded-2xl p-2 sm:p-3 bg-gradient-to-br from-[#DFB783] via-[#D4A66A] to-[#C28E4E] border-2 border-[#7A5127] shadow-2xl select-none w-full max-w-[540px] mx-auto`}>
        <div className="relative aspect-[9/10] w-full">
          {/* SVG Board Lines */}
          <svg viewBox="0 0 900 1000" className="absolute inset-0 w-full h-full pointer-events-none">
            {/* Outer border */}
            <rect x="46" y="46" width="808" height="908" fill="none" stroke="#5C3A18" strokeWidth="4" />
            {/* Horizontal lines (10 rows at y = 50 + r*100) */}
            {Array.from({ length: 10 }).map((_, r) => (
              <line
                key={`h-${r}`}
                x1="50"
                y1={50 + r * 100}
                x2="850"
                y2={50 + r * 100}
                stroke="#5C3A18"
                strokeWidth="2.5"
              />
            ))}
            {/* Vertical lines (broken across river except edge cols 0 & 8) */}
            {Array.from({ length: 9 }).map((_, c) => {
              const x = 50 + c * 100;
              if (c === 0 || c === 8) {
                return (
                  <line key={`v-${c}`} x1={x} y1="50" x2={x} y2="950" stroke="#5C3A18" strokeWidth="2.5" />
                );
              }
              return (
                <g key={`v-${c}`}>
                  <line x1={x} y1="50" x2={x} y2="450" stroke="#5C3A18" strokeWidth="2.5" />
                  <line x1={x} y1="550" x2={x} y2="950" stroke="#5C3A18" strokeWidth="2.5" />
                </g>
              );
            })}
            {/* Palaces diagonals */}
            <line x1="350" y1="50" x2="550" y2="250" stroke="#5C3A18" strokeWidth="2.5" />
            <line x1="550" y1="50" x2="350" y2="250" stroke="#5C3A18" strokeWidth="2.5" />
            <line x1="350" y1="750" x2="550" y2="950" stroke="#5C3A18" strokeWidth="2.5" />
            <line x1="550" y1="750" x2="350" y2="950" stroke="#5C3A18" strokeWidth="2.5" />
            {/* River Text */}
            <text
              x="250"
              y="512"
              fill="#5C3A18"
              fontSize="34"
              fontWeight="bold"
              textAnchor="middle"
              opacity="0.75"
            >
              楚 河
            </text>
            <text
              x="650"
              y="512"
              fill="#5C3A18"
              fontSize="34"
              fontWeight="bold"
              textAnchor="middle"
              opacity="0.75"
            >
              漢 界
            </text>
          </svg>

          {/* Interactive 9x10 Grid */}
          <div className="relative z-10 grid grid-cols-9 grid-rows-10 w-full h-full">
            {board.map((row, r) =>
              row.map((piece, c) => {
                const isSelected = selected && selected[0] === r && selected[1] === c;
                const isLegal = legalMoves.some(([mr, mc]) => mr === r && mc === c);
                const isLast =
                  lastMove &&
                  ((lastMove[0] === r && lastMove[1] === c) ||
                    (lastMove[2] === r && lastMove[3] === c));
                const isRed = piece?.[0] === 'r';

                return (
                  <button
                    key={`${r}-${c}`}
                    onClick={() => handleCellClick(r, c)}
                    className="relative flex items-center justify-center cursor-pointer"
                  >
                    {isLast && !piece && (
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-600/45" />
                    )}

                    {piece && (
                      <div
                        className={`w-[86%] h-[86%] rounded-full flex items-center justify-center font-black text-lg sm:text-xl shadow-[0_4px_8px_rgba(0,0,0,0.45),inset_0_2px_3px_rgba(255,255,255,0.6)] border-2 transition-all duration-150 ${
                          isRed
                            ? 'bg-gradient-to-br from-[#FFF5EB] to-[#F3D8BA] border-[#B91C1C] text-[#B91C1C]'
                            : 'bg-gradient-to-br from-[#FFF5EB] to-[#EBD2B7] border-[#1E293B] text-[#0F172A]'
                        } ${
                          isSelected
                            ? '-translate-y-1.5 scale-110 ring-3 ring-lime-400 shadow-[0_10px_20px_rgba(163,230,53,0.55)] z-20'
                            : isLast
                            ? 'ring-2 ring-amber-400'
                            : 'hover:-translate-y-0.5'
                        }`}
                      >
                        <span className="w-[82%] h-[82%] rounded-full border border-current/30 flex items-center justify-center leading-none">
                          {PIECE_LABELS[piece]}
                        </span>
                      </div>
                    )}

                    {isLegal && (
                      <span
                        className={`absolute rounded-full pointer-events-none z-30 ${
                          piece
                            ? 'inset-[3px] border-2 border-lime-400 animate-pulse'
                            : 'w-3 h-3 bg-lime-400 shadow-[0_0_8px_rgba(163,230,53,0.9)]'
                        }`}
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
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
              game: 'xiangqi',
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
        <div className="mt-3 rounded-2xl bg-rose-500/20 border border-rose-400/50 p-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-white">
            <Trophy className="w-4 h-4 text-amber-300" />
            <span>
              {pvpRoom?.winReason === 'opponent_left'
                ? 'Đối thủ đã thoát — Bạn thắng!'
                : winner === 'r'
                ? timeoutReason
                  ? 'Đỏ thắng! (Đen hết giờ)'
                  : 'Đỏ thắng!'
                : timeoutReason
                ? 'Đen thắng! (Đỏ hết giờ)'
                : 'Đen thắng!'}
            </span>
          </div>
          {pvpRoom ? (
            <button
              onClick={async () => {
                try {
                  const d = await apiPvpRoom({
                    action: 'rematch',
                    game: 'xiangqi',
                    code: pvpRoom.code,
                    initialBoard: createInitialBoard(),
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
              className="px-4 py-1.5 rounded-xl bg-rose-500 text-white font-extrabold text-xs cursor-pointer"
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
          game="xiangqi"
          user={onlineUser}
          onUserChange={setOnlineUser}
          initialRoomCode={initialPvpRoom}
          initialBoard={createInitialBoard()}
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
                game: 'xiangqi',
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
