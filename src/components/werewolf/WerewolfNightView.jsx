import React, { useMemo, useState } from 'react';
import {
  Moon,
  Sun,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { getRoleById } from '../../data/werewolfRoles';

export default function WerewolfNightView({
  round,
  phase, // 'night' | 'morning' | 'day'
  players,
  roles,
  gameRulesState, // { lastProtectedId, witchHealUsed, witchPoisonUsed, elderDeadByLynch }
  morningReport,
  onFinishNight,
  onFinishDayLynch,
  onStartNextNight,
  onSetCupidLovers,
  onDisableVillagePowers,
}) {
  // Night actions state for current night
  const [guardTargetId, setGuardTargetId] = useState('');
  const [wolfTargetId, setWolfTargetId] = useState('');
  const [curseTarget, setCurseTarget] = useState(false); // Sói nguyền hóa sói nạn nhân
  const [seerTargetId, setSeerTargetId] = useState('');
  const [witchHeal, setWitchHeal] = useState(false);
  const [witchPoisonTargetId, setWitchPoisonTargetId] = useState('');
  const [cupidPair, setCupidPair] = useState([]);
  const [lynchTargetId, setLynchTargetId] = useState('');

  const alivePlayers = players.filter((p) => p.alive);

  // Xây dựng Checklist gọi dậy ban đêm tự động dựa trên vai trò còn sống & chưa mất chức năng
  const nightSteps = useMemo(() => {
    const steps = [];
    const aliveWithRoles = alivePlayers.map((p) => ({
      player: p,
      role: getRoleById(roles, p.roleId),
      isSilenced: (p.tags || []).includes('silenced'),
    }));

    // 1. Cupid (chỉ Đêm 1)
    const cupid = aliveWithRoles.find(
      (x) => x.role.id === 'cupid' && !x.isSilenced && round === 1
    );
    if (cupid) {
      steps.push({
        key: 'cupid',
        order: 10,
        title: `💘 Cupid (${cupid.player.name})`,
        prompt: cupid.role.wakePrompt,
        type: 'cupid',
      });
    }

    // 2. Kẻ Trộm (chỉ Đêm 1)
    const thief = aliveWithRoles.find(
      (x) => x.role.id === 'thief' && !x.isSilenced && round === 1
    );
    if (thief) {
      steps.push({
        key: 'thief',
        order: 15,
        title: `🎭 Kẻ Trộm (${thief.player.name})`,
        prompt: thief.role.wakePrompt,
        type: 'info',
      });
    }

    // 3. Bảo Vệ
    const guard = aliveWithRoles.find((x) => x.role.id === 'guard' && !x.isSilenced);
    if (guard) {
      steps.push({
        key: 'guard',
        order: 20,
        title: `🛡️ Bảo Vệ (${guard.player.name})`,
        prompt: guard.role.wakePrompt,
        type: 'guard',
      });
    }

    // 4. Phe Sói (gom tất cả thành viên phe Sói còn sống)
    const wolves = aliveWithRoles.filter((x) => x.role.faction === 'wolf');
    if (wolves.length > 0) {
      const wolfNames = wolves.map((w) => `${w.player.name} (${w.role.name})`).join(', ');
      const hasCursedWolf = wolves.some((w) => w.role.id === 'cursed_wolf');
      steps.push({
        key: 'wolves',
        order: 30,
        title: `🐺 Phe Ma Sói (${wolves.length} người)`,
        prompt: `Gọi dậy: ${wolfNames}. Thống nhất cắn 1 nạn nhân.`,
        type: 'wolves',
        hasCursedWolf,
      });
    }

    // 5. Tiên Tri
    const seer = aliveWithRoles.find((x) => x.role.id === 'seer' && !x.isSilenced);
    if (seer) {
      steps.push({
        key: 'seer',
        order: 40,
        title: `🔮 Tiên Tri (${seer.player.name})`,
        prompt: seer.role.wakePrompt,
        type: 'seer',
      });
    }

    // 6. Phù Thủy
    const witch = aliveWithRoles.find((x) => x.role.id === 'witch' && !x.isSilenced);
    if (witch) {
      steps.push({
        key: 'witch',
        order: 50,
        title: `🧪 Phù Thủy (${witch.player.name})`,
        prompt: witch.role.wakePrompt,
        type: 'witch',
      });
    }

    // 7. Các vai trò tùy biến khác có nightOrder > 0
    const handledIds = new Set([
      'cupid',
      'thief',
      'guard',
      'werewolf',
      'alpha_wolf',
      'cursed_wolf',
      'seer',
      'witch',
    ]);
    aliveWithRoles
      .filter((x) => !handledIds.has(x.role.id) && x.role.nightOrder > 0 && !x.isSilenced)
      .filter((x) => !(x.role.firstNightOnly && round > 1))
      .forEach((x) => {
        steps.push({
          key: `custom-${x.player.id}`,
          order: x.role.nightOrder,
          title: `${x.role.emoji} ${x.role.name} (${x.player.name})`,
          prompt: x.role.wakePrompt,
          type: 'info',
        });
      });

    return steps.sort((a, b) => a.order - b.order);
  }, [alivePlayers, roles, round]);

  const guardRepeatWarning =
    guardTargetId && guardTargetId === gameRulesState.lastProtectedId;

  const seerTargetObj = players.find((p) => p.id === seerTargetId);
  const seerTargetRole = seerTargetObj ? getRoleById(roles, seerTargetObj.roleId) : null;

  const wolfTargetObj = players.find((p) => p.id === wolfTargetId);

  const toggleCupidSelect = (id) => {
    setCupidPair((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleCompleteNight = () => {
    if (cupidPair.length === 2) {
      onSetCupidLovers(cupidPair[0], cupidPair[1]);
    }
    onFinishNight({
      guardTargetId,
      wolfTargetId,
      curseTarget,
      witchHeal,
      witchPoisonTargetId,
    });
    // Reset local night selections for next night
    setGuardTargetId('');
    setWolfTargetId('');
    setCurseTarget(false);
    setSeerTargetId('');
    setWitchHeal(false);
    setWitchPoisonTargetId('');
    setCupidPair([]);
  };

  const handleCompleteDay = () => {
    onFinishDayLynch(lynchTargetId);
    setLynchTargetId('');
  };

  // --- RENDER NIGHT PHASE ---
  if (phase === 'night') {
    return (
      <div className="px-4 pt-3 pb-6 space-y-3.5">
        <div className="rounded-2xl bg-gradient-to-r from-indigo-500/20 via-slate-800 to-slate-900 border border-indigo-400/30 p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center">
              <Moon className="w-5 h-5 text-indigo-300" />
            </div>
            <div>
              <h2 className="font-extrabold text-sm text-white">Đêm thứ {round}</h2>
              <p className="text-[11px] text-slate-400">
                {nightSteps.length} lượt gọi dậy (tự lọc người còn sống)
              </p>
            </div>
          </div>
          {round > 1 && (
            <span className="text-[10px] px-2 py-1 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
              Đã bỏ qua Cupid
            </span>
          )}
        </div>

        {nightSteps.length === 0 ? (
          <div className="rounded-2xl bg-slate-800/50 border border-slate-700 p-5 text-center text-xs text-slate-400">
            Không có vai trò nào thức dậy ban đêm.
          </div>
        ) : (
          <div className="space-y-3">
            {nightSteps.map((step, idx) => (
              <div
                key={step.key}
                className="rounded-2xl bg-[#1E293B]/85 border border-slate-700/80 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-sm text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-indigo-500/25 text-indigo-300 text-[11px] flex items-center justify-center font-extrabold">
                      {idx + 1}
                    </span>
                    <span>{step.title}</span>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">{step.prompt}</p>

                {/* Step Controls */}
                {step.type === 'cupid' && (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      {alivePlayers.map((p) => {
                        const selected = cupidPair.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            onClick={() => toggleCupidSelect(p.id)}
                            className={`px-2.5 py-1 rounded-full text-xs font-bold border cursor-pointer transition ${
                              selected
                                ? 'bg-pink-500/25 border-pink-400 text-pink-200'
                                : 'bg-slate-900 border-slate-700 text-slate-300'
                            }`}
                          >
                            {selected ? '💘 ' : ''}
                            {p.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {step.type === 'guard' && (
                  <div className="space-y-2 pt-1">
                    <select
                      value={guardTargetId}
                      onChange={(e) => setGuardTargetId(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-cyan-300 outline-none cursor-pointer"
                    >
                      <option value="">-- Chọn người được Bảo Vệ --</option>
                      {alivePlayers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {p.id === gameRulesState.lastProtectedId ? ' (Đêm trước đã bảo vệ)' : ''}
                        </option>
                      ))}
                    </select>
                    {guardRepeatWarning && (
                      <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 p-2 text-[11px] text-amber-200 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Cảnh báo: Không được bảo vệ cùng 1 người 2 đêm liên tiếp!</span>
                      </div>
                    )}
                  </div>
                )}

                {step.type === 'wolves' && (
                  <div className="space-y-2 pt-1">
                    <select
                      value={wolfTargetId}
                      onChange={(e) => setWolfTargetId(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-rose-300 outline-none cursor-pointer"
                    >
                      <option value="">-- Chọn nạn nhân bị Sói cắn --</option>
                      {alivePlayers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    {step.hasCursedWolf && wolfTargetId && (
                      <label className="flex items-center gap-2 text-xs text-amber-300 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={curseTarget}
                          onChange={(e) => setCurseTarget(e.target.checked)}
                          className="accent-amber-400"
                        />
                        <span>🩸 Sói Nguyền hóa sói người này thay vì giết</span>
                      </label>
                    )}
                  </div>
                )}

                {step.type === 'seer' && (
                  <div className="space-y-2 pt-1">
                    <select
                      value={seerTargetId}
                      onChange={(e) => setSeerTargetId(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-violet-300 outline-none cursor-pointer"
                    >
                      <option value="">-- Chọn người Tiên Tri muốn soi --</option>
                      {alivePlayers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    {seerTargetObj && seerTargetRole && (
                      <div
                        className={`rounded-xl p-2 text-xs font-bold border ${
                          seerTargetRole.faction === 'wolf'
                            ? 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                            : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        }`}
                      >
                        Kết quả soi {seerTargetObj.name}:{' '}
                        {seerTargetRole.faction === 'wolf' ? '🔴 PHE SÓI (👎)' : '🟢 PHE DÂN (👍)'}
                      </div>
                    )}
                  </div>
                )}

                {step.type === 'witch' && (
                  <div className="space-y-2 pt-1">
                    <div className="text-xs text-slate-300 bg-slate-900/70 rounded-xl p-2.5 border border-slate-800">
                      Nạn nhân bị Sói cắn đêm nay:{' '}
                      <strong className="text-rose-300">
                        {wolfTargetObj ? wolfTargetObj.name : 'Chưa chọn'}
                      </strong>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        disabled={gameRulesState.witchHealUsed || !wolfTargetId}
                        onClick={() => setWitchHeal((v) => !v)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition cursor-pointer disabled:opacity-40 ${
                          witchHeal
                            ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        {gameRulesState.witchHealUsed
                          ? '💊 Bình Cứu (Đã dùng)'
                          : witchHeal
                          ? '✓ Đã chọn Cứu'
                          : '💊 Dùng Bình Cứu'}
                      </button>

                      <select
                        disabled={gameRulesState.witchPoisonUsed}
                        value={witchPoisonTargetId}
                        onChange={(e) => setWitchPoisonTargetId(e.target.value)}
                        className="bg-slate-900 border border-slate-700 rounded-xl px-2 py-2 text-xs font-bold text-purple-300 outline-none disabled:opacity-40 cursor-pointer"
                      >
                        <option value="">
                          {gameRulesState.witchPoisonUsed ? '☠️ Bình Độc (Đã dùng)' : '☠️ Dùng Bình Độc'}
                        </option>
                        {alivePlayers.map((p) => (
                          <option key={p.id} value={p.id}>
                            Độc: {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <button
          onClick={handleCompleteNight}
          className="w-full py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(245,158,11,0.3)] transition cursor-pointer"
        >
          <Sun className="w-4 h-4 stroke-[2.5]" />
          <span>Tổng kết &amp; Sang Ban Ngày</span>
        </button>
      </div>
    );
  }

  // --- RENDER MORNING / DAY PHASE ---
  return (
    <div className="px-4 pt-3 pb-6 space-y-4">
      {/* Morning Announcement Card */}
      <div className="rounded-2xl bg-gradient-to-br from-amber-500/20 via-slate-800 to-slate-900 border border-amber-400/40 p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-amber-300 font-extrabold text-sm">
          <Sun className="w-5 h-5" />
          <span>Công bố sáng Ngày {round}</span>
        </div>

        {morningReport?.deaths?.length > 0 ? (
          <div className="space-y-1.5">
            {morningReport.deaths.map((d, i) => (
              <div
                key={i}
                className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-sm font-bold text-rose-200"
              >
                💀 {d.name} đã chết đêm qua!
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-3 py-2.5 text-sm font-bold text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Đêm qua là một đêm bình yên, không ai chết!</span>
          </div>
        )}

        {morningReport?.modNotes?.length > 0 && (
          <div className="pt-1 space-y-1">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              Ghi chú bí mật cho Quản trò:
            </div>
            {morningReport.modNotes.map((note, idx) => (
              <p key={idx} className="text-xs text-slate-300">
                • {note}
              </p>
            ))}
          </div>
        )}
      </div>

      {/* Day Lynch Voting */}
      {phase === 'morning' && (
        <div className="rounded-2xl bg-[#1E293B]/85 border border-slate-700/80 p-4 space-y-3">
          <h3 className="font-bold text-sm text-white flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            Bỏ phiếu treo cổ ban ngày
          </h3>
          <select
            value={lynchTargetId}
            onChange={(e) => setLynchTargetId(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs font-semibold text-white outline-none cursor-pointer"
          >
            <option value="">-- Không treo cổ ai hôm nay --</option>
            {alivePlayers.map((p) => (
              <option key={p.id} value={p.id}>
                Treo cổ: {p.name}
              </option>
            ))}
          </select>

          <button
            onClick={handleCompleteDay}
            className="w-full py-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Xác nhận kết quả bỏ phiếu</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {gameRulesState.elderDeadByLynch && (
        <div className="rounded-2xl bg-amber-500/15 border border-amber-400/50 p-3.5 space-y-2">
          <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Già Làng đã bị treo cổ! Cả làng mất chức năng đặc biệt.</span>
          </div>
          <button
            onClick={onDisableVillagePowers}
            className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
          >
            Gắn nhãn "Mất chức năng" cho phe Dân
          </button>
        </div>
      )}

      {phase === 'day' && (
        <button
          onClick={onStartNextNight}
          className="w-full py-3.5 rounded-2xl bg-indigo-500 hover:bg-indigo-400 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(99,102,241,0.35)] transition cursor-pointer"
        >
          <Moon className="w-4 h-4" />
          <span>Vào Đêm thứ {round + 1}</span>
        </button>
      )}
    </div>
  );
}
