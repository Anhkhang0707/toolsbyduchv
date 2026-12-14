import React, { useEffect, useState } from 'react';
import { AlertTriangle, Moon, ClipboardList, Settings, X, RotateCcw } from 'lucide-react';
import { DEFAULT_WEREWOLF_ROLES, getRoleById } from '../../data/werewolfRoles';
import WerewolfSetupView from './WerewolfSetupView';
import WerewolfBoardView from './WerewolfBoardView';
import WerewolfNightView from './WerewolfNightView';

const STORAGE_KEY = 'appsbyduchv_werewolf_v1';

const createInitialState = () => ({
  tab: 'setup', // 'night' | 'board' | 'setup'
  round: 1,
  phase: 'night', // 'night' | 'morning' | 'day'
  roles: DEFAULT_WEREWOLF_ROLES,
  players: [
    { id: 'w1', name: 'Minh Anh', roleId: 'seer', secondaryRole: '', alive: true, tags: [], note: '' },
    { id: 'w2', name: 'Tuấn', roleId: 'werewolf', secondaryRole: '', alive: true, tags: [], note: '' },
    { id: 'w3', name: 'Hùng', roleId: 'guard', secondaryRole: '', alive: true, tags: [], note: '' },
    { id: 'w4', name: 'Linh', roleId: 'witch', secondaryRole: '', alive: true, tags: [], note: '' },
    { id: 'w5', name: 'Nam', roleId: 'half_wolf', secondaryRole: '', alive: true, tags: [], note: '' },
    { id: 'w6', name: 'Vy', roleId: 'villager', secondaryRole: '', alive: true, tags: [], note: '' },
  ],
  gameRulesState: {
    lastProtectedId: '',
    witchHealUsed: false,
    witchPoisonUsed: false,
    elderDeadByLynch: false,
  },
  morningReport: null,
  historyLogs: [],
});

export default function WerewolfApp({ contacts = [] }) {
  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : createInitialState();
    } catch {
      return createInitialState();
    }
  });

  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  const pushAlert = (message, actionLabel = null, onAction = null) => {
    const id = `alert-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setAlerts((prev) => [{ id, message, actionLabel, onAction }, ...prev].slice(0, 4));
  };

  const dismissAlert = (id) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  const phaseLabel =
    state.phase === 'night'
      ? `Đêm ${state.round}`
      : state.phase === 'morning'
      ? `Sáng ${state.round}`
      : `Ngày ${state.round}`;

  const addHistory = (prevState, message) => [
    { phase: phaseLabel, message },
    ...(prevState.historyLogs || []),
  ];

  // Check Lover & Hunter side effects when a player dies
  const checkDeathConsequences = (deadPlayer, allPlayers, cause) => {
    const role = getRoleById(state.roles, deadPlayer.roleId);
    // 1. Lover check
    if ((deadPlayer.tags || []).includes('lover')) {
      const otherLover = allPlayers.find(
        (p) => p.id !== deadPlayer.id && p.alive && (p.tags || []).includes('lover')
      );
      if (otherLover) {
        pushAlert(
          `💔 ${deadPlayer.name} là Tình nhân của ${otherLover.name} vừa chết — ${otherLover.name} phải chết theo!`,
          `Cho ${otherLover.name} chết theo`,
          () => {
            setState((prev) => ({
              ...prev,
              players: prev.players.map((p) =>
                p.id === otherLover.id ? { ...p, alive: false } : p
              ),
              historyLogs: addHistory(
                prev,
                `💔 ${otherLover.name} chết theo tình nhân ${deadPlayer.name}.`
              ),
            }));
          }
        );
      }
    }

    // 2. Hunter check
    if (role.id === 'hunter' && !(deadPlayer.tags || []).includes('silenced')) {
      pushAlert(`🏹 Thợ Săn ${deadPlayer.name} vừa chết! Cho phép bắn kéo theo 1 người.`);
    }

    // 3. Elder lynch check
    if (role.id === 'elder' && cause === 'lynch') {
      pushAlert(
        `⚠️ Già Làng ${deadPlayer.name} bị treo cổ! Toàn bộ phe Dân mất chức năng đặc biệt.`
      );
    }
  };

  // --- Setup Handlers ---
  const handleAddPlayer = (name) => {
    if (state.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) return;
    setState((prev) => ({
      ...prev,
      players: [
        ...prev.players,
        {
          id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name,
          roleId: 'villager',
          secondaryRole: '',
          alive: true,
          tags: [],
          note: '',
        },
      ],
    }));
  };

  const handleRemovePlayer = (id) => {
    setState((prev) => ({
      ...prev,
      players: prev.players.filter((p) => p.id !== id),
    }));
  };

  const handleUpdatePlayer = (id, patch) => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const handleCreateRole = (newRole) => {
    setState((prev) => ({
      ...prev,
      roles: [...prev.roles, newRole],
    }));
  };

  const handleRandomAssign = () => {
    const count = state.players.length;
    if (count < 3) return;
    const pool = ['werewolf', 'seer', 'guard'];
    if (count >= 5) pool.push('witch');
    if (count >= 6) pool.push('hunter');
    if (count >= 7) pool.push('werewolf');
    if (count >= 8) pool.push('cupid');
    while (pool.length < count) pool.push('villager');

    // Shuffle Fisher-Yates
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    setState((prev) => ({
      ...prev,
      players: prev.players.map((p, i) => ({
        ...p,
        roleId: pool[i],
        alive: true,
        tags: [],
      })),
    }));
    pushAlert('🎲 Đã chia ngẫu nhiên vai trò cho tất cả người chơi!');
  };

  const handleStartGame = () => {
    setAlerts([]);
    setState((prev) => ({
      ...prev,
      tab: 'night',
      round: 1,
      phase: 'night',
      players: prev.players.map((p) => ({
        ...p,
        alive: true,
        tags: [],
      })),
      gameRulesState: {
        lastProtectedId: '',
        witchHealUsed: false,
        witchPoisonUsed: false,
        elderDeadByLynch: false,
      },
      morningReport: null,
      historyLogs: [{ phase: 'Bắt đầu', message: `Bắt đầu ván mới với ${prev.players.length} người chơi.` }],
    }));
  };

  // --- Board Handlers ---
  const handleChangePlayerRole = (playerId, newRoleId) => {
    const player = state.players.find((p) => p.id === playerId);
    if (!player || player.roleId === newRoleId) return;
    const oldRole = getRoleById(state.roles, player.roleId);
    const newRole = getRoleById(state.roles, newRoleId);

    const msg = `⚠️ ${player.name} đã đổi từ ${oldRole.name} sang ${newRole.name} — nhớ gọi dậy cùng phe mới ở đêm tiếp theo!`;
    pushAlert(msg);

    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) => (p.id === playerId ? { ...p, roleId: newRoleId } : p)),
      historyLogs: addHistory(prev, `${player.name}: ${oldRole.name} ➔ ${newRole.name}`),
    }));
  };

  const handleToggleAlive = (playerId) => {
    const target = state.players.find((p) => p.id === playerId);
    if (!target) return;
    const nextAlive = !target.alive;

    const updatedPlayers = state.players.map((p) =>
      p.id === playerId ? { ...p, alive: nextAlive } : p
    );

    setState((prev) => ({
      ...prev,
      players: updatedPlayers,
      historyLogs: addHistory(
        prev,
        `${target.name} chuyển trạng thái thành ${nextAlive ? 'Còn sống' : 'Đã chết'}.`
      ),
    }));

    if (!nextAlive) {
      checkDeathConsequences(target, updatedPlayers, 'manual');
    }
  };

  const handleToggleTag = (playerId, tagId) => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) => {
        if (p.id !== playerId) return p;
        const tags = p.tags || [];
        const nextTags = tags.includes(tagId)
          ? tags.filter((t) => t !== tagId)
          : [...tags, tagId];
        return { ...p, tags: nextTags };
      }),
    }));
  };

  // --- Night & Day Flow Handlers ---
  const handleSetCupidLovers = (id1, id2) => {
    const p1 = state.players.find((p) => p.id === id1);
    const p2 = state.players.find((p) => p.id === id2);
    if (!p1 || !p2) return;

    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) => {
        if (p.id === id1 || p.id === id2) {
          const tags = new Set(p.tags || []);
          tags.add('lover');
          return { ...p, tags: [...tags] };
        }
        return p;
      }),
      historyLogs: addHistory(prev, `💘 Cupid ghép cặp Tình nhân: ${p1.name} & ${p2.name}.`),
    }));
  };

  const handleFinishNight = ({
    guardTargetId,
    wolfTargetId,
    curseTarget,
    witchHeal,
    witchPoisonTargetId,
  }) => {
    const deaths = [];
    const modNotes = [];
    let updatedPlayers = state.players.map((p) => ({
      ...p,
      tags: (p.tags || []).filter((t) => t !== 'protected'),
    }));

    // Đánh dấu người được bảo vệ
    if (guardTargetId) {
      const guarded = updatedPlayers.find((p) => p.id === guardTargetId);
      if (guarded) {
        modNotes.push(`🛡️ Bảo Vệ đã che chở cho ${guarded.name}.`);
        updatedPlayers = updatedPlayers.map((p) =>
          p.id === guardTargetId ? { ...p, tags: [...(p.tags || []), 'protected'] } : p
        );
      }
    }

    // Xử lý Sói cắn
    if (wolfTargetId) {
      const victim = updatedPlayers.find((p) => p.id === wolfTargetId);
      const victimRole = victim ? getRoleById(state.roles, victim.roleId) : null;

      if (victim) {
        if (curseTarget) {
          // Sói nguyền hóa sói
          updatedPlayers = updatedPlayers.map((p) =>
            p.id === wolfTargetId ? { ...p, roleId: 'werewolf' } : p
          );
          const msg = `⚠️ ${victim.name} đã bị Sói Nguyền hóa từ ${victimRole.name} sang Ma Sói — nhớ gọi dậy cùng phe Sói ở đêm tiếp theo!`;
          pushAlert(msg);
          modNotes.push(`🩸 ${victim.name} đã bị hóa thành Ma Sói.`);
        } else if (victimRole.id === 'half_wolf' && guardTargetId !== wolfTargetId && !witchHeal) {
          // Bán Sói bị cắn -> hóa Ma Sói thay vì chết
          updatedPlayers = updatedPlayers.map((p) =>
            p.id === wolfTargetId ? { ...p, roleId: 'werewolf' } : p
          );
          const msg = `⚠️ ${victim.name} (Bán Sói) bị Sói cắn và đã hóa thành Ma Sói — nhớ gọi dậy cùng phe Sói ở đêm tiếp theo!`;
          pushAlert(msg);
          modNotes.push(`🌗 ${victim.name} (Bán Sói) đã hóa Ma Sói, không chết.`);
        } else if (guardTargetId === wolfTargetId) {
          modNotes.push(`🛡️ ${victim.name} bị Sói cắn nhưng được Bảo Vệ cứu sống!`);
        } else if (witchHeal) {
          modNotes.push(`💊 ${victim.name} bị Sói cắn nhưng được Phù Thủy cứu sống!`);
        } else {
          deaths.push({ id: victim.id, name: victim.name });
          updatedPlayers = updatedPlayers.map((p) =>
            p.id === victim.id ? { ...p, alive: false } : p
          );
        }
      }
    }

    // Xử lý Bình Độc Phù Thủy
    if (witchPoisonTargetId) {
      const poisoned = updatedPlayers.find((p) => p.id === witchPoisonTargetId);
      if (poisoned) {
        if (!deaths.some((d) => d.id === poisoned.id)) {
          deaths.push({ id: poisoned.id, name: poisoned.name });
        }
        updatedPlayers = updatedPlayers.map((p) =>
          p.id === poisoned.id ? { ...p, alive: false } : p
        );
        modNotes.push(`☠️ Phù Thủy đã đầu độc ${poisoned.name}.`);
      }
    }

    // Check side effects cho người chết đêm qua
    deaths.forEach((d) => {
      const deadObj = updatedPlayers.find((p) => p.id === d.id);
      if (deadObj) checkDeathConsequences(deadObj, updatedPlayers, 'night');
    });

    const deathSummary =
      deaths.length > 0
        ? `Sáng ngày ${state.round}: ${deaths.map((d) => d.name).join(', ')} đã chết.`
        : `Sáng ngày ${state.round}: Đêm bình yên, không ai chết.`;

    setState((prev) => ({
      ...prev,
      phase: 'morning',
      players: updatedPlayers,
      gameRulesState: {
        ...prev.gameRulesState,
        lastProtectedId: guardTargetId || '',
        witchHealUsed: prev.gameRulesState.witchHealUsed || witchHeal,
        witchPoisonUsed: prev.gameRulesState.witchPoisonUsed || !!witchPoisonTargetId,
      },
      morningReport: { deaths, modNotes },
      historyLogs: addHistory(prev, deathSummary),
    }));
  };

  const handleFinishDayLynch = (lynchTargetId) => {
    let updatedPlayers = state.players;
    let elderLynched = state.gameRulesState.elderDeadByLynch;
    let logMsg = `Ngày ${state.round}: Không treo cổ ai.`;

    if (lynchTargetId) {
      const target = updatedPlayers.find((p) => p.id === lynchTargetId);
      if (target) {
        const role = getRoleById(state.roles, target.roleId);
        updatedPlayers = updatedPlayers.map((p) =>
          p.id === lynchTargetId ? { ...p, alive: false } : p
        );
        if (role.id === 'elder') {
          elderLynched = true;
        }
        checkDeathConsequences(target, updatedPlayers, 'lynch');
        logMsg = `Ngày ${state.round}: ${target.name} (${role.name}) bị treo cổ.`;
      }
    }

    setState((prev) => ({
      ...prev,
      phase: 'day',
      players: updatedPlayers,
      gameRulesState: {
        ...prev.gameRulesState,
        elderDeadByLynch: elderLynched,
      },
      historyLogs: addHistory(prev, logMsg),
    }));
  };

  const handleDisableVillagePowers = () => {
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p) => {
        const role = getRoleById(prev.roles, p.roleId);
        if (role.faction === 'village' && p.alive) {
          const tags = new Set(p.tags || []);
          tags.add('silenced');
          return { ...p, tags: [...tags] };
        }
        return p;
      }),
      gameRulesState: {
        ...prev.gameRulesState,
        elderDeadByLynch: false,
      },
      historyLogs: addHistory(prev, '🚫 Đã gắn nhãn "Mất chức năng" cho toàn bộ phe Dân.'),
    }));
  };

  const handleStartNextNight = () => {
    setState((prev) => ({
      ...prev,
      round: prev.round + 1,
      phase: 'night',
      morningReport: null,
    }));
  };

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <header className="px-4 pt-4 pb-3 border-b border-slate-800/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-violet-500/20 border border-violet-400/40 flex items-center justify-center text-lg">
            🐺
          </div>
          <div>
            <h1 className="font-extrabold text-base text-white leading-tight">Quản Trò Ma Sói</h1>
            <p className="text-[11px] text-slate-400">
              {phaseLabel} • {state.players.filter((p) => p.alive).length}/{state.players.length} sống
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            setAlerts([]);
            setState((prev) => ({ ...createInitialState(), roles: prev.roles }));
          }}
          title="Tạo lại bàn mới"
          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </header>

      {/* Smart Alerts Stack */}
      {alerts.length > 0 && (
        <div className="px-4 pt-3 space-y-2">
          {alerts.map((al) => (
            <div
              key={al.id}
              className="rounded-2xl bg-amber-500/15 border border-amber-400/50 p-3 text-xs text-amber-100 space-y-2 shadow-lg"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed font-semibold">{al.message}</span>
                </div>
                <button
                  onClick={() => dismissAlert(al.id)}
                  className="text-amber-300 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {al.actionLabel && al.onAction && (
                <button
                  onClick={() => {
                    al.onAction();
                    dismissAlert(al.id);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-extrabold text-[11px] cursor-pointer"
                >
                  {al.actionLabel}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 3-Tab Navigation */}
      <div className="px-4 pt-3">
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-900/90 border border-slate-800">
          {[
            { id: 'night', label: 'Đêm/Ngày', icon: Moon },
            { id: 'board', label: 'Quản Trò', icon: ClipboardList },
            { id: 'setup', label: 'Thiết lập', icon: Settings },
          ].map((t) => {
            const Icon = t.icon;
            const active = state.tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setState((prev) => ({ ...prev, tab: t.id }))}
                className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-violet-500 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Content */}
      <div className="flex-1">
        {state.tab === 'setup' && (
          <WerewolfSetupView
            players={state.players}
            roles={state.roles}
            contacts={contacts}
            onAddPlayer={handleAddPlayer}
            onRemovePlayer={handleRemovePlayer}
            onUpdatePlayer={handleUpdatePlayer}
            onCreateRole={handleCreateRole}
            onRandomAssign={handleRandomAssign}
            onStartGame={handleStartGame}
          />
        )}

        {state.tab === 'board' && (
          <WerewolfBoardView
            players={state.players}
            roles={state.roles}
            historyLogs={state.historyLogs}
            onChangePlayerRole={handleChangePlayerRole}
            onToggleAlive={handleToggleAlive}
            onToggleTag={handleToggleTag}
            onUpdatePlayerNote={(id, note) => handleUpdatePlayer(id, { note })}
          />
        )}

        {state.tab === 'night' && (
          <WerewolfNightView
            round={state.round}
            phase={state.phase}
            players={state.players}
            roles={state.roles}
            gameRulesState={state.gameRulesState}
            morningReport={state.morningReport}
            onFinishNight={handleFinishNight}
            onFinishDayLynch={handleFinishDayLynch}
            onStartNextNight={handleStartNextNight}
            onSetCupidLovers={handleSetCupidLovers}
            onDisableVillagePowers={handleDisableVillagePowers}
          />
        )}
      </div>

      {/* Footer */}
      <footer className="px-4 py-4 border-t border-slate-800/70 text-center">
        <p className="text-[11px] font-medium text-slate-500 tracking-wide">
          Designed &amp; Developed by <span className="text-slate-300 font-semibold">Duchv</span>
        </p>
      </footer>
    </div>
  );
}
