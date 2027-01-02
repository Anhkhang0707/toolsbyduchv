import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Trophy,
  Volume2,
  VolumeX,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Lightbulb,
  X,
  Swords,
  LogOut,
  Clock,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import PikachuSoloModal from './PikachuSoloModal';
import ConfirmLeaveModal from './ConfirmLeaveModal';
import PvpChatBox from './PvpChatBox';
import { apiPikachuRoom, apiGetPikachuRoom, loadLocalUser } from '../utils/onlineApi';
import { playJoinSound } from '../utils/soundEffects';

const ROWS = 9;
const COLS = 16;
const TOTAL_CELLS = ROWS * COLS; // 144 cells = 72 pairs
const BASE_TIME = 300; // 300 seconds per level
const MAX_HINTS_PER_LEVEL = 5;
const HIGHSCORE_KEY = 'duchv_pikachu_highscore_v1';
const SAVE_KEY = 'duchv_pikachu_save_v1';

function loadSavedPikachu() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!Array.isArray(p?.board) || typeof p?.level !== 'number') return null;
    return p;
  } catch {
    return null;
  }
}

const POKEMON_SPRITES = import.meta.glob('../assets/pokemon/*.png', {
  eager: true,
  import: 'default',
});

// 34 unique Pokemon sprites (removed 35=Beedrill dup of 32, 36=Aipom dup of 31)
const POKEMON_IDS = Array.from({ length: 34 }, (_, i) => i + 1);

const TILE_SET = POKEMON_IDS.map((pid, idx) => ({
  id: idx + 1,
  src: POKEMON_SPRITES[`../assets/pokemon/${pid}.png`],
}));

const LEVEL_MODES = [
  { name: 'Đứng yên', type: 'static' },
  { name: 'Dồn xuống dưới', type: 'down' },
  { name: 'Dồn lên trên', type: 'up' },
  { name: 'Dồn sang trái', type: 'left' },
  { name: 'Dồn sang phải', type: 'right' },
  { name: 'Dồn vào giữa (dọc)', type: 'center_v' },
  { name: 'Tỏa ra 2 bên', type: 'split_h' },
  { name: 'Dồn vào giữa (ngang)', type: 'center_h' },
];

// Create padded matrix (rows+2) x (cols+2) where 0 = empty
function createEmptyBoard(rows = ROWS, cols = COLS) {
  return Array.from({ length: rows + 2 }, () => Array(cols + 2).fill(0));
}

function cloneBoard(board) {
  return board.map((row) => [...row]);
}

function isLineClear(board, r1, c1, r2, c2) {
  if (r1 === r2) {
    const minC = Math.min(c1, c2);
    const maxC = Math.max(c1, c2);
    for (let c = minC + 1; c < maxC; c++) {
      if (board[r1][c] !== 0) return false;
    }
    return true;
  }
  if (c1 === c2) {
    const minR = Math.min(r1, r2);
    const maxR = Math.max(r1, r2);
    for (let r = minR + 1; r < maxR; r++) {
      if (board[r][c1] !== 0) return false;
    }
    return true;
  }
  return false;
}

// Find valid connection path with <= 3 segments (max 2 turns)
function findConnectionPath(board, p1, p2) {
  if (!p1 || !p2) return null;
  if (p1.r === p2.r && p1.c === p2.c) return null;
  const val1 = board[p1.r]?.[p1.c];
  const val2 = board[p2.r]?.[p2.c];
  if (!val1 || val1 !== val2) return null;

  // 0 turns (straight line)
  if ((p1.r === p2.r || p1.c === p2.c) && isLineClear(board, p1.r, p1.c, p2.r, p2.c)) {
    return [p1, p2];
  }

  // 1 turn (L-shape)
  const corner1 = { r: p1.r, c: p2.c };
  if (
    board[corner1.r][corner1.c] === 0 &&
    isLineClear(board, p1.r, p1.c, corner1.r, corner1.c) &&
    isLineClear(board, corner1.r, corner1.c, p2.r, p2.c)
  ) {
    return [p1, corner1, p2];
  }

  const corner2 = { r: p2.r, c: p1.c };
  if (
    board[corner2.r][corner2.c] === 0 &&
    isLineClear(board, p1.r, p1.c, corner2.r, corner2.c) &&
    isLineClear(board, corner2.r, corner2.c, p2.r, p2.c)
  ) {
    return [p1, corner2, p2];
  }

  const rows = board.length - 2;
  const cols = board[0].length - 2;

  // 2 turns (Z-shape or U-shape, including outer padding row 0 / rows+1 and col 0 / cols+1)
  // Scan horizontally from p1 to every col c
  for (let c = 0; c <= cols + 1; c++) {
    if (c === p1.c || c === p2.c) continue;
    if (
      board[p1.r][c] === 0 &&
      board[p2.r][c] === 0 &&
      isLineClear(board, p1.r, p1.c, p1.r, c) &&
      isLineClear(board, p1.r, c, p2.r, c) &&
      isLineClear(board, p2.r, c, p2.r, p2.c)
    ) {
      return [p1, { r: p1.r, c }, { r: p2.r, c }, p2];
    }
  }

  // Scan vertically from p1 to every row r
  for (let r = 0; r <= rows + 1; r++) {
    if (r === p1.r || r === p2.r) continue;
    if (
      board[r][p1.c] === 0 &&
      board[r][p2.c] === 0 &&
      isLineClear(board, p1.r, p1.c, r, p1.c) &&
      isLineClear(board, r, p1.c, r, p2.c) &&
      isLineClear(board, r, p2.c, p2.r, p2.c)
    ) {
      return [p1, { r, c: p1.c }, { r, c: p2.c }, p2];
    }
  }

  return null;
}

function findAnyValidPair(board) {
  const rows = board.length - 2;
  const cols = board[0].length - 2;
  const byType = new Map();
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      const v = board[r][c];
      if (!v) continue;
      if (!byType.has(v)) byType.set(v, []);
      byType.get(v).push({ r, c });
    }
  }
  for (const list of byType.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const path = findConnectionPath(board, list[i], list[j]);
        if (path) return [list[i], list[j], path];
      }
    }
  }
  return null;
}

function countRemainingTiles(board) {
  const rows = board.length - 2;
  const cols = board[0].length - 2;
  let count = 0;
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      if (board[r][c] !== 0) count++;
    }
  }
  return count;
}

function shuffleExistingTiles(board) {
  const rows = board.length - 2;
  const cols = board[0].length - 2;
  const coords = [];
  const vals = [];
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      if (board[r][c] !== 0) {
        coords.push({ r, c });
        vals.push(board[r][c]);
      }
    }
  }
  if (vals.length === 0) return board;

  for (let attempt = 0; attempt < 25; attempt++) {
    for (let i = vals.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [vals[i], vals[j]] = [vals[j], vals[i]];
    }
    const next = cloneBoard(board);
    coords.forEach((pt, idx) => {
      next[pt.r][pt.c] = vals[idx];
    });
    if (findAnyValidPair(next)) return next;
  }

  const fallback = cloneBoard(board);
  coords.forEach((pt, idx) => {
    fallback[pt.r][pt.c] = vals[idx];
  });
  return fallback;
}

function createSeededRng(seed) {
  let s = (seed >>> 0) || 123456;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function generateInitialBoard(_level, seed = null, rows = ROWS, cols = COLS) {
  const rng = seed ? createSeededRng(seed) : Math.random;
  const numTypes = TILE_SET.length;
  const pool = [];
  const pairCount = (rows * cols) / 2;
  for (let i = 0; i < pairCount; i++) {
    const typeId = TILE_SET[i % numTypes].id;
    pool.push(typeId, typeId);
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const board = createEmptyBoard(rows, cols);
  let idx = 0;
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      board[r][c] = pool[idx++];
    }
  }
  return findAnyValidPair(board) ? board : shuffleExistingTiles(board);
}

function applyGravity(board, level, customGravity = 'auto') {
  const rows = board.length - 2;
  const cols = board[0].length - 2;
  const mode =
    customGravity && customGravity !== 'auto'
      ? customGravity
      : LEVEL_MODES[(level - 1) % LEVEL_MODES.length].type;
  if (mode === 'static') return board;
  const next = cloneBoard(board);

  if (mode === 'down') {
    for (let c = 1; c <= cols; c++) {
      const colVals = [];
      for (let r = rows; r >= 1; r--) {
        if (next[r][c] !== 0) colVals.push(next[r][c]);
      }
      for (let r = rows, i = 0; r >= 1; r--, i++) {
        next[r][c] = i < colVals.length ? colVals[i] : 0;
      }
    }
  } else if (mode === 'up') {
    for (let c = 1; c <= cols; c++) {
      const colVals = [];
      for (let r = 1; r <= rows; r++) {
        if (next[r][c] !== 0) colVals.push(next[r][c]);
      }
      for (let r = 1, i = 0; r <= rows; r++, i++) {
        next[r][c] = i < colVals.length ? colVals[i] : 0;
      }
    }
  } else if (mode === 'left') {
    for (let r = 1; r <= rows; r++) {
      const rowVals = [];
      for (let c = 1; c <= cols; c++) {
        if (next[r][c] !== 0) rowVals.push(next[r][c]);
      }
      for (let c = 1, i = 0; c <= cols; c++, i++) {
        next[r][c] = i < rowVals.length ? rowVals[i] : 0;
      }
    }
  } else if (mode === 'right') {
    for (let r = 1; r <= rows; r++) {
      const rowVals = [];
      for (let c = cols; c >= 1; c--) {
        if (next[r][c] !== 0) rowVals.push(next[r][c]);
      }
      for (let c = cols, i = 0; c >= 1; c--, i++) {
        next[r][c] = i < rowVals.length ? rowVals[i] : 0;
      }
    }
  } else if (mode === 'center_v') {
    const mid = Math.ceil(rows / 2);
    for (let c = 1; c <= cols; c++) {
      const top = [];
      const bot = [];
      for (let r = mid; r >= 1; r--) if (next[r][c] !== 0) top.push(next[r][c]);
      for (let r = mid + 1; r <= rows; r++) if (next[r][c] !== 0) bot.push(next[r][c]);
      for (let r = mid, i = 0; r >= 1; r--, i++) next[r][c] = i < top.length ? top[i] : 0;
      for (let r = mid + 1, i = 0; r <= rows; r++, i++) next[r][c] = i < bot.length ? bot[i] : 0;
    }
  } else if (mode === 'center_h') {
    const mid = cols / 2;
    for (let r = 1; r <= rows; r++) {
      const left = [];
      const right = [];
      for (let c = mid; c >= 1; c--) if (next[r][c] !== 0) left.push(next[r][c]);
      for (let c = mid + 1; c <= cols; c++) if (next[r][c] !== 0) right.push(next[r][c]);
      for (let c = mid, i = 0; c >= 1; c--, i++) next[r][c] = i < left.length ? left[i] : 0;
      for (let c = mid + 1, i = 0; c <= cols; c++, i++) next[r][c] = i < right.length ? right[i] : 0;
    }
  } else if (mode === 'split_h') {
    const mid = cols / 2;
    for (let r = 1; r <= rows; r++) {
      const left = [];
      const right = [];
      for (let c = 1; c <= mid; c++) if (next[r][c] !== 0) left.push(next[r][c]);
      for (let c = cols; c >= mid + 1; c--) if (next[r][c] !== 0) right.push(next[r][c]);
      for (let c = 1, i = 0; c <= mid; c++, i++) next[r][c] = i < left.length ? left[i] : 0;
      for (let c = cols, i = 0; c >= mid + 1; c--, i++) next[r][c] = i < right.length ? right[i] : 0;
    }
  }
  return next;
}

function playSound(audioCtxRef, type) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (type === 'select') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(560, ctx.currentTime);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.07);
    } else if (type === 'match') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.06);
      gain.gain.setValueAtTime(0.09, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.17);
    } else if (type === 'wrong') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, ctx.currentTime);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.13);
    }
  } catch {
    // ignore audio errors
  }
}

export default function PikachuGame() {
  const saved = useMemo(() => loadSavedPikachu(), []);
  const [level, setLevel] = useState(() => saved?.level || 1);
  const [board, setBoard] = useState(() => saved?.board || generateInitialBoard(1));
  const [shufflesLeft, setShufflesLeft] = useState(() => saved?.shufflesLeft ?? 10);
  const [hintsLeft, setHintsLeft] = useState(() => saved?.hintsLeft ?? MAX_HINTS_PER_LEVEL);
  const [autoShuffleToast, setAutoShuffleToast] = useState(false);
  const [score, setScore] = useState(() => saved?.score || 0);
  const [highScore, setHighScore] = useState(() => {
    try {
      return Number(localStorage.getItem(HIGHSCORE_KEY)) || 0;
    } catch {
      return 0;
    }
  });
  const [timeLeft, setTimeLeft] = useState(() => saved?.timeLeft ?? BASE_TIME);
  const [selected, setSelected] = useState(null);
  const [matchPath, setMatchPath] = useState(null);
  const [hintPair, setHintPair] = useState(null);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(() => !!saved?.gameOver);
  const [levelCleared, setLevelCleared] = useState(() => !!saved?.levelCleared);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showHighScoreModal, setShowHighScoreModal] = useState(false);
  const [combo, setCombo] = useState(0);
  const [flipKey, setFlipKey] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          level,
          board,
          shufflesLeft,
          hintsLeft,
          score,
          timeLeft,
          gameOver,
          levelCleared,
        })
      );
    } catch {
      // ignore
    }
  }, [level, board, shufflesLeft, hintsLeft, score, timeLeft, gameOver, levelCleared]);

  const audioCtxRef = useRef(null);
  const lastMatchAtRef = useRef(0);
  const boardRef = useRef(board);
  const scoreRef = useRef(score);
  boardRef.current = board;
  scoreRef.current = score;

  const initialRoomParam = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('pikaRoom') || '';
  }, []);
  const [onlineUser, setOnlineUser] = useState(() => loadLocalUser());
  const [showSoloModal, setShowSoloModal] = useState(() => !!initialRoomParam);
  const [soloRoom, setSoloRoom] = useState(null);
  const [pvpStage, setPvpStage] = useState(1);
  const [pvpChat, setPvpChat] = useState([]);
  const [showNewbieTip, setShowNewbieTip] = useState(true);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [rematchLoading, setRematchLoading] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [boardZoom, setBoardZoom] = useState(1);
  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const gameRootRef = useRef(null);

  useEffect(() => {
    const onResize = () => setIsPortrait(window.innerHeight > window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const toggleFullscreenLandscape = useCallback(async () => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    setBoardZoom(1);
    try {
      if (next) {
        if (gameRootRef.current?.requestFullscreen && !document.fullscreenElement) {
          await gameRootRef.current.requestFullscreen();
        }
        if (window.screen?.orientation?.lock) {
          await window.screen.orientation.lock('landscape').catch(() => {});
        }
      } else {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen().catch(() => {});
        }
        if (window.screen?.orientation?.unlock) {
          window.screen.orientation.unlock();
        }
      }
    } catch {
      // fallback CSS fullscreen landscape works even when OS blocks native API
    }
  }, [isFullscreen]);

  const handleSoloStarted = useCallback((room, serverNow) => {
    playJoinSound();
    const cfg = room.config || {};
    const rows = cfg.rows || ROWS;
    const cols = cfg.cols || COLS;
    const startLv = cfg.startLevel || 1;
    const dur = cfg.durationSec || room.durationSec || 180;
    const hints = cfg.hintsPerLevel !== undefined ? cfg.hintsPerLevel : 1;
    const shuffles = cfg.shufflesPerLevel !== undefined ? cfg.shufflesPerLevel : 1;

    setSoloRoom(room);
    setPvpStage(1);
    setShowSoloModal(false);
    setLevel(startLv);
    setBoard(generateInitialBoard(startLv, room.seed, rows, cols));
    setShufflesLeft(shuffles);
    setHintsLeft(hints);
    setScore(0);
    const skew = serverNow ? Date.now() - serverNow : 0;
    const elapsed = room.startedAt ? Math.floor((Date.now() - skew - room.startedAt) / 1000) : 0;
    setTimeLeft(Math.max(5, dur - elapsed));
    setSelected(null);
    setMatchPath(null);
    setHintPair(null);
    setPaused(!!room.pausedBy);
    setGameOver(false);
    setLevelCleared(false);
    setCombo(0);
  }, []);

  // Poll room state via GET every 1.2s (no KV writes -> never hits 429!)
  useEffect(() => {
    if (!soloRoom?.code || !onlineUser?.key || soloRoom.status === 'finished') return;
    const roomCode = soloRoom.code;
    const currentSeed = soloRoom.seed;
    const timer = setInterval(async () => {
      try {
        const data = await apiGetPikachuRoom(roomCode);
        if (Array.isArray(data?.chat)) {
          setPvpChat(data.chat);
        }
        if (data?.room) {
          if (data.room.seed !== currentSeed && data.room.status === 'playing') {
            handleSoloStarted(data.room, data.serverNow);
            return;
          }
          setSoloRoom(data.room);
          setPaused(!!data.room.pausedBy);
          if (!data.room.pausedBy && data.room.startedAt && data.serverNow) {
            const dur = data.room.config?.durationSec || data.room.durationSec || 180;
            const elapsed = Math.floor((data.serverNow - data.room.startedAt) / 1000);
            setTimeLeft(Math.max(0, dur - elapsed));
          }
        }
      } catch {
        // ignore transient errors
      }
    }, 1200);
    return () => clearInterval(timer);
  }, [soloRoom?.code, soloRoom?.status, soloRoom?.seed, onlineUser?.key, handleSoloStarted]);

  useEffect(() => {
    if (!soloRoom?.code || soloRoom.status !== 'finished') return;
    const roomCode = soloRoom.code;
    const currentSeed = soloRoom.seed;
    const timer = setInterval(async () => {
      try {
        const data = await apiGetPikachuRoom(roomCode);
        if (data?.room?.status === 'playing' && data.room.seed !== currentSeed) {
          handleSoloStarted(data.room, data.serverNow);
        } else if (data?.room?.status === 'waiting') {
          setSoloRoom(data.room);
          setShowSoloModal(true);
        }
      } catch {
        // ignore
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [soloRoom?.code, soloRoom?.status, soloRoom?.seed, handleSoloStarted]);

  const handleLeaveSolo = useCallback(async () => {
    if (!soloRoom || !onlineUser) return;
    const code = soloRoom.code;
    try {
      await apiPikachuRoom({ action: 'leave', code, userKey: onlineUser.key });
    } catch {
      // ignore
    }
    setSoloRoom(null);
    setPaused(false);
    setLevel(1);
    setBoard(generateInitialBoard(1));
    setShufflesLeft(10);
    setHintsLeft(MAX_HINTS_PER_LEVEL);
    setScore(0);
    setTimeLeft(BASE_TIME);
    setSelected(null);
    setMatchPath(null);
    setHintPair(null);
    setGameOver(false);
    setLevelCleared(false);
    setCombo(0);
  }, [soloRoom, onlineUser]);

  const handleTogglePause = useCallback(async () => {
    const nextPaused = !paused;
    setPaused(nextPaused);
    if (soloRoom && onlineUser && soloRoom.status === 'playing') {
      try {
        const data = await apiPikachuRoom({
          action: 'toggle_pause',
          code: soloRoom.code,
          userKey: onlineUser.key,
          userName: onlineUser.name,
          paused: nextPaused,
        });
        if (data?.room) {
          setSoloRoom(data.room);
          setPaused(!!data.room.pausedBy);
        }
      } catch {
        // ignore
      }
    }
  }, [paused, soloRoom, onlineUser]);

  useEffect(() => {
    const t = setInterval(() => setFlipKey((k) => k + 1), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      try {
        localStorage.setItem(HIGHSCORE_KEY, String(score));
      } catch {
        // ignore
      }
    }
  }, [score, highScore]);

  useEffect(() => {
    if (paused || gameOver || levelCleared) return;
    if (soloRoom?.status === 'finished') return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (!soloRoom) setGameOver(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [paused, gameOver, levelCleared, soloRoom]);

  const tileMap = useMemo(() => {
    const map = new Map();
    TILE_SET.forEach((t) => map.set(t.id, t));
    return map;
  }, []);

  const handleRestartGame = useCallback(() => {
    setLevel(1);
    setBoard(generateInitialBoard(1));
    setShufflesLeft(10);
    setHintsLeft(MAX_HINTS_PER_LEVEL);
    setScore(0);
    setTimeLeft(BASE_TIME);
    setSelected(null);
    setMatchPath(null);
    setHintPair(null);
    setPaused(false);
    setGameOver(false);
    setLevelCleared(false);
    setCombo(0);
  }, []);

  const handleNextLevel = useCallback(() => {
    const nextLv = level + 1;
    setLevel(nextLv);
    setBoard(generateInitialBoard(nextLv));
    setShufflesLeft((s) => s + 2);
    setHintsLeft(MAX_HINTS_PER_LEVEL);
    setTimeLeft(Math.max(180, BASE_TIME - (nextLv - 1) * 15));
    setSelected(null);
    setMatchPath(null);
    setHintPair(null);
    setLevelCleared(false);
    setCombo(0);
  }, [level]);

  const handleShuffle = useCallback(() => {
    if (paused || gameOver || levelCleared || shufflesLeft <= 0) return;
    setShufflesLeft((s) => s - 1);
    setBoard((prev) => shuffleExistingTiles(prev));
    setSelected(null);
    setHintPair(null);
  }, [paused, gameOver, levelCleared, shufflesLeft]);

  const handleHint = useCallback(() => {
    if (paused || gameOver || levelCleared || hintsLeft <= 0) return;
    const found = findAnyValidPair(board);
    if (found) {
      setHintsLeft((h) => h - 1);
      setHintPair([found[0], found[1]]);
      setTimeout(() => setHintPair(null), 2200);
    } else {
      setBoard((prev) => shuffleExistingTiles(prev));
    }
  }, [board, paused, gameOver, levelCleared, hintsLeft]);

  const handleCellClick = (r, c) => {
    if (paused || gameOver || levelCleared) return;
    if (soloRoom?.status === 'finished') return;
    const val = board[r][c];
    if (!val) return;

    if (!selected) {
      setSelected({ r, c });
      if (soundEnabled) playSound(audioCtxRef, 'select');
      return;
    }

    if (selected.r === r && selected.c === c) {
      setSelected(null);
      return;
    }

    const path = findConnectionPath(board, selected, { r, c });
    if (path) {
      if (soundEnabled) playSound(audioCtxRef, 'match');
      const now = Date.now();
      const nextCombo = now - lastMatchAtRef.current < 3000 ? combo + 1 : 1;
      lastMatchAtRef.current = now;
      setCombo(nextCombo);

      setMatchPath(path);
      setHintPair(null);
      setSelected(null);

      const pA = selected;
      const pB = { r, c };
      const gained = 10 + (nextCombo > 1 ? (nextCombo - 1) * 5 : 0);
      const nextScore = score + gained;

      const updated = cloneBoard(board);
      updated[pA.r][pA.c] = 0;
      updated[pB.r][pB.c] = 0;
      const activeGravity = soloRoom
        ? (soloRoom.config?.stages?.[pvpStage - 1] || soloRoom.config?.gravity || 'auto')
        : 'auto';
      const afterGravity = applyGravity(updated, level, activeGravity);
      const remaining = countRemainingTiles(afterGravity);

      if (remaining === 0) {
        if (soloRoom && onlineUser) {
          const totalStages = Array.isArray(soloRoom.config?.stages) ? soloRoom.config.stages.length : 1;
          if (pvpStage < totalStages) {
            const nextStage = pvpStage + 1;
            const cfg = soloRoom.config || {};
            const rows = cfg.rows || ROWS;
            const cols = cfg.cols || COLS;
            const nextBoard = generateInitialBoard(nextStage, soloRoom.seed + nextStage * 97, rows, cols);
            setPvpStage(nextStage);
            setLevel((lv) => lv + 1);
            setBoard(nextBoard);
            setHintsLeft(cfg.hintsPerLevel !== undefined ? cfg.hintsPerLevel : 1);
            setShufflesLeft(cfg.shufflesPerLevel !== undefined ? cfg.shufflesPerLevel : 1);
            setCombo(0);
            apiPikachuRoom({
              action: 'sync',
              code: soloRoom.code,
              userKey: onlineUser.key,
              score: nextScore,
              remaining: rows * cols,
              stage: nextStage,
            })
              .then((d) => {
                if (d?.room) setSoloRoom(d.room);
              })
              .catch(() => {});
          } else {
            setBoard(afterGravity);
            apiPikachuRoom({
              action: 'sync',
              code: soloRoom.code,
              userKey: onlineUser.key,
              score: nextScore,
              remaining: 0,
              stage: pvpStage,
              status: 'cleared',
            })
              .then((d) => {
                if (d?.room) setSoloRoom(d.room);
              })
              .catch(() => {});
          }
        } else {
          setBoard(afterGravity);
          setLevelCleared(true);
        }
      } else if (!findAnyValidPair(afterGravity)) {
        setAutoShuffleToast(true);
        setTimeout(() => setAutoShuffleToast(false), 1800);
        setBoard(shuffleExistingTiles(afterGravity));
      } else {
        setBoard(afterGravity);
      }

      setScore(nextScore);
      if (soloRoom && onlineUser && remaining > 0) {
        apiPikachuRoom({
          action: 'sync',
          code: soloRoom.code,
          userKey: onlineUser.key,
          score: nextScore,
          remaining,
          stage: pvpStage,
        })
          .then((d) => {
            if (d?.room) setSoloRoom(d.room);
          })
          .catch(() => {});
      }
      if (!soloRoom) {
        setTimeLeft((t) => Math.min(BASE_TIME, t + 2));
      }
      setTimeout(() => setMatchPath(null), 150);
    } else {
      if (soundEnabled) playSound(audioCtxRef, 'wrong');
      setSelected({ r, c });
    }
  };

  const activeDuration = soloRoom
    ? soloRoom.config?.durationSec || soloRoom.durationSec || 180
    : BASE_TIME;
  const timePct = Math.max(0, Math.min(100, (timeLeft / activeDuration) * 100));
  const boardRows = board.length - 2;
  const boardCols = board[0].length - 2;
  const customGravityId = soloRoom
    ? (soloRoom.config?.stages?.[pvpStage - 1] || soloRoom.config?.gravity)
    : null;
  const currentMode =
    customGravityId && customGravityId !== 'auto'
      ? LEVEL_MODES.find((m) => m.type === customGravityId) || LEVEL_MODES[0]
      : LEVEL_MODES[(level - 1) % LEVEL_MODES.length];

  const titleChars = 'Pikachu'.split('').map((ch, i) => ({
    char: ch,
    highlight: i >= 4,
  }));

  // SVG path points for match line overlay (on 18x11 padded grid)
  const svgPoints = useMemo(() => {
    if (!matchPath) return '';
    return matchPath.map((pt) => `${pt.c * 100 + 50},${pt.r * 100 + 50}`).join(' ');
  }, [matchPath]);

  const needCssRotate = isFullscreen && isPortrait;

  return (
    <div
      ref={gameRootRef}
      style={
        needCssRotate
          ? {
              width: '100dvh',
              height: '100dvw',
              transform: 'rotate(90deg) translateY(-100%)',
              transformOrigin: 'top left',
            }
          : undefined
      }
      className={
        isFullscreen
          ? 'fixed top-0 left-0 z-50 bg-gradient-to-b from-[#2B1952] via-[#1C1238] to-[#140D29] text-white flex flex-col p-1.5 sm:p-2 overflow-hidden w-dvw h-dvh'
          : 'flex flex-col min-h-full bg-gradient-to-b from-[#2B1952] via-[#1C1238] to-[#140D29] text-white pb-6 px-2 sm:px-5'
      }
    >
      <style>{`
        @keyframes duchvLetterDrop {
          0% { opacity: 0; transform: translateY(-14px) rotateX(-80deg) scale(0.9); }
          65% { opacity: 1; transform: translateY(2px) rotateX(10deg) scale(1.03); }
          100% { opacity: 1; transform: translateY(0) rotateX(0deg) scale(1); }
        }
        .pikachu-letter-drop {
          display: inline-block;
          animation: duchvLetterDrop 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      {/* Top Title + Quick Controls */}
      <div className="pt-3 pb-2 flex items-center justify-between gap-2 max-w-[860px] w-full mx-auto">
        <div className="flex items-center gap-2.5">
          <h1
            onClick={() => setFlipKey((k) => k + 1)}
            className="text-base sm:text-xl font-black tracking-tight cursor-pointer select-none flex items-center"
            style={{ perspective: '420px' }}
          >
            {titleChars.map((item, idx) => (
              <span
                key={`${flipKey}-${idx}`}
                style={{ animationDelay: `${idx * 28}ms` }}
                className={`pikachu-letter-drop ${
                  item.highlight ? 'text-amber-300' : 'text-white'
                }`}
              >
                {item.char}
              </span>
            ))}
          </h1>
          <span className="hidden sm:inline-block text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200">
            {currentMode.name}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowSoloModal(true)}
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 transition hover:-translate-y-0.5 cursor-pointer ${
              soloRoom
                ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-300'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            <span>{soloRoom ? `PvP #${soloRoom.code}` : 'PvP'}</span>
          </button>
          {soloRoom && (
            <button
              onClick={() => setConfirmLeaveOpen(true)}
              title="Thoát trận PvP"
              className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-200 text-xs font-extrabold flex items-center gap-1 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Thoát</span>
            </button>
          )}
          <button
            onClick={handleTogglePause}
            title={paused ? 'Tiếp tục' : 'Tạm dừng'}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 transition hover:-translate-y-0.5 cursor-pointer"
          >
            {paused ? <Play className="w-4 h-4 text-emerald-300" /> : <Pause className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setSoundEnabled((v) => !v)}
            title="Âm thanh"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 transition hover:-translate-y-0.5 cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-sky-300" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </button>
          {!soloRoom && (
            <button
              onClick={handleRestartGame}
              title="Chơi lại"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 transition hover:-translate-y-0.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-amber-300" />
            </button>
          )}
          <button
            onClick={toggleFullscreenLandscape}
            title={isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình ngang'}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 transition hover:-translate-y-0.5 cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4 text-lime-300" />
            ) : (
              <Maximize2 className="w-4 h-4 text-lime-300" />
            )}
          </button>
        </div>
      </div>

      {/* Compact Landscape Bar when Fullscreen */}
      {isFullscreen && (
        <div className="flex items-center justify-between gap-2 px-2 py-1 mb-1 rounded-xl bg-slate-950/80 border border-indigo-400/25 text-[11px] shrink-0">
          <div className="flex items-center gap-1.5 font-bold flex-wrap">
            <span className="font-mono font-black text-amber-300">
              {String(Math.floor(timeLeft / 60)).padStart(2, '0')}:{String(timeLeft % 60).padStart(2, '0')}
            </span>
            <span className="text-sky-300">M{level}</span>
            <span className="text-amber-300">{score}đ</span>
            <button
              onClick={handleShuffle}
              disabled={shufflesLeft <= 0 || paused}
              className="px-1.5 py-0.5 rounded bg-violet-500/30 text-violet-200 font-bold disabled:opacity-40 cursor-pointer"
            >
              Đảo:{shufflesLeft}
            </button>
            <button
              onClick={handleHint}
              disabled={hintsLeft <= 0 || paused}
              className="px-1.5 py-0.5 rounded bg-emerald-500/30 text-emerald-200 font-bold disabled:opacity-40 cursor-pointer"
            >
              Gợi:{hintsLeft}
            </button>
            <div className="flex items-center gap-1 ml-1 bg-slate-900 rounded-lg px-1 py-0.5 border border-slate-700">
              <button
                onClick={() => setBoardZoom((z) => Math.max(0.8, +(z - 0.15).toFixed(2)))}
                title="Thu nhỏ"
                className="p-0.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] font-mono text-slate-200 min-w-[32px] text-center">
                {Math.round(boardZoom * 100)}%
              </span>
              <button
                onClick={() => setBoardZoom((z) => Math.min(1.8, +(z + 0.15).toFixed(2)))}
                title="Phóng to"
                className="p-0.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {soloRoom && Array.isArray(soloRoom.players) && (
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-[55%]">
              {soloRoom.players
                .filter((p) => p.key !== onlineUser?.key)
                .map((p) => (
                  <span
                    key={p.key}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                      p.status === 'left'
                        ? 'bg-rose-500/25 text-rose-300 line-through'
                        : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {p.name.slice(0, 6)}:{p.score || 0}
                  </span>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Newbie Hint Banner at Top */}
      {!isFullscreen && showNewbieTip && (
        <div className="max-w-[860px] w-full mx-auto mb-1.5 rounded-xl bg-indigo-950/80 border border-amber-400/35 px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] text-amber-100">
          <span>
            💡 <strong className="text-amber-300">Mẹo cho người mới:</strong> Khi bí đường, bấm nút{' '}
            <strong className="text-violet-300">Đảo</strong> (xáo lại bảng) hoặc{' '}
            <strong className="text-emerald-300">Gợi ý</strong> (chỉ cặp nối được) ngay bên dưới!
          </span>
          <button
            onClick={() => setShowNewbieTip(false)}
            className="text-slate-400 hover:text-white font-bold px-1 cursor-pointer"
            title="Ẩn hướng dẫn"
          >
            ✕
          </button>
        </div>
      )}

      {/* Sticky Top Wrapper: Opponents + HUD + Countdown Timer */}
      <div className={isFullscreen ? 'hidden' : 'sticky top-0 z-30 bg-[#1C1238]/95 backdrop-blur-md pt-1 pb-1.5 -mx-2 px-2 sm:-mx-5 sm:px-5 border-b border-indigo-400/20 shadow-md'}>
      {/* Live Multi-Player PvP Scoreboard (up to 5 players) */}
      {soloRoom && Array.isArray(soloRoom.players) && (
        <div className="max-w-[820px] w-full mx-auto mb-1.5 rounded-2xl bg-[#1E1B4B]/90 border border-amber-400/40 px-3 py-2 flex flex-wrap items-center justify-center gap-2 text-xs">
          {soloRoom.players.map((p) => {
            const isMe = p.key === onlineUser?.key;
            const pairsLeft = isMe
              ? Math.ceil(countRemainingTiles(board) / 2)
              : Math.ceil((p.remaining || 0) / 2);
            const displayScore = isMe ? score : p.score || 0;
            const isLeft = p.status === 'left';
            return (
              <div
                key={p.key}
                className={`px-2.5 py-1 rounded-xl border flex items-center gap-1.5 ${
                  isLeft
                    ? 'bg-rose-950/50 border-rose-500/40 opacity-75'
                    : isMe
                    ? 'bg-emerald-500/15 border-emerald-400/50'
                    : 'bg-slate-900/80 border-slate-700'
                }`}
              >
                <span className={`font-black ${isMe ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {p.name}
                  {isMe ? ' (Bạn)' : ''}
                </span>
                {isLeft ? (
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/30 text-rose-200 text-[10px] font-extrabold">
                    Đã thoát
                  </span>
                ) : (
                  <span className="text-slate-200 font-bold">
                    {Array.isArray(soloRoom.config?.stages) && soloRoom.config.stages.length > 1
                      ? `M${isMe ? pvpStage : p.stage || 1}/${soloRoom.config.stages.length} • `
                      : ''}
                    {displayScore}đ • còn {pairsLeft} cặp
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 5-Box HUD Bar matching reference image */}
      <div className="max-w-[660px] w-full mx-auto grid grid-cols-5 gap-2 py-1.5">
        <div
          title="Màn hiện tại"
          className="rounded-xl bg-[#3B2F70]/85 border border-indigo-400/30 py-1.5 px-2 text-center shadow-md"
        >
          <div className="text-[9px] uppercase font-bold text-slate-300/80">Màn</div>
          <div className="text-lg sm:text-2xl font-black text-sky-400 leading-tight">{level}</div>
        </div>

        <button
          onClick={handleShuffle}
          disabled={shufflesLeft <= 0 || paused || gameOver}
          title="Đảo vị trí"
          className="rounded-xl bg-[#3B2F70]/85 hover:bg-[#4C3D8F] disabled:opacity-50 border border-indigo-400/30 py-1.5 px-2 text-center shadow-md transition hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="text-[9px] uppercase font-bold text-slate-300/80 flex items-center justify-center gap-0.5">
            <Shuffle className="w-2.5 h-2.5" />
            <span>Đảo</span>
          </div>
          <div className="text-lg sm:text-2xl font-black text-violet-300 leading-tight">
            {shufflesLeft}
          </div>
        </button>

        <div
          title="Điểm số"
          className="rounded-xl bg-[#3B2F70]/85 border border-indigo-400/30 py-1.5 px-2 text-center shadow-md"
        >
          <div className="text-[9px] uppercase font-bold text-slate-300/80">Điểm</div>
          <div className="text-lg sm:text-2xl font-black text-amber-400 leading-tight">{score}</div>
        </div>

        <button
          onClick={handleHint}
          disabled={hintsLeft <= 0 || paused || gameOver}
          title="Gợi ý cặp nối được"
          className="rounded-xl bg-[#3B2F70]/85 hover:bg-[#4C3D8F] disabled:opacity-50 border border-indigo-400/30 py-1.5 px-2 text-center shadow-md transition hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="text-[9px] uppercase font-bold text-slate-300/80 flex items-center justify-center gap-0.5">
            <Lightbulb className="w-2.5 h-2.5" />
            <span>Gợi ý</span>
          </div>
          <div className="text-lg sm:text-2xl font-black text-emerald-400 leading-tight">
            {hintsLeft}
          </div>
        </button>

        <button
          onClick={() => setShowHighScoreModal(true)}
          title="Kỷ lục"
          className="rounded-xl bg-[#3B2F70]/85 hover:bg-[#4C3D8F] border border-indigo-400/30 py-1.5 px-2 flex flex-col items-center justify-center shadow-md transition hover:-translate-y-0.5 cursor-pointer"
        >
          <Trophy className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400" />
          <span className="text-[10px] font-bold text-amber-200 mt-0.5">{highScore}</span>
        </button>
      </div>

      {/* Green Glowing Time Progress Bar + MM:SS Countdown */}
      <div className="max-w-[820px] w-full mx-auto py-2 px-1 flex items-center gap-2.5">
        <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900/90 border border-slate-700/80 font-mono text-xs font-black text-amber-300 shrink-0">
          <Clock className="w-3.5 h-3.5 text-amber-400" />
          <span>
            {String(Math.floor(timeLeft / 60)).padStart(2, '0')}:
            {String(timeLeft % 60).padStart(2, '0')}
          </span>
        </div>
        <div className="h-3 flex-1 rounded-full bg-slate-900/90 border border-slate-700/80 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              timePct > 35
                ? 'bg-gradient-to-r from-emerald-400 to-lime-400 shadow-[0_0_12px_rgba(74,222,128,0.75)]'
                : timePct > 15
                ? 'bg-gradient-to-r from-amber-400 to-yellow-400 shadow-[0_0_12px_rgba(251,191,36,0.75)]'
                : 'bg-gradient-to-r from-rose-500 to-red-500 shadow-[0_0_12px_rgba(244,63,94,0.8)]'
            }`}
            style={{ width: `${timePct}%` }}
          />
        </div>
      </div>
      </div>

      {/* Board + Side Chat in PvP */}
      <div
        className={
          isFullscreen
            ? `flex-1 min-h-0 w-full overflow-auto touch-pan-x touch-pan-y flex ${
                boardZoom > 1 ? 'items-start justify-start' : 'items-center justify-center'
              }`
            : soloRoom
            ? 'max-w-[1140px] w-full mx-auto grid grid-cols-1 lg:grid-cols-[1fr_270px] gap-4 items-start py-1'
            : 'contents'
        }
      >
      {/* 16x9 Board Area */}
      <div
        style={
          isFullscreen
            ? {
                width:
                  boardZoom <= 1
                    ? `min(98%, calc(${needCssRotate ? '100dvw' : '100dvh'} - 96px) * ${boardCols} / ${boardRows} * ${boardZoom})`
                    : `${Math.round(boardZoom * 100)}%`,
                minWidth: boardZoom > 1 ? `${Math.round(boardZoom * 100)}%` : undefined,
              }
            : undefined
        }
        className={
          isFullscreen
            ? 'relative mx-auto shrink-0 py-0.5'
            : 'relative max-w-[840px] w-full mx-auto flex-1 flex items-center justify-center py-1'
        }
      >
        <div className="relative w-full p-1.5 sm:p-2.5 rounded-2xl bg-[#0F172A]/65 border border-indigo-400/20 shadow-2xl">
          {/* Paused Overlay (with Chat in PvP) */}
          {paused && !gameOver && !levelCleared && (
            <div className="absolute inset-0 z-30 rounded-2xl bg-slate-950/92 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4 text-center overflow-y-auto">
              <p className="text-lg sm:text-xl font-black text-white">
                {soloRoom?.pausedBy
                  ? `Đang tạm dừng bởi ${soloRoom.pausedBy.name}`
                  : 'Đang tạm dừng'}
              </p>
              {soloRoom && onlineUser && (
                <div className="w-full max-w-[340px] text-left">
                  <PvpChatBox
                    messages={pvpChat}
                    currentUserKey={onlineUser.key}
                    title="Chat trong lúc tạm dừng"
                    heightClass="h-[130px]"
                    onSend={async (text) => {
                      const d = await apiPikachuRoom({
                        action: 'chat',
                        code: soloRoom.code,
                        userKey: onlineUser.key,
                        userName: onlineUser.name,
                        text,
                      });
                      if (Array.isArray(d?.chat)) setPvpChat(d.chat);
                    }}
                  />
                </div>
              )}
              <button
                onClick={handleTogglePause}
                className="px-6 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-sm cursor-pointer"
              >
                Tiếp tục
              </button>
            </div>
          )}

          {/* Match Connection SVG Overlay */}
          {matchPath && (
            <svg
              viewBox={`0 0 ${(boardCols + 2) * 100} ${(boardRows + 2) * 100}`}
              preserveAspectRatio="none"
              className="pointer-events-none absolute -inset-2 sm:-inset-3 z-20 w-[calc(100%+16px)] sm:w-[calc(100%+24px)] h-[calc(100%+16px)] sm:h-[calc(100%+24px)]"
            >
              <polyline
                points={svgPoints}
                fill="none"
                stroke="#4ADE80"
                strokeWidth="16"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ filter: 'drop-shadow(0 0 10px rgba(74,222,128,0.95))' }}
              />
            </svg>
          )}

          {/* Dynamic Grid */}
          <div
            className="grid gap-[2px] sm:gap-[3px]"
            style={{ gridTemplateColumns: `repeat(${boardCols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: boardRows }).map((_, rIdx) => {
              const r = rIdx + 1;
              return Array.from({ length: boardCols }).map((__, cIdx) => {
                const c = cIdx + 1;
                const val = board[r][c];
                if (!val) {
                  return <div key={`${r}-${c}`} className="aspect-square" />;
                }

                const tile = tileMap.get(val) || TILE_SET[0];
                const isSelected = selected?.r === r && selected?.c === c;
                const isHinted =
                  hintPair &&
                  ((hintPair[0].r === r && hintPair[0].c === c) ||
                    (hintPair[1].r === r && hintPair[1].c === c));

                return (
                  <button
                    key={`${r}-${c}`}
                    onClick={() => handleCellClick(r, c)}
                    className={`aspect-square rounded-[4px] sm:rounded-[6px] bg-gradient-to-br from-[#FBE6D0] via-[#F4D0B0] to-[#E5B890] flex items-center justify-center p-[2px] sm:p-[3px] select-none transition-all duration-150 cursor-pointer border-t border-l border-[#FFF5EB] border-b-[3px] border-r-[2px] border-b-[#9C6E44] border-r-[#B58559] shadow-sm ${
                      isSelected
                        ? '-translate-y-1.5 sm:-translate-y-2 scale-110 ring-2 sm:ring-3 ring-lime-400 shadow-[0_12px_24px_rgba(163,230,53,0.6)] brightness-110 z-20'
                        : isHinted
                        ? '-translate-y-1 scale-105 ring-2 sm:ring-3 ring-amber-400 animate-pulse z-10'
                        : 'hover:-translate-y-0.5 hover:brightness-105 active:scale-95'
                    }`}
                  >
                    <img
                      src={tile.src}
                      alt=""
                      draggable={false}
                      className="w-full h-full object-contain rounded-[3px] sm:rounded-[4px] pointer-events-none select-none"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  </button>
                );
              });
            })}
          </div>
        </div>
      </div>

      {!isFullscreen && soloRoom && onlineUser && (
        <PvpChatBox
          messages={pvpChat}
          currentUserKey={onlineUser.key}
          title={`Chat phòng #${soloRoom.code}`}
          heightClass="h-[200px] lg:h-[340px]"
          onSend={async (text) => {
            const d = await apiPikachuRoom({
              action: 'chat',
              code: soloRoom.code,
              userKey: onlineUser.key,
              userName: onlineUser.name,
              text,
            });
            if (Array.isArray(d?.chat)) setPvpChat(d.chat);
          }}
        />
      )}
      </div>

      {/* Level Cleared Modal */}
      {levelCleared && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[340px] rounded-3xl bg-[#1E293B] border border-emerald-400/50 p-6 text-center space-y-4 shadow-2xl">
            <div className="text-4xl">🏆</div>
            <div className="space-y-1">
              <h3 className="text-xl font-black text-emerald-300">Qua màn {level}!</h3>
              <p className="text-sm text-slate-300">
                Tổng điểm: <strong className="text-amber-300">{score}</strong>
              </p>
            </div>
            <button
              onClick={handleNextLevel}
              className="w-full py-3 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-sm cursor-pointer"
            >
              Chơi màn {level + 1}
            </button>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {gameOver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[340px] rounded-3xl bg-[#1E293B] border border-rose-400/50 p-6 text-center space-y-4 shadow-2xl">
            <div className="text-4xl">⏰</div>
            <div className="space-y-1">
              <h3 className="text-xl font-black text-rose-300">Hết giờ!</h3>
              <p className="text-sm text-slate-300">
                Màn {level} • Điểm: <strong className="text-amber-300">{score}</strong>
              </p>
              <p className="text-xs text-slate-400">Kỷ lục: {highScore}</p>
            </div>
            <button
              onClick={handleRestartGame}
              className="w-full py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer"
            >
              Chơi lại
            </button>
          </div>
        </div>
      )}

      {/* High Score Modal */}
      {showHighScoreModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[340px] rounded-3xl bg-[#1E293B] border border-slate-700 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-amber-300 flex items-center gap-1.5">
                <Trophy className="w-4 h-4" />
                <span>Kỷ lục Pikachu</span>
              </h3>
              <button
                onClick={() => setShowHighScoreModal(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-2xl bg-slate-900/80 border border-slate-700 p-4 text-center">
              <div className="text-xs text-slate-400">Điểm cao nhất</div>
              <div className="text-3xl font-black text-amber-400 mt-1">{highScore}</div>
            </div>
            <div className="text-xs text-slate-300 space-y-1">
              <p>
                Màn hiện tại: <strong>{level}</strong> ({currentMode.name})
              </p>
              <p>Điểm hiện tại: <strong className="text-amber-300">{score}</strong></p>
            </div>
          </div>
        </div>
      )}
      {/* Solo Match Finished Modal */}
      {soloRoom?.status === 'finished' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-[380px] rounded-3xl bg-[#1E293B] border border-amber-400/50 p-6 text-center space-y-4 shadow-2xl">
            {(() => {
              const isWin = soloRoom.winner === onlineUser?.key;
              const isDraw = soloRoom.winner === 'draw';
              const ranked = [...(soloRoom.players || [])].sort((a, b) => {
                if ((a.status === 'left') !== (b.status === 'left')) return a.status === 'left' ? 1 : -1;
                return (b.score || 0) - (a.score || 0);
              });
              return (
                <>
                  <div className="text-4xl">{isDraw ? '🤝' : isWin ? '🏆' : '😅'}</div>
                  <div className="space-y-1">
                    <h3
                      className={`text-xl font-black ${
                        isDraw
                          ? 'text-sky-300'
                          : isWin
                          ? 'text-emerald-300'
                          : 'text-rose-300'
                      }`}
                    >
                      {isDraw ? 'Hòa nhau!' : isWin ? 'Bạn đã thắng!' : 'Bạn đã thua!'}
                    </h3>
                    <p className="text-xs text-slate-300">
                      {soloRoom.winReason === 'cleared'
                        ? 'Hoàn thành sạch bảng trước đối thủ'
                        : soloRoom.winReason === 'opponent_left'
                        ? 'Đối thủ đã thoát trận'
                        : 'Hết thời gian thi đấu'}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-900/80 border border-slate-700 p-3 space-y-1.5 text-xs">
                    {ranked.map((p, idx) => (
                      <div key={p.key} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-amber-300">#{idx + 1}</span>
                          <span className="font-bold text-white">{p.name}</span>
                          {p.status === 'left' && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                              Đã thoát
                            </span>
                          )}
                        </div>
                        <span className="font-black text-sky-300">{p.score || 0}đ</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={async () => {
                        try {
                          const d = await apiPikachuRoom({
                            action: 'back_to_lobby',
                            code: soloRoom.code,
                          });
                          if (d?.room) {
                            setSoloRoom(d.room);
                            setShowSoloModal(true);
                          }
                        } catch {
                          setSoloRoom(null);
                          setShowSoloModal(true);
                        }
                      }}
                      className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                    >
                      Về phòng
                    </button>
                    <button
                      disabled={rematchLoading}
                      onClick={async () => {
                        setRematchLoading(true);
                        try {
                          const data = await apiPikachuRoom({
                            action: 'rematch',
                            code: soloRoom.code,
                          });
                          if (data?.room) handleSoloStarted(data.room, data.serverNow);
                        } catch {
                          // ignore
                        } finally {
                          setRematchLoading(false);
                        }
                      }}
                      className="flex-1 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                    >
                      {rematchLoading ? 'Đang tạo...' : 'Đấu lại'}
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {showSoloModal && (
        <PikachuSoloModal
          user={onlineUser}
          onUserChange={setOnlineUser}
          room={soloRoom}
          initialRoomCode={initialRoomParam}
          onRoomStarted={handleSoloStarted}
          onClose={() => setShowSoloModal(false)}
        />
      )}

      <ConfirmLeaveModal
        open={confirmLeaveOpen}
        onCancel={() => setConfirmLeaveOpen(false)}
        onConfirm={() => {
          setConfirmLeaveOpen(false);
          handleLeaveSolo();
        }}
      />

      {autoShuffleToast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-indigo-950/95 border border-amber-400/60 text-amber-200 text-xs font-extrabold shadow-xl animate-bounce">
          Hết đôi ghép — Đã tự động xáo lại bảng!
        </div>
      )}

      <footer className="pt-4 pb-1 text-center">
        <p className="text-[11px] font-medium text-slate-400 tracking-wide">
          Designed &amp; Developed by <span className="text-slate-200 font-semibold">Duchv</span>
        </p>
      </footer>
    </div>
  );
}
