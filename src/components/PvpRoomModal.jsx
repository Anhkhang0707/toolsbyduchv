import React, { useEffect, useState } from 'react';
import {
  Swords,
  UserCheck,
  LogOut,
  Copy,
  Check,
  X,
  PlusCircle,
  LogIn,
  RefreshCw,
} from 'lucide-react';
import {
  apiLoginOrRegister,
  apiPvpRoom,
  apiGetPvpRoom,
  apiGetPvpOpenRooms,
  saveLocalUser,
} from '../utils/onlineApi';
import { playJoinSound } from '../utils/soundEffects';

const GAME_TITLES = {
  chess: 'Cờ Vua 1vs1',
  xiangqi: 'Cờ Tướng 1vs1',
  caro: 'Cờ Caro 1vs1',
  minesweeper: 'Dò Mìn 1vs1',
};

export default function PvpRoomModal({
  game,
  user,
  onUserChange,
  onRoomStarted,
  initialRoomCode = '',
  initialBoard = null,
  onClose,
}) {
  const [nameInput, setNameInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [durationSec, setDurationSec] = useState(300);
  const [mineLevel, setMineLevel] = useState('easy');
  const [roomLoading, setRoomLoading] = useState(false);
  const [roomError, setRoomError] = useState('');
  const [waitingRoom, setWaitingRoom] = useState(null);
  const [openRooms, setOpenRooms] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [copied, setCopied] = useState(false);

  const fetchOpenRooms = async () => {
    setLoadingRooms(true);
    try {
      const list = await apiGetPvpOpenRooms(game);
      setOpenRooms(list);
    } catch {
      // ignore
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    if (!user || waitingRoom) return;
    fetchOpenRooms();
    const t = setInterval(fetchOpenRooms, 4000);
    return () => clearInterval(t);
  }, [user, waitingRoom, game]);

  useEffect(() => {
    if (!waitingRoom || waitingRoom.status !== 'waiting') return;
    const timer = setInterval(async () => {
      try {
        const data = await apiGetPvpRoom(game, waitingRoom.code);
        if (data?.room?.status === 'playing') {
          playJoinSound();
          setWaitingRoom(null);
          onRoomStarted(data.room, data.serverNow);
        }
      } catch {
        // ignore
      }
    }, 1200);
    return () => clearInterval(timer);
  }, [waitingRoom, game, onRoomStarted]);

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
      const data = await apiPvpRoom({
        action: 'create',
        game,
        userKey: user.key,
        userName: user.name,
        config:
          game === 'minesweeper'
            ? { levelId: mineLevel, durationSec: 0 }
            : { durationSec },
        initialBoard,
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
      const data = await apiPvpRoom({
        action: 'join',
        game,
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
      await apiPvpRoom({ action: 'cancel', game, code });
    } catch {
      // ignore
    }
  };

  const handleCopyInvite = async () => {
    if (!waitingRoom) return;
    const url = `https://toolsbyduchv.pages.dev/?pvpGame=${game}&pvpRoom=${waitingRoom.code}`;
    try {
      await navigator.clipboard.writeText(
        `Đấu ${GAME_TITLES[game]} với mình nhé! Mã phòng: ${waitingRoom.code}\n${url}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-[420px] rounded-3xl bg-[#1E293B] border border-amber-400/40 p-5 space-y-4 shadow-2xl max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-base text-white flex items-center gap-2">
            <Swords className="w-5 h-5 text-amber-400" />
            <span>{GAME_TITLES[game] || 'Đấu Online 1vs1'}</span>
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
            <div className="rounded-2xl bg-slate-900/80 border border-slate-700 p-3 text-xs text-slate-300 leading-relaxed">
              Chỉ cần nhập <strong className="text-white">Tên của bạn</strong> và mã phòng để vào đấu 1vs1 ngay!
            </div>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Tên của bạn (ví dụ: Duchv)"
              maxLength={20}
              required
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white outline-none focus:border-amber-400"
            />
            {authError && (
              <p className="text-xs font-semibold text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                {authError}
              </p>
            )}
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer"
            >
              {authLoading ? 'Đang vào...' : 'Tiếp tục'}
            </button>
          </form>
        ) : (
          <div className="space-y-3 overflow-y-auto pr-0.5">
            <div className="rounded-2xl bg-slate-900/90 border border-slate-700 px-3 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-amber-300" />
                <span className="text-sm font-black text-white">{user.name}</span>
              </div>
              <button
                onClick={() => {
                  saveLocalUser(null);
                  onUserChange(null);
                  setWaitingRoom(null);
                }}
                title="Đổi tên khác"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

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
                    <span>{copied ? 'Đã copy link!' : 'Copy link mời'}</span>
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
                <div className="rounded-2xl bg-slate-900/75 border border-slate-700 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-white">Tạo phòng 1vs1</span>
                    {game === 'minesweeper' ? (
                      <div className="flex gap-1">
                        {[
                          { id: 'easy', label: '9×9' },
                          { id: 'medium', label: '12×12' },
                          { id: 'hard', label: '14×14' },
                        ].map((lv) => (
                          <button
                            key={lv.id}
                            onClick={() => setMineLevel(lv.id)}
                            className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              mineLevel === lv.id
                                ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                                : 'bg-slate-800 border-slate-700 text-slate-300'
                            }`}
                          >
                            {lv.label}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="flex gap-1">
                        {[
                          { sec: 0, label: 'Tự do' },
                          { sec: 300, label: '5p' },
                          { sec: 600, label: '10p' },
                        ].map((t) => (
                          <button
                            key={t.sec}
                            onClick={() => setDurationSec(t.sec)}
                            className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              durationSec === t.sec
                                ? 'bg-sky-400 text-slate-950 border-sky-300'
                                : 'bg-slate-800 border-slate-700 text-slate-300'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={handleCreateRoom}
                    disabled={roomLoading}
                    className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>{roomLoading ? 'Đang tạo...' : 'Tạo phòng mới'}</span>
                  </button>
                </div>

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
                    <div className="space-y-1.5 max-h-[130px] overflow-y-auto">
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
      </div>
    </div>
  );
}
