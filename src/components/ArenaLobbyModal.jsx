import React, { useEffect, useRef, useState } from 'react';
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
  Play,
  CheckCircle2,
  Users,
} from 'lucide-react';
import {
  apiLoginOrRegister,
  apiArenaRoom,
  apiGetArenaRoom,
  apiGetArenaOpenRooms,
  saveLocalUser,
} from '../utils/onlineApi';
import PvpChatBox from './PvpChatBox';
import { playJoinSound } from '../utils/soundEffects';

const GAME_META = {
  minesweeper: { title: 'Dò Mìn PvP', defaultDur: 300, durations: [180, 300, 420] },
  g2048: { title: '2048 PvP', defaultDur: 240, durations: [180, 240, 300] },
  zuma: { title: 'Bắn Bi Ếch PvP', defaultDur: 300, durations: [180, 300, 420] },
  goldminer: { title: 'Đào Vàng PvP', defaultDur: 180, durations: [120, 180, 300] },
  flappy: { title: 'Flappy Bird PvP', defaultDur: 180, durations: [120, 180, 300] },
  bejeweled: { title: 'Xếp Kim Cương PvP', defaultDur: 180, durations: [120, 180, 300] },
};

export default function ArenaLobbyModal({
  game,
  user,
  onUserChange,
  room,
  onRoomStarted,
  initialRoomCode = '',
  onClose,
}) {
  const meta = GAME_META[game] || { title: 'Đấu PvP', defaultDur: 300, durations: [180, 300, 420] };
  const [nameInput, setNameInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [maxPlayers, setMaxPlayers] = useState(5);
  const [durationSec, setDurationSec] = useState(meta.defaultDur);
  const [levelId, setLevelId] = useState('medium');
  const [mode, setMode] = useState('race');
  const [obstacles, setObstacles] = useState(true);

  const [roomLoading, setRoomLoading] = useState(false);
  const [roomError, setRoomError] = useState('');
  const [waitingRoom, setWaitingRoom] = useState(
    room?.status === 'waiting' || room?.status === 'countdown' ? room : null
  );
  const [chatMessages, setChatMessages] = useState([]);
  const [countdownSec, setCountdownSec] = useState(null);
  const [openRooms, setOpenRooms] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [copied, setCopied] = useState(false);
  const prevCountRef = useRef(room?.players?.length || 1);

  useEffect(() => {
    setWaitingRoom(room?.status === 'waiting' || room?.status === 'countdown' ? room : null);
  }, [room]);

  const fetchOpenRooms = async () => {
    setLoadingRooms(true);
    try {
      const list = await apiGetArenaOpenRooms(game);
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
    if (!waitingRoom || (waitingRoom.status !== 'waiting' && waitingRoom.status !== 'countdown')) return;
    const timer = setInterval(async () => {
      try {
        const data = await apiGetArenaRoom(game, waitingRoom.code);
        if (Array.isArray(data?.chat)) setChatMessages(data.chat);
        if (data?.room) {
          const cnt = data.room.players?.length || 0;
          if (cnt > prevCountRef.current) playJoinSound();
          prevCountRef.current = cnt;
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
  }, [waitingRoom, game, onRoomStarted]);

  useEffect(() => {
    if (waitingRoom?.status !== 'countdown' || !waitingRoom?.countdownEndAt) {
      setCountdownSec(null);
      return;
    }
    const updateCd = () => {
      setCountdownSec(Math.max(1, Math.ceil((waitingRoom.countdownEndAt - Date.now()) / 1000)));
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
    try {
      const data = await apiArenaRoom({
        action: 'create',
        game,
        userKey: user.key,
        userName: user.name,
        maxPlayers: Math.max(2, Math.min(30, Number(maxPlayers) || 5)),
        config: {
          durationSec: Math.max(30, Math.min(1800, Number(durationSec) || meta.defaultDur)),
          levelId,
          mode,
          obstacles,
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
      const data = await apiArenaRoom({
        action: 'join',
        game,
        code: String(targetCode).trim(),
        userKey: user.key,
        userName: user.name,
      });
      setWaitingRoom(data.room);
    } catch (err) {
      setRoomError(err.message);
      fetchOpenRooms();
    } finally {
      setRoomLoading(false);
    }
  };

  const isHost = waitingRoom?.players?.[0]?.key === user?.key;
  const myPlayer = waitingRoom?.players?.find((p) => p.key === user?.key);
  const allOthersReady = (waitingRoom?.players || []).every((p) => p.isHost || p.ready);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-[450px] rounded-3xl bg-[#1E293B] border border-amber-400/40 p-5 space-y-4 shadow-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-base text-white flex items-center gap-2">
            <Swords className="w-5 h-5 text-amber-400" />
            <span>{meta.title}</span>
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
            <div className="rounded-2xl bg-slate-900/80 border border-slate-700 p-3 text-xs text-slate-300">
              Chỉ cần nhập <strong className="text-white">Tên của bạn</strong> để tạo phòng hoặc vào phòng PvP!
            </div>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Tên của bạn (VD: Duchv)"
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
              <div className="rounded-2xl bg-indigo-950/60 border border-amber-400/50 p-4 space-y-3">
                {waitingRoom.status === 'countdown' && countdownSec !== null && (
                  <div className="rounded-2xl bg-amber-400/20 border border-amber-400/60 p-3 text-center animate-pulse">
                    <div className="text-[11px] font-extrabold uppercase text-amber-200">
                      Trận đấu bắt đầu sau
                    </div>
                    <div className="text-4xl font-black text-amber-300 font-mono">{countdownSec}s</div>
                  </div>
                )}

                <div className="text-center">
                  <div className="text-xs font-bold text-slate-300">
                    Mã phòng ({waitingRoom.players?.length || 1}/{waitingRoom.maxPlayers} người)
                  </div>
                  <div className="text-4xl font-black tracking-[0.25em] text-amber-300 font-mono mt-1">
                    {waitingRoom.code}
                  </div>
                </div>

                <div className="space-y-1.5">
                  {(waitingRoom.players || []).map((p, idx) => (
                    <div
                      key={p.key}
                      className="rounded-xl bg-slate-900/80 border border-slate-700/80 px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <span className="font-bold text-white">
                        #{idx + 1} {p.name}
                        {p.key === user.key ? ' (Bạn)' : ''}
                      </span>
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

                <PvpChatBox
                  messages={chatMessages}
                  currentUserKey={user.key}
                  title="Chat phòng chờ"
                  heightClass="h-[110px]"
                  onSend={async (text) => {
                    const d = await apiArenaRoom({
                      action: 'chat',
                      game,
                      code: waitingRoom.code,
                      userKey: user.key,
                      userName: user.name,
                      text,
                    });
                    if (Array.isArray(d?.chat)) setChatMessages(d.chat);
                  }}
                />

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={async () => {
                      const url = `${window.location.origin}/?arenaGame=${game}&arenaRoom=${waitingRoom.code}`;
                      await navigator.clipboard?.writeText(`Đấu ${meta.title}! Mã phòng: ${waitingRoom.code}\n${url}`).catch(() => {});
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1600);
                    }}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Đã copy!' : 'Copy link'}</span>
                  </button>

                  {isHost ? (
                    <button
                      disabled={
                        roomLoading ||
                        waitingRoom.status === 'countdown' ||
                        (waitingRoom.players?.length || 0) < 2 ||
                        !allOthersReady
                      }
                      onClick={async () => {
                        setRoomError('');
                        setRoomLoading(true);
                        try {
                          const d = await apiArenaRoom({
                            action: 'start',
                            game,
                            code: waitingRoom.code,
                            userKey: user.key,
                          });
                          if (d?.room) setWaitingRoom(d.room);
                        } catch (err) {
                          setRoomError(err.message);
                        } finally {
                          setRoomLoading(false);
                        }
                      }}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-45 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      <span>{waitingRoom.status === 'countdown' ? `${countdownSec}s` : 'Bắt đầu (5s)'}</span>
                    </button>
                  ) : (
                    <button
                      disabled={waitingRoom.status === 'countdown'}
                      onClick={async () => {
                        try {
                          const d = await apiArenaRoom({
                            action: 'toggle_ready',
                            game,
                            code: waitingRoom.code,
                            userKey: user.key,
                          });
                          if (d?.room) setWaitingRoom(d.room);
                        } catch {}
                      }}
                      className={`flex-1 py-2.5 px-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer ${
                        myPlayer?.ready
                          ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-300'
                          : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{myPlayer?.ready ? 'Đã sẵn sàng' : 'Sẵn sàng'}</span>
                    </button>
                  )}

                  <button
                    onClick={async () => {
                      const code = waitingRoom.code;
                      setWaitingRoom(null);
                      await apiArenaRoom({ action: 'leave', game, code, userKey: user.key }).catch(() => {});
                    }}
                    className="px-3 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                  >
                    {isHost ? 'Hủy' : 'Rời'}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="rounded-2xl bg-slate-900/75 border border-slate-700 p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-white">Cài đặt phòng</span>
                    <span className="text-slate-400 font-bold flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> Tối đa {maxPlayers} người
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <label className="text-slate-400 font-bold block mb-1">Số người (2–30)</label>
                      <div className="flex gap-1">
                        {[2, 5, 10].map((n) => (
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
                          max={30}
                          value={maxPlayers}
                          onChange={(e) => setMaxPlayers(e.target.value)}
                          className="w-12 px-1 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold text-center outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-slate-400 font-bold block mb-1">Thời gian (giây)</label>
                      <div className="flex gap-1">
                        {meta.durations.map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => setDurationSec(sec)}
                            className={`px-1.5 py-1 rounded-lg font-bold border cursor-pointer ${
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
                          max={1800}
                          value={durationSec}
                          onChange={(e) => setDurationSec(e.target.value)}
                          className="w-14 px-1 py-1 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold text-center outline-none"
                        />
                      </div>
                    </div>

                    {game === 'minesweeper' && (
                      <div className="col-span-2">
                        <label className="text-slate-400 font-bold block mb-1">Độ khó bảng mìn</label>
                        <div className="grid grid-cols-4 gap-1">
                          {[
                            { id: 'easy', label: '9×9' },
                            { id: 'medium', label: '12×12' },
                            { id: 'hard', label: '16×16' },
                            { id: 'extreme', label: '16×22' },
                          ].map((lv) => (
                            <button
                              key={lv.id}
                              type="button"
                              onClick={() => setLevelId(lv.id)}
                              className={`py-1 rounded-lg font-bold border cursor-pointer ${
                                levelId === lv.id
                                  ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                                  : 'bg-slate-800 border-slate-700 text-slate-300'
                              }`}
                            >
                              {lv.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {game === 'zuma' && (
                      <div className="col-span-2">
                        <label className="text-slate-400 font-bold block mb-1">Chế độ Bắn Bi Ếch</label>
                        <div className="grid grid-cols-2 gap-1">
                          <button
                            type="button"
                            onClick={() => setMode('race')}
                            className={`py-1 rounded-lg font-bold border cursor-pointer ${
                              mode === 'race'
                                ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                                : 'bg-slate-800 border-slate-700 text-slate-300'
                            }`}
                          >
                            Phá hết bi nhanh nhất
                          </button>
                          <button
                            type="button"
                            onClick={() => setMode('survival')}
                            className={`py-1 rounded-lg font-bold border cursor-pointer ${
                              mode === 'survival'
                                ? 'bg-rose-400 text-slate-950 border-rose-300'
                                : 'bg-slate-800 border-slate-700 text-slate-300'
                            }`}
                          >
                            Sinh tồn (trụ cuối cùng)
                          </button>
                        </div>
                      </div>
                    )}

                    {(game === 'g2048' || game === 'bejeweled' || game === 'zuma') && (
                      <label className="col-span-2 flex items-center gap-2 text-slate-300 font-bold cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={obstacles}
                          onChange={(e) => setObstacles(e.target.checked)}
                          className="accent-amber-400 w-3.5 h-3.5"
                        />
                        <span>Bật gửi cản trở / gây nhiễu sang bàn đối thủ</span>
                      </label>
                    )}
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
                      className="text-[11px] font-bold text-sky-300 flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingRooms ? 'animate-spin' : ''}`} />
                      <span>Làm mới</span>
                    </button>
                  </div>
                  {openRooms.length === 0 ? (
                    <p className="text-[11px] text-slate-400 text-center py-2">
                      Chưa có phòng nào đang chờ.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-[120px] overflow-y-auto">
                      {openRooms.map((r) => (
                        <div
                          key={r.code}
                          className="rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2 flex items-center justify-between text-xs"
                        >
                          <div>
                            <span className="font-black text-amber-300 font-mono mr-2">#{r.code}</span>
                            <span className="font-bold text-white">{r.hostName}</span>
                            <span className="text-[10px] text-slate-400 ml-1">
                              ({r.playerCount}/{r.maxPlayers})
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => joinRoomByCode(r.code)}
                            className="px-3 py-1 rounded-lg bg-emerald-400 text-slate-950 font-extrabold text-[11px] cursor-pointer"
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
