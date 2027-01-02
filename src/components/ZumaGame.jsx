import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Swords, Pause, Play, LogOut, RefreshCw } from 'lucide-react';
import ArenaLobbyModal from './ArenaLobbyModal';
import ConfirmLeaveModal from './ConfirmLeaveModal';
import { apiArenaRoom, apiGetArenaRoom, loadLocalUser } from '../utils/onlineApi';

const COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7'];
const BALL_R = 14;
const W = 480;
const H = 440;
const CX = W / 2;
const CY = H / 2;

function seededRng(seed) {
  let s = (seed >>> 0) || 98765;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Smooth inward spiral path: s in [0, 1] (0 = outer entry, 1 = skull center)
function getSpiralPoint(s) {
  const maxTheta = Math.PI * 5.2;
  const theta = s * maxTheta;
  const r = 195 * (1 - s * 0.72);
  return {
    x: CX + Math.cos(theta) * r,
    y: CY + Math.sin(theta) * r * 0.88,
  };
}

function buildInitialChain(seed = null, count = 26) {
  const rng = seed ? seededRng(seed) : Math.random;
  const chain = [];
  for (let i = 0; i < count; i++) {
    chain.push({
      id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
      color: Math.floor(rng() * COLORS.length),
    });
  }
  return chain;
}

export default function ZumaGame() {
  const [flipKey, setFlipKey] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [status, setStatus] = useState('playing'); // 'playing' | 'won' | 'lost'
  const [paused, setPaused] = useState(false);

  const initialPvpRoom = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const p = new URLSearchParams(window.location.search);
    return p.get('arenaGame') === 'zuma' ? p.get('arenaRoom') || '' : '';
  }, []);
  const [onlineUser, setOnlineUser] = useState(() => loadLocalUser());
  const [showPvpModal, setShowPvpModal] = useState(() => !!initialPvpRoom);
  const [pvpRoom, setPvpRoom] = useState(null);
  const [pvpTimeLeft, setPvpTimeLeft] = useState(300);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [attackToast, setAttackToast] = useState(false);

  const canvasRef = useRef(null);
  const stateRef = useRef({
    chain: buildInitialChain(null, 26),
    headDist: 0.24, // position of front-most ball along spiral [0..1]
    angle: -Math.PI / 2,
    curColor: 0,
    nextColor: 1,
    shots: [], // { x, y, vx, vy, color }
    particles: [],
    score: 0,
    combo: 0,
    status: 'playing',
  });
  const seenEventIdsRef = useRef(new Set());

  const resetLocal = useCallback((seed = null) => {
    const rng = seed ? seededRng(seed + 77) : Math.random;
    stateRef.current = {
      chain: buildInitialChain(seed, 28),
      headDist: 0.22,
      angle: -Math.PI / 2,
      curColor: Math.floor(rng() * COLORS.length),
      nextColor: Math.floor(rng() * COLORS.length),
      shots: [],
      particles: [],
      score: 0,
      combo: 0,
      status: 'playing',
    };
    setScore(0);
    setCombo(0);
    setStatus('playing');
    setPaused(false);
  }, []);

  const handlePvpStarted = useCallback(
    (room, serverNow) => {
      setPvpRoom(room);
      setShowPvpModal(false);
      seenEventIdsRef.current = new Set();
      resetLocal(room.seed);
      setPaused(!!room.pausedBy);
      const dur = room.config?.durationSec || 300;
      const skew = serverNow ? Date.now() - serverNow : 0;
      const elapsed = room.startedAt ? Math.floor((Date.now() - skew - room.startedAt) / 1000) : 0;
      setPvpTimeLeft(Math.max(0, dur - elapsed));
    },
    [resetLocal]
  );

  useEffect(() => {
    const t = setInterval(() => setFlipKey((k) => k + 1), 30000);
    return () => clearInterval(t);
  }, []);

  // Poll PvP room
  useEffect(() => {
    if (!pvpRoom?.code || !onlineUser?.key) return;
    const code = pvpRoom.code;
    const curSeed = pvpRoom.seed;
    const timer = setInterval(async () => {
      try {
        const data = await apiGetArenaRoom('zuma', code);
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
            setPvpTimeLeft(Math.max(0, r.config.durationSec - elapsed));
          }
          if (r.config?.obstacles && Array.isArray(data.events?.items)) {
            const incoming = data.events.items.filter(
              (ev) => ev.fromKey !== onlineUser.key && ev.type === 'push_balls' && !seenEventIdsRef.current.has(ev.id)
            );
            if (incoming.length > 0) {
              incoming.forEach((ev) => seenEventIdsRef.current.add(ev.id));
              for (let i = 0; i < 2; i++) {
                stateRef.current.chain.push({
                  id: `atk-${Date.now()}-${i}`,
                  color: Math.floor(Math.random() * COLORS.length),
                });
              }
              setAttackToast(true);
              setTimeout(() => setAttackToast(false), 1500);
            }
          }
        }
      } catch {}
    }, 1200);
    return () => clearInterval(timer);
  }, [pvpRoom?.code, pvpRoom?.seed, onlineUser?.key, handlePvpStarted]);

  // Main 60fps Game Loop
  useEffect(() => {
    let rafId;
    let lastTime = performance.now();

    const syncScoreToServer = (nextScore, nextRemaining, nextStatus) => {
      if (!pvpRoom || !onlineUser) return;
      apiArenaRoom({
        action: 'sync',
        game: 'zuma',
        code: pvpRoom.code,
        userKey: onlineUser.key,
        score: nextScore,
        progress: Math.max(0, 28 - nextRemaining),
        status: nextStatus,
      }).catch(() => {});
    };

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const st = stateRef.current;

      if (!paused && st.status === 'playing') {
        // Advance spiral slowly
        const speed = 0.015 + Math.min(0.015, st.score / 50000);
        st.headDist += speed * dt;

        // Check skull reach
        if (st.headDist >= 0.96 && st.chain.length > 0) {
          st.status = 'lost';
          setStatus('lost');
          syncScoreToServer(st.score, st.chain.length, 'lost');
        }

        // Move active shots
        for (let i = st.shots.length - 1; i >= 0; i--) {
          const s = st.shots[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;

          if (s.x < -20 || s.x > W + 20 || s.y < -20 || s.y > H + 20) {
            st.shots.splice(i, 1);
            st.combo = 0;
            setCombo(0);
            continue;
          }

          // Check collision with chain balls
          let hitIdx = -1;
          for (let j = 0; j < st.chain.length; j++) {
            const pos = getSpiralPoint(Math.max(0, st.headDist - j * 0.025));
            const dx = s.x - pos.x;
            const dy = s.y - pos.y;
            if (dx * dx + dy * dy <= (BALL_R * 1.9) ** 2) {
              hitIdx = j;
              break;
            }
          }

          if (hitIdx >= 0) {
            st.shots.splice(i, 1);
            st.chain.splice(hitIdx, 0, {
              id: `b-${Date.now()}-${Math.random()}`,
              color: s.color,
            });

            // Match 3+ same color around hitIdx
            let l = hitIdx;
            let r = hitIdx;
            while (l > 0 && st.chain[l - 1].color === s.color) l--;
            while (r < st.chain.length - 1 && st.chain[r + 1].color === s.color) r++;
            const matchCount = r - l + 1;

            if (matchCount >= 3) {
              const pPos = getSpiralPoint(Math.max(0, st.headDist - hitIdx * 0.025));
              for (let p = 0; p < 12; p++) {
                const a = (Math.PI * 2 * p) / 12;
                st.particles.push({
                  x: pPos.x,
                  y: pPos.y,
                  vx: Math.cos(a) * 90,
                  vy: Math.sin(a) * 90,
                  color: COLORS[s.color],
                  life: 0.4,
                });
              }
              st.chain.splice(l, matchCount);
              st.headDist = Math.max(0.15, st.headDist - matchCount * 0.015);
              st.combo += 1;
              const gained = matchCount * 20 + (st.combo > 1 ? st.combo * 30 : 0);
              st.score += gained;
              setScore(st.score);
              setCombo(st.combo);

              if (pvpRoom?.config?.obstacles && st.combo >= 2 && onlineUser) {
                apiArenaRoom({
                  action: 'event',
                  game: 'zuma',
                  code: pvpRoom.code,
                  userKey: onlineUser.key,
                  userName: onlineUser.name,
                  item: { type: 'push_balls', count: 2 },
                }).catch(() => {});
              }

              if (st.chain.length === 0) {
                st.status = 'won';
                setStatus('won');
                syncScoreToServer(st.score, 0, 'won');
              } else {
                syncScoreToServer(st.score, st.chain.length, 'playing');
              }
            } else {
              st.combo = 0;
              setCombo(0);
            }
          }
        }

        // Update particles
        for (let i = st.particles.length - 1; i >= 0; i--) {
          const p = st.particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) st.particles.splice(i, 1);
        }
      }

      // Render Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, W, H);

        // Background ancient Maya temple
        const bgGrad = ctx.createRadialGradient(CX, CY, 25, CX, CY, 270);
        bgGrad.addColorStop(0, '#1e3a2f');
        bgGrad.addColorStop(0.65, '#111827');
        bgGrad.addColorStop(1, '#050811');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        // Carved Spiral Track Groove
        ctx.beginPath();
        for (let t = 0; t <= 1; t += 0.01) {
          const pt = getSpiralPoint(t);
          if (t === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.strokeStyle = '#090D16';
        ctx.lineWidth = 30;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = 24;
        ctx.stroke();

        // Golden Skull Hole at t=0.98
        const skullPt = getSpiralPoint(0.98);
        ctx.beginPath();
        ctx.arc(skullPt.x, skullPt.y, 20, 0, Math.PI * 2);
        ctx.fillStyle = '#020617';
        ctx.fill();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💀', skullPt.x, skullPt.y);

        // 3D Glass Marbles with inner pattern & specular gloss
        for (let j = st.chain.length - 1; j >= 0; j--) {
          const t = st.headDist - j * 0.025;
          if (t < 0 || t > 0.98) continue;
          const pt = getSpiralPoint(t);
          const col = COLORS[st.chain[j].color];
          const g = ctx.createRadialGradient(pt.x - 4, pt.y - 4, 2, pt.x, pt.y, BALL_R);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.28, col);
          g.addColorStop(0.85, col);
          g.addColorStop(1, '#090d16');
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, BALL_R, 0, Math.PI * 2);
          ctx.fillStyle = g;
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.45)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          // Inner tribal ring
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        // Flying Shots
        for (const s of st.shots) {
          const col = COLORS[s.color];
          const g = ctx.createRadialGradient(s.x - 4, s.y - 4, 2, s.x, s.y, BALL_R);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.3, col);
          g.addColorStop(1, '#090d16');
          ctx.beginPath();
          ctx.arc(s.x, s.y, BALL_R - 1, 0, Math.PI * 2);
          ctx.fillStyle = g;
          ctx.fill();
        }

        // Particles
        for (const p of st.particles) {
          ctx.globalAlpha = Math.max(0, p.life * 2);
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Detailed 3D Stone Frog Shooter in center
        ctx.save();
        ctx.translate(CX, CY);
        ctx.rotate(st.angle);
        // Frog stone pedestal shadow
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fill();
        // Frog body
        const frogGrad = ctx.createRadialGradient(-4, -4, 4, 0, 0, 27);
        frogGrad.addColorStop(0, '#4ADE80');
        frogGrad.addColorStop(0.65, '#16A34A');
        frogGrad.addColorStop(1, '#14532D');
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.fillStyle = frogGrad;
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Two Golden Eyes
        [[-8, -14], [-8, 14]].forEach(([ex, ey]) => {
          ctx.beginPath();
          ctx.arc(ex + 12, ey, 6, 0, Math.PI * 2);
          ctx.fillStyle = '#FEF08A';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(ex + 13, ey, 3, 0, Math.PI * 2);
          ctx.fillStyle = '#0F172A';
          ctx.fill();
        });
        // Mouth ball (current)
        ctx.beginPath();
        ctx.arc(21, 0, 10.5, 0, Math.PI * 2);
        ctx.fillStyle = COLORS[st.curColor];
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Next ball on back
        ctx.beginPath();
        ctx.arc(-9, 0, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = COLORS[st.nextColor];
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [paused, pvpRoom, onlineUser]);

  const updateAim = (clientX, clientY) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;
    stateRef.current.angle = Math.atan2(y - CY, x - CX);
  };

  const shootBall = (clientX, clientY) => {
    if (paused || stateRef.current.status !== 'playing') return;
    updateAim(clientX, clientY);
    const st = stateRef.current;
    const speed = 520;
    st.shots.push({
      x: CX + Math.cos(st.angle) * 24,
      y: CY + Math.sin(st.angle) * 24,
      vx: Math.cos(st.angle) * speed,
      vy: Math.sin(st.angle) * speed,
      color: st.curColor,
    });
    st.curColor = st.nextColor;
    st.nextColor = Math.floor(Math.random() * COLORS.length);
  };

  const swapColor = () => {
    const st = stateRef.current;
    [st.curColor, st.nextColor] = [st.nextColor, st.curColor];
  };

  const titleChars = 'Bắn Bi Ếch'.split('').map((ch, i) => ({
    char: ch === ' ' ? '\u00A0' : ch,
    highlight: i >= 7,
  }));

  return (
    <div className="flex flex-col min-h-full pb-6 px-3 pt-3 text-slate-100">
      <style>{`
        @keyframes duchvLetterDrop {
          0% { opacity: 0; transform: translateY(-14px) rotateX(-80deg) scale(0.9); }
          100% { opacity: 1; transform: translateY(0) rotateX(0deg) scale(1); }
        }
        .zuma-drop { display: inline-block; animation: duchvLetterDrop 0.45s both; }
      `}</style>

      <header className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
        <h1 onClick={() => setFlipKey((k) => k + 1)} className="text-xl font-black cursor-pointer select-none flex">
          {titleChars.map((item, idx) => (
            <span key={`${flipKey}-${idx}`} style={{ animationDelay: `${idx * 25}ms` }} className={`zuma-drop ${item.highlight ? 'text-emerald-400' : 'text-white'}`}>
              {item.char}
            </span>
          ))}
        </h1>
        <div className="flex items-center gap-1.5">
          <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs font-black text-amber-300">
            {score}đ {combo > 1 ? `• x${combo}` : ''}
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
          <button onClick={swapColor} title="Đổi màu bi" className="p-1.5 rounded-xl bg-slate-800 border border-slate-700 text-sky-300 cursor-pointer">
            <RefreshCw className="w-4 h-4" />
          </button>
          {pvpRoom ? (
            <>
              <button
                onClick={async () => {
                  const next = !paused;
                  setPaused(next);
                  const d = await apiArenaRoom({ action: 'toggle_pause', game: 'zuma', code: pvpRoom.code, userKey: onlineUser.key, userName: onlineUser.name, paused: next }).catch(() => null);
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
        <div className="mt-2 rounded-xl bg-slate-900/90 border border-amber-400/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {pvpRoom.players.map((p) => (
              <span key={p.key} className={`px-2 py-0.5 rounded-lg border font-bold ${p.key === onlineUser?.key ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300' : 'bg-slate-800 border-slate-700 text-slate-200'}`}>
                {p.name}: {p.key === onlineUser?.key ? score : p.score || 0}đ
              </span>
            ))}
          </div>
          <span className="font-mono font-black text-amber-300">
            {String(Math.floor(pvpTimeLeft / 60)).padStart(2, '0')}:{String(pvpTimeLeft % 60).padStart(2, '0')}
          </span>
        </div>
      )}

      {attackToast && (
        <div className="mt-2 rounded-xl bg-rose-500/20 border border-rose-400 px-3 py-1 text-center text-xs font-extrabold text-rose-200 animate-pulse">
          ⚠️ Đối thủ vừa gửi combo đẩy thêm bi!
        </div>
      )}

      <div className="mt-3 relative max-w-[520px] w-full mx-auto rounded-2xl overflow-hidden border border-slate-700 shadow-2xl">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onMouseMove={(e) => updateAim(e.clientX, e.clientY)}
          onClick={(e) => shootBall(e.clientX, e.clientY)}
          onContextMenu={(e) => {
            e.preventDefault();
            swapColor();
          }}
          className="w-full h-auto block cursor-crosshair touch-none"
        />

        {status !== 'playing' && !pvpRoom && (
          <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-3 p-4">
            <h3 className={`text-2xl font-black ${status === 'won' ? 'text-emerald-300' : 'text-rose-300'}`}>
              {status === 'won' ? 'Phá sạch bi!' : 'Bi đã lọt hố!'}
            </h3>
            <p className="text-sm text-slate-300">Điểm: <strong className="text-amber-300">{score}</strong></p>
            <button onClick={() => resetLocal()} className="px-6 py-2.5 rounded-xl bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer">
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
              {pvpRoom.winner === onlineUser?.key ? 'Bạn đã thắng!' : 'Trận đấu kết thúc!'}
            </h3>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  const d = await apiArenaRoom({ action: 'back_to_lobby', game: 'zuma', code: pvpRoom.code }).catch(() => null);
                  if (d?.room) { setPvpRoom(d.room); setShowPvpModal(true); }
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs cursor-pointer"
              >
                Về phòng
              </button>
              <button
                onClick={async () => {
                  const d = await apiArenaRoom({ action: 'rematch', game: 'zuma', code: pvpRoom.code }).catch(() => null);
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
        <ArenaLobbyModal game="zuma" user={onlineUser} onUserChange={setOnlineUser} room={pvpRoom} initialRoomCode={initialPvpRoom} onRoomStarted={handlePvpStarted} onClose={() => setShowPvpModal(false)} />
      )}
      <ConfirmLeaveModal
        open={confirmLeaveOpen}
        onCancel={() => setConfirmLeaveOpen(false)}
        onConfirm={async () => {
          setConfirmLeaveOpen(false);
          if (pvpRoom && onlineUser) await apiArenaRoom({ action: 'leave', game: 'zuma', code: pvpRoom.code, userKey: onlineUser.key }).catch(() => {});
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
