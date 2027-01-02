import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Swords, Pause, Play, LogOut } from 'lucide-react';
import ArenaLobbyModal from './ArenaLobbyModal';
import ConfirmLeaveModal from './ConfirmLeaveModal';
import { apiArenaRoom, apiGetArenaRoom, loadLocalUser } from '../utils/onlineApi';

const W = 420;
const H = 480;
const GROUND_H = 54;
const PLAY_H = H - GROUND_H;
const GRAVITY = 1020;
const JUMP_V = -325;
const PIPE_SPEED = 148;
const PIPE_GAP = 128;
const PIPE_W = 54;

const BIRD_PALETTES = [
  { body: '#FACC15', shade: '#CA8A04', wing: '#FEF08A', beak: '#EF4444', name: 'Vàng' },
  { body: '#F472B6', shade: '#DB2777', wing: '#FBCFE8', beak: '#FB7185', name: 'Hồng' },
  { body: '#38BDF8', shade: '#0284C7', wing: '#BAE6FD', beak: '#F97316', name: 'Xanh' },
  { body: '#A78BFA', shade: '#7C3AED', wing: '#DDD6FE', beak: '#F59E0B', name: 'Tím' },
  { body: '#4ADE80', shade: '#16A34A', wing: '#BBF7D0', beak: '#EF4444', name: 'Lục' },
  { body: '#FB923C', shade: '#EA580C', wing: '#FED7AA', beak: '#DC2626', name: 'Cam' },
];

function seededRng(seed) {
  let s = (seed >>> 0) || 13579;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawPixelBird(ctx, x, y, angle, palette, wingPhase, alpha = 1, label = '', isHighlighted = false) {
  ctx.save();
  ctx.globalAlpha = alpha;

  // Highlight aura ring for player's own bird
  if (isHighlighted) {
    const pulse = 22 + Math.sin(performance.now() / 140) * 2.5;
    ctx.beginPath();
    ctx.arc(x, y, pulse, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#FEF08A';
    ctx.stroke();
  }

  ctx.translate(x, y);
  ctx.rotate(Math.max(-0.45, Math.min(0.6, angle)));

  const p = 2;
  ctx.fillStyle = '#1E1B18';
  ctx.fillRect(-7 * p, -5 * p, 13 * p, 10 * p);
  ctx.fillRect(-8 * p, -3 * p, 15 * p, 6 * p);
  ctx.fillRect(-5 * p, -6 * p, 9 * p, 12 * p);

  ctx.fillStyle = palette.body;
  ctx.fillRect(-6 * p, -4 * p, 11 * p, 8 * p);
  ctx.fillRect(-5 * p, -5 * p, 9 * p, 10 * p);

  ctx.fillStyle = palette.shade;
  ctx.fillRect(-5 * p, 2 * p, 9 * p, 3 * p);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(1 * p, -4 * p, 4 * p, 4 * p);
  ctx.fillStyle = '#1E1B18';
  ctx.fillRect(3 * p, -3 * p, 2 * p, 2 * p);

  const wingOffset = wingPhase > 0.5 ? -1 * p : 1 * p;
  ctx.fillStyle = '#1E1B18';
  ctx.fillRect(-6 * p, -1 * p + wingOffset, 6 * p, 4 * p);
  ctx.fillStyle = palette.wing;
  ctx.fillRect(-5 * p, 0 * p + wingOffset, 4 * p, 2 * p);

  ctx.fillStyle = '#1E1B18';
  ctx.fillRect(3 * p, 0, 6 * p, 4 * p);
  ctx.fillStyle = palette.beak;
  ctx.fillRect(4 * p, 0.5 * p, 4 * p, 1.5 * p);
  ctx.fillRect(4 * p, 2.2 * p, 4 * p, 1.3 * p);

  ctx.restore();

  if (label) {
    ctx.save();
    ctx.globalAlpha = isHighlighted ? 1 : Math.max(0.8, alpha);
    ctx.font = isHighlighted ? 'bold 11px sans-serif' : 'bold 10px sans-serif';
    const tw = ctx.measureText(label).width + 10;
    const bx = x - tw / 2;
    const by = y - 34;
    ctx.fillStyle = isHighlighted ? '#10B981' : 'rgba(15, 23, 42, 0.78)';
    ctx.strokeStyle = isHighlighted ? '#FFFFFF' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = isHighlighted ? 1.5 : 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw, 15, 5);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isHighlighted ? '#052E16' : '#F8FAFC';
    ctx.fillText(label, x, by + 7.5);
    ctx.restore();
  }
}

function drawClassicPipe(ctx, x, topH, gap, isFinishPipe = false) {
  const capH = 24;
  const capExtra = 4;

  const drawSegment = (sx, sy, sw, sh, isCap) => {
    if (sh <= 0) return;
    if (isFinishPipe) {
      const tile = 7;
      ctx.save();
      ctx.beginPath();
      ctx.rect(sx, sy, sw, sh);
      ctx.clip();
      for (let yy = sy; yy < sy + sh; yy += tile) {
        for (let xx = sx; xx < sx + sw; xx += tile) {
          const even = (Math.floor((xx - sx) / tile) + Math.floor((yy - sy) / tile)) % 2 === 0;
          ctx.fillStyle = even ? '#F8FAFC' : '#334155';
          ctx.fillRect(xx, yy, tile, tile);
        }
      }
      ctx.restore();
    } else {
      ctx.fillStyle = '#55B82C';
      ctx.fillRect(sx, sy, sw, sh);
      ctx.fillStyle = '#9CE659';
      ctx.fillRect(sx + 5, sy, isCap ? 10 : 8, sh);
      ctx.fillStyle = '#C7F98F';
      ctx.fillRect(sx + 7, sy, 3, sh);
      ctx.fillStyle = '#3B8E1A';
      ctx.fillRect(sx + sw - 12, sy, 10, sh);
    }
    ctx.strokeStyle = '#1E1B18';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(sx, sy, sw, sh);
  };

  drawSegment(x, 0, PIPE_W, Math.max(0, topH - capH), false);
  drawSegment(x - capExtra, Math.max(0, topH - capH), PIPE_W + capExtra * 2, capH, true);

  const botY = topH + gap;
  drawSegment(x - capExtra, botY, PIPE_W + capExtra * 2, capH, true);
  drawSegment(x, botY + capH, PIPE_W, Math.max(0, PLAY_H - botY - capH), false);
}

export default function FlappyBirdGame() {
  const [flipKey, setFlipKey] = useState(0);
  const [score, setScore] = useState(0);
  const [dead, setDead] = useState(false);
  const [paused, setPaused] = useState(false);
  const [cheers, setCheers] = useState([]);
  const [readyCountdown, setReadyCountdown] = useState(0);

  const initialPvpRoom = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const p = new URLSearchParams(window.location.search);
    return p.get('arenaGame') === 'flappy' ? p.get('arenaRoom') || '' : '';
  }, []);
  const [onlineUser, setOnlineUser] = useState(() => loadLocalUser());
  const [showPvpModal, setShowPvpModal] = useState(() => !!initialPvpRoom);
  const [pvpRoom, setPvpRoom] = useState(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);

  const canvasRef = useRef(null);
  const seenEventIdsRef = useRef(new Set());
  const oppPhysicsRef = useRef({}); // { [key]: { y, v, targetY, targetV, dist, lastSyncAt } }
  const lastPushAtRef = useRef(0);

  const stateRef = useRef({
    birdY: PLAY_H / 2,
    birdV: 0,
    pipes: [],
    dist: 0,
    groundScroll: 0,
    score: 0,
    dead: false,
    started: false,
    countdown: 0,
    countdownEndAt: 0,
    rng: seededRng(12345),
    pipeCounter: 0,
  });

  const resetLocal = useCallback((seed = null, startCountdown = 0) => {
    const rng = seededRng(seed || Math.floor(Math.random() * 999999) + 1);
    const pipes = [];
    for (let i = 0; i < 4; i++) {
      pipes.push({
        idx: i + 1,
        x: W + 110 + i * 205,
        topH: 65 + rng() * (PLAY_H - PIPE_GAP - 135),
        passed: false,
      });
    }
    stateRef.current = {
      birdY: PLAY_H / 2,
      birdV: 0,
      pipes,
      dist: 0,
      groundScroll: 0,
      score: 0,
      dead: false,
      started: false,
      countdown: startCountdown,
      countdownEndAt: startCountdown > 0 ? Date.now() + startCountdown * 1000 : 0,
      rng,
      pipeCounter: 4,
    };
    oppPhysicsRef.current = {};
    setScore(0);
    setDead(false);
    setPaused(false);
    setReadyCountdown(startCountdown);
  }, []);

  useEffect(() => {
    resetLocal();
  }, [resetLocal]);

  const handlePvpStarted = useCallback(
    (room) => {
      setPvpRoom(room);
      setShowPvpModal(false);
      seenEventIdsRef.current = new Set();
      resetLocal(room.seed, 5);
      setPaused(!!room.pausedBy);
    },
    [resetLocal]
  );

  useEffect(() => {
    const t = setInterval(() => setFlipKey((k) => k + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const pushLiveFlightState = useCallback(
    (force = false) => {
      if (!pvpRoom?.code || !onlineUser?.key) return;
      const now = Date.now();
      if (!force && now - lastPushAtRef.current < 180) return;
      lastPushAtRef.current = now;
      const st = stateRef.current;
      apiArenaRoom({
        action: 'sync',
        game: 'flappy',
        code: pvpRoom.code,
        userKey: onlineUser.key,
        score: st.score,
        progress: Math.floor(st.dist),
        extra: { y: Math.round(st.birdY), v: Math.round(st.birdV), dist: Math.round(st.dist) },
        status: st.dead ? 'lost' : 'playing',
      }).catch(() => {});
    },
    [pvpRoom?.code, onlineUser?.key]
  );

  // Periodic live position broadcast (every 350ms) so opponents see real-time flight
  useEffect(() => {
    if (!pvpRoom?.code || pvpRoom.status !== 'playing' || paused || dead || readyCountdown > 0) return;
    const t = setInterval(() => pushLiveFlightState(false), 350);
    return () => clearInterval(t);
  }, [pvpRoom?.code, pvpRoom?.status, paused, dead, readyCountdown, pushLiveFlightState]);

  // High-frequency poll (350ms) in PvP so opponents' flight & flaps animate smoothly
  useEffect(() => {
    if (!pvpRoom?.code || !onlineUser?.key) return;
    const code = pvpRoom.code;
    const curSeed = pvpRoom.seed;
    const timer = setInterval(async () => {
      try {
        const data = await apiGetArenaRoom('flappy', code);
        if (data?.room) {
          const r = data.room;
          if (r.seed !== curSeed && r.status === 'playing') {
            handlePvpStarted(r);
            return;
          }
          if (r.status === 'waiting') {
            setPvpRoom(r);
            setShowPvpModal(true);
            return;
          }
          setPvpRoom(r);
          setPaused(!!r.pausedBy);

          if (Array.isArray(r.players)) {
            r.players.forEach((pl) => {
              if (pl.key === onlineUser.key) return;
              const ex = pl.extra;
              if (ex && typeof ex.y === 'number') {
                const cur = oppPhysicsRef.current[pl.key] || { y: ex.y, v: ex.v || 0, dist: ex.dist || 0 };
                oppPhysicsRef.current[pl.key] = {
                  ...cur,
                  targetY: ex.y,
                  targetV: ex.v || 0,
                  dist: ex.dist ?? cur.dist,
                  lastSyncAt: performance.now(),
                };
              }
            });
          }

          if (Array.isArray(data.events?.items)) {
            const newCheers = data.events.items.filter(
              (ev) => ev.type === 'cheer' && !seenEventIdsRef.current.has(ev.id)
            );
            if (newCheers.length > 0) {
              newCheers.forEach((ev) => seenEventIdsRef.current.add(ev.id));
              setCheers((prev) => [...prev.slice(-6), ...newCheers]);
              setTimeout(() => {
                setCheers((prev) => prev.filter((c) => !newCheers.some((n) => n.id === c.id)));
              }, 2200);
            }
          }
        }
      } catch {}
    }, 350);
    return () => clearInterval(timer);
  }, [pvpRoom?.code, pvpRoom?.seed, onlineUser?.key, handlePvpStarted]);

  // Game Loop
  useEffect(() => {
    let rafId;
    let last = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const st = stateRef.current;

      if (!paused && !st.dead && st.countdown <= 0) {
        st.groundScroll = (st.groundScroll + (st.started ? PIPE_SPEED : 60) * dt) % 24;
      }

      if (!paused && st.countdownEndAt > 0) {
        const rem = Math.ceil((st.countdownEndAt - Date.now()) / 1000);
        if (rem > 0) {
          if (st.countdown !== rem) {
            st.countdown = rem;
            setReadyCountdown(rem);
          }
          // Bob gently at starting line during 5s countdown
          st.birdY = PLAY_H / 2 + Math.sin(now / 180) * 6;
          st.birdV = 0;
        } else {
          st.countdownEndAt = 0;
          st.countdown = 0;
          st.started = true;
          setReadyCountdown(0);
        }
      } else if (!paused && st.started && !st.dead) {
        st.birdV += GRAVITY * dt;
        st.birdY += st.birdV * dt;
        st.dist += PIPE_SPEED * dt;

        if (st.birdY > PLAY_H - 12 || st.birdY < 12) {
          st.dead = true;
          setDead(true);
          pushLiveFlightState(true);
        }

        for (const p of st.pipes) {
          p.x -= PIPE_SPEED * dt;
          if (!p.passed && p.x + PIPE_W < 95) {
            p.passed = true;
            st.score += 1;
            setScore(st.score);
            pushLiveFlightState(true);
          }

          if (95 + 12 > p.x && 95 - 12 < p.x + PIPE_W) {
            if (st.birdY - 10 < p.topH || st.birdY + 10 > p.topH + PIPE_GAP) {
              st.dead = true;
              setDead(true);
              pushLiveFlightState(true);
            }
          }

          if (p.x < -70) {
            const maxX = Math.max(...st.pipes.map((x) => x.x));
            st.pipeCounter += 1;
            p.idx = st.pipeCounter;
            p.x = maxX + 205;
            p.topH = 65 + st.rng() * (PLAY_H - PIPE_GAP - 135);
            p.passed = false;
          }
        }
      }

      // Smoothly interpolate/extrapolate opponents' real flight
      if (!paused && st.countdown <= 0) {
        Object.values(oppPhysicsRef.current).forEach((opp) => {
          if (typeof opp.targetY === 'number') {
            opp.v = opp.targetV ?? opp.v;
            opp.y += (opp.targetY - opp.y) * Math.min(1, dt * 10);
          }
        });
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, W, H);

        const sky = ctx.createLinearGradient(0, 0, 0, PLAY_H);
        sky.addColorStop(0, '#62BEC9');
        sky.addColorStop(1, '#9FE7EE');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, PLAY_H);

        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        [[330, 55], [375, 95], [295, 115], [395, 45]].forEach(([sx, sy]) => {
          ctx.fillRect(sx - 3, sy, 7, 2);
          ctx.fillRect(sx, sy - 3, 2, 7);
        });

        ctx.fillStyle = '#EFFBFC';
        for (let cx = -20; cx < W + 60; cx += 95) {
          ctx.beginPath();
          ctx.arc(cx, PLAY_H - 44, 30, 0, Math.PI * 2);
          ctx.arc(cx + 28, PLAY_H - 52, 34, 0, Math.PI * 2);
          ctx.arc(cx + 58, PLAY_H - 42, 28, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#B8E5D8';
        [10, 48, 92, 130, 178, 224, 270, 315, 360].forEach((bx, idx) => {
          const bh = 38 + (idx % 3) * 18;
          ctx.fillRect(bx, PLAY_H - 22 - bh, 32, bh);
        });

        ctx.fillStyle = '#6BD458';
        for (let bx = 0; bx < W + 40; bx += 36) {
          ctx.beginPath();
          ctx.arc(bx, PLAY_H - 12, 18, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const p of st.pipes) {
          drawClassicPipe(ctx, p.x, p.topH, PIPE_GAP, p.idx % 10 === 0);
        }

        ctx.fillStyle = '#73BF2E';
        ctx.fillRect(0, PLAY_H, W, 14);
        ctx.fillStyle = '#9CE659';
        for (let gx = -st.groundScroll; gx < W + 24; gx += 24) {
          ctx.beginPath();
          ctx.moveTo(gx, PLAY_H + 14);
          ctx.lineTo(gx + 10, PLAY_H);
          ctx.lineTo(gx + 20, PLAY_H);
          ctx.lineTo(gx + 10, PLAY_H + 14);
          ctx.closePath();
          ctx.fill();
        }
        ctx.strokeStyle = '#1E1B18';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, PLAY_H);
        ctx.lineTo(W, PLAY_H);
        ctx.moveTo(0, PLAY_H + 14);
        ctx.lineTo(W, PLAY_H + 14);
        ctx.stroke();

        ctx.fillStyle = '#DED895';
        ctx.fillRect(0, PLAY_H + 14, W, GROUND_H - 14);

        const myIndex = pvpRoom?.players?.findIndex((pl) => pl.key === onlineUser?.key) ?? 0;
        const myPalette = BIRD_PALETTES[Math.max(0, myIndex) % BIRD_PALETTES.length];
        if (pvpRoom && Array.isArray(pvpRoom.players)) {
          pvpRoom.players.forEach((pl, idx) => {
            if (pl.key === onlineUser?.key || pl.status === 'left' || pl.status === 'lost') return;
            const pal = BIRD_PALETTES[idx % BIRD_PALETTES.length];
            const oppPhys = oppPhysicsRef.current[pl.key];
            const gy = oppPhys?.y ?? PLAY_H / 2 + (idx - 1) * 18;
            const gAngle = oppPhys ? oppPhys.v / 520 : 0;
            const gx = 95 + ((oppPhys?.dist ?? st.dist) - st.dist) * 0.15;
            const clampedX = Math.max(30, Math.min(W - 30, gx));
            drawPixelBird(
              ctx,
              clampedX,
              gy,
              gAngle,
              pal,
              (now / 130 + idx) % 1,
              0.78,
              pl.name.slice(0, 8),
              false
            );
          });
        }

        // Player's own bird is highlighted!
        drawPixelBird(
          ctx,
          95,
          st.birdY,
          st.birdV / 520,
          myPalette,
          (now / 110) % 1,
          st.dead ? 0.45 : 1,
          pvpRoom ? `★ ${onlineUser?.name?.slice(0, 8) || 'Bạn'}` : '',
          !!pvpRoom && !st.dead
        );

        // Starting 5s Countdown Overlay on Canvas
        if (st.countdown > 0) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
          ctx.fillRect(0, 0, W, PLAY_H);
          ctx.textAlign = 'center';
          ctx.lineWidth = 5;
          ctx.strokeStyle = '#1E1B18';
          ctx.font = '900 18px sans-serif';
          ctx.strokeText('Chuẩn bị tại vạch xuất phát...', W / 2, PLAY_H / 2 - 58);
          ctx.fillStyle = '#FEF08A';
          ctx.fillText('Chuẩn bị tại vạch xuất phát...', W / 2, PLAY_H / 2 - 58);

          ctx.font = '900 68px monospace';
          ctx.strokeText(String(st.countdown), W / 2, PLAY_H / 2 + 12);
          ctx.fillStyle = '#4ADE80';
          ctx.fillText(String(st.countdown), W / 2, PLAY_H / 2 + 12);
        } else {
          ctx.font = '900 34px monospace';
          ctx.textAlign = 'center';
          ctx.lineWidth = 5;
          ctx.strokeStyle = '#1E1B18';
          ctx.strokeText(String(st.score), W / 2, 52);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(String(st.score), W / 2, 52);
        }

        if (pvpRoom) {
          const barX = 40;
          const barW = W - 80;
          const barY = H - 20;
          ctx.fillStyle = '#1E1B18';
          ctx.fillRect(barX - 2, barY - 2, barW + 4, 8);
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(barX, barY, barW, 4);
          const pct = Math.min(1, st.score / 30);
          ctx.fillStyle = '#10B981';
          ctx.beginPath();
          ctx.moveTo(barX + pct * barW, barY);
          ctx.lineTo(barX + pct * barW - 5, barY - 8);
          ctx.lineTo(barX + pct * barW + 5, barY - 8);
          ctx.closePath();
          ctx.fill();
          ctx.font = '12px sans-serif';
          ctx.fillText('🏁', barX + barW + 12, barY + 5);
        }
      }

      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [paused, pvpRoom, onlineUser, pushLiveFlightState]);

  const flap = useCallback(() => {
    if (paused || stateRef.current.dead || stateRef.current.countdown > 0) return;
    stateRef.current.started = true;
    stateRef.current.birdV = JUMP_V;
    pushLiveFlightState(false);
  }, [paused, pushLiveFlightState]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === ' ' || e.key === 'ArrowUp') {
        e.preventDefault();
        flap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flap]);

  const titleChars = 'Flappy Bird'.split('').map((ch, i) => ({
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
        .fb-drop { display: inline-block; animation: duchvLetterDrop 0.45s both; }
      `}</style>

      <header className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
        <h1 onClick={() => setFlipKey((k) => k + 1)} className="text-xl font-black cursor-pointer select-none flex">
          {titleChars.map((item, idx) => (
            <span key={`${flipKey}-${idx}`} style={{ animationDelay: `${idx * 25}ms` }} className={`fb-drop ${item.highlight ? 'text-amber-400' : 'text-white'}`}>
              {item.char}
            </span>
          ))}
        </h1>
        <div className="flex items-center gap-1.5">
          <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs font-black text-amber-300">
            Điểm: {score}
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
              <button
                onClick={async () => {
                  const next = !paused;
                  setPaused(next);
                  const d = await apiArenaRoom({ action: 'toggle_pause', game: 'flappy', code: pvpRoom.code, userKey: onlineUser.key, userName: onlineUser.name, paused: next }).catch(() => null);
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
          {pvpRoom.players.map((p, idx) => {
            const pal = BIRD_PALETTES[idx % BIRD_PALETTES.length];
            const isMe = p.key === onlineUser?.key;
            return (
              <span
                key={p.key}
                className={`px-2 py-0.5 rounded-lg border font-bold flex items-center gap-1.5 ${
                  p.status === 'lost' || p.status === 'left'
                    ? 'bg-rose-950/60 border-rose-500/40 text-rose-300'
                    : isMe
                    ? 'bg-emerald-500/25 border-emerald-300 text-emerald-200 ring-1 ring-emerald-400'
                    : 'bg-slate-800 border-slate-700 text-slate-200'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full inline-block border border-black/50" style={{ backgroundColor: pal.body }} />
                <span>
                  {isMe ? `★ ${p.name} (Bạn)` : p.name}: {isMe ? score : p.score || 0}
                  {p.status === 'lost' ? ' (Loại)' : ''}
                </span>
              </span>
            );
          })}
        </div>
      )}

      <div className="mt-3 relative max-w-[460px] w-full mx-auto rounded-2xl overflow-hidden border-2 border-slate-700 shadow-2xl">
        <canvas ref={canvasRef} width={W} height={H} onPointerDown={flap} className="w-full h-auto block cursor-pointer touch-none" />

        {cheers.length > 0 && (
          <div className="pointer-events-none absolute top-3 right-3 space-y-1">
            {cheers.map((c) => (
              <div key={c.id} className="px-2.5 py-1 rounded-full bg-amber-400/95 text-slate-950 text-xs font-black shadow-lg animate-bounce">
                {c.fromName}: {c.emoji}
              </div>
            ))}
          </div>
        )}

        {dead && pvpRoom && pvpRoom.status === 'playing' && (
          <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-slate-950/90 border border-amber-400/40 p-3 text-center space-y-2">
            <div className="text-xs font-extrabold text-rose-300">
              Bạn đã bị loại! Theo dõi &amp; cổ vũ người còn lại:
            </div>
            <div className="flex justify-center gap-2">
              {['👏', '🔥', '💪', '⚡'].map((em) => (
                <button
                  key={em}
                  onClick={() =>
                    apiArenaRoom({
                      action: 'event',
                      game: 'flappy',
                      code: pvpRoom.code,
                      userKey: onlineUser.key,
                      userName: onlineUser.name,
                      item: { type: 'cheer', emoji: em },
                    }).catch(() => {})
                  }
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-base cursor-pointer active:scale-90"
                >
                  {em}
                </button>
              ))}
            </div>
          </div>
        )}

        {dead && !pvpRoom && (
          <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center gap-3 p-4">
            <h3 className="text-2xl font-black text-rose-300">Va chạm rồi!</h3>
            <p className="text-sm text-slate-300">Điểm: <strong className="text-amber-300">{score}</strong></p>
            <button onClick={() => resetLocal()} className="px-6 py-2.5 rounded-xl bg-sky-400 text-slate-950 font-extrabold text-sm cursor-pointer">
              Bay lại
            </button>
          </div>
        )}
      </div>

      {pvpRoom?.status === 'finished' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-[350px] rounded-3xl bg-[#1E293B] border border-amber-400/50 p-6 text-center space-y-4">
            <div className="text-4xl">{pvpRoom.winner === onlineUser?.key ? '🏆' : '😅'}</div>
            <h3 className="text-xl font-black text-white">
              {pvpRoom.winner === onlineUser?.key ? 'Bạn bay xa nhất!' : 'Trận đấu kết thúc!'}
            </h3>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  const d = await apiArenaRoom({ action: 'back_to_lobby', game: 'flappy', code: pvpRoom.code }).catch(() => null);
                  if (d?.room) { setPvpRoom(d.room); setShowPvpModal(true); }
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs cursor-pointer"
              >
                Về phòng
              </button>
              <button
                onClick={async () => {
                  const d = await apiArenaRoom({ action: 'rematch', game: 'flappy', code: pvpRoom.code }).catch(() => null);
                  if (d?.room) handlePvpStarted(d.room);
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
        <ArenaLobbyModal game="flappy" user={onlineUser} onUserChange={setOnlineUser} room={pvpRoom} initialRoomCode={initialPvpRoom} onRoomStarted={handlePvpStarted} onClose={() => setShowPvpModal(false)} />
      )}
      <ConfirmLeaveModal
        open={confirmLeaveOpen}
        onCancel={() => setConfirmLeaveOpen(false)}
        onConfirm={async () => {
          setConfirmLeaveOpen(false);
          if (pvpRoom && onlineUser) await apiArenaRoom({ action: 'leave', game: 'flappy', code: pvpRoom.code, userKey: onlineUser.key }).catch(() => {});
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
