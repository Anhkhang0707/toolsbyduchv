import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Undo2, Trophy, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Swords, Pause, Play, LogOut, Zap } from 'lucide-react';
import ArenaLobbyModal from './ArenaLobbyModal';
import ConfirmLeaveModal from './ConfirmLeaveModal';
import { apiArenaRoom, apiGetArenaRoom, loadLocalUser } from '../utils/onlineApi';

const BEST_SCORE_KEY = 'duchv_2048_best_v1';
const SAVE_KEY = 'duchv_2048_save_v1';

function loadSaved2048() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!Array.isArray(p?.tiles) || p.tiles.length === 0) return null;
    return p;
  } catch {
    return null;
  }
}

const TILE_3D_STYLES = {
  2: {
    bg: 'linear-gradient(145deg, #f8fafc 0%, #cbd5e1 100%)',
    text: '#0f172a',
    shadow: '0 6px 0 #94a3b8, 0 8px 14px rgba(0,0,0,0.35), inset 0 2px 2px rgba(255,255,255,0.9)',
    textShadow: '0 1px 0 rgba(255,255,255,0.8)',
  },
  4: {
    bg: 'linear-gradient(145deg, #fef3c7 0%, #fcd34d 100%)',
    text: '#451a03',
    shadow: '0 6px 0 #d97706, 0 8px 14px rgba(0,0,0,0.35), inset 0 2px 2px rgba(255,255,255,0.85)',
    textShadow: '0 1px 0 rgba(255,255,255,0.7)',
  },
  8: {
    bg: 'linear-gradient(145deg, #fdba74 0%, #f97316 100%)',
    text: '#ffffff',
    shadow: '0 6px 0 #c2410c, 0 10px 18px rgba(249,115,22,0.4), inset 0 2px 2px rgba(255,255,255,0.55)',
    textShadow: '0 2px 4px rgba(124,45,18,0.65)',
  },
  16: {
    bg: 'linear-gradient(145deg, #fb923c 0%, #ea580c 100%)',
    text: '#ffffff',
    shadow: '0 6px 0 #9a3412, 0 10px 18px rgba(234,88,12,0.45), inset 0 2px 2px rgba(255,255,255,0.5)',
    textShadow: '0 2px 4px rgba(67,20,7,0.7)',
  },
  32: {
    bg: 'linear-gradient(145deg, #fb7185 0%, #e11d48 100%)',
    text: '#ffffff',
    shadow: '0 6px 0 #9f1239, 0 10px 20px rgba(225,29,72,0.5), inset 0 2px 2px rgba(255,255,255,0.5)',
    textShadow: '0 2px 4px rgba(76,5,25,0.75)',
  },
  64: {
    bg: 'linear-gradient(145deg, #f43f5e 0%, #be123c 100%)',
    text: '#ffffff',
    shadow: '0 6px 0 #881337, 0 10px 22px rgba(244,63,94,0.55), inset 0 2px 3px rgba(255,255,255,0.5)',
    textShadow: '0 2px 5px rgba(0,0,0,0.65)',
  },
  128: {
    bg: 'linear-gradient(145deg, #fde047 0%, #eab308 100%)',
    text: '#422006',
    shadow: '0 6px 0 #a16207, 0 0 22px rgba(250,204,21,0.55), inset 0 2px 3px rgba(255,255,255,0.85)',
    textShadow: '0 1px 0 rgba(255,255,255,0.65)',
  },
  256: {
    bg: 'linear-gradient(145deg, #facc15 0%, #ca8a04 100%)',
    text: '#ffffff',
    shadow: '0 6px 0 #854d0e, 0 0 26px rgba(234,179,8,0.65), inset 0 2px 3px rgba(255,255,255,0.7)',
    textShadow: '0 2px 4px rgba(66,32,6,0.75)',
  },
  512: {
    bg: 'linear-gradient(145deg, #38bdf8 0%, #0284c7 100%)',
    text: '#ffffff',
    shadow: '0 6px 0 #075985, 0 0 28px rgba(56,189,248,0.65), inset 0 2px 3px rgba(255,255,255,0.65)',
    textShadow: '0 2px 5px rgba(8,47,73,0.75)',
  },
  1024: {
    bg: 'linear-gradient(145deg, #34d399 0%, #059669 100%)',
    text: '#ffffff',
    shadow: '0 6px 0 #065f46, 0 0 30px rgba(52,211,153,0.7), inset 0 2px 3px rgba(255,255,255,0.65)',
    textShadow: '0 2px 5px rgba(2,44,34,0.8)',
  },
  2048: {
    bg: 'linear-gradient(145deg, #a3e635 0%, #65a30d 100%)',
    text: '#ffffff',
    shadow: '0 6px 0 #3f6212, 0 0 36px rgba(163,230,53,0.85), inset 0 2px 4px rgba(255,255,255,0.8)',
    textShadow: '0 2px 6px rgba(26,46,5,0.85)',
  },
};

const SUPER_TILE_STYLE = {
  bg: 'linear-gradient(145deg, #c084fc 0%, #7e22ce 100%)',
  text: '#ffffff',
  shadow: '0 6px 0 #4c1d95, 0 0 38px rgba(192,132,252,0.85), inset 0 2px 4px rgba(255,255,255,0.7)',
  textShadow: '0 2px 6px rgba(0,0,0,0.8)',
};

let nextTileUid = 1;
const makeUid = () => nextTileUid++;

function spawnRandomTile(tiles) {
  const occupied = new Set(tiles.map((t) => `${t.row},${t.col}`));
  const empties = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (!occupied.has(`${r},${c}`)) empties.push([r, c]);
    }
  }
  if (empties.length === 0) return tiles;
  const [row, col] = empties[Math.floor(Math.random() * empties.length)];
  return [
    ...tiles,
    {
      id: makeUid(),
      value: Math.random() < 0.9 ? 2 : 4,
      row,
      col,
      isNew: true,
      isMerged: false,
    },
  ];
}

function initTiles() {
  return spawnRandomTile(spawnRandomTile([]));
}

function tilesToGrid(tiles) {
  const grid = Array.from({ length: 4 }, () => Array(4).fill(0));
  for (const t of tiles) {
    grid[t.row][t.col] = t.value;
  }
  return grid;
}

function canMoveTiles(tiles) {
  if (tiles.length < 16) return true;
  const grid = tilesToGrid(tiles);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
      if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
    }
  }
  return false;
}

function moveTiles(tiles, dir) {
  const clean = tiles.map((t) => ({ ...t, isNew: false, isMerged: false }));
  const nextTiles = [];
  let gained = 0;
  let moved = false;

  const isVertical = dir === 'up' || dir === 'down';
  const isReverse = dir === 'right' || dir === 'down';

  for (let lineIdx = 0; lineIdx < 4; lineIdx++) {
    const line = clean
      .filter((t) => (isVertical ? t.col === lineIdx : t.row === lineIdx))
      .sort((a, b) => {
        const pa = isVertical ? a.row : a.col;
        const pb = isVertical ? b.row : b.col;
        return isReverse ? pb - pa : pa - pb;
      });

    let targetPos = isReverse ? 3 : 0;
    const step = isReverse ? -1 : 1;

    for (let i = 0; i < line.length; i++) {
      const curr = line[i];
      const next = line[i + 1];

      if (next && curr.value === next.value) {
        const newVal = curr.value * 2;
        gained += newVal;
        const newRow = isVertical ? targetPos : lineIdx;
        const newCol = isVertical ? lineIdx : targetPos;

        nextTiles.push({
          id: curr.id,
          value: newVal,
          row: newRow,
          col: newCol,
          isNew: false,
          isMerged: true,
        });
        moved = true;
        i++;
      } else {
        const newRow = isVertical ? targetPos : lineIdx;
        const newCol = isVertical ? lineIdx : targetPos;
        if (curr.row !== newRow || curr.col !== newCol) moved = true;
        nextTiles.push({
          id: curr.id,
          value: curr.value,
          row: newRow,
          col: newCol,
          isNew: false,
          isMerged: false,
        });
      }
      targetPos += step;
    }
  }

  return { tiles: nextTiles, gained, moved };
}

export default function Game2048() {
  const saved = React.useMemo(() => loadSaved2048(), []);
  const [tiles, setTiles] = useState(() => {
    if (saved?.tiles) {
      const maxId = saved.tiles.reduce((m, t) => Math.max(m, t.id || 0), 0);
      nextTileUid = Math.max(nextTileUid, maxId + 1);
      return saved.tiles.map((t) => ({ ...t, isNew: false, isMerged: false }));
    }
    return initTiles();
  });
  const [score, setScore] = useState(() => saved?.score || 0);
  const [bestScore, setBestScore] = useState(() => {
    try {
      return Number(localStorage.getItem(BEST_SCORE_KEY)) || 0;
    } catch {
      return 0;
    }
  });
  const [prevState, setPrevState] = useState(null);
  const [gameOver, setGameOver] = useState(() => !!saved?.gameOver);
  const [has2048, setHas2048] = useState(() => !!saved?.has2048);
  const [flipKey, setFlipKey] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({ tiles, score, gameOver, has2048 })
      );
    } catch {
      // ignore
    }
  }, [tiles, score, gameOver, has2048]);

  const swipeStartRef = useRef(null);

  const initialPvpRoom = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const p = new URLSearchParams(window.location.search);
    return p.get('arenaGame') === 'g2048' ? p.get('arenaRoom') || '' : '';
  }, []);
  const [onlineUser, setOnlineUser] = useState(() => loadLocalUser());
  const [showPvpModal, setShowPvpModal] = useState(() => !!initialPvpRoom);
  const [pvpRoom, setPvpRoom] = useState(null);
  const [pvpPaused, setPvpPaused] = useState(false);
  const [pvpTimeLeft, setPvpTimeLeft] = useState(240);
  const [garbageCharges, setGarbageCharges] = useState(0);
  const [garbageAlert, setGarbageAlert] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const seenEventIdsRef = useRef(new Set());

  const handlePvpStarted = useCallback((room, serverNow) => {
    setPvpRoom(room);
    setShowPvpModal(false);
    setTiles(initTiles());
    setScore(0);
    setPrevState(null);
    setGameOver(false);
    setHas2048(false);
    setGarbageCharges(0);
    seenEventIdsRef.current = new Set();
    setPvpPaused(!!room.pausedBy);
    const dur = room.config?.durationSec || 240;
    const skew = serverNow ? Date.now() - serverNow : 0;
    const elapsed = room.startedAt ? Math.floor((Date.now() - skew - room.startedAt) / 1000) : 0;
    setPvpTimeLeft(Math.max(0, dur - elapsed));
  }, []);

  useEffect(() => {
    if (!pvpRoom?.code || !onlineUser?.key) return;
    const code = pvpRoom.code;
    const curSeed = pvpRoom.seed;
    const timer = setInterval(async () => {
      try {
        const data = await apiGetArenaRoom('g2048', code);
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
          if (r.config?.obstacles && Array.isArray(data.events?.items)) {
            const incoming = data.events.items.filter(
              (ev) => ev.fromKey !== onlineUser.key && ev.type === 'garbage' && !seenEventIdsRef.current.has(ev.id)
            );
            if (incoming.length > 0) {
              incoming.forEach((ev) => seenEventIdsRef.current.add(ev.id));
              setTiles((prev) => spawnRandomTile(prev));
              setGarbageAlert(true);
              setTimeout(() => setGarbageAlert(false), 1600);
            }
          }
        }
      } catch {}
    }, 1200);
    return () => clearInterval(timer);
  }, [pvpRoom?.code, pvpRoom?.seed, onlineUser?.key, handlePvpStarted]);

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
      if (gameOver || pvpPaused || pvpRoom?.status === 'finished') return;
      const res = moveTiles(tiles, dir);
      if (!res.moved) return;

      setPrevState({
        tiles: tiles.map((t) => ({ ...t, isNew: false, isMerged: false })),
        score,
      });

      const withNew = spawnRandomTile(res.tiles);
      const nextScore = score + res.gained;
      setTiles(withNew);
      setScore(nextScore);

      if (pvpRoom?.config?.obstacles && res.gained >= 64) {
        setGarbageCharges((c) => c + 1);
      }

      const reached2048 = withNew.some((t) => t.value >= 2048);
      if (!has2048 && reached2048) {
        setHas2048(true);
      }
      const noMoves = !canMoveTiles(withNew);
      if (noMoves) {
        setGameOver(true);
      }

      if (pvpRoom && onlineUser) {
        apiArenaRoom({
          action: 'sync',
          game: 'g2048',
          code: pvpRoom.code,
          userKey: onlineUser.key,
          score: nextScore,
          progress: Math.max(...withNew.map((t) => t.value), 0),
          status: reached2048 ? 'won' : noMoves ? 'lost' : 'playing',
        })
          .then((d) => d?.room && setPvpRoom(d.room))
          .catch(() => {});
      }
    },
    [tiles, score, gameOver, has2048, pvpPaused, pvpRoom, onlineUser]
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
    setTiles(prevState.tiles);
    setScore(prevState.score);
    setPrevState(null);
    setGameOver(false);
  };

  const handleRestart = () => {
    setTiles(initTiles());
    setScore(0);
    setPrevState(null);
    setGameOver(false);
    setHas2048(false);
  };

  const startSwipe = (x, y) => {
    swipeStartRef.current = { x, y };
  };

  const endSwipe = (x, y) => {
    if (!swipeStartRef.current) return;
    const dx = x - swipeStartRef.current.x;
    const dy = y - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      handleMove(dx > 0 ? 'right' : 'left');
    } else {
      handleMove(dy > 0 ? 'down' : 'up');
    }
  };

  const titleChars = '2048'.split('').map((ch) => ({
    char: ch,
    highlight: true,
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
        @keyframes tileSpawnPop {
          0% { opacity: 0; transform: scale(0.15); }
          70% { opacity: 1; transform: scale(1.08); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes tileMergePulse {
          0% { transform: scale(0.9); }
          45% { transform: scale(1.16); }
          100% { transform: scale(1); }
        }
        .tile-spawn-pop {
          animation: tileSpawnPop 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .tile-merge-pulse {
          animation: tileMergePulse 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      {/* Header */}
      <header className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
        <h1
          onClick={() => setFlipKey((k) => k + 1)}
          className="text-2xl font-black tracking-tight cursor-pointer select-none flex items-center"
          style={{ perspective: '420px' }}
        >
          {titleChars.map((item, idx) => (
            <span
              key={`${flipKey}-${idx}`}
              style={{ animationDelay: `${idx * 32}ms` }}
              className="g2048-letter-drop text-amber-400"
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
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 pb-2">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowPvpModal(true)}
            className={`px-3 py-2 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 cursor-pointer transition ${
              pvpRoom
                ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                : 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-300'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            <span>{pvpRoom ? `PvP #${pvpRoom.code}` : 'PvP'}</span>
          </button>

          {!pvpRoom && (
            <button
              onClick={handleUndo}
              disabled={!prevState}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 transition cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Lùi</span>
            </button>
          )}
        </div>

        {pvpRoom ? (
          <div className="flex items-center gap-1.5">
            {pvpRoom.config?.obstacles && (
              <button
                disabled={garbageCharges <= 0 || pvpPaused}
                onClick={async () => {
                  if (garbageCharges <= 0) return;
                  setGarbageCharges((c) => Math.max(0, c - 1));
                  await apiArenaRoom({
                    action: 'event',
                    game: 'g2048',
                    code: pvpRoom.code,
                    userKey: onlineUser.key,
                    userName: onlineUser.name,
                    item: { type: 'garbage', val: 2 },
                  }).catch(() => {});
                }}
                className="px-2.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-40 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Gửi cản trở ({garbageCharges})</span>
              </button>
            )}
            <button
              onClick={async () => {
                const next = !pvpPaused;
                setPvpPaused(next);
                const d = await apiArenaRoom({
                  action: 'toggle_pause',
                  game: 'g2048',
                  code: pvpRoom.code,
                  userKey: onlineUser.key,
                  userName: onlineUser.name,
                  paused: next,
                }).catch(() => null);
                if (d?.room) setPvpRoom(d.room);
              }}
              className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
            >
              {pvpPaused ? <Play className="w-4 h-4 text-emerald-300" /> : <Pause className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setConfirmLeaveOpen(true)}
              className="p-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={handleRestart}
            className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition hover:-translate-y-0.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Chơi lại</span>
          </button>
        )}
      </div>

      {/* PvP Scoreboard */}
      {pvpRoom && Array.isArray(pvpRoom.players) && (
        <div className="mb-2 rounded-2xl bg-slate-900/90 border border-amber-400/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {pvpRoom.players.map((p) => (
              <span
                key={p.key}
                className={`px-2 py-0.5 rounded-lg border font-bold ${
                  p.key === onlineUser?.key
                    ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                    : 'bg-slate-800 border-slate-700 text-slate-200'
                }`}
              >
                {p.name}: {p.key === onlineUser?.key ? score : p.score || 0}đ
              </span>
            ))}
          </div>
          <span className="font-mono font-black text-amber-300">
            {String(Math.floor(pvpTimeLeft / 60)).padStart(2, '0')}:{String(pvpTimeLeft % 60).padStart(2, '0')}
          </span>
        </div>
      )}

      {garbageAlert && (
        <div className="mb-2 rounded-xl bg-rose-500/20 border border-rose-400 px-3 py-1.5 text-center text-xs font-extrabold text-rose-200 animate-pulse">
          ⚠️ Đối thủ vừa gửi ô cản trở sang bàn của bạn!
        </div>
      )}

      {/* 4x4 3D Touch & Keyboard Board */}
      <div
        onTouchStart={(e) => {
          const t = e.touches[0];
          startSwipe(t.clientX, t.clientY);
        }}
        onTouchMove={(e) => {
          if (swipeStartRef.current) e.preventDefault();
        }}
        onTouchEnd={(e) => {
          const t = e.changedTouches[0];
          endSwipe(t.clientX, t.clientY);
        }}
        onMouseDown={(e) => startSwipe(e.clientX, e.clientY)}
        onMouseUp={(e) => endSwipe(e.clientX, e.clientY)}
        className="relative rounded-3xl bg-gradient-to-b from-slate-800 to-slate-900 border-2 border-slate-600/80 p-3 shadow-[0_14px_34px_rgba(0,0,0,0.6),inset_0_2px_4px_rgba(255,255,255,0.08)] touch-none select-none mx-auto w-full max-w-[390px]"
      >
        <div className="relative aspect-square w-full">
          {/* Background Empty 3D Slots */}
          <div className="grid grid-cols-4 grid-rows-4 gap-2.5 w-full h-full">
            {Array.from({ length: 16 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-slate-950/75 border border-slate-800/80 shadow-[inset_0_3px_8px_rgba(0,0,0,0.75)]"
              />
            ))}
          </div>

          {/* Animated Sliding 3D Tiles */}
          <div className="absolute inset-0 pointer-events-none">
            {tiles.map((t) => {
              const style3d = TILE_3D_STYLES[t.value] || SUPER_TILE_STYLE;
              const digits = String(t.value).length;
              const fontSize =
                digits >= 4
                  ? 'text-xl sm:text-2xl'
                  : digits === 3
                  ? 'text-2xl sm:text-3xl'
                  : 'text-3xl sm:text-4xl';

              return (
                <div
                  key={t.id}
                  style={{
                    width: 'calc((100% - 30px) / 4)',
                    height: 'calc((100% - 30px) / 4)',
                    transform: `translate3d(calc(${t.col} * (100% + 10px)), calc(${t.row} * (100% + 10px)), 0)`,
                    transition: 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)',
                    zIndex: t.isMerged ? 20 : t.isNew ? 15 : 10,
                  }}
                  className="absolute top-0 left-0"
                >
                  <div
                    style={{
                      background: style3d.bg,
                      color: style3d.text,
                      boxShadow: style3d.shadow,
                      textShadow: style3d.textShadow,
                    }}
                    className={`w-full h-full rounded-2xl flex items-center justify-center font-black tracking-tight border border-white/25 ${fontSize} ${
                      t.isNew ? 'tile-spawn-pop' : t.isMerged ? 'tile-merge-pulse' : ''
                    }`}
                  >
                    {t.value}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {gameOver && (
          <div className="absolute inset-0 z-30 rounded-3xl bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4">
            <h3 className="text-2xl font-black text-rose-300">Hết nước đi!</h3>
            <p className="text-sm text-slate-300">
              Điểm của bạn: <strong className="text-amber-300">{score}</strong>
            </p>
            <button
              onClick={handleRestart}
              className="px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer shadow-lg"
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

      {/* PvP Finished Modal */}
      {pvpRoom?.status === 'finished' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-[360px] rounded-3xl bg-[#1E293B] border border-amber-400/50 p-6 text-center space-y-4 shadow-2xl">
            <div className="text-4xl">{pvpRoom.winner === onlineUser?.key ? '🏆' : '😅'}</div>
            <h3 className="text-xl font-black text-white">
              {pvpRoom.winner === onlineUser?.key ? 'Bạn đã thắng!' : 'Kết thúc trận đấu!'}
            </h3>
            <div className="rounded-2xl bg-slate-900/80 border border-slate-700 p-3 space-y-1.5 text-xs">
              {[...(pvpRoom.players || [])]
                .sort((a, b) => (b.score || 0) - (a.score || 0))
                .map((p, idx) => (
                  <div key={p.key} className="flex justify-between">
                    <span className="font-bold text-white">#{idx + 1} {p.name}</span>
                    <span className="font-black text-amber-300">{p.score || 0}đ</span>
                  </div>
                ))}
            </div>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  const d = await apiArenaRoom({ action: 'back_to_lobby', game: 'g2048', code: pvpRoom.code }).catch(() => null);
                  if (d?.room) {
                    setPvpRoom(d.room);
                    setShowPvpModal(true);
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs cursor-pointer"
              >
                Về phòng
              </button>
              <button
                onClick={async () => {
                  const d = await apiArenaRoom({ action: 'rematch', game: 'g2048', code: pvpRoom.code }).catch(() => null);
                  if (d?.room) handlePvpStarted(d.room, d.serverNow);
                }}
                className="flex-1 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer"
              >
                Đấu lại
              </button>
            </div>
          </div>
        </div>
      )}

      {showPvpModal && (
        <ArenaLobbyModal
          game="g2048"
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
            await apiArenaRoom({ action: 'leave', game: 'g2048', code: pvpRoom.code, userKey: onlineUser.key }).catch(() => {});
          }
          setPvpRoom(null);
          handleRestart();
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
