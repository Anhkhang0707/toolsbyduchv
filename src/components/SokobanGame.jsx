import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  RotateCcw,
  Undo2,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Trophy,
  List,
  Check,
  X,
} from 'lucide-react';

const PROGRESS_KEY = 'duchv_sokoban_progress_v1';

// Legend: '#' wall, ' ' floor, '.' target, '$' box, '*' box on target, '@' player, '+' player on target
const SOKOBAN_LEVELS = [
  // 1-4: Dễ
  {
    name: 'Màn 1',
    diff: 'Dễ',
    map: [
      '#######',
      '#     #',
      '# .$. #',
      '#  @  #',
      '#  $  #',
      '#     #',
      '#######',
    ],
  },
  {
    name: 'Màn 2',
    diff: 'Dễ',
    map: [
      '#######',
      '# .   #',
      '# #$# #',
      '# @$. #',
      '#     #',
      '#######',
    ],
  },
  {
    name: 'Màn 3',
    diff: 'Dễ',
    map: [
      '########',
      '#   .  #',
      '# .$$@ #',
      '#  #   #',
      '#   .  #',
      '#  $   #',
      '########',
    ],
  },
  {
    name: 'Màn 4',
    diff: 'Dễ',
    map: [
      '########',
      '#  ##  #',
      '# .$$. #',
      '#  @#  #',
      '#  $   #',
      '#  .   #',
      '########',
    ],
  },
  // 5-9: Trung bình
  {
    name: 'Màn 5',
    diff: 'Trung bình',
    map: [
      '#########',
      '#   #   #',
      '# .$$$. #',
      '#  #@#  #',
      '#   .   #',
      '#########',
    ],
  },
  {
    name: 'Màn 6',
    diff: 'Trung bình',
    map: [
      '########',
      '#   .  #',
      '# .#$  #',
      '#  $@# #',
      '# .#$  #',
      '#      #',
      '########',
    ],
  },
  {
    name: 'Màn 7',
    diff: 'Trung bình',
    map: [
      '#########',
      '#..   ..#',
      '# $$ $$ #',
      '#   @   #',
      '#  ###  #',
      '#########',
    ],
  },
  {
    name: 'Màn 8',
    diff: 'Trung bình',
    map: [
      '#########',
      '# .   . #',
      '# #$ $# #',
      '#  .@.  #',
      '# #$ $# #',
      '#       #',
      '#########',
    ],
  },
  {
    name: 'Màn 9',
    diff: 'Trung bình',
    map: [
      '#########',
      '#  ...  #',
      '#  ###  #',
      '# $$@$  #',
      '#       #',
      '#########',
    ],
  },
  // 10-13: Khó
  {
    name: 'Màn 10',
    diff: 'Khó',
    map: [
      '##########',
      '#   ##   #',
      '# .$$$ . #',
      '# # @# # #',
      '# . $  . #',
      '#   ##   #',
      '##########',
    ],
  },
  {
    name: 'Màn 11',
    diff: 'Khó',
    map: [
      '#########',
      '#.. # ..#',
      '# $   $ #',
      '# #$@$# #',
      '#       #',
      '#   #   #',
      '#########',
    ],
  },
  {
    name: 'Màn 12',
    diff: 'Khó',
    map: [
      '##########',
      '#  ....  #',
      '# ##$$## #',
      '#  $  $  #',
      '#   @@   #'.replace('@@', '@ '),
      '##########',
    ],
  },
  {
    name: 'Màn 13',
    diff: 'Khó',
    map: [
      '##########',
      '# .    . #',
      '# #$$$$# #',
      '# . @  . #',
      '#   ##   #',
      '##########',
    ],
  },
  // 14-15: Siêu khó
  {
    name: 'Màn 14',
    diff: 'Siêu khó',
    map: [
      '###########',
      '#  ..#..  #',
      '#  $ # $  #',
      '# $$ @ $$ #',
      '#   ..    #',
      '#   ###   #',
      '###########',
    ],
  },
  {
    name: 'Màn 15',
    diff: 'Siêu khó',
    map: [
      '###########',
      '#...   ...#',
      '# ##$ $## #',
      '#  $ @ $  #',
      '#  $ # $  #',
      '#         #',
      '###########',
    ],
  },
];

function parseLevel(levelDef) {
  const rows = levelDef.map.length;
  const cols = Math.max(...levelDef.map.map((r) => r.length));
  const walls = new Set();
  const targets = new Set();
  const boxes = new Set();
  let player = [1, 1];

  for (let r = 0; r < rows; r++) {
    const line = levelDef.map[r].padEnd(cols, ' ');
    for (let c = 0; c < cols; c++) {
      const ch = line[c];
      const key = `${r},${c}`;
      if (ch === '#') walls.add(key);
      else if (ch === '.') targets.add(key);
      else if (ch === '$') boxes.add(key);
      else if (ch === '*') {
        targets.add(key);
        boxes.add(key);
      } else if (ch === '@') {
        player = [r, c];
      } else if (ch === '+') {
        targets.add(key);
        player = [r, c];
      }
    }
  }
  return { rows, cols, walls, targets, boxes, player };
}

export default function SokobanGame() {
  const [levelIdx, setLevelIdx] = useState(0);
  const [state, setState] = useState(() => parseLevel(SOKOBAN_LEVELS[0]));
  const [facing, setFacing] = useState('down');
  const [history, setHistory] = useState([]);
  const [moves, setMoves] = useState(0);
  const [won, setWon] = useState(false);
  const [showLevelPicker, setShowLevelPicker] = useState(false);
  const [completedMap, setCompletedMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {};
    } catch {
      return {};
    }
  });
  const [flipKey, setFlipKey] = useState(0);
  const touchStartRef = useRef(null);

  useEffect(() => {
    const t = setInterval(() => setFlipKey((k) => k + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const loadLevel = useCallback((idx) => {
    const safeIdx = Math.max(0, Math.min(SOKOBAN_LEVELS.length - 1, idx));
    setLevelIdx(safeIdx);
    setState(parseLevel(SOKOBAN_LEVELS[safeIdx]));
    setFacing('down');
    setHistory([]);
    setMoves(0);
    setWon(false);
    setShowLevelPicker(false);
  }, []);

  const movePlayer = useCallback(
    (dr, dc, dirName) => {
      if (won) return;
      if (dirName) setFacing(dirName);

      const [pr, pc] = state.player;
      const nr = pr + dr;
      const nc = pc + dc;
      const nKey = `${nr},${nc}`;

      if (state.walls.has(nKey)) return;

      const nextBoxes = new Set(state.boxes);
      if (nextBoxes.has(nKey)) {
        const br = nr + dr;
        const bc = nc + dc;
        const bKey = `${br},${bc}`;
        if (state.walls.has(bKey) || nextBoxes.has(bKey)) return;
        nextBoxes.delete(nKey);
        nextBoxes.add(bKey);
      }

      setHistory((prev) => [
        ...prev.slice(-100),
        { player: [...state.player], boxes: Array.from(state.boxes), facing },
      ]);
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      setState((prev) => ({
        ...prev,
        player: [nr, nc],
        boxes: nextBoxes,
      }));

      // Check win: every target has a box
      let allMatched = true;
      for (const tKey of state.targets) {
        if (!nextBoxes.has(tKey)) {
          allMatched = false;
          break;
        }
      }
      if (allMatched) {
        setWon(true);
        setCompletedMap((prev) => {
          const prevBest = prev[levelIdx];
          const updated = {
            ...prev,
            [levelIdx]: !prevBest || nextMoves < prevBest ? nextMoves : prevBest,
          };
          try {
            localStorage.setItem(PROGRESS_KEY, JSON.stringify(updated));
          } catch {
            // ignore
          }
          return updated;
        });
      }
    },
    [state, won, facing, moves, levelIdx]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      const map = {
        ArrowUp: [-1, 0, 'up'],
        ArrowDown: [1, 0, 'down'],
        ArrowLeft: [0, -1, 'left'],
        ArrowRight: [0, 1, 'right'],
        w: [-1, 0, 'up'],
        s: [1, 0, 'down'],
        a: [0, -1, 'left'],
        d: [0, 1, 'right'],
      };
      const act = map[e.key];
      if (act) {
        e.preventDefault();
        movePlayer(act[0], act[1], act[2]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [movePlayer]);

  const handleUndo = () => {
    if (history.length === 0 || won) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setState((prev) => ({
      ...prev,
      player: last.player,
      boxes: new Set(last.boxes),
    }));
    setFacing(last.facing);
    setMoves((m) => Math.max(0, m - 1));
  };

  const currentMeta = SOKOBAN_LEVELS[levelIdx];
  const diffBadgeColor =
    currentMeta.diff === 'Dễ'
      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
      : currentMeta.diff === 'Trung bình'
      ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
      : currentMeta.diff === 'Khó'
      ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
      : 'bg-rose-500/20 text-rose-300 border-rose-400/40';

  const titleChars = 'Đẩy Thùng'.split('').map((ch, i) => ({
    char: ch === ' ' ? '\u00A0' : ch,
    highlight: i >= 4,
  }));

  return (
    <div className="flex flex-col min-h-full pb-6 px-3.5 pt-3 text-slate-100">
      <style>{`
        @keyframes duchvLetterDrop {
          0% { opacity: 0; transform: translateY(-14px) rotateX(-80deg) scale(0.9); }
          65% { opacity: 1; transform: translateY(2px) rotateX(10deg) scale(1.03); }
          100% { opacity: 1; transform: translateY(0) rotateX(0deg) scale(1); }
        }
        .soko-letter-drop {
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
              style={{ animationDelay: `${idx * 30}ms` }}
              className={`soko-letter-drop ${
                item.highlight ? 'text-amber-400' : 'text-white'
              }`}
            >
              {item.char}
            </span>
          ))}
        </h1>

        <div className="flex items-center gap-1.5">
          <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${diffBadgeColor}`}>
            {currentMeta.name} • {currentMeta.diff}
          </span>
          <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200">
            {moves} bước
          </span>
        </div>
      </header>

      {/* Controls */}
      <div className="flex items-center justify-between gap-2 pt-3">
        <button
          onClick={() => setShowLevelPicker(true)}
          className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer transition hover:-translate-y-0.5"
        >
          <List className="w-3.5 h-3.5 text-amber-300" />
          <span>Chọn màn ({Object.keys(completedMap).length}/{SOKOBAN_LEVELS.length})</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handleUndo}
            disabled={history.length === 0 || won}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Lùi</span>
          </button>
          <button
            onClick={() => loadLevel(levelIdx)}
            className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Làm lại</span>
          </button>
        </div>
      </div>

      {/* Sokoban Map */}
      <div
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          if (!touchStartRef.current) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - touchStartRef.current.x;
          const dy = t.clientY - touchStartRef.current.y;
          touchStartRef.current = null;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          if (Math.abs(dx) > Math.abs(dy)) {
            movePlayer(0, dx > 0 ? 1 : -1, dx > 0 ? 'right' : 'left');
          } else {
            movePlayer(dy > 0 ? 1 : -1, 0, dy > 0 ? 'down' : 'up');
          }
        }}
        className="mt-3 rounded-2xl bg-[#0B1120] border-2 border-slate-700 p-2.5 shadow-2xl touch-none select-none flex items-center justify-center"
      >
        <div
          className="grid gap-[2px] w-full max-w-[400px]"
          style={{ gridTemplateColumns: `repeat(${state.cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: state.rows }).map((_, r) =>
            Array.from({ length: state.cols }).map((__, c) => {
              const key = `${r},${c}`;
              const isWall = state.walls.has(key);
              const isTarget = state.targets.has(key);
              const isBox = state.boxes.has(key);
              const isPlayer = state.player[0] === r && state.player[1] === c;
              const boxMatched = isBox && isTarget;

              const handleTapCell = () => {
                const dr = r - state.player[0];
                const dc = c - state.player[1];
                if (Math.abs(dr) + Math.abs(dc) === 1) {
                  const dir =
                    dr === -1 ? 'up' : dr === 1 ? 'down' : dc === -1 ? 'left' : 'right';
                  movePlayer(dr, dc, dir);
                }
              };

              return (
                <button
                  key={key}
                  onClick={handleTapCell}
                  className={`aspect-square rounded-[5px] relative flex items-center justify-center transition-all duration-150 ${
                    isWall
                      ? 'bg-gradient-to-br from-slate-600 to-slate-800 border-t border-l border-slate-500/80 border-b-2 border-r-2 border-b-slate-950 border-r-slate-950 shadow-inner'
                      : isTarget
                      ? 'bg-slate-900/90 border border-emerald-500/30'
                      : 'bg-[#172236]'
                  }`}
                >
                  {/* Target Dot */}
                  {isTarget && !isBox && (
                    <span className="w-3.5 h-3.5 rounded-full bg-emerald-400/25 border-2 border-emerald-400 animate-pulse shadow-[0_0_10px_rgba(52,211,153,0.7)]" />
                  )}

                  {/* Wooden Crate / Matched Crate */}
                  {isBox && (
                    <div
                      className={`w-[84%] h-[84%] rounded-[5px] flex items-center justify-center shadow-md border-2 transition-all ${
                        boxMatched
                          ? 'bg-gradient-to-br from-emerald-400 to-teal-600 border-emerald-200 shadow-[0_0_14px_rgba(52,211,153,0.7)]'
                          : 'bg-gradient-to-br from-amber-500 to-amber-700 border-amber-300'
                      }`}
                    >
                      <svg viewBox="0 0 24 24" className="w-[70%] h-[70%] opacity-65">
                        <rect
                          x="2"
                          y="2"
                          width="20"
                          height="20"
                          rx="2"
                          fill="none"
                          stroke="#1E293B"
                          strokeWidth="2"
                        />
                        <line x1="3" y1="3" x2="21" y2="21" stroke="#1E293B" strokeWidth="2" />
                        <line x1="21" y1="3" x2="3" y2="21" stroke="#1E293B" strokeWidth="2" />
                      </svg>
                    </div>
                  )}

                  {/* Player Worker Character */}
                  {isPlayer && (
                    <div className="absolute inset-0 flex items-center justify-center z-10">
                      <div className="w-[80%] h-[80%] rounded-full bg-gradient-to-br from-sky-400 to-blue-600 border-2 border-white shadow-[0_0_14px_rgba(56,189,248,0.8)] flex items-center justify-center">
                        <span className="text-[11px] font-black text-white leading-none">
                          {facing === 'up'
                            ? '▲'
                            : facing === 'down'
                            ? '▼'
                            : facing === 'left'
                            ? '◀'
                            : '▶'}
                        </span>
                      </div>
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* D-Pad */}
      <div className="pt-4 flex flex-col items-center gap-1.5">
        <button
          onClick={() => movePlayer(-1, 0, 'up')}
          className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center cursor-pointer active:scale-95"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
        <div className="flex gap-1.5">
          <button
            onClick={() => movePlayer(0, -1, 'left')}
            className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center cursor-pointer active:scale-95"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => movePlayer(1, 0, 'down')}
            className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center cursor-pointer active:scale-95"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            onClick={() => movePlayer(0, 1, 'right')}
            className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center cursor-pointer active:scale-95"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Footer */}
      <footer className="pt-6 pb-1 text-center">
        <p className="text-[11px] font-medium text-slate-500 tracking-wide">
          Designed &amp; Developed by <span className="text-slate-300 font-semibold">Duchv</span>
        </p>
      </footer>

      {/* Win Modal */}
      {won && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[330px] rounded-3xl bg-[#1E293B] border border-emerald-400/50 p-6 text-center space-y-4 shadow-2xl">
            <Trophy className="w-12 h-12 text-amber-400 mx-auto" />
            <div className="space-y-1">
              <h3 className="text-xl font-black text-emerald-300">Qua {currentMeta.name}!</h3>
              <p className="text-xs text-slate-300">
                Số bước: <strong className="text-white">{moves}</strong>
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => loadLevel(levelIdx)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs cursor-pointer"
              >
                Chơi lại
              </button>
              {levelIdx + 1 < SOKOBAN_LEVELS.length && (
                <button
                  onClick={() => loadLevel(levelIdx + 1)}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                >
                  Màn tiếp
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Level Picker Modal */}
      {showLevelPicker && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-[380px] rounded-3xl bg-[#1E293B] border border-slate-700 p-5 space-y-4 shadow-2xl max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-white">Chọn màn Sokoban</h3>
              <button
                onClick={() => setShowLevelPicker(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 overflow-y-auto pr-1">
              {SOKOBAN_LEVELS.map((lv, idx) => {
                const best = completedMap[idx];
                const isCurrent = idx === levelIdx;
                return (
                  <button
                    key={idx}
                    onClick={() => loadLevel(idx)}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      isCurrent
                        ? 'bg-amber-400/20 border-amber-400 text-white'
                        : best
                        ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-200'
                        : 'bg-slate-900/80 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold">{lv.name}</span>
                      {best && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{lv.diff}</div>
                    {best && (
                      <div className="text-[9px] text-emerald-300 font-semibold mt-0.5">
                        {best} bước
                      </div>
                    )}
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
