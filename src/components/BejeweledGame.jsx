import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Swords, Pause, Play, LogOut, Zap } from 'lucide-react';
import ArenaLobbyModal from './ArenaLobbyModal';
import ConfirmLeaveModal from './ConfirmLeaveModal';
import { apiArenaRoom, apiGetArenaRoom, loadLocalUser } from '../utils/onlineApi';

const SIZE = 8;
const GEM_TYPES = [
  { id: 0, name: 'Diamond', c1: '#E0F2FE', c2: '#38BDF8', c3: '#0369A1', shape: 'diamond' },
  { id: 1, name: 'Ruby', c1: '#FFE4E6', c2: '#F43F5E', c3: '#9F1239', shape: 'hex' },
  { id: 2, name: 'Emerald', c1: '#D1FAE5', c2: '#10B981', c3: '#065F46', shape: 'oct' },
  { id: 3, name: 'Topaz', c1: '#FEF9C3', c2: '#FACC15', c3: '#A16207', shape: 'rhombus' },
  { id: 4, name: 'Amethyst', c1: '#F3E8FF', c2: '#A855F7', c3: '#6B21A8', shape: 'tri' },
  { id: 5, name: 'Amber', c1: '#FFEDD5', c2: '#FB923C', c3: '#C2410C', shape: 'pent' },
];

function GemSvg3D({ colorId, special }) {
  const g = GEM_TYPES[colorId] || GEM_TYPES[0];
  if (special === 'rainbow') {
    return (
      <svg viewBox="0 0 40 40" className="w-[84%] h-[84%] drop-shadow-[0_2px_6px_rgba(255,255,255,0.65)] animate-spin" style={{ animationDuration: '5s' }}>
        <defs>
          <linearGradient id="rbGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f43f5e" />
            <stop offset="25%" stopColor="#facc15" />
            <stop offset="50%" stopColor="#22c55e" />
            <stop offset="75%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#a855f7" />
          </linearGradient>
        </defs>
        <circle cx="20" cy="20" r="15" fill="url(#rbGrad)" stroke="#fff" strokeWidth="2.5" />
        <polygon points="20,7 24,16 33,20 24,24 20,33 16,24 7,20 16,16" fill="#fff" opacity="0.85" />
      </svg>
    );
  }
  const gradId = `gemG-${colorId}`;
  return (
    <svg viewBox="0 0 40 40" className="w-[86%] h-[86%] drop-shadow-[0_3px_4px_rgba(0,0,0,0.55)]">
      <defs>
        <linearGradient id={gradId} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor={g.c1} />
          <stop offset="45%" stopColor={g.c2} />
          <stop offset="100%" stopColor={g.c3} />
        </linearGradient>
      </defs>
      {g.shape === 'diamond' && (
        <g stroke="rgba(255,255,255,0.7)" strokeWidth="1.2">
          <polygon points="10,8 30,8 36,16 20,35 4,16" fill={`url(#${gradId})`} />
          <polygon points="14,12 26,12 30,16 20,28 10,16" fill="rgba(255,255,255,0.22)" />
        </g>
      )}
      {g.shape === 'hex' && (
        <g stroke="rgba(255,255,255,0.7)" strokeWidth="1.2">
          <polygon points="20,4 34,12 34,28 20,36 6,28 6,12" fill={`url(#${gradId})`} />
          <polygon points="20,10 28,15 28,25 20,30 12,25 12,15" fill="rgba(255,255,255,0.24)" />
        </g>
      )}
      {g.shape === 'oct' && (
        <g stroke="rgba(255,255,255,0.7)" strokeWidth="1.2">
          <polygon points="13,5 27,5 35,13 35,27 27,35 13,35 5,27 5,13" fill={`url(#${gradId})`} />
          <rect x="12" y="12" width="16" height="16" rx="2" fill="rgba(255,255,255,0.22)" />
        </g>
      )}
      {g.shape === 'rhombus' && (
        <g stroke="rgba(255,255,255,0.7)" strokeWidth="1.2">
          <polygon points="20,4 35,20 20,36 5,20" fill={`url(#${gradId})`} />
          <polygon points="20,11 28,20 20,29 12,20" fill="rgba(255,255,255,0.26)" />
        </g>
      )}
      {g.shape === 'tri' && (
        <g stroke="rgba(255,255,255,0.7)" strokeWidth="1.2">
          <polygon points="20,5 35,32 5,32" fill={`url(#${gradId})`} />
          <polygon points="20,13 28,28 12,28" fill="rgba(255,255,255,0.24)" />
        </g>
      )}
      {g.shape === 'pent' && (
        <g stroke="rgba(255,255,255,0.7)" strokeWidth="1.2">
          <polygon points="20,4 35,16 29,35 11,35 5,16" fill={`url(#${gradId})`} />
          <polygon points="20,11 28,18 25,29 15,29 12,18" fill="rgba(255,255,255,0.22)" />
        </g>
      )}
      {special === 'bomb' && (
        <circle cx="20" cy="20" r="16" fill="none" stroke="#FEF08A" strokeWidth="2.5" strokeDasharray="4 2" />
      )}
    </svg>
  );
}

const makeGem = (color, special = null) => ({ color, special });

function findMatches(board) {
  const matched = new Set();
  const specials = [];

  for (let r = 0; r < SIZE; r++) {
    let c = 0;
    while (c < SIZE) {
      const col = board[r][c]?.color;
      if (col === undefined) { c++; continue; }
      let len = 1;
      while (c + len < SIZE && board[r][c + len]?.color === col) len++;
      if (len >= 3) {
        for (let k = 0; k < len; k++) matched.add(`${r},${c + k}`);
        if (len === 4) specials.push({ r, c: c + 1, color: col, special: 'bomb' });
        if (len >= 5) specials.push({ r, c: c + 2, color: col, special: 'rainbow' });
      }
      c += len;
    }
  }

  for (let c = 0; c < SIZE; c++) {
    let r = 0;
    while (r < SIZE) {
      const col = board[r][c]?.color;
      if (col === undefined) { r++; continue; }
      let len = 1;
      while (r + len < SIZE && board[r + len][c]?.color === col) len++;
      if (len >= 3) {
        for (let k = 0; k < len; k++) matched.add(`${r + k},${c}`);
        if (len === 4) specials.push({ r: r + 1, c, color: col, special: 'bomb' });
        if (len >= 5) specials.push({ r: r + 2, c, color: col, special: 'rainbow' });
      }
      r += len;
    }
  }
  return { matched, specials };
}

function createInitialGems() {
  const b = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      let col;
      do {
        col = Math.floor(Math.random() * GEM_TYPES.length);
      } while (
        (c >= 2 && b[r][c - 1]?.color === col && b[r][c - 2]?.color === col) ||
        (r >= 2 && b[r - 1][c]?.color === col && b[r - 2][c]?.color === col)
      );
      b[r][c] = makeGem(col);
    }
  }
  return b;
}

export default function BejeweledGame() {
  const [flipKey, setFlipKey] = useState(0);
  const [board, setBoard] = useState(() => createInitialGems());
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(120);
  const [paused, setPaused] = useState(false);

  const initialPvpRoom = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const p = new URLSearchParams(window.location.search);
    return p.get('arenaGame') === 'bejeweled' ? p.get('arenaRoom') || '' : '';
  }, []);
  const [onlineUser, setOnlineUser] = useState(() => loadLocalUser());
  const [showPvpModal, setShowPvpModal] = useState(() => !!initialPvpRoom);
  const [pvpRoom, setPvpRoom] = useState(null);
  const [jamCharges, setJamCharges] = useState(0);
  const [jammedUntil, setJammedUntil] = useState(0);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const seenEventIdsRef = useRef(new Set());

  const resetLocal = useCallback((dur = 120) => {
    setBoard(createInitialGems());
    setSelected(null);
    setScore(0);
    setCombo(0);
    setTimeLeft(dur);
    setPaused(false);
    setJamCharges(0);
    setJammedUntil(0);
  }, []);

  const handlePvpStarted = useCallback(
    (room, serverNow) => {
      setPvpRoom(room);
      setShowPvpModal(false);
      seenEventIdsRef.current = new Set();
      const dur = room.config?.durationSec || 180;
      const skew = serverNow ? Date.now() - serverNow : 0;
      const elapsed = room.startedAt ? Math.floor((Date.now() - skew - room.startedAt) / 1000) : 0;
      resetLocal(Math.max(0, dur - elapsed));
      setPaused(!!room.pausedBy);
    },
    [resetLocal]
  );

  useEffect(() => {
    const t = setInterval(() => setFlipKey((k) => k + 1), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (paused || timeLeft <= 0 || pvpRoom?.status === 'finished') return;
    const t = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [paused, timeLeft, pvpRoom?.status]);

  // Poll PvP
  useEffect(() => {
    if (!pvpRoom?.code || !onlineUser?.key) return;
    const code = pvpRoom.code;
    const curSeed = pvpRoom.seed;
    const timer = setInterval(async () => {
      try {
        const data = await apiGetArenaRoom('bejeweled', code);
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
          setPaused(!!r.pausedBy);
          if (!r.pausedBy && r.startedAt && data.serverNow && r.config?.durationSec > 0) {
            const elapsed = Math.floor((data.serverNow - r.startedAt) / 1000);
            setTimeLeft(Math.max(0, r.config.durationSec - elapsed));
          }
          if (r.config?.obstacles && Array.isArray(data.events?.items)) {
            const incoming = data.events.items.filter(
              (ev) => ev.fromKey !== onlineUser.key && ev.type === 'jam' && !seenEventIdsRef.current.has(ev.id)
            );
            if (incoming.length > 0) {
              incoming.forEach((ev) => seenEventIdsRef.current.add(ev.id));
              setJammedUntil(Date.now() + 3000);
            }
          }
        }
      } catch {}
    }, 1100);
    return () => clearInterval(timer);
  }, [pvpRoom?.code, pvpRoom?.seed, onlineUser?.key, handlePvpStarted]);

  const resolveBoard = useCallback(
    (startBoard, startScore) => {
      let cur = startBoard.map((row) => [...row]);
      let totalGained = 0;
      let chainCombo = 0;

      while (true) {
        const { matched, specials } = findMatches(cur);
        if (matched.size === 0) break;
        chainCombo++;

        // Expand bomb specials
        const extraDestroy = new Set(matched);
        matched.forEach((key) => {
          const [rr, cc] = key.split(',').map(Number);
          if (cur[rr][cc]?.special === 'bomb') {
            for (let k = 0; k < SIZE; k++) {
              extraDestroy.add(`${rr},${k}`);
              extraDestroy.add(`${k},${cc}`);
            }
          }
        });

        totalGained += extraDestroy.size * 15 * chainCombo;
        extraDestroy.forEach((key) => {
          const [rr, cc] = key.split(',').map(Number);
          cur[rr][cc] = null;
        });

        specials.forEach((sp) => {
          cur[sp.r][sp.c] = makeGem(sp.color, sp.special);
        });

        // Gravity drop
        for (let c = 0; c < SIZE; c++) {
          const colGems = [];
          for (let r = SIZE - 1; r >= 0; r--) {
            if (cur[r][c]) colGems.push(cur[r][c]);
          }
          for (let r = SIZE - 1, idx = 0; r >= 0; r--, idx++) {
            cur[r][c] = idx < colGems.length ? colGems[idx] : makeGem(Math.floor(Math.random() * GEM_TYPES.length));
          }
        }
      }

      if (chainCombo > 0) {
        const nextScore = startScore + totalGained;
        setBoard(cur);
        setScore(nextScore);
        setCombo(chainCombo);
        if (pvpRoom?.config?.obstacles && chainCombo >= 2) {
          setJamCharges((c) => c + 1);
        }
        if (pvpRoom && onlineUser) {
          apiArenaRoom({
            action: 'sync',
            game: 'bejeweled',
            code: pvpRoom.code,
            userKey: onlineUser.key,
            score: nextScore,
            progress: nextScore,
            status: 'playing',
          }).catch(() => {});
        }
        return true;
      }
      return false;
    },
    [pvpRoom, onlineUser]
  );

  const handleGemClick = (r, c) => {
    if (paused || timeLeft <= 0 || Date.now() < jammedUntil) return;
    if (!selected) {
      setSelected({ r, c });
      return;
    }
    if (selected.r === r && selected.c === c) {
      setSelected(null);
      return;
    }
    const dr = Math.abs(selected.r - r);
    const dc = Math.abs(selected.c - c);
    if (dr + dc !== 1) {
      setSelected({ r, c });
      return;
    }

    const next = board.map((row) => [...row]);
    const g1 = next[selected.r][selected.c];
    const g2 = next[r][c];

    // Rainbow gem clears all gems of target color
    if (g1?.special === 'rainbow' || g2?.special === 'rainbow') {
      const targetColor = g1?.special === 'rainbow' ? g2?.color : g1?.color;
      let removed = 0;
      for (let rr = 0; rr < SIZE; rr++) {
        for (let cc = 0; cc < SIZE; cc++) {
          if (next[rr][cc]?.color === targetColor || (rr === r && cc === c) || (rr === selected.r && cc === selected.c)) {
            next[rr][cc] = null;
            removed++;
          }
        }
      }
      for (let cc = 0; cc < SIZE; cc++) {
        const colGems = [];
        for (let rr = SIZE - 1; rr >= 0; rr--) if (next[rr][cc]) colGems.push(next[rr][cc]);
        for (let rr = SIZE - 1, idx = 0; rr >= 0; rr--, idx++) {
          next[rr][cc] = idx < colGems.length ? colGems[idx] : makeGem(Math.floor(Math.random() * GEM_TYPES.length));
        }
      }
      const nextScore = score + removed * 25;
      setBoard(next);
      setScore(nextScore);
      setSelected(null);
      resolveBoard(next, nextScore);
      return;
    }

    next[selected.r][selected.c] = g2;
    next[r][c] = g1;
    setSelected(null);
    if (!resolveBoard(next, score)) {
      // Invalid swap, revert
    }
  };

  const titleChars = 'Xếp Kim Cương'.split('').map((ch, i) => ({
    char: ch === ' ' ? '\u00A0' : ch,
    highlight: i >= 8,
  }));

  const isJammed = Date.now() < jammedUntil;

  return (
    <div className="flex flex-col min-h-full pb-6 px-3 pt-3 text-slate-100">
      <style>{`
        @keyframes duchvLetterDrop {
          0% { opacity: 0; transform: translateY(-14px) rotateX(-80deg) scale(0.9); }
          100% { opacity: 1; transform: translateY(0) rotateX(0deg) scale(1); }
        }
        .bej-drop { display: inline-block; animation: duchvLetterDrop 0.45s both; }
      `}</style>

      <header className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
        <h1 onClick={() => setFlipKey((k) => k + 1)} className="text-xl font-black cursor-pointer select-none flex">
          {titleChars.map((item, idx) => (
            <span key={`${flipKey}-${idx}`} style={{ animationDelay: `${idx * 25}ms` }} className={`bej-drop ${item.highlight ? 'text-cyan-400' : 'text-white'}`}>
              {item.char}
            </span>
          ))}
        </h1>
        <div className="flex items-center gap-1.5">
          <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs font-black text-amber-300">
            {score}đ • {timeLeft}s {combo > 1 ? `• x${combo}` : ''}
          </span>
          <button
            onClick={() => setShowPvpModal(true)}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold border flex items-center gap-1 cursor-pointer ${
              pvpRoom ? 'bg-emerald-400 text-slate-950 border-emerald-300' : 'bg-amber-400 text-slate-950 border-amber-300'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            <span>{pvpRoom ? `PvP #${pvpRoom.code}` : 'PvP'}</span>
          </button>
          {pvpRoom ? (
            <>
              {pvpRoom.config?.obstacles && (
                <button
                  disabled={jamCharges <= 0}
                  onClick={async () => {
                    if (jamCharges <= 0) return;
                    setJamCharges((c) => c - 1);
                    await apiArenaRoom({
                      action: 'event',
                      game: 'bejeweled',
                      code: pvpRoom.code,
                      userKey: onlineUser.key,
                      userName: onlineUser.name,
                      item: { type: 'jam' },
                    }).catch(() => {});
                  }}
                  className="px-2 py-1.5 rounded-xl bg-rose-500 disabled:opacity-40 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Nhiễu ({jamCharges})</span>
                </button>
              )}
              <button
                onClick={async () => {
                  const next = !paused;
                  setPaused(next);
                  const d = await apiArenaRoom({ action: 'toggle_pause', game: 'bejeweled', code: pvpRoom.code, userKey: onlineUser.key, userName: onlineUser.name, paused: next }).catch(() => null);
                  if (d?.room) setPvpRoom(d.room);
                }}
                className="p-1.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
              >
                {paused ? <Play className="w-4 h-4 text-emerald-300" /> : <Pause className="w-4 h-4" />}
              </button>
              <button onClick={() => setConfirmLeaveOpen(true)} className="p-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 cursor-pointer">
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button onClick={() => resetLocal()} className="p-1.5 rounded-xl bg-slate-800 border border-slate-700 text-amber-300 cursor-pointer">
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {pvpRoom && Array.isArray(pvpRoom.players) && (
        <div className="mt-2 rounded-xl bg-slate-900/90 border border-amber-400/40 px-3 py-2 flex flex-wrap gap-1.5 text-xs">
          {pvpRoom.players.map((p) => (
            <span key={p.key} className={`px-2 py-0.5 rounded-lg border font-bold ${p.key === onlineUser?.key ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300' : 'bg-slate-800 border-slate-700 text-slate-200'}`}>
              {p.name}: {p.key === onlineUser?.key ? score : p.score || 0}đ
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 relative max-w-[460px] w-full mx-auto p-2.5 rounded-2xl bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 border-2 border-cyan-500/35 shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
        <div className="grid grid-cols-8 gap-1.5 bg-slate-950/70 p-1.5 rounded-xl border border-slate-800">
          {board.map((row, r) =>
            row.map((gem, c) => {
              const isSel = selected?.r === r && selected?.c === c;
              return (
                <button
                  key={`${r}-${c}`}
                  onClick={() => handleGemClick(r, c)}
                  className={`aspect-square rounded-xl bg-slate-900/90 flex items-center justify-center shadow-inner transition-transform cursor-pointer border ${
                    isSel
                      ? 'scale-110 ring-2 ring-white border-white bg-slate-800 z-10 shadow-[0_0_16px_rgba(255,255,255,0.45)]'
                      : 'border-slate-800/80 hover:scale-105 hover:bg-slate-800/80 active:scale-95'
                  }`}
                >
                  <GemSvg3D colorId={gem?.color ?? 0} special={gem?.special} />
                </button>
              );
            })
          )}
        </div>

        {isJammed && (
          <div className="absolute inset-0 z-20 rounded-2xl bg-sky-950/85 backdrop-blur-md flex flex-col items-center justify-center text-center p-4">
            <span className="text-3xl mb-1">❄️</span>
            <p className="text-sm font-black text-sky-200">Bàn chơi bị đối thủ gây nhiễu!</p>
          </div>
        )}

        {timeLeft <= 0 && !pvpRoom && (
          <div className="absolute inset-0 z-20 rounded-2xl bg-slate-950/85 flex flex-col items-center justify-center gap-3 p-4">
            <h3 className="text-2xl font-black text-cyan-300">Hết giờ!</h3>
            <p className="text-sm text-slate-300">Tổng điểm: <strong className="text-amber-300">{score}</strong></p>
            <button onClick={() => resetLocal()} className="px-6 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-extrabold text-sm cursor-pointer">
              Chơi lại
            </button>
          </div>
        )}
      </div>

      {pvpRoom?.status === 'finished' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-[350px] rounded-3xl bg-[#1E293B] border border-amber-400/50 p-6 text-center space-y-4">
            <div className="text-4xl">{pvpRoom.winner === onlineUser?.key ? '🏆' : '😅'}</div>
            <h3 className="text-xl font-black text-white">
              {pvpRoom.winner === onlineUser?.key ? 'Bạn thắng!' : 'Hết giờ!'}
            </h3>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  const d = await apiArenaRoom({ action: 'back_to_lobby', game: 'bejeweled', code: pvpRoom.code }).catch(() => null);
                  if (d?.room) { setPvpRoom(d.room); setShowPvpModal(true); }
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs cursor-pointer"
              >
                Về phòng
              </button>
              <button
                onClick={async () => {
                  const d = await apiArenaRoom({ action: 'rematch', game: 'bejeweled', code: pvpRoom.code }).catch(() => null);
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
        <ArenaLobbyModal game="bejeweled" user={onlineUser} onUserChange={setOnlineUser} room={pvpRoom} initialRoomCode={initialPvpRoom} onRoomStarted={handlePvpStarted} onClose={() => setShowPvpModal(false)} />
      )}
      <ConfirmLeaveModal
        open={confirmLeaveOpen}
        onCancel={() => setConfirmLeaveOpen(false)}
        onConfirm={async () => {
          setConfirmLeaveOpen(false);
          if (pvpRoom && onlineUser) await apiArenaRoom({ action: 'leave', game: 'bejeweled', code: pvpRoom.code, userKey: onlineUser.key }).catch(() => {});
          setPvpRoom(null);
          resetLocal();
        }}
      />

      <footer className="pt-6 pb-1 text-center">
        <p className="text-[11px] font-medium text-slate-500 tracking-wide">
          Designed &amp; Developed by <span className="text-slate-300 font-semibold">Duchv</span>
        </p>
      </footer>
    </div>
  );
}
