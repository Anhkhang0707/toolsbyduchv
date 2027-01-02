import React, { useEffect, useRef, useState } from 'react';
import {
  Swords,
  UserCheck,
  LogOut,
  Copy,
  Check,
  Trophy,
  History,
  X,
  PlusCircle,
  LogIn,
  RefreshCw,
  Play,
  Users,
  Settings2,
  CheckCircle2,
} from 'lucide-react';
import PvpChatBox from './PvpChatBox';
import { playJoinSound } from '../utils/soundEffects';
import {
  apiLoginOrRegister,
  apiGetProfile,
  apiGetLeaderboard,
  apiPikachuRoom,
  apiGetOpenRooms,
  apiGetPikachuRoom,
  saveLocalUser,
} from '../utils/onlineApi';

const GRAVITY_OPTIONS = [
  { id: 'auto', label: 'Theo màn' },
  { id: 'static', label: 'Đứng yên' },
  { id: 'down', label: 'Kéo xuống' },
  { id: 'up', label: 'Kéo lên' },
  { id: 'left', label: 'Kéo trái' },
  { id: 'right', label: 'Kéo phải' },
  { id: 'center_v', label: 'Dồn giữa dọc' },
  { id: 'split_h', label: 'Tỏa 2 bên' },
];

const SIZE_OPTIONS = [
  { id: '7x12', label: '7×12 (Dễ)', rows: 7, cols: 12 },
  { id: '8x14', label: '8×14 (Vừa)', rows: 8, cols: 14 },
  { id: '9x16', label: '9×16 (Chuẩn)', rows: 9, cols: 16 },
  { id: '10x18', label: '10×18 (Khó)', rows: 10, cols: 18 },
];

export default function PikachuSoloModal({
  user,
  onUserChange,
  room,
  onRoomStarted,
  initialRoomCode = '',
  onClose,
}) {
  const [nameInput, setNameInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState('play'); // 'play' | 'history' | 'leaderboard'
  const [joinCode, setJoinCode] = useState(initialRoomCode);

  // Host room settings
  const [maxPlayers, setMaxPlayers] = useState(5);
  const [durationSec, setDurationSec] = useState(600);
  const [stages, setStages] = useState(['static']);
  const [boardSize, setBoardSize] = useState('9x16');
  const [startLevel, setStartLevel] = useState(1);
  const [hintsPerLevel, setHintsPerLevel] = useState(1);
  const [shufflesPerLevel, setShufflesPerLevel] = useState(1);

  const [roomLoading, setRoomLoading] = useState(false);
  const [roomError, setRoomError] = useState('');
  const [waitingRoom, setWaitingRoom] = useState(
    room?.status === 'waiting' || room?.status === 'countdown' ? room : null
  );
  const [chatMessages, setChatMessages] = useState([]);
  const [countdownSec, setCountdownSec] = useState(null);
  const prevPlayerCountRef = useRef(room?.players?.length || 1);
  const [openRooms, setOpenRooms] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [copied, setCopied] = useState(false);
  const [leaderboard, setLeaderboard] = useState([]);

  const fetchOpenRooms = async () => {
    setLoadingRooms(true);
    try {
      const list = await apiGetOpenRooms();
      setOpenRooms(list);
    } catch {
      // ignore
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    if (!user?.key) return;
    apiGetProfile(user.key)
      .then((u) => {
        onUserChange(u);
        saveLocalUser(u);
      })
      .catch(() => {});
  }, [user?.key]);

  useEffect(() => {
    if (!user || tab !== 'play' || waitingRoom) return;
    fetchOpenRooms();
    const t = setInterval(fetchOpenRooms, 4000);
    return () => clearInterval(t);
  }, [user, tab, waitingRoom]);

  useEffect(() => {
    if (tab !== 'leaderboard') return;
    apiGetLeaderboard()
      .then(setLeaderboard)
      .catch(() => {});
  }, [tab]);

  useEffect(() => {
    setWaitingRoom(
      room?.status === 'waiting' || room?.status === 'countdown' ? room : null
    );
  }, [room]);

  // Poll waiting/countdown room + chat until game starts or host closes
  useEffect(() => {
    if (!waitingRoom || (waitingRoom.status !== 'waiting' && waitingRoom.status !== 'countdown')) return;
    const timer = setInterval(async () => {
      try {
        const data = await apiGetPikachuRoom(waitingRoom.code);
        if (Array.isArray(data?.chat)) {
          setChatMessages(data.chat);
        }
        if (data?.room) {
          const newCount = data.room.players?.length || 0;
          if (newCount > prevPlayerCountRef.current) {
            playJoinSound();
          }
          prevPlayerCountRef.current = newCount;
          if (data.room.status === 'playing') {
            setWaitingRoom(null);
            setCountdownSec(null);
            onRoomStarted(data.room, data.serverNow);
          } else {
            setWaitingRoom(data.room);
          }
        }
      } catch (err) {
        if (String(err?.message || '').includes('Không tìm thấy')) {
          setWaitingRoom(null);
          setCountdownSec(null);
          setRoomError('Chủ phòng đã hủy phòng.');
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [waitingRoom, onRoomStarted]);

  // Smooth local countdown display 5 -> 4 -> 3 -> 2 -> 1
  useEffect(() => {
    if (waitingRoom?.status !== 'countdown' || !waitingRoom?.countdownEndAt) {
      setCountdownSec(null);
      return;
    }
    const updateCd = () => {
      const rem = Math.ceil((waitingRoom.countdownEndAt - Date.now()) / 1000);
      setCountdownSec(Math.max(1, rem));
    };
    updateCd();
    const t = setInterval(updateCd, 200);
    return () => clearInterval(t);
  }, [waitingRoom?.status, waitingRoom?.countdownEndAt]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const data = await apiLoginOrRegister(nameInput);
      saveLocalUser(data.user);
      onUserChange(data.user);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCreateRoom = async () => {
    if (!user) return;
    setRoomError('');
    setRoomLoading(true);
    const sz = SIZE_OPTIONS.find((s) => s.id === boardSize) || SIZE_OPTIONS[2];
    const safeMaxPlayers = Math.max(2, Math.min(50, Number(maxPlayers) || 5));
    const safeDuration = Math.max(30, Math.min(3600, Number(durationSec) || 180));
    try {
      const data = await apiPikachuRoom({
        action: 'create',
        userKey: user.key,
        userName: user.name,
        maxPlayers: safeMaxPlayers,
        config: {
          rows: sz.rows,
          cols: sz.cols,
          gravity: stages[0] || 'static',
          stages,
          durationSec: safeDuration,
          startLevel,
          hintsPerLevel,
          shufflesPerLevel,
        },
      });
      setWaitingRoom(data.room);
    } catch (err) {
      setRoomError(err.message);
    } finally {
      setRoomLoading(false);
    }
  };

  const joinRoomByCode = async (targetCode) => {
    if (!user || !targetCode) return;
    setRoomError('');
    setRoomLoading(true);
    try {
      const data = await apiPikachuRoom({
        action: 'join',
        code: String(targetCode).trim(),
        userKey: user.key,
        userName: user.name,
      });
      if (data.room.status === 'playing') {
        onRoomStarted(data.room, data.serverNow);
      } else {
        setWaitingRoom(data.room);
      }
    } catch (err) {
      setRoomError(err.message);
      fetchOpenRooms();
    } finally {
      setRoomLoading(false);
    }
  };

  const handleStartNow = async () => {
    if (!waitingRoom || !user) return;
    setRoomError('');
    setRoomLoading(true);
    try {
      const data = await apiPikachuRoom({
        action: 'start',
        code: waitingRoom.code,
        userKey: user.key,
      });
      if (data?.room?.status === 'countdown' || data?.room?.status === 'playing') {
        setWaitingRoom(data.room);
      }
    } catch (err) {
      setRoomError(err.message);
    } finally {
      setRoomLoading(false);
    }
  };

  const handleToggleReady = async () => {
    if (!waitingRoom || !user) return;
    setRoomError('');
    try {
      const data = await apiPikachuRoom({
        action: 'toggle_ready',
        code: waitingRoom.code,
        userKey: user.key,
      });
      if (data?.room) setWaitingRoom(data.room);
    } catch (err) {
      setRoomError(err.message);
    }
  };

  const handleSendChat = async (text) => {
    if (!waitingRoom || !user) return;
    const data = await apiPikachuRoom({
      action: 'chat',
      code: waitingRoom.code,
      userKey: user.key,
      userName: user.name,
      text,
    });
    if (Array.isArray(data?.chat)) {
      setChatMessages(data.chat);
    }
  };

  const handleLeaveWaiting = async () => {
    if (!waitingRoom || !user) return;
    const code = waitingRoom.code;
    setWaitingRoom(null);
    try {
      await apiPikachuRoom({ action: 'leave', code, userKey: user.key });
    } catch {
      // ignore
    }
  };

  const handleCopyInvite = async () => {
    if (!waitingRoom) return;
    const url = `https://toolsbyduchv.pages.dev/?pikaRoom=${waitingRoom.code}`;
    try {
      await navigator.clipboard.writeText(
        `Chơi Pikachu PvP với mình nhé! Mã phòng: ${waitingRoom.code}\n${url}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const isWaitingHost = waitingRoom?.players?.[0]?.key === user?.key;
  const myWaitingPlayer = waitingRoom?.players?.find((p) => p.key === user?.key);
  const allOthersReady = (waitingRoom?.players || []).every((p) => p.isHost || p.ready);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-[460px] rounded-3xl bg-[#1E293B] border border-indigo-400/40 p-5 space-y-4 shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-base text-white flex items-center gap-2">
            <Swords className="w-5 h-5 text-amber-400" />
            <span>Pikachu PvP (Nhiều người chơi)</span>
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!user ? (
          <form onSubmit={handleAuthSubmit} className="space-y-3">
            <div className="rounded-2xl bg-indigo-950/50 border border-indigo-400/25 p-3 text-xs text-slate-300 leading-relaxed">
              Chỉ cần nhập <strong className="text-white">Tên của bạn</strong> để tạo phòng hoặc nhập mã phòng tham gia ngay!
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-400 block mb-1">
                Tên hiển thị (2–20 ký tự)
              </label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Ví dụ: Duchv"
                maxLength={20}
                required
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white outline-none focus:border-amber-400"
              />
            </div>

            {authError && (
              <p className="text-xs font-semibold text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-extrabold text-sm cursor-pointer transition"
            >
              {authLoading ? 'Đang vào sảnh...' : 'Vào sảnh PvP'}
            </button>
          </form>
        ) : (
          <div className="space-y-3 overflow-y-auto pr-0.5">
            {/* User Profile Card */}
            <div className="rounded-2xl bg-slate-900/90 border border-slate-700 p-3 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center">
                  <UserCheck className="w-5 h-5 text-amber-300" />
                </div>
                <div>
                  <div className="text-sm font-black text-white">{user.name}</div>
                  <div className="text-[11px] font-bold text-slate-400">
                    <span className="text-emerald-400">{user.wins || 0} Thắng</span> •{' '}
                    <span className="text-rose-400">{user.losses || 0} Thua</span>
                    {(user.draws || 0) > 0 && ` • ${user.draws} Hòa`}
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  saveLocalUser(null);
                  onUserChange(null);
                  setWaitingRoom(null);
                }}
                title="Đổi tên khác"
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'play', label: 'Phòng PvP', icon: Swords },
                { id: 'history', label: 'Lịch sử', icon: History },
                { id: 'leaderboard', label: 'Bảng XH', icon: Trophy },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                      tab === t.id
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-800/80 border-slate-700 text-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {tab === 'play' && (
              <div className="space-y-3">
                {waitingRoom ? (
                  <div className="rounded-2xl bg-indigo-950/60 border border-amber-400/50 p-4 space-y-3 relative overflow-hidden">
                    {waitingRoom.status === 'countdown' && countdownSec !== null && (
                      <div className="rounded-2xl bg-amber-400/20 border border-amber-400/60 p-4 text-center space-y-1 animate-pulse">
                        <div className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                          Chuẩn bị vào trận! Bắt đầu sau
                        </div>
                        <div className="text-5xl font-black text-amber-300 font-mono">
                          {countdownSec}s
                        </div>
                      </div>
                    )}

                    <div className="text-center">
                      <div className="text-xs font-bold text-slate-300">
                        Mã phòng ({waitingRoom.players?.length || 1}/{waitingRoom.maxPlayers || 5} người)
                      </div>
                      <div className="text-4xl font-black tracking-[0.25em] text-amber-300 font-mono mt-1">
                        {waitingRoom.code}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {waitingRoom.config?.rows || 9}×{waitingRoom.config?.cols || 16} •{' '}
                        {Array.isArray(waitingRoom.config?.stages) && waitingRoom.config.stages.length > 1
                          ? `${waitingRoom.config.stages.length} màn (${waitingRoom.config.stages
                              .map((st) => GRAVITY_OPTIONS.find((g) => g.id === st)?.label || st)
                              .join(' → ')})`
                          : GRAVITY_OPTIONS.find((g) => g.id === waitingRoom.config?.gravity)?.label || 'Đứng yên'}{' '}
                        • {waitingRoom.config?.durationSec || 180}s •{' '}
                        {waitingRoom.config?.hintsPerLevel ?? 1} Gợi ý / {waitingRoom.config?.shufflesPerLevel ?? 1} Đảo
                      </div>
                    </div>

                    {/* Player list with Ready status */}
                    <div className="space-y-1.5">
                      {(waitingRoom.players || []).map((p, idx) => (
                        <div
                          key={p.key}
                          className="rounded-xl bg-slate-900/80 border border-slate-700/80 px-3 py-2 flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-black text-amber-300">#{idx + 1}</span>
                            <span className="font-bold text-white">{p.name}</span>
                            {p.key === user.key && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold">
                                Bạn
                              </span>
                            )}
                          </div>
                          {p.isHost ? (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 font-bold">
                              Chủ phòng
                            </span>
                          ) : p.ready ? (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              Sẵn sàng
                            </span>
                          ) : (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-bold">
                              Chưa sẵn sàng
                            </span>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Waiting Room Chat */}
                    <PvpChatBox
                      messages={chatMessages}
                      currentUserKey={user.key}
                      onSend={handleSendChat}
                      title="Chat phòng chờ"
                      heightClass="h-[115px]"
                    />

                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={handleCopyInvite}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        <span>{copied ? 'Đã copy!' : 'Copy link mời'}</span>
                      </button>

                      {isWaitingHost ? (
                        <button
                          onClick={handleStartNow}
                          disabled={
                            roomLoading ||
                            waitingRoom.status === 'countdown' ||
                            (waitingRoom.players?.length || 0) < 2 ||
                            !allOthersReady
                          }
                          title={!allOthersReady ? 'Đợi mọi người bấm Sẵn sàng' : 'Bắt đầu đếm ngược 5 giây'}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-45 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Play className="w-4 h-4" />
                          <span>
                            {waitingRoom.status === 'countdown'
                              ? `Đang đếm (${countdownSec}s)`
                              : 'Bắt đầu (5s)'}
                          </span>
                        </button>
                      ) : (
                        <button
                          onClick={handleToggleReady}
                          disabled={waitingRoom.status === 'countdown'}
                          className={`flex-1 py-2.5 px-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                            myWaitingPlayer?.ready
                              ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-300'
                              : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{myWaitingPlayer?.ready ? 'Đã sẵn sàng' : 'Sẵn sàng'}</span>
                        </button>
                      )}

                      <button
                        onClick={handleLeaveWaiting}
                        className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                      >
                        {isWaitingHost ? 'Hủy phòng' : 'Rời phòng'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Create Room with full settings */}
                    <div className="rounded-2xl bg-slate-900/75 border border-slate-700 p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                          <Settings2 className="w-3.5 h-3.5 text-amber-400" />
                          <span>Cài đặt phòng mới</span>
                        </span>
                        <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          Tối đa {maxPlayers} người
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div>
                          <label className="text-slate-400 font-bold block mb-1">Số người tối đa (2–50)</label>
                          <div className="flex gap-1">
                            {[2, 3, 5, 10].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setMaxPlayers(n)}
                                className={`px-2 py-1 rounded-lg font-bold border cursor-pointer ${
                                  Number(maxPlayers) === n
                                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                                    : 'bg-slate-800 border-slate-700 text-slate-300'
                                }`}
                              >
                                {n}
                              </button>
                            ))}
                            <input
                              type="number"
                              min={2}
                              max={50}
                              value={maxPlayers}
                              onChange={(e) => setMaxPlayers(e.target.value)}
                              className="w-14 px-1.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold text-center outline-none focus:border-amber-400"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-slate-400 font-bold block mb-1">Thời gian (giây, 30–3600)</label>
                          <div className="flex gap-1">
                            {[300, 420, 600].map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                onClick={() => setDurationSec(sec)}
                                className={`px-2 py-1 rounded-lg font-bold border cursor-pointer ${
                                  Number(durationSec) === sec
                                    ? 'bg-sky-400 text-slate-950 border-sky-300'
                                    : 'bg-slate-800 border-slate-700 text-slate-300'
                                }`}
                              >
                                {sec / 60}p
                              </button>
                            ))}
                            <input
                              type="number"
                              min={30}
                              max={3600}
                              value={durationSec}
                              onChange={(e) => setDurationSec(e.target.value)}
                              className="w-16 px-1.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold text-center outline-none focus:border-sky-400"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-slate-400 font-bold block mb-1">Số màn để thắng</label>
                          <div className="flex gap-1">
                            {[1, 2, 3, 4, 5].map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() => {
                                  const presets = ['static', 'down', 'up', 'left', 'right'];
                                  setStages((prev) =>
                                    Array.from({ length: cnt }, (_, idx) => prev[idx] || presets[idx % presets.length])
                                  );
                                }}
                                className={`flex-1 py-1 rounded-lg font-bold border cursor-pointer ${
                                  stages.length === cnt
                                    ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                                    : 'bg-slate-800 border-slate-700 text-slate-300'
                                }`}
                              >
                                {cnt}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="text-slate-400 font-bold block mb-1">Kích thước (Độ khó)</label>
                          <select
                            value={boardSize}
                            onChange={(e) => setBoardSize(e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white font-bold outline-none"
                          >
                            {SIZE_OPTIONS.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="text-slate-400 font-bold block mb-1">Gợi ý / màn</label>
                          <select
                            value={hintsPerLevel}
                            onChange={(e) => setHintsPerLevel(Number(e.target.value))}
                            className="w-full px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white font-bold outline-none"
                          >
                            {[0, 1, 2, 3, 5].map((n) => (
                              <option key={n} value={n}>
                                {n} lần
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="text-slate-400 font-bold block mb-1">Đảo màn / màn</label>
                          <select
                            value={shufflesPerLevel}
                            onChange={(e) => setShufflesPerLevel(Number(e.target.value))}
                            className="w-full px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white font-bold outline-none"
                          >
                            {[0, 1, 2, 3, 5].map((n) => (
                              <option key={n} value={n}>
                                {n} lần
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Stage-by-stage gravity selection */}
                      <div className="space-y-1.5 pt-1">
                        <div className="text-[11px] font-bold text-slate-400">
                          Kiểu chơi từng màn ({stages.length} màn):
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {stages.map((st, idx) => (
                            <div key={idx} className="flex items-center gap-1.5 bg-slate-950/60 border border-slate-800 rounded-lg px-2 py-1">
                              <span className="text-[10px] font-black text-amber-300 shrink-0">
                                Màn {idx + 1}:
                              </span>
                              <select
                                value={st}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setStages((prev) => prev.map((x, i) => (i === idx ? val : x)));
                                }}
                                className="flex-1 bg-transparent text-[11px] text-white font-bold outline-none"
                              >
                                {GRAVITY_OPTIONS.map((g) => (
                                  <option key={g.id} value={g.id} className="bg-slate-900">
                                    {g.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400 font-bold">Màn bắt đầu:</span>
                        <div className="flex gap-1">
                          {[1, 2, 3, 4, 5, 6].map((lv) => (
                            <button
                              key={lv}
                              type="button"
                              onClick={() => setStartLevel(lv)}
                              className={`w-6 h-6 rounded-lg font-bold border cursor-pointer ${
                                startLevel === lv
                                  ? 'bg-sky-400 text-slate-950 border-sky-300'
                                  : 'bg-slate-800 border-slate-700 text-slate-300'
                              }`}
                            >
                              {lv}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        onClick={handleCreateRoom}
                        disabled={roomLoading}
                        className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <PlusCircle className="w-4 h-4" />
                        <span>{roomLoading ? 'Đang tạo...' : 'Tạo phòng PvP'}</span>
                      </button>
                    </div>

                    {/* Join Room by Code */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        joinRoomByCode(joinCode);
                      }}
                      className="rounded-2xl bg-slate-900/75 border border-slate-700 p-3 space-y-2"
                    >
                      <div className="text-xs font-extrabold text-white">Vào bằng mã phòng</div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={joinCode}
                          onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="Mã 4 số"
                          className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white font-mono tracking-widest outline-none focus:border-sky-400"
                        />
                        <button
                          type="submit"
                          disabled={roomLoading || joinCode.length < 4}
                          className="px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-40 text-slate-950 font-extrabold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>Vào</span>
                        </button>
                      </div>
                    </form>

                    {/* Open Rooms List */}
                    <div className="rounded-2xl bg-slate-900/75 border border-slate-700 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-white">
                          Phòng đang trống ({openRooms.length})
                        </span>
                        <button
                          type="button"
                          onClick={fetchOpenRooms}
                          className="text-[11px] font-bold text-sky-300 hover:text-sky-200 flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className={`w-3 h-3 ${loadingRooms ? 'animate-spin' : ''}`} />
                          <span>Làm mới</span>
                        </button>
                      </div>
                      {openRooms.length === 0 ? (
                        <p className="text-[11px] text-slate-400 text-center py-2">
                          Chưa có phòng nào đang chờ. Hãy tạo phòng mới!
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-[140px] overflow-y-auto">
                          {openRooms.map((r) => (
                            <div
                              key={r.code}
                              className="rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2 flex items-center justify-between text-xs"
                            >
                              <div>
                                <span className="font-black text-amber-300 font-mono mr-2">
                                  #{r.code}
                                </span>
                                <span className="font-bold text-white">{r.hostName}</span>
                                <span className="text-[10px] text-slate-400 ml-1.5">
                                  ({r.playerCount || 1}/{r.maxPlayers || 5} • {(r.durationSec || 180) / 60}p)
                                </span>
                              </div>
                              <button
                                type="button"
                                disabled={roomLoading}
                                onClick={() => joinRoomByCode(r.code)}
                                className="px-3 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-[11px] cursor-pointer"
                              >
                                Vào ngay
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}

                {roomError && (
                  <p className="text-xs font-semibold text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                    {roomError}
                  </p>
                )}
              </div>
            )}

            {tab === 'history' && (
              <div className="space-y-1.5 max-h-[260px] overflow-y-auto">
                {!user.matches || user.matches.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    Chưa có trận PvP nào.
                  </p>
                ) : (
                  user.matches.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl bg-slate-900/80 border border-slate-800 px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-bold text-white">vs {m.opponent}</span>
                        <div className="text-[10px] text-slate-400">
                          {m.myScore} - {m.oppScore} điểm
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-lg font-extrabold text-[11px] ${
                          m.result === 'win'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : m.result === 'loss'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {m.result === 'win' ? 'Thắng' : m.result === 'loss' ? 'Thua' : 'Hòa'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'leaderboard' && (
              <div className="space-y-1.5 max-h-[260px] overflow-y-auto">
                {leaderboard.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">Chưa có dữ liệu BXH.</p>
                ) : (
                  leaderboard.map((entry, idx) => (
                    <div
                      key={entry.key}
                      className="rounded-xl bg-slate-900/80 border border-slate-800 px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 text-center font-black text-amber-300">
                          #{idx + 1}
                        </span>
                        <span className="font-bold text-white">{entry.name}</span>
                      </div>
                      <div className="font-bold text-[11px]">
                        <span className="text-emerald-400">{entry.wins}W</span> /{' '}
                        <span className="text-rose-400">{entry.losses}L</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
