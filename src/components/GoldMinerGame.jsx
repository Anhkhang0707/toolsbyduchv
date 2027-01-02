import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Swords, Pause, Play, LogOut, Anchor } from 'lucide-react';
import ArenaLobbyModal from './ArenaLobbyModal';
import ConfirmLeaveModal from './ConfirmLeaveModal';
import { apiArenaRoom, apiGetArenaRoom, loadLocalUser } from '../utils/onlineApi';

const W = 600;
const H = 420;
const ORIGIN_X = W / 2;
const ORIGIN_Y = 74;

function seededRng(seed) {
  let s = (seed >>> 0) || 44556;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildGoldMap(seed = null) {
  const rng = seed ? seededRng(seed) : Math.random;
  const types = [
    { type: 'gold_big', r: 28, value: 500, weight: 3.4 },
    { type: 'gold_med', r: 18, value: 250, weight: 2.0 },
    { type: 'gold_small', r: 11, value: 100, weight: 1.2 },
    { type: 'diamond', r: 12, value: 600, weight: 1.0 },
    { type: 'rock', r: 21, value: 30, weight: 3.6 },
    { type: 'bag', r: 16, value: 350, weight: 1.5 },
  ];
  const items = [];
  for (let i = 0; i < 16; i++) {
    const t = types[Math.floor(rng() * types.length)];
    items.push({
      id: `item-${i}`,
      ...t,
      x: 52 + rng() * (W - 104),
      y: 145 + rng() * (H - 185),
      rot: rng() * Math.PI * 2,
      claimed: false,
    });
  }
  return items;
}

function drawGoldNugget(ctx, x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  const pts = [
    [-0.95, -0.3], [-0.55, -0.88], [0.15, -0.92], [0.85, -0.52],
    [0.98, 0.18], [0.58, 0.85], [-0.25, 0.92], [-0.88, 0.45],
  ];
  pts.forEach(([px, py], i) => {
    if (i === 0) ctx.moveTo(px * r, py * r);
    else ctx.lineTo(px * r, py * r);
  });
  ctx.closePath();

  const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
  grad.addColorStop(0, '#FEF9C3');
  grad.addColorStop(0.35, '#FACC15');
  grad.addColorStop(0.85, '#CA8A04');
  grad.addColorStop(1, '#854D0E');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#713F12';
  ctx.stroke();

  // Specular highlight
  ctx.beginPath();
  ctx.ellipse(-r * 0.28, -r * 0.28, r * 0.26, r * 0.15, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fill();
  ctx.restore();
}

function drawRock(ctx, x, y, r, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  const pts = [[-0.9, -0.2], [-0.4, -0.88], [0.45, -0.78], [0.95, 0.1], [0.55, 0.86], [-0.55, 0.82]];
  pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px * r, py * r) : ctx.lineTo(px * r, py * r)));
  ctx.closePath();
  ctx.fillStyle = '#64748B';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#334155';
  ctx.stroke();
  // Facet
  ctx.beginPath();
  ctx.moveTo(-0.4 * r, -0.88 * r);
  ctx.lineTo(0.1 * r, -0.05 * r);
  ctx.lineTo(0.95 * r, 0.1 * r);
  ctx.lineTo(0.45 * r, -0.78 * r);
  ctx.closePath();
  ctx.fillStyle = '#94A3B8';
  ctx.fill();
  ctx.restore();
}

function drawMysteryBag(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  // Bag body
  ctx.beginPath();
  ctx.moveTo(-r * 0.4, -r * 0.75);
  ctx.quadraticCurveTo(-r * 1.0, r * 0.15, -r * 0.75, r * 0.85);
  ctx.quadraticCurveTo(0, r * 1.05, r * 0.75, r * 0.85);
  ctx.quadraticCurveTo(r * 1.0, r * 0.15, r * 0.4, -r * 0.75);
  ctx.closePath();
  const g = ctx.createRadialGradient(-r * 0.2, -r * 0.1, 2, 0, 0, r);
  g.addColorStop(0, '#FEF3C7');
  g.addColorStop(0.7, '#D6B98C');
  g.addColorStop(1, '#926F47');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#5C4024';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // Frilled top
  ctx.beginPath();
  ctx.moveTo(-r * 0.45, -r * 0.75);
  ctx.lineTo(-r * 0.55, -r * 1.05);
  ctx.lineTo(0, -r * 0.88);
  ctx.lineTo(r * 0.55, -r * 1.05);
  ctx.lineTo(r * 0.45, -r * 0.75);
  ctx.closePath();
  ctx.fillStyle = '#E5D3B3';
  ctx.fill();
  ctx.stroke();
  // Red question mark
  ctx.fillStyle = '#DC2626';
  ctx.font = `900 ${Math.round(r * 1.1)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, r * 0.15);
  ctx.restore();
}

function drawDiamond(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(-r * 0.65, -r * 0.55);
  ctx.lineTo(r * 0.65, -r * 0.55);
  ctx.lineTo(r * 1.05, -r * 0.05);
  ctx.lineTo(0, r * 0.95);
  ctx.lineTo(-r * 1.05, -r * 0.05);
  ctx.closePath();
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#E0F2FE');
  g.addColorStop(0.5, '#38BDF8');
  g.addColorStop(1, '#0284C7');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#BAE6FD';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function drawClassicMiner(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  // Legs & overalls
  ctx.fillStyle = '#92400E';
  ctx.fillRect(-10, -20, 20, 18);
  // Head
  ctx.beginPath();
  ctx.arc(0, -32, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#FDBA74';
  ctx.fill();
  ctx.strokeStyle = '#7C2D12';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // White beard
  ctx.beginPath();
  ctx.moveTo(-10, -28);
  ctx.quadraticCurveTo(0, -14, 10, -28);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  // White hair / brows
  ctx.beginPath();
  ctx.arc(0, -38, 10, Math.PI, 0);
  ctx.fillStyle = '#E2E8F0';
  ctx.fill();
  // Eyes
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-4, -34, 2.5, 2.5);
  ctx.fillRect(2, -34, 2.5, 2.5);

  // Wooden Winch Spool in front
  ctx.fillStyle = '#475569';
  ctx.fillRect(-20, -12, 4, 14);
  ctx.fillRect(16, -12, 4, 14);
  ctx.fillStyle = '#78350F';
  ctx.fillRect(-16, -14, 32, 14);
  ctx.strokeStyle = '#1E1B18';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(-16, -14, 32, 14);
  // Spool lines rotating slightly
  ctx.strokeStyle = '#92400E';
  for (let sx = -12; sx <= 12; sx += 6) {
    ctx.beginPath();
    ctx.moveTo(sx + Math.sin(angle) * 2, -13);
    ctx.lineTo(sx + Math.sin(angle) * 2, -1);
    ctx.stroke();
  }
  ctx.restore();
}

export default function GoldMinerGame() {
  const [flipKey, setFlipKey] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(90);
  const [paused, setPaused] = useState(false);

  const initialPvpRoom = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const p = new URLSearchParams(window.location.search);
    return p.get('arenaGame') === 'goldminer' ? p.get('arenaRoom') || '' : '';
  }, []);
  const [onlineUser, setOnlineUser] = useState(() => loadLocalUser());
  const [showPvpModal, setShowPvpModal] = useState(() => !!initialPvpRoom);
  const [pvpRoom, setPvpRoom] = useState(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);

  const canvasRef = useRef(null);
  const stateRef = useRef({
    items: buildGoldMap(null),
    angle: 0,
    dir: 1,
    hookState: 'swing',
    hookLen: 36,
    grabbed: null,
    score: 0,
  });

  const resetLocal = useCallback((seed = null, dur = 90) => {
    stateRef.current = {
      items: buildGoldMap(seed),
      angle: 0,
      dir: 1,
      hookState: 'swing',
      hookLen: 36,
      grabbed: null,
      score: 0,
    };
    setScore(0);
    setTimeLeft(dur);
    setPaused(false);
  }, []);

  const handlePvpStarted = useCallback(
    (room, serverNow) => {
      setPvpRoom(room);
      setShowPvpModal(false);
      const dur = room.config?.durationSec || 180;
      const skew = serverNow ? Date.now() - serverNow : 0;
      const elapsed = room.startedAt ? Math.floor((Date.now() - skew - room.startedAt) / 1000) : 0;
      resetLocal(room.seed, Math.max(0, dur - elapsed));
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

  useEffect(() => {
    if (!pvpRoom?.code || !onlineUser?.key) return;
    const code = pvpRoom.code;
    const curSeed = pvpRoom.seed;
    const timer = setInterval(async () => {
      try {
        const data = await apiGetArenaRoom('goldminer', code);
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
          if (Array.isArray(data.events?.claimedIds)) {
            const claimedSet = new Set(data.events.claimedIds);
            stateRef.current.items.forEach((it) => {
              if (claimedSet.has(it.id)) it.claimed = true;
            });
          }
        }
      } catch {}
    }, 1000);
    return () => clearInterval(timer);
  }, [pvpRoom?.code, pvpRoom?.seed, onlineUser?.key, handlePvpStarted]);

  useEffect(() => {
    let rafId;
    let last = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = stateRef.current;

      if (!paused && timeLeft > 0) {
        if (st.hookState === 'swing') {
          st.angle += st.dir * 1.45 * dt;
          if (st.angle > 1.18) { st.angle = 1.18; st.dir = -1; }
          else if (st.angle < -1.18) { st.angle = -1.18; st.dir = 1; }
        } else if (st.hookState === 'extend') {
          st.hookLen += 330 * dt;
          const hx = ORIGIN_X + Math.sin(st.angle) * st.hookLen;
          const hy = ORIGIN_Y + Math.cos(st.angle) * st.hookLen;

          for (const it of st.items) {
            if (it.claimed) continue;
            const dx = hx - it.x;
            const dy = hy - it.y;
            if (dx * dx + dy * dy <= (it.r + 9) ** 2) {
              it.claimed = true;
              st.grabbed = it;
              st.hookState = 'retract';
              if (pvpRoom && onlineUser) {
                apiArenaRoom({
                  action: 'event',
                  game: 'goldminer',
                  code: pvpRoom.code,
                  userKey: onlineUser.key,
                  claimId: it.id,
                }).catch(() => {});
              }
              break;
            }
          }

          if (hx < 10 || hx > W - 10 || hy > H - 10) {
            st.hookState = 'retract';
          }
        } else if (st.hookState === 'retract') {
          const retractSpeed = st.grabbed ? 300 / st.grabbed.weight : 380;
          st.hookLen -= retractSpeed * dt;
          if (st.hookLen <= 36) {
            st.hookLen = 36;
            st.hookState = 'swing';
            if (st.grabbed) {
              st.score += st.grabbed.value;
              setScore(st.score);
              st.grabbed = null;
              if (pvpRoom && onlineUser) {
                const remaining = st.items.filter((x) => !x.claimed).length;
                apiArenaRoom({
                  action: 'sync',
                  game: 'goldminer',
                  code: pvpRoom.code,
                  userKey: onlineUser.key,
                  score: st.score,
                  progress: 16 - remaining,
                  status: remaining === 0 ? 'won' : 'playing',
                }).catch(() => {});
              }
            }
          }
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, W, H);

        // 1. Sky + Mountains + Grass Strip like reference
        const sky = ctx.createLinearGradient(0, 0, 0, 74);
        sky.addColorStop(0, '#4F77B8');
        sky.addColorStop(1, '#9EC5EA');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, 74);

        // Distant mountain silhouette
        ctx.fillStyle = '#4A6FA5';
        ctx.beginPath();
        ctx.moveTo(0, 70);
        ctx.lineTo(120, 26);
        ctx.lineTo(240, 56);
        ctx.lineTo(390, 18);
        ctx.lineTo(520, 48);
        ctx.lineTo(W, 24);
        ctx.lineTo(W, 74);
        ctx.lineTo(0, 74);
        ctx.closePath();
        ctx.fill();

        // Grass horizon
        ctx.fillStyle = '#65A30D';
        ctx.fillRect(0, 68, W, 14);
        ctx.fillStyle = '#4D7C0F';
        ctx.fillRect(0, 79, W, 4);

        // 2. Wavy Geological Soil Layers
        ctx.fillStyle = '#C49A45';
        ctx.fillRect(0, 83, W, H - 83);

        ctx.beginPath();
        ctx.moveTo(0, 185);
        ctx.bezierCurveTo(180, 155, 380, 210, W, 175);
        ctx.lineTo(W, H);
        ctx.lineTo(0, H);
        ctx.closePath();
        ctx.fillStyle = '#A6722E';
        ctx.fill();
        ctx.strokeStyle = '#784E1A';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, 325);
        ctx.bezierCurveTo(220, 360, 440, 315, W, 290);
        ctx.lineTo(W, H);
        ctx.lineTo(0, H);
        ctx.closePath();
        ctx.fillStyle = '#D6AD60';
        ctx.fill();
        ctx.stroke();

        // 3. Classic HUD text on Sky (Money / Time)
        ctx.font = '900 18px sans-serif';
        ctx.textAlign = 'left';
        ctx.strokeStyle = '#1E1B18';
        ctx.lineWidth = 3;
        ctx.strokeText(`Tiền: $${st.score}`, 14, 28);
        ctx.fillStyle = '#84CC16';
        ctx.fillText(`Tiền: $${st.score}`, 14, 28);

        ctx.textAlign = 'right';
        ctx.strokeText(`Thời gian: ${timeLeft}s`, W - 14, 28);
        ctx.fillStyle = '#F97316';
        ctx.fillText(`Thời gian: ${timeLeft}s`, W - 14, 28);

        // 4. Classic Miner & Winch
        drawClassicMiner(ctx, ORIGIN_X, ORIGIN_Y, st.angle);

        // 5. Detailed Items
        for (const it of st.items) {
          if (it.claimed) continue;
          if (it.type.startsWith('gold')) drawGoldNugget(ctx, it.x, it.y, it.r, it.rot);
          else if (it.type === 'rock') drawRock(ctx, it.x, it.y, it.r, it.rot);
          else if (it.type === 'bag') drawMysteryBag(ctx, it.x, it.y, it.r);
          else if (it.type === 'diamond') drawDiamond(ctx, it.x, it.y, it.r);
        }

        // 6. Rope & 2-Claw Hook
        const hx = ORIGIN_X + Math.sin(st.angle) * st.hookLen;
        const hy = ORIGIN_Y + Math.cos(st.angle) * st.hookLen;
        ctx.beginPath();
        ctx.moveTo(ORIGIN_X, ORIGIN_Y);
        ctx.lineTo(hx, hy);
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        if (st.grabbed) {
          const g = st.grabbed;
          if (g.type.startsWith('gold')) drawGoldNugget(ctx, hx, hy, g.r, g.rot);
          else if (g.type === 'rock') drawRock(ctx, hx, hy, g.r, g.rot);
          else if (g.type === 'bag') drawMysteryBag(ctx, hx, hy, g.r);
          else if (g.type === 'diamond') drawDiamond(ctx, hx, hy, g.r);
        }

        // Draw 2-claw steel hook
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(-st.angle);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-7, -2);
        ctx.lineTo(-9, 7);
        ctx.lineTo(-3, 10);
        ctx.moveTo(7, -2);
        ctx.lineTo(9, 7);
        ctx.lineTo(3, 10);
        ctx.stroke();
        ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [paused, timeLeft, pvpRoom, onlineUser]);

  const dropHook = useCallback(() => {
    if (paused || timeLeft <= 0) return;
    if (stateRef.current.hookState === 'swing') {
      stateRef.current.hookState = 'extend';
    }
  }, [paused, timeLeft]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        dropHook();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dropHook]);

  const titleChars = 'Đào Vàng'.split('').map((ch, i) => ({
    char: ch === ' ' ? '\u00A0' : ch,
    highlight: i >= 4,
  }));

  return (
    <div className="flex flex-col min-h-full pb-6 px-3 pt-3 text-slate-100">
      <style>{`
        @keyframes duchvLetterDrop {
          0% { opacity: 0; transform: translateY(-14px) rotateX(-80deg) scale(0.9); }
          100% { opacity: 1; transform: translateY(0) rotateX(0deg) scale(1); }
        }
        .gm-drop { display: inline-block; animation: duchvLetterDrop 0.45s both; }
      `}</style>

      <header className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
        <h1 onClick={() => setFlipKey((k) => k + 1)} className="text-xl font-black cursor-pointer select-none flex">
          {titleChars.map((item, idx) => (
            <span key={`${flipKey}-${idx}`} style={{ animationDelay: `${idx * 25}ms` }} className={`gm-drop ${item.highlight ? 'text-amber-400' : 'text-white'}`}>
              {item.char}
            </span>
          ))}
        </h1>
        <div className="flex items-center gap-1.5">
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
              <button
                onClick={async () => {
                  const next = !paused;
                  setPaused(next);
                  const d = await apiArenaRoom({ action: 'toggle_pause', game: 'goldminer', code: pvpRoom.code, userKey: onlineUser.key, userName: onlineUser.name, paused: next }).catch(() => null);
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
              {p.name}: ${p.key === onlineUser?.key ? score : p.score || 0}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 relative max-w-[620px] w-full mx-auto rounded-2xl overflow-hidden border-2 border-amber-700/60 shadow-2xl">
        <canvas ref={canvasRef} width={W} height={H} onClick={dropHook} className="w-full h-auto block cursor-pointer touch-none" />
        {timeLeft <= 0 && !pvpRoom && (
          <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-3 p-4">
            <h3 className="text-2xl font-black text-amber-300">Hết giờ!</h3>
            <p className="text-sm text-slate-300">Tổng tiền: <strong className="text-emerald-300">${score}</strong></p>
            <button onClick={() => resetLocal()} className="px-6 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-sm cursor-pointer">
              Chơi lại
            </button>
          </div>
        )}
      </div>

      <button
        onClick={dropHook}
        className="mt-3 max-w-[260px] w-full mx-auto py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer active:scale-95"
      >
        <Anchor className="w-4 h-4" />
        <span>Thả móc câu (Space / Chạm)</span>
      </button>

      {pvpRoom?.status === 'finished' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-[350px] rounded-3xl bg-[#1E293B] border border-amber-400/50 p-6 text-center space-y-4">
            <div className="text-4xl">{pvpRoom.winner === onlineUser?.key ? '🏆' : '😅'}</div>
            <h3 className="text-xl font-black text-white">
              {pvpRoom.winner === onlineUser?.key ? 'Bạn giành nhiều vàng nhất!' : 'Kết thúc trận tranh vàng!'}
            </h3>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  const d = await apiArenaRoom({ action: 'back_to_lobby', game: 'goldminer', code: pvpRoom.code }).catch(() => null);
                  if (d?.room) { setPvpRoom(d.room); setShowPvpModal(true); }
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs cursor-pointer"
              >
                Về phòng
              </button>
              <button
                onClick={async () => {
                  const d = await apiArenaRoom({ action: 'rematch', game: 'goldminer', code: pvpRoom.code }).catch(() => null);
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
        <ArenaLobbyModal game="goldminer" user={onlineUser} onUserChange={setOnlineUser} room={pvpRoom} initialRoomCode={initialPvpRoom} onRoomStarted={handlePvpStarted} onClose={() => setShowPvpModal(false)} />
      )}
      <ConfirmLeaveModal
        open={confirmLeaveOpen}
        onCancel={() => setConfirmLeaveOpen(false)}
        onConfirm={async () => {
          setConfirmLeaveOpen(false);
          if (pvpRoom && onlineUser) await apiArenaRoom({ action: 'leave', game: 'goldminer', code: pvpRoom.code, userKey: onlineUser.key }).catch(() => {});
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
