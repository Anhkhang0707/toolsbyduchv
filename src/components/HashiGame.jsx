import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RotateCcw, Undo2, Lightbulb, Trophy, List, Check, X } from 'lucide-react';

const PROGRESS_KEY = 'duchv_hashi_progress_v1';
const SAVE_KEY = 'duchv_hashi_save_v1';

const HASHI_PRESETS = Array.from({ length: 30 }, (_, idx) => {
  if (idx < 8) return { idx, name: `Màn ${idx + 1}`, diff: 'Dễ', size: 7, targetIslands: 9 + (idx % 3) };
  if (idx < 18) return { idx, name: `Màn ${idx + 1}`, diff: 'Trung bình', size: 9, targetIslands: 14 + (idx % 4) };
  if (idx < 25) return { idx, name: `Màn ${idx + 1}`, diff: 'Khó', size: 11, targetIslands: 20 + (idx % 4) };
  return { idx, name: `Màn ${idx + 1}`, diff: 'Siêu khó', size: 13, targetIslands: 25 + (idx % 5) };
});

function createSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const edgeKey = (idA, idB) => (idA < idB ? `${idA}-${idB}` : `${idB}-${idA}`);

function edgesCross(e1, e2, islands) {
  const a1 = islands[e1.a];
  const b1 = islands[e1.b];
  const a2 = islands[e2.a];
  const b2 = islands[e2.b];
  const h1 = a1.r === b1.r;
  const h2 = a2.r === b2.r;
  if (h1 === h2) return false;
  const horiz = h1 ? [a1, b1] : [a2, b2];
  const vert = h1 ? [a2, b2] : [a1, b1];
  const hr = horiz[0].r;
  const hcMin = Math.min(horiz[0].c, horiz[1].c);
  const hcMax = Math.max(horiz[0].c, horiz[1].c);
  const vc = vert[0].c;
  const vrMin = Math.min(vert[0].r, vert[1].r);
  const vrMax = Math.max(vert[0].r, vert[1].r);
  return hr > vrMin && hr < vrMax && vc > hcMin && vc < hcMax;
}

function generateHashiLevel(preset) {
  const { idx, size, targetIslands } = preset;
  const rng = createSeededRng(idx * 9973 + 54321);

  const islands = [];
  const occupied = new Set();
  const edgeMap = new Map(); // edgeKey -> { a, b, count }
  const blockedCells = new Set();

  const addIsland = (r, c) => {
    const id = islands.length;
    islands.push({ id, r, c, req: 0 });
    occupied.add(`${r},${c}`);
    return id;
  };

  const canPlaceIsland = (r, c) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return false;
    if (occupied.has(`${r},${c}`) || blockedCells.has(`${r},${c}`)) return false;
    // No adjacent orthogonal islands (must have >= 1 water gap)
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      if (occupied.has(`${r + dr},${c + dc}`)) return false;
    }
    return true;
  };

  const startR = Math.floor(rng() * (size - 2)) + 1;
  const startC = Math.floor(rng() * (size - 2)) + 1;
  addIsland(startR, startC);

  let attempts = 0;
  while (islands.length < targetIslands && attempts < 400) {
    attempts++;
    const base = islands[Math.floor(rng() * islands.length)];
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const [dr, dc] = dirs[Math.floor(rng() * dirs.length)];
    const maxStep = Math.floor(rng() * 3) + 2;
    const nr = base.r + dr * maxStep;
    const nc = base.c + dc * maxStep;
    if (!canPlaceIsland(nr, nc)) continue;

    // Check path clear
    let clear = true;
    const pathCells = [];
    for (let s = 1; s < maxStep; s++) {
      const pr = base.r + dr * s;
      const pc = base.c + dc * s;
      if (occupied.has(`${pr},${pc}`) || blockedCells.has(`${pr},${pc}`)) {
        clear = false;
        break;
      }
      pathCells.push(`${pr},${pc}`);
    }
    if (!clear) continue;

    const newId = addIsland(nr, nc);
    const candidateEdge = { a: base.id, b: newId };
    let crosses = false;
    for (const existing of edgeMap.values()) {
      if (edgesCross(candidateEdge, existing, islands)) {
        crosses = true;
        break;
      }
    }
    if (crosses) {
      islands.pop();
      occupied.delete(`${nr},${nc}`);
      continue;
    }

    const cnt = rng() < 0.42 ? 2 : 1;
    edgeMap.set(edgeKey(base.id, newId), { a: Math.min(base.id, newId), b: Math.max(base.id, newId), count: cnt });
    pathCells.forEach((k) => blockedCells.add(k));
  }

  // Add extra valid loop edges for richness
  for (let i = 0; i < islands.length; i++) {
    for (let j = i + 1; j < islands.length; j++) {
      if (rng() > 0.35) continue;
      const a = islands[i];
      const b = islands[j];
      if (a.r !== b.r && a.c !== b.c) continue;
      const ek = edgeKey(a.id, b.id);
      if (edgeMap.has(ek)) continue;

      // Check no island in between
      const dr = Math.sign(b.r - a.r);
      const dc = Math.sign(b.c - a.c);
      let clear = true;
      let cr = a.r + dr;
      let cc = a.c + dc;
      while (cr !== b.r || cc !== b.c) {
        if (occupied.has(`${cr},${cc}`)) {
          clear = false;
          break;
        }
        cr += dr;
        cc += dc;
      }
      if (!clear) continue;

      const cand = { a: a.id, b: b.id };
      let crosses = false;
      for (const existing of edgeMap.values()) {
        if (edgesCross(cand, existing, islands)) {
          crosses = true;
          break;
        }
      }
      if (crosses) continue;

      edgeMap.set(ek, { a: a.id, b: b.id, count: rng() < 0.38 ? 2 : 1 });
    }
  }

  const solution = {};
  for (const [ek, e] of edgeMap.entries()) {
    islands[e.a].req += e.count;
    islands[e.b].req += e.count;
    solution[ek] = e.count;
  }

  // Compute all valid orthogonal neighbor pairs for UI clicking
  const validPairs = [];
  for (let i = 0; i < islands.length; i++) {
    for (let j = i + 1; j < islands.length; j++) {
      const a = islands[i];
      const b = islands[j];
      if (a.r !== b.r && a.c !== b.c) continue;
      const dr = Math.sign(b.r - a.r);
      const dc = Math.sign(b.c - a.c);
      let clear = true;
      let cr = a.r + dr;
      let cc = a.c + dc;
      while (cr !== b.r || cc !== b.c) {
        if (occupied.has(`${cr},${cc}`)) {
          clear = false;
          break;
        }
        cr += dr;
        cc += dc;
      }
      if (clear) validPairs.push({ a: a.id, b: b.id, key: edgeKey(a.id, b.id) });
    }
  }

  return { size, islands, solution, validPairs };
}

function loadSavedHashi() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (typeof p?.levelIdx !== 'number' || !p?.bridges) return null;
    return p;
  } catch {
    return null;
  }
}

export default function HashiGame() {
  const saved = useMemo(() => loadSavedHashi(), []);
  const [levelIdx, setLevelIdx] = useState(() => saved?.levelIdx ?? 0);
  const preset = HASHI_PRESETS[levelIdx] || HASHI_PRESETS[0];
  const puzzle = useMemo(() => generateHashiLevel(preset), [preset]);

  const [bridges, setBridges] = useState(() => saved?.bridges || {});
  const [history, setHistory] = useState([]);
  const [selectedIsland, setSelectedIsland] = useState(null);
  const [won, setWon] = useState(() => !!saved?.won);
  const [seconds, setSeconds] = useState(() => saved?.seconds || 0);
  const [showLevelPicker, setShowLevelPicker] = useState(false);
  const [completedMap, setCompletedMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {};
    } catch {
      return {};
    }
  });
  const [flipKey, setFlipKey] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setFlipKey((k) => k + 1), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (won) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [won]);

  useEffect(() => {
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({ levelIdx, bridges, won, seconds })
      );
    } catch {
      // ignore
    }
  }, [levelIdx, bridges, won, seconds]);

  const loadLevel = useCallback((idx) => {
    const safe = Math.max(0, Math.min(HASHI_PRESETS.length - 1, idx));
    setLevelIdx(safe);
    setBridges({});
    setHistory([]);
    setSelectedIsland(null);
    setWon(false);
    setSeconds(0);
    setShowLevelPicker(false);
  }, []);

  const islandDegrees = useMemo(() => {
    const deg = Array(puzzle.islands.length).fill(0);
    for (const pair of puzzle.validPairs) {
      const cnt = bridges[pair.key] || 0;
      if (cnt > 0) {
        deg[pair.a] += cnt;
        deg[pair.b] += cnt;
      }
    }
    return deg;
  }, [puzzle, bridges]);

  const checkSolved = useCallback(
    (nextBridges) => {
      const deg = Array(puzzle.islands.length).fill(0);
      const adj = Array.from({ length: puzzle.islands.length }, () => []);
      for (const pair of puzzle.validPairs) {
        const cnt = nextBridges[pair.key] || 0;
        if (cnt > 0) {
          deg[pair.a] += cnt;
          deg[pair.b] += cnt;
          adj[pair.a].push(pair.b);
          adj[pair.b].push(pair.a);
        }
      }
      for (let i = 0; i < puzzle.islands.length; i++) {
        if (deg[i] !== puzzle.islands[i].req) return false;
      }
      // Check connected graph
      const visited = new Set([0]);
      const queue = [0];
      while (queue.length > 0) {
        const u = queue.shift();
        for (const v of adj[u]) {
          if (!visited.has(v)) {
            visited.add(v);
            queue.push(v);
          }
        }
      }
      return visited.size === puzzle.islands.length;
    },
    [puzzle]
  );

  const toggleBridgeBetween = (idA, idB) => {
    if (won) return;
    const ek = edgeKey(idA, idB);
    const pair = puzzle.validPairs.find((p) => p.key === ek);
    if (!pair) return;

    const current = bridges[ek] || 0;
    const nextVal = (current + 1) % 3;

    // Check if adding a bridge crosses an existing active bridge
    if (current === 0 && nextVal > 0) {
      for (const p of puzzle.validPairs) {
        if ((bridges[p.key] || 0) > 0 && edgesCross(pair, p, puzzle.islands)) {
          return;
        }
      }
    }

    setHistory((prev) => [...prev.slice(-80), { ...bridges }]);
    const nextBridges = { ...bridges };
    if (nextVal === 0) delete nextBridges[ek];
    else nextBridges[ek] = nextVal;

    setBridges(nextBridges);
    if (checkSolved(nextBridges)) {
      setWon(true);
      setCompletedMap((prev) => {
        const prevBest = prev[levelIdx];
        const updated = {
          ...prev,
          [levelIdx]: !prevBest || seconds < prevBest ? seconds : prevBest,
        };
        try {
          localStorage.setItem(PROGRESS_KEY, JSON.stringify(updated));
        } catch {
          // ignore
        }
        return updated;
      });
    }
  };

  const handleIslandClick = (id) => {
    if (won) return;
    if (selectedIsland === null) {
      setSelectedIsland(id);
      return;
    }
    if (selectedIsland === id) {
      setSelectedIsland(null);
      return;
    }
    const ek = edgeKey(selectedIsland, id);
    const valid = puzzle.validPairs.some((p) => p.key === ek);
    if (valid) {
      toggleBridgeBetween(selectedIsland, id);
      setSelectedIsland(null);
    } else {
      setSelectedIsland(id);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || won) return;
    const prev = history[history.length - 1];
    setBridges(prev);
    setHistory((h) => h.slice(0, -1));
  };

  const handleHint = () => {
    if (won) return;
    for (const pair of puzzle.validPairs) {
      const targetCnt = puzzle.solution[pair.key] || 0;
      const curCnt = bridges[pair.key] || 0;
      if (curCnt !== targetCnt) {
        setHistory((prev) => [...prev.slice(-80), { ...bridges }]);
        const nextBridges = { ...bridges };
        if (targetCnt === 0) delete nextBridges[pair.key];
        else nextBridges[pair.key] = targetCnt;
        setBridges(nextBridges);
        if (checkSolved(nextBridges)) {
          setWon(true);
        }
        return;
      }
    }
  };

  const titleChars = 'Hashiwokakero'.split('').map((ch, i) => ({
    char: ch,
    highlight: i >= 5,
  }));

  const cellStep = 100 / puzzle.size;
  const islandPct = (v) => (v + 0.5) * cellStep;

  return (
    <div className="flex flex-col min-h-full pb-6 px-3.5 pt-3 text-slate-100">
      <style>{`
        @keyframes duchvLetterDrop {
          0% { opacity: 0; transform: translateY(-14px) rotateX(-80deg) scale(0.9); }
          65% { opacity: 1; transform: translateY(2px) rotateX(10deg) scale(1.03); }
          100% { opacity: 1; transform: translateY(0) rotateX(0deg) scale(1); }
        }
        .hashi-letter-drop {
          display: inline-block;
          animation: duchvLetterDrop 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @keyframes bridgeBuild {
          0% { opacity: 0.2; transform: scale(0.85); }
          100% { opacity: 1; transform: scale(1); }
        }
        .hashi-bridge-in { animation: bridgeBuild 0.18s ease-out; }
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
              style={{ animationDelay: `${idx * 24}ms` }}
              className={`hashi-letter-drop ${
                item.highlight ? 'text-cyan-400' : 'text-white'
              }`}
            >
              {item.char}
            </span>
          ))}
        </h1>

        <div className="flex items-center gap-1.5 text-xs font-bold">
          <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/40 text-cyan-200">
            {preset.name} • {preset.diff}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-mono">
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
          </span>
        </div>
      </header>

      {/* Responsive Desktop 2-col / Mobile 1-col */}
      <div className="pt-3 md:grid md:grid-cols-[minmax(0,560px)_240px] md:items-start md:justify-center md:gap-6">
        {/* Ocean 3D Board */}
        <div className="relative aspect-square w-full max-w-[560px] mx-auto rounded-3xl bg-gradient-to-br from-[#072642] via-[#093257] to-[#061c33] border-2 border-cyan-500/40 shadow-[0_18px_40px_rgba(0,0,0,0.65),inset_0_0_40px_rgba(34,211,238,0.12)] overflow-hidden select-none">
          {/* Subtle Ocean Grid */}
          <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none opacity-20">
            {Array.from({ length: puzzle.size }).map((_, i) => (
              <g key={i}>
                <line x1="0" y1={(i + 0.5) * cellStep} x2="100" y2={(i + 0.5) * cellStep} stroke="#38bdf8" strokeWidth="0.18" strokeDasharray="0.8 1.2" />
                <line x1={(i + 0.5) * cellStep} y1="0" x2={(i + 0.5) * cellStep} y2="100" stroke="#38bdf8" strokeWidth="0.18" strokeDasharray="0.8 1.2" />
              </g>
            ))}
          </svg>

          {/* Bridges SVG + Clickable Corridors */}
          <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full z-10">
            <defs>
              <linearGradient id="woodBridgeH" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="50%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>
              <linearGradient id="woodBridgeV" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="50%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>
            </defs>

            {puzzle.validPairs.map((pair) => {
              const a = puzzle.islands[pair.a];
              const b = puzzle.islands[pair.b];
              const x1 = islandPct(a.c);
              const y1 = islandPct(a.r);
              const x2 = islandPct(b.c);
              const y2 = islandPct(b.r);
              const cnt = bridges[pair.key] || 0;
              const isHoriz = a.r === b.r;
              const offset = cellStep * 0.14;

              return (
                <g key={pair.key} className="cursor-pointer" onClick={() => toggleBridgeBetween(a.id, b.id)}>
                  {/* Invisible thick hit target */}
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="transparent"
                    strokeWidth={cellStep * 0.55}
                  />

                  {cnt === 1 && (
                    <g className="hashi-bridge-in">
                      <line
                        x1={x1}
                        y1={y1 + 0.6}
                        x2={x2}
                        y2={y2 + 0.6}
                        stroke="rgba(0,0,0,0.45)"
                        strokeWidth={cellStep * 0.22}
                        strokeLinecap="round"
                      />
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={isHoriz ? 'url(#woodBridgeH)' : 'url(#woodBridgeV)'}
                        strokeWidth={cellStep * 0.18}
                      />
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#78350f"
                        strokeWidth={cellStep * 0.18}
                        strokeDasharray="0.5 0.9"
                        opacity="0.45"
                      />
                    </g>
                  )}

                  {cnt === 2 && (
                    <g className="hashi-bridge-in">
                      {[-offset, offset].map((d, idx) => (
                        <g key={idx}>
                          <line
                            x1={isHoriz ? x1 : x1 + d}
                            y1={(isHoriz ? y1 + d : y1) + 0.5}
                            x2={isHoriz ? x2 : x2 + d}
                            y2={(isHoriz ? y2 + d : y2) + 0.5}
                            stroke="rgba(0,0,0,0.45)"
                            strokeWidth={cellStep * 0.15}
                          />
                          <line
                            x1={isHoriz ? x1 : x1 + d}
                            y1={isHoriz ? y1 + d : y1}
                            x2={isHoriz ? x2 : x2 + d}
                            y2={isHoriz ? y2 + d : y2}
                            stroke={isHoriz ? 'url(#woodBridgeH)' : 'url(#woodBridgeV)'}
                            strokeWidth={cellStep * 0.12}
                          />
                        </g>
                      ))}
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {/* 3D Islands */}
          {puzzle.islands.map((isl) => {
            const deg = islandDegrees[isl.id];
            const isComplete = deg === isl.req;
            const isOver = deg > isl.req;
            const isSel = selectedIsland === isl.id;
            const sizePct = cellStep * 0.78;

            return (
              <button
                key={isl.id}
                onClick={() => handleIslandClick(isl.id)}
                style={{
                  left: `${islandPct(isl.c)}%`,
                  top: `${islandPct(isl.r)}%`,
                  width: `${sizePct}%`,
                  height: `${sizePct}%`,
                  transform: `translate(-50%, -50%) scale(${isSel ? 1.14 : 1})`,
                  background: isOver
                    ? 'radial-gradient(circle at 35% 30%, #fda4af 0%, #e11d48 70%, #881337 100%)'
                    : isComplete
                    ? 'radial-gradient(circle at 35% 30%, #a7f3d0 0%, #10b981 68%, #065f46 100%)'
                    : 'radial-gradient(circle at 35% 30%, #ffffff 0%, #e2e8f0 65%, #94a3b8 100%)',
                  boxShadow: isSel
                    ? '0 0 0 3px #38bdf8, 0 8px 18px rgba(0,0,0,0.65)'
                    : isComplete
                    ? '0 4px 0 #064e3b, 0 0 14px rgba(52,211,153,0.6)'
                    : '0 4px 0 #475569, 0 6px 12px rgba(0,0,0,0.55)',
                }}
                className={`absolute z-20 rounded-full flex items-center justify-center font-black transition-transform duration-150 cursor-pointer border border-white/60 ${
                  puzzle.size >= 11 ? 'text-xs sm:text-sm' : 'text-sm sm:text-lg'
                } ${isComplete || isOver ? 'text-white' : 'text-slate-900'}`}
              >
                {isl.req}
              </button>
            );
          })}
        </div>

        {/* Controls Panel */}
        <div className="pt-3 md:pt-0 space-y-2.5">
          <button
            onClick={() => setShowLevelPicker(true)}
            className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <List className="w-3.5 h-3.5 text-cyan-300" />
            <span>
              Chọn màn ({Object.keys(completedMap).length}/{HASHI_PRESETS.length})
            </span>
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={handleUndo}
              disabled={history.length === 0 || won}
              className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Lùi</span>
            </button>
            <button
              onClick={handleHint}
              disabled={won}
              className="py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-xs font-bold text-emerald-300 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>Gợi ý</span>
            </button>
            <button
              onClick={() => loadLevel(levelIdx)}
              className="py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Làm lại</span>
            </button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="pt-6 pb-1 text-center">
        <p className="text-[11px] font-medium text-slate-500 tracking-wide">
          Designed &amp; Developed by <span className="text-slate-300 font-semibold">Duchv</span>
        </p>
      </footer>

      {won && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[330px] rounded-3xl bg-[#1E293B] border border-cyan-400/50 p-6 text-center space-y-4 shadow-2xl">
            <Trophy className="w-12 h-12 text-amber-400 mx-auto" />
            <h3 className="text-xl font-black text-cyan-300">Hoàn thành {preset.name}!</h3>
            <div className="flex gap-2">
              <button
                onClick={() => loadLevel(levelIdx)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs cursor-pointer"
              >
                Chơi lại
              </button>
              {levelIdx + 1 < HASHI_PRESETS.length && (
                <button
                  onClick={() => loadLevel(levelIdx + 1)}
                  className="flex-1 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                >
                  Màn tiếp
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showLevelPicker && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[440px] rounded-3xl bg-[#1E293B] border border-slate-700 p-5 space-y-4 shadow-2xl max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-white">Chọn màn Hashiwokakero</h3>
              <button
                onClick={() => setShowLevelPicker(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 overflow-y-auto pr-1">
              {HASHI_PRESETS.map((lv, idx) => {
                const best = completedMap[idx];
                return (
                  <button
                    key={idx}
                    onClick={() => loadLevel(idx)}
                    className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                      idx === levelIdx
                        ? 'bg-cyan-400/20 border-cyan-400 text-white'
                        : best
                        ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-200'
                        : 'bg-slate-900/80 border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold">{lv.name}</span>
                      {best && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{lv.diff}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
