import React, { useEffect, useState } from 'react';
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
} from 'lucide-react';
import {
  apiLoginOrRegister,
  apiGetProfile,
  apiGetLeaderboard,
  apiPikachuRoom,
  apiGetOpenRooms,
  apiGetPikachuRoom,
  saveLocalUser,
} from '../utils/onlineApi';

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
  const [durationSec, setDurationSec] = useState(180);
  const [roomLoading, setRoomLoading] = useState(false);
  const [roomError, setRoomError] = useState('');
  const [waitingRoom, setWaitingRoom] = useState(room?.status === 'waiting' ? room : null);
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

  // Poll waiting room until guest joins
  useEffect(() => {
    if (!waitingRoom || waitingRoom.status !== 'waiting') return;
    const timer = setInterval(async () => {
      try {
        const data = await apiGetPikachuRoom(waitingRoom.code);
        if (data?.room?.status === 'playing') {
          setWaitingRoom(null);
          onRoomStarted(data.room, data.serverNow);
        }
      } catch {
        // ignore polling error
      }
    }, 1200);
    return () => clearInterval(timer);
  }, [waitingRoom, onRoomStarted]);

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
    try {
      const data = await apiPikachuRoom({
        action: 'create',
        userKey: user.key,
        userName: user.name,
        durationSec,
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
      onRoomStarted(data.room, data.serverNow);
    } catch (err) {
      setRoomError(err.message);
      fetchOpenRooms();
    } finally {
      setRoomLoading(false);
    }
  };

  const handleCancelWaiting = async () => {
    if (!waitingRoom) return;
    const code = waitingRoom.code;
    setWaitingRoom(null);
    try {
      await apiPikachuRoom({ action: 'cancel', code });
    } catch {
      // ignore
    }
  };

  const handleCopyInvite = async () => {
    if (!waitingRoom) return;
    const url = `https://toolsbyduchv.pages.dev/?pikaRoom=${waitingRoom.code}`;
    try {
      await navigator.clipboard.writeText(
        `Solo Pikachu với mình nhé! Mã phòng: ${waitingRoom.code}\n${url}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-[430px] rounded-3xl bg-[#1E293B] border border-indigo-400/40 p-5 space-y-4 shadow-2xl max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-base text-white flex items-center gap-2">
            <Swords className="w-5 h-5 text-amber-400" />
            <span>Solo Pikachu 1v1</span>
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
              Chỉ cần nhập <strong className="text-white">Tên của bạn</strong> để vào đấu Solo và lưu lịch sử thắng/thua (không cần Email hay mã PIN).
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
              {authLoading ? 'Đang vào sảnh...' : 'Vào sảnh Solo'}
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
                { id: 'play', label: 'Đấu Solo', icon: Swords },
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
                  <div className="rounded-2xl bg-indigo-950/60 border border-amber-400/50 p-4 text-center space-y-3">
                    <div className="text-xs font-bold text-slate-300">
                      Đang chờ đối thủ vào phòng...
                    </div>
                    <div className="text-4xl font-black tracking-[0.25em] text-amber-300 font-mono">
                      {waitingRoom.code}
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={handleCopyInvite}
                        className="flex-1 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        <span>{copied ? 'Đã copy link!' : 'Copy link mời Zalo'}</span>
                      </button>
                      <button
                        onClick={handleCancelWaiting}
                        className="px-3 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Create Room */}
                    <div className="rounded-2xl bg-slate-900/75 border border-slate-700 p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-white">Tạo phòng mới</span>
                        <div className="flex gap-1">
                          {[180, 300].map((sec) => (
                            <button
                              key={sec}
                              onClick={() => setDurationSec(sec)}
                              className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                durationSec === sec
                                  ? 'bg-sky-400 text-slate-950 border-sky-300'
                                  : 'bg-slate-800 border-slate-700 text-slate-300'
                              }`}
                            >
                              {sec / 60} phút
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
                        <span>{roomLoading ? 'Đang tạo...' : 'Tạo phòng Solo'}</span>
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
                                  ({r.durationSec / 60}p)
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
                {(!user.matches || user.matches.length === 0) ? (
                  <p className="text-xs text-slate-400 text-center py-6">
                    Chưa có trận Solo nào.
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
                        <span className="text-emerald-400">{entry.wins}T</span> /{' '}
                        <span className="text-rose-400">{entry.losses}B</span>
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
