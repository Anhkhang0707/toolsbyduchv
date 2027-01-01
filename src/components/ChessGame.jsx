import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RotateCcw, Bot, Users, Trophy, Undo2, Clock, Swords, Pause, Play, LogOut } from 'lucide-react';
import PvpRoomModal from './PvpRoomModal';
import PvpChatBox from './PvpChatBox';
import ConfirmLeaveModal from './ConfirmLeaveModal';
import { apiPvpRoom, apiGetPvpRoom, loadLocalUser } from '../utils/onlineApi';

const PIECE_VALUES = { K: 10000, Q: 900, R: 500, B: 330, N: 320, P: 100 };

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

// High-detail 3D Staunton Chess Pieces SVG
function ChessPieceSvg({ piece, className = '' }) {
  if (!piece) return null;
  const isWhite = piece[0] === 'w';
  const type = piece[1];

  const fill = isWhite ? 'url(#w3dGrad)' : 'url(#b3dGrad)';
  const baseFill = isWhite ? 'url(#wBaseGrad)' : 'url(#bBaseGrad)';
  const stroke = isWhite ? '#475569' : '#0F172A';
  const rimHighlight = isWhite ? '#FFFFFF' : '#64748B';
  const detail = isWhite ? '#64748B' : '#CBD5E1';

  return (
    <svg viewBox="0 0 48 48" className={`w-[88%] h-[88%] drop-shadow-[0_5px_5px_rgba(0,0,0,0.55)] ${className}`}>
      <defs>
        <linearGradient id="w3dGrad" x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#F5ECD8" />
          <stop offset="85%" stopColor="#DFCFAF" />
          <stop offset="100%" stopColor="#C4B08B" />
        </linearGradient>
        <linearGradient id="wBaseGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#E6D7BA" />
          <stop offset="35%" stopColor="#FFFDF7" />
          <stop offset="100%" stopColor="#B8A27A" />
        </linearGradient>
        <linearGradient id="b3dGrad" x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="40%" stopColor="#334155" />
          <stop offset="80%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#090D16" />
        </linearGradient>
        <linearGradient id="bBaseGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="35%" stopColor="#475569" />
          <stop offset="100%" stopColor="#090D16" />
        </linearGradient>
      </defs>

      {/* 3D Ground Contact Shadow */}
      <ellipse cx="24" cy="42.5" rx="13.5" ry="2.6" fill="rgba(0,0,0,0.35)" />

      {type === 'P' && (
        <g stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="24" cy="14" r="5.6" fill={fill} />
          <path d="M21 11.5 A3 3 0 0 1 25 10.5" fill="none" stroke={rimHighlight} strokeWidth="1.2" />
          <path d="M18.5 20.5 C17 25.5 14.5 30 14 35.5 L34 35.5 C33.5 30 31 25.5 29.5 20.5 Z" fill={fill} />
          <ellipse cx="24" cy="20.5" rx="6.2" ry="1.8" fill={baseFill} />
          <rect x="11" y="35.5" width="26" height="5" rx="2.4" fill={baseFill} />
        </g>
      )}

      {type === 'R' && (
        <g stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12.5 9.5 L16.5 9.5 L16.5 13 L21 13 L21 9.5 L27 9.5 L27 13 L31.5 13 L31.5 9.5 L35.5 9.5 L35.5 17.5 L12.5 17.5 Z" fill={fill} />
          <path d="M15.5 17.5 L14.5 35 L33.5 35 L32.5 17.5 Z" fill={fill} />
          <line x1="15.5" y1="22" x2="32.5" y2="22" stroke={detail} strokeWidth="1.2" />
          <line x1="15" y1="30.5" x2="33" y2="30.5" stroke={detail} strokeWidth="1.2" />
          <rect x="10.5" y="35" width="27" height="5.5" rx="2.5" fill={baseFill} />
        </g>
      )}

      {type === 'N' && (
        <g stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.5 35.5 C14.5 27.5 18 23.5 19.5 21 C16.5 21.5 13.5 22 12 19.2 C10.8 17 13 13 16.5 11.2 L19 7 L22.5 10.2 C28.5 10.2 33.5 15.2 34 23 C34.5 28.5 33 32.5 33 35.5 Z" fill={fill} />
          <path d="M23 12.5 C28 14 31 19 31.2 26" fill="none" stroke={rimHighlight} strokeWidth="1.3" />
          <circle cx="18.2" cy="14.8" r="1.4" fill={detail} stroke="none" />
          <rect x="10.5" y="35.5" width="27" height="5" rx="2.4" fill={baseFill} />
        </g>
      )}

      {type === 'B' && (
        <g stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="24" cy="8" r="2.6" fill={baseFill} />
          <path d="M24 10.8 C17.5 15 16 22 17.8 29.5 L30.2 29.5 C32 22 30.5 15 24 10.8 Z" fill={fill} />
          <line x1="20.5" y1="19.5" x2="27.5" y2="19.5" stroke={detail} strokeWidth="1.5" />
          <line x1="24" y1="16" x2="24" y2="23" stroke={detail} strokeWidth="1.5" />
          <path d="M15 29.5 L33 29.5 L34.5 35 L13.5 35 Z" fill={fill} />
          <rect x="10.5" y="35" width="27" height="5.5" rx="2.5" fill={baseFill} />
        </g>
      )}

      {type === 'Q' && (
        <g stroke={stroke} strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="9.5" cy="13.5" r="2.2" fill={baseFill} />
          <circle cx="16" cy="10" r="2.2" fill={baseFill} />
          <circle cx="24" cy="8.2" r="2.5" fill={baseFill} />
          <circle cx="32" cy="10" r="2.2" fill={baseFill} />
          <circle cx="38.5" cy="13.5" r="2.2" fill={baseFill} />
          <path d="M10.5 16 L15 30 L33 30 L37.5 16 L31.5 23 L31.5 12.5 L26.5 22 L24 11 L21.5 22 L16.5 12.5 L16.5 23 Z" fill={fill} />
          <rect x="13" y="30" width="22" height="4.8" rx="2" fill={baseFill} />
          <rect x="10" y="35" width="28" height="5.5" rx="2.5" fill={baseFill} />
        </g>
      )}

      {type === 'K' && (
        <g stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <line x1="24" y1="5.5" x2="24" y2="12.5" stroke={detail} strokeWidth="2.4" />
          <line x1="20.2" y1="8.5" x2="27.8" y2="8.5" stroke={detail} strokeWidth="2.4" />
          <path d="M13 18 C13 12.8 19.5 11.8 24 15.8 C28.5 11.8 35 12.8 35 18 C35 23 31 27.5 31 30 L17 30 C17 27.5 13 23 13 18 Z" fill={fill} />
          <rect x="13.5" y="30" width="21" height="4.8" rx="2" fill={baseFill} />
          <rect x="10" y="35" width="28" height="5.5" rx="2.5" fill={baseFill} />
        </g>
      )}
    </svg>
  );
}

function createInitialChessBoard() {
  return [
    ['bR', 'bN', 'bB', 'bQ', 'bK', 'bB', 'bN', 'bR'],
    ['bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP'],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    ['wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP'],
    ['wR', 'wN', 'wB', 'wQ', 'wK', 'wB', 'wN', 'wR'],
  ];
}

function getPseudoMoves(board, r, c) {
  const piece = board[r][c];
  if (!piece) return [];
  const color = piece[0];
  const type = piece[1];
  const moves = [];
  const inBounds = (rr, cc) => rr >= 0 && rr < 8 && cc >= 0 && cc < 8;

  if (type === 'P') {
    const dir = color === 'w' ? -1 : 1;
    const startRow = color === 'w' ? 6 : 1;
    if (inBounds(r + dir, c) && !board[r + dir][c]) {
      moves.push([r + dir, c]);
      if (r === startRow && !board[r + 2 * dir][c]) {
        moves.push([r + 2 * dir, c]);
      }
    }
    for (const dc of [-1, 1]) {
      const nr = r + dir;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc] && board[nr][nc][0] !== color) {
        moves.push([nr, nc]);
      }
    }
  } else if (type === 'N') {
    const jumps = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of jumps) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && (!board[nr][nc] || board[nr][nc][0] !== color)) {
        moves.push([nr, nc]);
      }
    }
  } else if (type === 'K') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && (!board[nr][nc] || board[nr][nc][0] !== color)) {
          moves.push([nr, nc]);
        }
      }
    }
  } else {
    const dirs = [];
    if (type === 'R' || type === 'Q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    if (type === 'B' || type === 'Q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    for (const [dr, dc] of dirs) {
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
  }
  return moves;
}

function applyMove(board, r1, c1, r2, c2) {
  const next = board.map((row) => [...row]);
  let piece = next[r1][c1];
  if (piece === 'wP' && r2 === 0) piece = 'wQ';
  if (piece === 'bP' && r2 === 7) piece = 'bQ';
  next[r2][c2] = piece;
  next[r1][c1] = null;
  return next;
}

function isKingInCheck(board, color) {
  let kr = -1;
  let kc = -1;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === `${color}K`) {
        kr = r;
        kc = c;
      }
    }
  }
  if (kr === -1) return true;
  const opp = color === 'w' ? 'b' : 'w';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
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
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.[0] === color) {
        const moves = getLegalMoves(board, r, c);
        moves.forEach(([nr, nc]) => list.push({ r1: r, c1: c, r2: nr, c2: nc }));
      }
    }
  }
  return list;
}

function evaluateBoard(board) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      let val = PIECE_VALUES[p[1]] || 0;
      const centerBonus = (3.5 - Math.abs(3.5 - r)) * 5 + (3.5 - Math.abs(3.5 - c)) * 5;
      if (p[1] === 'P') {
        val += p[0] === 'b' ? r * 8 : (7 - r) * 8;
      }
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

function orderMoves(board, moves) {
  return [...moves].sort((a, b) => {
    const va = board[a.r2][a.c2] ? PIECE_VALUES[board[a.r2][a.c2][1]] || 0 : 0;
    const vb = board[b.r2][b.c2] ? PIECE_VALUES[board[b.r2][b.c2][1]] || 0 : 0;
    return vb - va;
  });
}

function minimaxChess(board, depth, alpha, beta, maximizing, branchLimit = 99) {
  const color = maximizing ? 'b' : 'w';
  const moves = getAllLegalMoves(board, color);
  if (moves.length === 0) {
    if (isKingInCheck(board, color)) return maximizing ? -50000 - depth : 50000 + depth;
    return 0;
  }
  if (depth === 0) return evaluateBoard(board);

  const ordered = orderMoves(board, moves).slice(0, branchLimit);
  if (maximizing) {
    let maxEval = -Infinity;
    for (const m of ordered) {
      const next = applyMove(board, m.r1, m.c1, m.r2, m.c2);
      const ev = minimaxChess(next, depth - 1, alpha, beta, false, branchLimit);
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const m of ordered) {
      const next = applyMove(board, m.r1, m.c1, m.r2, m.c2);
      const ev = minimaxChess(next, depth - 1, alpha, beta, true, branchLimit);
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

  const ordered = orderMoves(board, moves);

  if (levelId === 'easy') {
    const scored = ordered.slice(0, 18).map((m) => {
      const next = applyMove(board, m.r1, m.c1, m.r2, m.c2);
      return { m, s: evaluateBoard(next) };
    });
    scored.sort((a, b) => b.s - a.s);
    const pool = scored.slice(0, Math.min(3, scored.length));
    return pool[Math.floor(Math.random() * pool.length)].m;
  }

  let depth = 2;
  let branchLimit = 99;
  let rootCandidates = ordered;

  if (levelId === 'normal') {
    depth = 2;
  } else if (levelId === 'hard') {
    depth = 3;
    branchLimit = 22;
    rootCandidates = ordered.slice(0, 24);
  } else if (levelId === 'super') {
    depth = 3;
    branchLimit = 28;
  } else if (levelId === 'grandmaster') {
    const pieceCount = board.flat().filter(Boolean).length;
    depth = pieceCount <= 14 ? 5 : 4;
    branchLimit = 18;
    rootCandidates = ordered.slice(0, 20);
  }

  let bestScore = -Infinity;
  let bestMoves = [];

  for (const m of rootCandidates) {
    const next = applyMove(board, m.r1, m.c1, m.r2, m.c2);
    let score = minimaxChess(next, depth - 1, -Infinity, Infinity, false, branchLimit);
    if ((levelId === 'super' || levelId === 'grandmaster') && isKingInCheck(next, 'w')) {
      score += 45;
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

const CHESS_SAVE_KEY = 'duchv_chess_save_v1';

function loadSavedChess() {
  try {
    const raw = localStorage.getItem(CHESS_SAVE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!Array.isArray(p?.board) || p.board.length !== 8) return null;
    return p;
  } catch {
    return null;
  }
}

export default function ChessGame() {
  const saved = useMemo(() => loadSavedChess(), []);
  const [board, setBoard] = useState(() => saved?.board || createInitialChessBoard());
  const [turn, setTurn] = useState(() => saved?.turn || 'w');
  const [vsAI, setVsAI] = useState(() => (saved ? !!saved.vsAI : true));
  const [aiLevel, setAiLevel] = useState(() => saved?.aiLevel || 'normal');
  const [selected, setSelected] = useState(null);
  const [lastMove, setLastMove] = useState(() => saved?.lastMove || null);
  const [moveSeq, setMoveSeq] = useState(0);
  const [history, setHistory] = useState(() => saved?.history || []);
  const [result, setResult] = useState(() => saved?.result || null);
  const [timeoutReason, setTimeoutReason] = useState(() => !!saved?.timeoutReason);
  const [timeLimit, setTimeLimit] = useState(() => saved?.timeLimit ?? 300);
  const [clocks, setClocks] = useState(() => saved?.clocks || { w: 300, b: 300 });
  const [flipKey, setFlipKey] = useState(0);

  const initialPvpRoom = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const p = new URLSearchParams(window.location.search);
    return p.get('pvpGame') === 'chess' ? p.get('pvpRoom') || '' : '';
  }, []);
  const [onlineUser, setOnlineUser] = useState(() => loadLocalUser());
  const [showPvpModal, setShowPvpModal] = useState(() => !!initialPvpRoom);
  const [pvpRoom, setPvpRoom] = useState(null);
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
    setBoard(room.state?.board || createInitialChessBoard());
    setTurn(room.state?.turn || 'w');
    setLastMove(room.state?.lastMove || null);
    setMoveSeq(room.state?.moveSeq || 0);
    setSelected(null);
    setHistory([]);
    setResult(null);
    setTimeoutReason(false);
    setPvpPaused(!!room.pausedBy);
    const dur = room.config?.durationSec || 0;
    setTimeLimit(dur);
    setClocks({
      w: Math.ceil((room.state?.hostMs ?? dur * 1000) / 1000),
      b: Math.ceil((room.state?.guestMs ?? dur * 1000) / 1000),
    });
  }, []);

  useEffect(() => {
    if (!pvpRoom?.code) return;
    const code = pvpRoom.code;
    const timer = setInterval(async () => {
      try {
        const data = await apiGetPvpRoom('chess', code);
        if (Array.isArray(data?.chat)) setPvpChat(data.chat);
        if (data?.room) {
          const r = data.room;
          setPvpRoom(r);
          setPvpPaused(!!r.pausedBy);
          if (r.state?.board && (r.state.moveSeq !== moveSeq || r.status === 'playing')) {
            if (r.state.moveSeq !== moveSeq) {
              setBoard(r.state.board);
              setTurn(r.state.turn);
              setLastMove(r.state.lastMove || null);
              setMoveSeq(r.state.moveSeq || 0);
              setSelected(null);
            }
          }
          if (r.config?.durationSec > 0 && r.state) {
            const elapsed = !r.pausedBy && r.status === 'playing' && r.state.lastTurnAt
              ? Math.max(0, (data.serverNow || Date.now()) - r.state.lastTurnAt)
              : 0;
            const wMs = r.state.turn === 'w' ? Math.max(0, r.state.hostMs - elapsed) : r.state.hostMs;
            const bMs = r.state.turn === 'b' ? Math.max(0, r.state.guestMs - elapsed) : r.state.guestMs;
            setClocks({ w: Math.ceil(wMs / 1000), b: Math.ceil(bMs / 1000) });
          }
          if (r.status === 'finished') {
            setTimeoutReason(r.winReason === 'timeout');
            if (r.winner === 'draw') setResult('draw');
            else if (r.winner === r.players.host.key) setResult(r.players.host.side);
            else if (r.winner === r.players.guest?.key) setResult(r.players.guest.side);
          } else if (r.status === 'playing' && result) {
            handlePvpStarted(r);
          }
        }
      } catch {
        // ignore
      }
    }, 1200);
    return () => clearInterval(timer);
  }, [pvpRoom?.code, moveSeq, result, handlePvpStarted]);

  useEffect(() => {
    try {
      localStorage.setItem(
        CHESS_SAVE_KEY,
        JSON.stringify({
          board,
          turn,
          vsAI,
          aiLevel,
          lastMove,
          history: history.slice(-30),
          result,
          timeoutReason,
          timeLimit,
          clocks,
        })
      );
    } catch {
      // ignore
    }
  }, [board, turn, vsAI, aiLevel, lastMove, history, result, timeoutReason, timeLimit, clocks]);

  useEffect(() => {
    const t = setInterval(() => setFlipKey((k) => k + 1), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (pvpRoom || vsAI || result || timeLimit <= 0 || history.length === 0) return;
    const timer = setInterval(() => {
      setClocks((prev) => {
        const cur = prev[turn];
        if (cur <= 1) {
          setTimeoutReason(true);
          setResult(turn === 'w' ? 'b' : 'w');
          return { ...prev, [turn]: 0 };
        }
        return { ...prev, [turn]: cur - 1 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [vsAI, result, timeLimit, turn, history.length]);

  const legalMovesForSelected = useMemo(() => {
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
    const nextTurn = turn === 'w' ? 'b' : 'w';
    setBoard(nextBoard);
    setLastMove([r1, c1, r2, c2]);
    setMoveSeq((s) => s + 1);
    setSelected(null);

    const nextLegal = getAllLegalMoves(nextBoard, nextTurn);
    let winnerSide = null;
    let winReason = null;
    if (nextLegal.length === 0) {
      if (isKingInCheck(nextBoard, nextTurn)) {
        winnerSide = turn;
        winReason = 'checkmate';
        setResult(turn);
      } else {
        winnerSide = 'draw';
        winReason = 'stalemate';
        setResult('draw');
      }
    } else {
      setTurn(nextTurn);
    }

    if (pvpRoom && onlineUser) {
      apiPvpRoom({
        action: 'move',
        game: 'chess',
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
    if (pvpRoom || !vsAI || turn !== 'b' || result) return;
    const timer = setTimeout(() => {
      const move = pickBestAIMove(board, aiLevel);
      if (move) {
        executeMove(move.r1, move.c1, move.r2, move.c2);
      }
    }, 320);
    return () => clearTimeout(timer);
  });

  const handleSquareClick = (r, c) => {
    if (result || pvpPaused) return;
    if (pvpRoom) {
      if (turn !== mySide) return;
    } else if (vsAI && turn === 'b') {
      return;
    }
    const piece = board[r][c];

    if (selected) {
      const isValidTarget = legalMovesForSelected.some(([mr, mc]) => mr === r && mc === c);
      if (isValidTarget) {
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
    if (history.length === 0 || result) return;
    if (vsAI && turn === 'b') return;
    const stepsBack = vsAI && turn === 'w' && history.length >= 2 ? 2 : 1;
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
    setClocks({ w: nextTimeLimit, b: nextTimeLimit });
    setBoard(createInitialChessBoard());
    setTurn('w');
    setSelected(null);
    setLastMove(null);
    setMoveSeq(0);
    setHistory([]);
    setResult(null);
    setTimeoutReason(false);
  };

  const titleChars = 'Cờ Vua'.split('').map((ch, i) => ({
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
        .chess-letter-drop {
          display: inline-block;
          animation: duchvLetterDrop 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @keyframes chessPieceLand {
          0% { transform: translateY(-10px) scale(1.22); }
          65% { transform: translateY(1px) scale(0.96); }
          100% { transform: translateY(0) scale(1); }
        }
        .chess-piece-land {
          animation: chessPieceLand 0.32s cubic-bezier(0.22, 1, 0.36, 1) both;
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
              className={`chess-letter-drop ${
                item.highlight ? 'text-violet-400' : 'text-white'
              }`}
            >
              {item.char}
            </span>
          ))}
        </h1>

        <span
          className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
            inCheck
              ? 'bg-rose-500/25 border-rose-400 text-rose-200 animate-pulse'
              : turn === 'w'
              ? 'bg-slate-100 text-slate-950 border-white'
              : 'bg-slate-800 text-slate-200 border-slate-600'
          }`}
        >
          {inCheck ? 'Đang chiếu!' : turn === 'w' ? 'Lượt Trắng' : 'Lượt Đen'}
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
                ? 'bg-violet-500 text-white border-violet-400'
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
                ? 'bg-violet-500 text-white border-violet-400'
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
            disabled={history.length === 0 || !!result || (vsAI && turn === 'b')}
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
                    game: 'chess',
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
                    : 'bg-violet-400 text-slate-950 border-violet-300'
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
            <Clock className="w-3.5 h-3.5 text-violet-300 mr-0.5" />
            {TIME_PRESETS.map((tp) => (
              <button
                key={tp.id}
                onClick={() => resetGame(false, tp.id)}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                  timeLimit === tp.id
                    ? 'bg-violet-400 text-slate-950 border-violet-300'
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
                  turn === 'w' && !result
                    ? 'bg-slate-100 text-slate-950 border-white shadow-md'
                    : 'bg-slate-800/80 text-slate-300 border-slate-700'
                }`}
              >
                <span>Trắng</span>
                <span className="font-mono text-sm font-black">{formatClock(clocks.w)}</span>
              </div>
              <div
                className={`px-3 py-1.5 rounded-xl border flex items-center justify-between text-xs font-bold ${
                  turn === 'b' && !result
                    ? 'bg-violet-500 text-white border-violet-300 shadow-md'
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

      {/* 8x8 3D Wooden Chessboard + Side Chat */}
      <div className={pvpRoom ? 'mt-3 grid grid-cols-1 lg:grid-cols-[1fr_270px] gap-4 items-start' : ''}>
      <div className={`${pvpRoom ? '' : 'mt-3 '}p-2 rounded-2xl bg-gradient-to-b from-[#6B482B] to-[#4A2F1B] border-t border-[#9C724D] border-b-[6px] border-[#2E1B0E] shadow-[0_18px_40px_rgba(0,0,0,0.65)] w-full max-w-[540px] mx-auto`}>
        <div className="rounded-lg overflow-hidden border border-[#3E2716] shadow-inner">
          <div className="grid grid-cols-8">
            {board.map((row, r) =>
              row.map((piece, c) => {
                const isLight = (r + c) % 2 === 0;
                const isSelected = selected && selected[0] === r && selected[1] === c;
                const isLegal = legalMovesForSelected.some(([mr, mc]) => mr === r && mc === c);
                const isLastFrom = lastMove && lastMove[0] === r && lastMove[1] === c;
                const isLastTo = lastMove && lastMove[2] === r && lastMove[3] === c;
                const isKingChecked = inCheck && piece === `${turn}K`;

                return (
                  <button
                    key={`${r}-${c}`}
                    onClick={() => handleSquareClick(r, c)}
                    className={`aspect-square relative flex items-center justify-center select-none cursor-pointer transition-colors ${
                      isKingChecked
                        ? 'bg-rose-500/80 animate-pulse'
                        : isSelected
                        ? 'bg-amber-400/80'
                        : isLastFrom || isLastTo
                        ? isLight
                          ? 'bg-[#F6EC8F]'
                          : 'bg-[#C4B84A]'
                        : isLight
                        ? 'bg-[#F0D9B5]'
                        : 'bg-[#B58863]'
                    }`}
                  >
                    {c === 0 && (
                      <span
                        className={`absolute top-0.5 left-0.5 text-[8px] font-bold leading-none pointer-events-none ${
                          isLight ? 'text-[#8C6239]' : 'text-[#F0D9B5]/85'
                        }`}
                      >
                        {8 - r}
                      </span>
                    )}
                    {r === 7 && (
                      <span
                        className={`absolute bottom-0.5 right-0.5 text-[8px] font-bold leading-none pointer-events-none ${
                          isLight ? 'text-[#8C6239]' : 'text-[#F0D9B5]/85'
                        }`}
                      >
                        {String.fromCharCode(97 + c)}
                      </span>
                    )}
                    {piece && (
                      <div
                        key={isLastTo ? `land-${moveSeq}` : `piece-${r}-${c}`}
                        className={`w-full h-full flex items-center justify-center transition-transform duration-150 ${
                          isSelected
                            ? '-translate-y-1.5 scale-110 z-20 drop-shadow-[0_12px_14px_rgba(0,0,0,0.55)]'
                            : isLastTo
                            ? 'chess-piece-land'
                            : 'hover:-translate-y-0.5'
                        }`}
                      >
                        <ChessPieceSvg piece={piece} />
                      </div>
                    )}
                    {isLegal && (
                      <span
                        className={`absolute rounded-full pointer-events-none z-30 ${
                          piece
                            ? 'inset-[3px] border-[3px] border-rose-500/85 shadow-[0_0_8px_rgba(244,63,94,0.6)]'
                            : 'w-3.5 h-3.5 bg-slate-900/35 ring-2 ring-white/45'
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
              game: 'chess',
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

      {/* Result Banner */}
      {result && (
        <div className="mt-3 rounded-2xl bg-violet-500/20 border border-violet-400/50 p-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-white">
            <Trophy className="w-4 h-4 text-amber-300" />
            <span>
              {pvpRoom?.winReason === 'opponent_left'
                ? 'Đối thủ đã thoát — Bạn thắng!'
                : result === 'draw'
                ? 'Hòa cờ!'
                : result === 'w'
                ? timeoutReason
                  ? 'Trắng thắng! (Đen hết giờ)'
                  : 'Trắng thắng!'
                : timeoutReason
                ? 'Đen thắng! (Trắng hết giờ)'
                : 'Đen thắng!'}
            </span>
          </div>
          {pvpRoom ? (
            <button
              onClick={async () => {
                try {
                  const d = await apiPvpRoom({
                    action: 'rematch',
                    game: 'chess',
                    code: pvpRoom.code,
                    initialBoard: createInitialChessBoard(),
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
              className="px-4 py-1.5 rounded-xl bg-violet-400 text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              Ván mới
            </button>
          )}
        </div>
      )}

      {pvpPaused && !result && (
        <div className="mt-2 rounded-xl bg-amber-500/20 border border-amber-400/40 px-3 py-2 text-xs font-bold text-amber-200 text-center">
          Trận đấu đang tạm dừng bởi {pvpRoom?.pausedBy?.name || 'đối thủ'}
        </div>
      )}

      {showPvpModal && (
        <PvpRoomModal
          game="chess"
          user={onlineUser}
          onUserChange={setOnlineUser}
          initialRoomCode={initialPvpRoom}
          initialBoard={createInitialChessBoard()}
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
                game: 'chess',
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
