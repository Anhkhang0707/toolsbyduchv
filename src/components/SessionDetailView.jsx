import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  UserPlus,
  Check,
  Calculator,
  Pencil,
  X,
  Users,
  Calendar,
  Eye,
  EyeOff,
  QrCode,
} from 'lucide-react';
import { SESSION_TEMPLATES } from '../data/templates';
import {
  calculateSessionSplit,
  formatCompactVND,
  formatNumberDots,
  formatVND,
  formatVietnamDateWithWeekday,
  getExpenseAmount,
  getVietnamDateISO,
  parseNumberDots,
} from '../utils/splitLogic';
import { compressQrImage, getMemberQr } from '../utils/qrStorage';

const AVATAR_COLORS = [
  'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  'bg-lime-500/20 text-lime-300 border-lime-500/40',
  'bg-amber-500/20 text-amber-300 border-amber-500/40',
  'bg-violet-500/20 text-violet-300 border-violet-500/40',
  'bg-rose-500/20 text-rose-300 border-rose-500/40',
  'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
];

export default function SessionDetailView({
  session,
  contacts,
  memberQrs,
  onSaveMemberQr,
  onBack,
  onUpdateSession,
  onOpenSettlement,
}) {
  const [activeTab, setActiveTab] = useState('expenses'); // 'expenses' | 'members'
  const [hideAddControls, setHideAddControls] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(session.title);
  const [newMemberName, setNewMemberName] = useState('');
  const [showAddExpenseModal, setShowAddExpenseModal] = useState(false);
  const [customExpTitle, setCustomExpTitle] = useState('');
  const [customExpShort, setCustomExpShort] = useState('');
  const [customExpType, setCustomExpType] = useState('single');
  const [qrUploadTarget, setQrUploadTarget] = useState('');
  const qrFileInputRef = useRef(null);

  const handleMemberQrPick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !qrUploadTarget || !onSaveMemberQr) return;
    try {
      const dataUrl = await compressQrImage(file);
      onSaveMemberQr(qrUploadTarget, dataUrl);
    } catch {
      // ignore invalid image
    } finally {
      setQrUploadTarget('');
    }
  };

  const template =
    SESSION_TEMPLATES.find((t) => t.id === session.templateId) || SESSION_TEMPLATES[4];
  const splitResult = calculateSessionSplit(session);

  const saveTitle = () => {
    const trimmed = titleDraft.trim();
    if (trimmed) {
      onUpdateSession({ ...session, title: trimmed });
    } else {
      setTitleDraft(session.title);
    }
    setEditingTitle(false);
  };

  // --- Member handlers ---
  const addMember = (nameToAdd) => {
    const clean = (nameToAdd ?? newMemberName).trim();
    if (!clean) return;
    if (session.members.some((m) => m.name.toLowerCase() === clean.toLowerCase())) {
      setNewMemberName('');
      return;
    }
    const newMember = { id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name: clean };
    const updatedMembers = [...session.members, newMember];

    // Tự động tick thành viên mới vào các khoản chi mặc định hiện có (hoặc để user tùy chỉnh)
    const updatedExpenses = session.expenses.map((exp) => ({
      ...exp,
      payerId: exp.payerId || newMember.id,
      subItems: exp.subItems
        ? exp.subItems.map((s) => ({ ...s, payerId: s.payerId || exp.payerId || newMember.id }))
        : undefined,
      participantIds: [...exp.participantIds, newMember.id],
    }));

    onUpdateSession({
      ...session,
      members: updatedMembers,
      expenses: updatedExpenses,
    });
    if (nameToAdd === undefined) setNewMemberName('');
  };

  const removeMember = (memberId) => {
    const updatedMembers = session.members.filter((m) => m.id !== memberId);
    const fallbackPayerId = updatedMembers[0]?.id || '';
    const updatedExpenses = session.expenses.map((exp) => ({
      ...exp,
      payerId: exp.payerId === memberId ? fallbackPayerId : exp.payerId,
      subItems: exp.subItems
        ? exp.subItems.map((s) => ({
            ...s,
            payerId: s.payerId === memberId ? fallbackPayerId : s.payerId,
          }))
        : undefined,
      participantIds: exp.participantIds.filter((id) => id !== memberId),
    }));
    onUpdateSession({
      ...session,
      members: updatedMembers,
      expenses: updatedExpenses,
    });
  };

  // --- Expense handlers ---
  const updateExpense = (expId, patch) => {
    onUpdateSession({
      ...session,
      expenses: session.expenses.map((e) => (e.id === expId ? { ...e, ...patch } : e)),
    });
  };

  const deleteExpense = (expId) => {
    onUpdateSession({
      ...session,
      expenses: session.expenses.filter((e) => e.id !== expId),
    });
  };

  const addSubItem = (exp) => {
    const nextIndex = (exp.subItems?.length || 0) + 1;
    const prefix = exp.subLabelPrefix || 'Mục';
    const newSub = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: `${prefix} ${nextIndex}`,
      amount: '',
      payerId: exp.payerId || session.members[0]?.id || '',
    };
    updateExpense(exp.id, { subItems: [...(exp.subItems || []), newSub] });
  };

  const updateSubItem = (exp, subId, patch) => {
    const nextSubs = exp.subItems.map((s) => (s.id === subId ? { ...s, ...patch } : s));
    updateExpense(exp.id, { subItems: nextSubs });
  };

  const removeSubItem = (exp, subId) => {
    if (exp.subItems.length <= 1) return;
    updateExpense(exp.id, {
      subItems: exp.subItems.filter((s) => s.id !== subId),
    });
  };

  const toggleParticipant = (expId, memberId) => {
    const exp = session.expenses.find((e) => e.id === expId);
    if (!exp) return;
    const exists = exp.participantIds.includes(memberId);
    const nextIds = exists
      ? exp.participantIds.filter((id) => id !== memberId)
      : [...exp.participantIds, memberId];
    updateExpense(expId, { participantIds: nextIds });
  };

  const toggleAllForExpense = (expId) => {
    const exp = session.expenses.find((e) => e.id === expId);
    if (!exp) return;
    const allSelected = exp.participantIds.length === session.members.length;
    updateExpense(expId, {
      participantIds: allSelected ? [] : session.members.map((m) => m.id),
    });
  };

  const addNewExpense = ({ title, shortLabel, type, icon }) => {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const cleanShort = (shortLabel || cleanTitle).trim().slice(0, 10);
    const allMemberIds = session.members.map((m) => m.id);
    const newExp = {
      id: `exp-${Date.now()}`,
      title: cleanTitle,
      shortLabel: cleanShort,
      icon: icon || '💸',
      type: type || 'single',
      subLabelPrefix: type === 'multi' ? cleanShort : undefined,
      payerLabel: 'Người trả tiền',
      payerId: session.members[0]?.id || '',
      amount: type === 'single' ? '' : undefined,
      subItems:
        type === 'multi'
          ? [
              {
                id: `sub-${Date.now()}`,
                name: `${cleanShort} 1`,
                amount: '',
                payerId: session.members[0]?.id || '',
              },
            ]
          : undefined,
      participantIds: allMemberIds,
    };
    onUpdateSession({
      ...session,
      expenses: [...session.expenses, newExp],
    });
    setCustomExpTitle('');
    setCustomExpShort('');
    setShowAddExpenseModal(false);
  };

  // Gợi ý từ danh bạ chưa có trong buổi này
  const availableContacts = contacts.filter(
    (c) => !session.members.some((m) => m.name.toLowerCase() === c.toLowerCase())
  );

  return (
    <div className="flex flex-col min-h-full pb-28">
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 bg-[#0F172A]/90 backdrop-blur-md border-b border-slate-800/80 px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            onClick={onBack}
            className="p-2 -ml-1 rounded-xl hover:bg-slate-800 text-slate-300 transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {editingTitle ? (
            <div className="flex items-center gap-1.5 flex-1">
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && saveTitle()}
                autoFocus
                className="w-full bg-slate-800 border border-lime-400/50 rounded-lg px-2.5 py-1 text-sm font-bold text-white outline-none"
              />
              <button
                onClick={saveTitle}
                className="p-1.5 rounded-lg bg-lime-400 text-slate-950 cursor-pointer"
              >
                <Check className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                setTitleDraft(session.title);
                setEditingTitle(true);
              }}
              className="flex items-center gap-2 min-w-0 text-left group cursor-pointer"
            >
              <span className="text-lg shrink-0">{template.emoji}</span>
              <h1 className="font-bold text-base text-white truncate">{session.title}</h1>
              <Pencil className="w-3.5 h-3.5 text-slate-500 group-hover:text-lime-400 shrink-0 transition" />
            </button>
          )}
        </div>

        <div className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300 shrink-0">
          {session.members.length} người
        </div>
      </header>

      {/* Date Picker Bar (Thứ, Ngày/Tháng/Năm theo giờ Việt Nam) */}
      <div className="px-4 pt-3 flex items-center justify-between gap-2">
        <label className="relative inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 hover:border-lime-400/50 text-xs cursor-pointer transition group">
          <Calendar className="w-3.5 h-3.5 text-lime-400 shrink-0" />
          <span className="font-semibold text-slate-200 group-hover:text-white">
            {formatVietnamDateWithWeekday(session.date || getVietnamDateISO())}
          </span>
          <span className="text-[10px] text-slate-400 underline decoration-dotted ml-1">
            Đổi ngày
          </span>
          <input
            type="date"
            value={session.date || getVietnamDateISO()}
            onChange={(e) => {
              const nextDate = e.target.value;
              if (!nextDate) return;
              const nextDateLabel = formatVietnamDateWithWeekday(nextDate);
              const dateSuffixPattern =
                /\s*-\s*(?:Chủ Nhật|Thứ\s+[^,]+),\s*\d{2}\/\d{2}\/\d{4}$/;
              const baseTitle = dateSuffixPattern.test(session.title || '')
                ? session.title.replace(dateSuffixPattern, '').trim()
                : (session.title || '').trim();
              const nextTitle = baseTitle ? `${baseTitle} - ${nextDateLabel}` : nextDateLabel;
              setTitleDraft(nextTitle);
              onUpdateSession({ ...session, date: nextDate, title: nextTitle });
            }}
            onClick={(e) => {
              try {
                e.currentTarget.showPicker?.();
              } catch {
                // fallback for browsers without showPicker
              }
            }}
            className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
          />
        </label>

        <button
          onClick={onBack}
          title="Mọi thay đổi được tự động lưu nháp để bạn thêm tiếp sau"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-[11px] font-bold text-amber-300 transition cursor-pointer shrink-0"
        >
          <span>✓ Lưu nháp</span>
        </button>
      </div>

      {/* 2-Tab Switcher for Easy Screenshot & Confirm */}
      <div className="px-4 pt-3">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-900/90 border border-slate-800">
          <button
            onClick={() => setActiveTab('expenses')}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'expenses'
                ? 'bg-lime-400 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>💰 Chi phí ({session.expenses.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('members')}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'members'
                ? 'bg-cyan-400 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>👥 Thành viên ({session.members.length})</span>
          </button>
        </div>
      </div>

      {/* Section 1: Expenses */}
      {activeTab === 'expenses' && (
      <section className="px-4 pt-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Chi phí buổi chơi
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setHideAddControls((v) => !v)}
              title="Ẩn/hiện các nút thêm sân, thêm hoạt động để chụp màn hình gọn đẹp"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                hideAddControls
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                  : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              {hideAddControls ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>{hideAddControls ? 'Hiện nút thêm' : 'Ẩn nút thêm'}</span>
            </button>
            <span className="text-xs text-slate-500">
              Tổng: <strong className="text-lime-400">{formatVND(splitResult.totalSpent)}</strong>
            </span>
          </div>
        </div>

        {session.expenses.map((exp) => {
          const expTotal = getExpenseAmount(exp);
          const perPerson =
            exp.participantIds.length > 0 ? Math.round(expTotal / exp.participantIds.length) : 0;

          return (
            <div
              key={exp.id}
              className="rounded-2xl bg-[#1E293B]/90 border border-slate-700/80 p-3.5 space-y-3 shadow-sm"
            >
              {/* Card Header */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-slate-900/90 border border-slate-700/70 flex items-center justify-center text-lg shrink-0">
                    {exp.icon || '💸'}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-white truncate">{exp.title}</div>
                    <div className="text-[11px] text-slate-400">
                      {exp.participantIds.length}/{session.members.length} người tham gia
                      {perPerson > 0 && (
                        <span className="text-cyan-400"> • ~{formatCompactVND(perPerson)}/người</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-extrabold text-lime-400">
                    {formatVND(expTotal)}
                  </span>
                  {!hideAddControls && (
                    <button
                      onClick={() => deleteExpense(exp.id)}
                      title="Xóa khoản chi"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Amount Input(s) */}
              {exp.type === 'multi' ? (
                <div className="space-y-2.5 pt-1">
                  {(exp.subItems || []).map((sub) => (
                    <div
                      key={sub.id}
                      className="rounded-xl bg-slate-900/60 border border-slate-700/60 p-2.5 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={sub.name}
                          onChange={(e) => updateSubItem(exp, sub.id, { name: e.target.value })}
                          placeholder="Tên sân..."
                          className="w-1/2 bg-slate-900 border border-slate-700/80 focus:border-cyan-400/70 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-200 outline-none"
                        />
                        <div className="relative flex-1">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatNumberDots(sub.amount)}
                            onChange={(e) =>
                              updateSubItem(exp, sub.id, { amount: parseNumberDots(e.target.value) })
                            }
                            placeholder="0"
                            className="w-full bg-slate-900 border border-slate-700/80 focus:border-lime-400/70 rounded-lg pl-2.5 pr-6 py-1.5 text-xs font-bold text-white text-right outline-none"
                          />
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                            đ
                          </span>
                        </div>
                        {!hideAddControls && exp.subItems.length > 1 && (
                          <button
                            onClick={() => removeSubItem(exp, sub.id)}
                            title="Xóa mục này"
                            className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
                        <span className="text-[11px] text-slate-300 font-medium truncate">
                          Người trả <span className="text-cyan-300 font-semibold">{sub.name || 'mục này'}</span>:
                        </span>
                        <select
                          value={sub.payerId || exp.payerId || ''}
                          onChange={(e) => updateSubItem(exp, sub.id, { payerId: e.target.value })}
                          className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-semibold text-lime-300 outline-none max-w-[170px] cursor-pointer"
                        >
                          {session.members.length === 0 && <option value="">Chưa có thành viên</option>}
                          {session.members.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                  {!hideAddControls && (
                    <button
                      onClick={() => addSubItem(exp)}
                      className="w-full py-2 rounded-xl border border-dashed border-cyan-500/40 bg-cyan-500/5 hover:bg-cyan-500/10 text-cyan-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Thêm {exp.subLabelPrefix?.toLowerCase() || 'mục'}
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatNumberDots(exp.amount)}
                      onChange={(e) =>
                        updateExpense(exp.id, { amount: parseNumberDots(e.target.value) })
                      }
                      placeholder="Nhập số tiền (VD: 150.000)"
                      className="w-full bg-slate-900/80 border border-slate-700/80 focus:border-lime-400/70 rounded-xl pl-3.5 pr-8 py-2.5 text-sm font-bold text-white outline-none"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                      đ
                    </span>
                  </div>

                  {/* Payer Selector */}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-700/50">
                    <span className="text-xs text-slate-400 shrink-0">
                      {exp.payerLabel || 'Người trả'}:
                    </span>
                    <select
                      value={exp.payerId}
                      onChange={(e) => updateExpense(exp.id, { payerId: e.target.value })}
                      className="bg-slate-900/90 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-lime-300 outline-none max-w-[180px] cursor-pointer"
                    >
                      {session.members.length === 0 && <option value="">Chưa có thành viên</option>}
                      {session.members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </div>
          );
        })}

        {/* Add Expense Button */}
        {!hideAddControls && (
          <button
            onClick={() => setShowAddExpenseModal(true)}
            className="w-full py-3 rounded-2xl border border-dashed border-lime-400/40 bg-lime-400/5 hover:bg-lime-400/10 text-lime-300 text-sm font-bold flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Thêm hoạt động / khoản chi
          </button>
        )}
      </section>
      )}

      {/* Section 2: Members & Interactive Matrix (Dark Court Pro Signature) */}
      {activeTab === 'members' && (
      <section className="px-4 pt-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Thành viên & Tham gia
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Chạm để bật/tắt người tham gia từng khoản
            </p>
          </div>
          {session.expenses.length > 0 && (
            <div className="flex gap-1">
              {session.expenses.map((exp) => (
                <button
                  key={exp.id}
                  onClick={() => toggleAllForExpense(exp.id)}
                  title={`Bật/tắt tất cả cho ${exp.title}`}
                  className="text-[10px] px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 cursor-pointer"
                >
                  All {exp.shortLabel}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Quick Add Member Input */}
        <div className="flex gap-2">
          <input
            type="text"
            value={newMemberName}
            onChange={(e) => setNewMemberName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addMember()}
            placeholder="Nhập tên người chơi mới..."
            className="flex-1 bg-slate-800/80 border border-slate-700 focus:border-lime-400/60 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none"
          />
          <button
            onClick={() => addMember()}
            className="px-4 py-2.5 rounded-xl bg-slate-700 hover:bg-lime-400 hover:text-slate-950 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            Thêm
          </button>
        </div>

        {/* Quick-pick from Contacts */}
        {availableContacts.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <span className="text-[11px] text-slate-500 shrink-0 flex items-center gap-1">
              <Users className="w-3 h-3" /> Quen:
            </span>
            {availableContacts.map((name) => (
              <button
                key={name}
                onClick={() => addMember(name)}
                className="px-2.5 py-1 rounded-full bg-slate-800/80 hover:bg-cyan-500/20 border border-slate-700 hover:border-cyan-400/50 text-xs text-slate-300 hover:text-cyan-200 shrink-0 transition cursor-pointer"
              >
                + {name}
              </button>
            ))}
          </div>
        )}

        {/* Member Matrix Rows */}
        <input
          ref={qrFileInputRef}
          type="file"
          accept="image/*"
          onChange={handleMemberQrPick}
          className="hidden"
        />
        <div className="space-y-2">
          {session.members.map((member, idx) => {
            const stat = splitResult.memberStats.find((s) => s.member.id === member.id);
            const colorClass = AVATAR_COLORS[idx % AVATAR_COLORS.length];
            const hasQr = !!getMemberQr(memberQrs, member.name);

            return (
              <div
                key={member.id}
                className="rounded-2xl bg-[#1E293B]/80 border border-slate-700/70 p-3 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-full border flex items-center justify-center text-xs font-extrabold shrink-0 ${colorClass}`}
                    >
                      {member.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-white truncate">{member.name}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => {
                        setQrUploadTarget(member.name);
                        qrFileInputRef.current?.click();
                      }}
                      title={hasQr ? 'Đổi ảnh mã QR' : 'Thêm ảnh mã QR'}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 border cursor-pointer transition ${
                        hasQr
                          ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
                          : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-cyan-300'
                      }`}
                    >
                      <QrCode className="w-3 h-3" />
                      <span>{hasQr ? 'QR' : '+ QR'}</span>
                    </button>
                    <span className="text-xs font-semibold text-slate-300 ml-1">
                      {stat ? formatVND(stat.share) : '0đ'}
                    </span>
                    <button
                      onClick={() => removeMember(member.id)}
                      title="Xóa thành viên"
                      className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Toggle Pills for each Expense */}
                {session.expenses.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {session.expenses.map((exp) => {
                      const active = exp.participantIds.includes(member.id);
                      return (
                        <button
                          key={exp.id}
                          onClick={() => toggleParticipant(exp.id, member.id)}
                          className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all active:scale-95 cursor-pointer flex items-center gap-1 ${
                            active
                              ? 'bg-lime-400 text-slate-950 shadow-[0_0_12px_rgba(132,204,22,0.25)]'
                              : 'bg-slate-800/90 text-slate-500 border border-slate-700/80 hover:text-slate-300'
                          }`}
                        >
                          <span>{exp.shortLabel || exp.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
      )}

      {/* Footer */}
      <footer className="px-4 pt-6 pb-2 text-center">
        <p className="text-[11px] font-medium text-slate-500 tracking-wide">
          Designed &amp; Developed by <span className="text-slate-300 font-semibold">Duchv</span>
        </p>
      </footer>

      {/* Sticky Bottom Action Bar */}
      <div className="sticky bottom-0 z-30 mt-auto px-4 pb-4 pt-3 bg-gradient-to-t from-[#090D16] via-[#090D16]/95 to-transparent">
        <button
          onClick={onOpenSettlement}
          className="w-full py-3.5 px-5 rounded-2xl bg-lime-400 hover:bg-lime-300 text-slate-950 font-extrabold text-sm flex items-center justify-between shadow-[0_0_30px_rgba(132,204,22,0.35)] transition active:scale-[0.98] cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 stroke-[2.5]" />
            <span>Chia tiền ngay • {session.members.length} người</span>
          </div>
          <span className="bg-slate-950/15 px-2.5 py-1 rounded-xl text-xs font-extrabold">
            {formatVND(splitResult.totalSpent)}
          </span>
        </button>
      </div>

      {/* Add Expense Modal */}
      {showAddExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-[400px] rounded-3xl bg-[#1E293B] border border-slate-700 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-white">Thêm khoản chi / hoạt động</h3>
              <button
                onClick={() => setShowAddExpenseModal(false)}
                className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Suggestions */}
            {template.quickAddSuggestions?.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-400 mb-2">Gợi ý thêm nhanh:</p>
                <div className="flex flex-wrap gap-2">
                  {template.quickAddSuggestions.map((sug, i) => (
                    <button
                      key={i}
                      onClick={() => addNewExpense(sug)}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-lime-400/20 border border-slate-700 hover:border-lime-400/50 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <span>{sug.icon}</span>
                      <span>{sug.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t border-slate-700/70 pt-3 space-y-3">
              <p className="text-xs font-semibold text-slate-400">Hoặc tự nhập khoản mới:</p>
              <input
                type="text"
                value={customExpTitle}
                onChange={(e) => setCustomExpTitle(e.target.value)}
                placeholder="Tên khoản chi (VD: Đi ăn lẩu, Karaoke...)"
                className="w-full bg-slate-900 border border-slate-700 focus:border-lime-400 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              />
              <input
                type="text"
                value={customExpShort}
                onChange={(e) => setCustomExpShort(e.target.value)}
                placeholder="Nhãn ngắn trên nút gạt (VD: Ăn, Hát...)"
                className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-xl px-3.5 py-2 text-xs text-white outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setCustomExpType('single')}
                  className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    customExpType === 'single'
                      ? 'bg-lime-400/20 border-lime-400 text-lime-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  1 tổng tiền
                </button>
                <button
                  onClick={() => setCustomExpType('multi')}
                  className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    customExpType === 'multi'
                      ? 'bg-cyan-400/20 border-cyan-400 text-cyan-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  Nhiều mục con (Sân...)
                </button>
              </div>
              <button
                onClick={() =>
                  addNewExpense({
                    title: customExpTitle,
                    shortLabel: customExpShort || customExpTitle,
                    type: customExpType,
                    icon: customExpType === 'multi' ? '🏟️' : '💸',
                  })
                }
                disabled={!customExpTitle.trim()}
                className="w-full py-3 rounded-xl bg-lime-400 disabled:opacity-40 text-slate-950 font-extrabold text-sm cursor-pointer"
              >
                Thêm vào buổi chơi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
