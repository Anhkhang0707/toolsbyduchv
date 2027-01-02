import React, { useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, Layers } from 'lucide-react';
import AppsPortal from './components/AppsPortal';
import HomeView from './components/HomeView';
import SessionDetailView from './components/SessionDetailView';
import SettlementModal from './components/SettlementModal';
import ContactsModal from './components/ContactsModal';
import WerewolfApp from './components/werewolf/WerewolfApp';
import DecisionWheelApp from './components/DecisionWheelApp';
import PikachuGame from './components/PikachuGame';
import SudokuGame from './components/SudokuGame';
import Game2048 from './components/Game2048';
import MinesweeperGame from './components/MinesweeperGame';
import ChessGame from './components/ChessGame';
import XiangqiGame from './components/XiangqiGame';
import CaroGame from './components/CaroGame';
import SokobanGame from './components/SokobanGame';
import HashiGame from './components/HashiGame';
import AppleWormGame from './components/AppleWormGame';
import ZumaGame from './components/ZumaGame';
import GoldMinerGame from './components/GoldMinerGame';
import FlappyBirdGame from './components/FlappyBirdGame';
import BejeweledGame from './components/BejeweledGame';
import { DEFAULT_CONTACTS, INITIAL_SESSIONS } from './data/templates';
import { formatVietnamDateWithWeekday, getVietnamDateISO } from './utils/splitLogic';
import { normalizeMemberKey } from './utils/qrStorage';

const STORAGE_KEYS = {
  SESSIONS: 'chiabill_pro_sessions_v2',
  CONTACTS: 'chiabill_pro_contacts_v1',
  MEMBER_QRS: 'chiabill_pro_member_qrs_v1',
};

const ENTRY_APP = import.meta.env.VITE_ENTRY_APP || 'portal';
const IS_STUDIO_MODE = import.meta.env.VITE_APP_MODE === 'studio';

export default function App() {
  const [currentApp, setCurrentApp] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('pikaRoom')) return 'pikachu';
      const pvpGame = params.get('pvpGame');
      if (pvpGame && ['chess', 'xiangqi', 'caro', 'minesweeper'].includes(pvpGame)) {
        return pvpGame;
      }
      const arenaGame = params.get('arenaGame');
      if (arenaGame && ['minesweeper', 'g2048', 'zuma', 'goldminer', 'flappy', 'bejeweled'].includes(arenaGame)) {
        return arenaGame === 'g2048' ? 'game2048' : arenaGame;
      }
    }
    return ENTRY_APP;
  }); // 'portal' | 'chiabill' | 'werewolf' | 'scoreboard' | 'cardscore'

  const [sessions, setSessions] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SESSIONS);
      return saved ? JSON.parse(saved) : INITIAL_SESSIONS;
    } catch {
      return INITIAL_SESSIONS;
    }
  });

  const [contacts, setContacts] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CONTACTS);
      return saved ? JSON.parse(saved) : DEFAULT_CONTACTS;
    } catch {
      return DEFAULT_CONTACTS;
    }
  });

  const [memberQrs, setMemberQrs] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MEMBER_QRS);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [draftSession, setDraftSession] = useState(null);
  const [originalSnapshot, setOriginalSnapshot] = useState('');
  const [showSavePrompt, setShowSavePrompt] = useState(false);
  const [showSettlement, setShowSettlement] = useState(false);
  const [showContacts, setShowContacts] = useState(false);
  const [scoreboardFull, setScoreboardFull] = useState(false);

  useEffect(() => {
    const onMessage = (event) => {
      if (event?.data?.type === 'SCOREBOARD_SCORE_ONLY') {
        setScoreboardFull(!!event.data.enabled);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (currentApp !== 'scoreboard') setScoreboardFull(false);
  }, [currentApp]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(sessions));
    } catch {
      // ignore storage quota errors
    }
  }, [sessions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(contacts));
    } catch {
      // ignore storage quota errors
    }
  }, [contacts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.MEMBER_QRS, JSON.stringify(memberQrs));
    } catch {
      // ignore storage quota errors
    }
  }, [memberQrs]);

  const handleSaveMemberQr = (memberName, qrDataUrl) => {
    const key = normalizeMemberKey(memberName);
    if (!key) return;
    setMemberQrs((prev) => {
      if (!qrDataUrl) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return { ...prev, [key]: qrDataUrl };
    });
  };

  const activeSession = draftSession;

  const handleCreateFromTemplate = (template) => {
    const dateStr = getVietnamDateISO();
    const fullDateLabel = formatVietnamDateWithWeekday(dateStr);

    const newSession = {
      id: `session-${Date.now()}`,
      templateId: template.id,
      title: `${template.defaultTitle} - ${fullDateLabel}`,
      date: dateStr,
      isSettled: false,
      members: [],
      expenses: template.createDefaultExpenses([]),
    };

    setOriginalSnapshot('');
    setDraftSession(newSession);
  };

  const handleSelectSession = (id) => {
    const found = sessions.find((s) => s.id === id);
    if (!found) return;
    setOriginalSnapshot(JSON.stringify(found));
    setDraftSession(JSON.parse(JSON.stringify(found)));
  };

  const handleUpdateSession = (updated) => {
    setDraftSession(updated);
  };

  const handleRequestBack = () => {
    if (!draftSession) return;
    const isExisting = sessions.some((s) => s.id === draftSession.id);
    if (isExisting && JSON.stringify(draftSession) === originalSnapshot) {
      setDraftSession(null);
      return;
    }
    setShowSavePrompt(true);
  };

  const handleConfirmSaveDraft = () => {
    if (!draftSession) return;
    setSessions((prev) => {
      const exists = prev.some((s) => s.id === draftSession.id);
      if (exists) {
        return prev.map((s) => (s.id === draftSession.id ? draftSession : s));
      }
      return [draftSession, ...prev];
    });
    setShowSavePrompt(false);
    setDraftSession(null);
  };

  const handleDiscardDraft = () => {
    setShowSavePrompt(false);
    setDraftSession(null);
  };

  const handleDeleteSession = (id) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (draftSession?.id === id) {
      setDraftSession(null);
    }
  };

  const isPortal = currentApp === 'portal';
  const GAME_IDS = new Set([
    'pikachu',
    'sudoku',
    'game2048',
    'minesweeper',
    'chess',
    'xiangqi',
    'caro',
    'sokoban',
    'hashi',
    'appleworm',
    'zuma',
    'goldminer',
    'flappy',
    'bejeweled',
  ]);
  const isWideApp = currentApp === 'scoreboard' || GAME_IDS.has(currentApp);

  return (
    <div
      className={`min-h-screen bg-[#060911] flex justify-center ${
        isWideApp || isPortal ? 'sm:py-0 sm:px-0 md:py-3 md:px-4' : 'sm:py-6 sm:px-4'
      }`}
    >
      {/* Responsive Container: Mobile 1-col / Desktop wide full-fit for Portal & Games */}
      <div
        className={`w-full min-h-screen bg-[#0F172A] flex flex-col relative overflow-x-clip ${
          isPortal || GAME_IDS.has(currentApp)
            ? 'max-w-[440px] md:max-w-[96vw] xl:max-w-7xl md:min-h-[calc(100vh-1.5rem)] md:rounded-[24px] md:border md:border-slate-800/90 md:shadow-[0_20px_80px_rgba(0,0,0,0.75)]'
            : currentApp === 'scoreboard'
            ? 'max-w-[960px] sm:min-h-screen md:rounded-[28px] md:border md:border-slate-800/90'
            : 'max-w-[440px] md:max-w-[520px] sm:min-h-[820px] sm:rounded-[36px] sm:border sm:border-slate-800/90 sm:shadow-[0_20px_80px_rgba(0,0,0,0.75)]'
        }`}
      >
        {/* Top Portal Switcher Bar when inside an app (chỉ hiện ở bản Portal/Studio) */}
        {ENTRY_APP === 'portal' && currentApp !== 'portal' && (
          <div className="bg-[#090D16] border-b border-slate-800/90 px-4 py-2 flex items-center justify-between text-xs shrink-0">
            <button
              onClick={() => setCurrentApp('portal')}
              className="inline-flex items-center gap-1.5 text-slate-300 hover:text-lime-400 font-semibold transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <Layers className="w-3.5 h-3.5 text-lime-400" />
              <span>{IS_STUDIO_MODE ? 'Studio Duchv' : 'ToolsbyDuchv'}</span>
            </button>

            <div className="flex items-center gap-1.5">
              {(currentApp === 'scoreboard' || currentApp === 'cardscore') && (
                <a
                  href={
                    currentApp === 'scoreboard'
                      ? './apps/bang-ty-so.html'
                      : './apps/tinh-diem-bai.html'
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:underline font-medium mr-1"
                >
                  <span>Toàn màn hình</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <select
                value={currentApp}
                onChange={(e) => setCurrentApp(e.target.value)}
                className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-semibold outline-none cursor-pointer"
              >
                <option value="chiabill">💸 ChiaBill Pro</option>
                <option value="werewolf">🐺 Quản Trò Ma Sói</option>
                <option value="scoreboard">🏆 Bảng Tỷ Số</option>
                <option value="cardscore">🃏 Tính Điểm Bài</option>
                <option value="decision">🎯 Vòng Quay May Mắn</option>
                <option value="pikachu">⚡ Pikachu</option>
                <option value="sudoku">🔢 Sudoku</option>
                <option value="game2048">🟨 2048</option>
                <option value="minesweeper">💣 Dò Mìn</option>
                <option value="chess">♟️ Cờ Vua</option>
                <option value="xiangqi">🏮 Cờ Tướng</option>
                <option value="caro">⭕ Cờ Caro</option>
                <option value="sokoban">📦 Sokoban</option>
                <option value="hashi">🌉 Hashiwokakero</option>
                <option value="appleworm">🍎 Sâu Ăn Táo</option>
                <option value="zuma">🐸 Bắn Bi Ếch</option>
                <option value="goldminer">⛏️ Đào Vàng</option>
                <option value="flappy">🐦 Flappy Bird</option>
                <option value="bejeweled">💎 Xếp Kim Cương</option>
              </select>
            </div>
          </div>
        )}

        {currentApp === 'portal' && (
          <AppsPortal
            isStudioMode={IS_STUDIO_MODE}
            onOpenApp={(appId) => {
              setCurrentApp(appId);
              if (appId === 'chiabill') setDraftSession(null);
            }}
          />
        )}

        {currentApp === 'werewolf' && <WerewolfApp contacts={contacts} />}

        {currentApp === 'decision' && <DecisionWheelApp contacts={contacts} />}

        {currentApp === 'pikachu' && <PikachuGame />}

        {currentApp === 'sudoku' && <SudokuGame />}

        {currentApp === 'game2048' && <Game2048 />}

        {currentApp === 'minesweeper' && <MinesweeperGame />}

        {currentApp === 'chess' && <ChessGame />}

        {currentApp === 'xiangqi' && <XiangqiGame />}

        {currentApp === 'caro' && <CaroGame />}

        {currentApp === 'sokoban' && <SokobanGame />}

        {currentApp === 'hashi' && <HashiGame />}

        {currentApp === 'appleworm' && <AppleWormGame />}
        {currentApp === 'zuma' && <ZumaGame />}
        {currentApp === 'goldminer' && <GoldMinerGame />}
        {currentApp === 'flappy' && <FlappyBirdGame />}
        {currentApp === 'bejeweled' && <BejeweledGame />}

        {currentApp === 'scoreboard' && (
          <div className="flex-1 flex flex-col min-h-[calc(100dvh-44px)]">
            <iframe
              src="./apps/bang-ty-so.html"
              title="Bảng Tỷ Số"
              allowFullScreen
              allow="fullscreen; screen-wake-lock"
              className={
                scoreboardFull
                  ? 'fixed inset-0 z-50 w-screen h-dvh border-0 bg-[#122821]'
                  : 'w-full flex-1 border-0 bg-[#122821]'
              }
            />
          </div>
        )}

        {currentApp === 'cardscore' && (
          <div className="flex-1 flex flex-col min-h-[760px]">
            <iframe
              src="./apps/tinh-diem-bai.html"
              title="Tính Điểm Bài"
              className="w-full flex-1 border-0 bg-[#0B1120]"
            />
          </div>
        )}

        {currentApp === 'chiabill' && (
          <>
            {activeSession ? (
              <SessionDetailView
                session={activeSession}
                contacts={contacts}
                memberQrs={memberQrs}
                onSaveMemberQr={handleSaveMemberQr}
                onBack={handleRequestBack}
                onUpdateSession={handleUpdateSession}
                onOpenSettlement={() => setShowSettlement(true)}
              />
            ) : (
              <HomeView
                sessions={sessions}
                onSelectSession={handleSelectSession}
                onCreateFromTemplate={handleCreateFromTemplate}
                onDeleteSession={handleDeleteSession}
                onOpenContacts={() => setShowContacts(true)}
              />
            )}

            {showSavePrompt && activeSession && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
                <div className="w-full max-w-[360px] rounded-3xl bg-[#1E293B] border border-slate-700 p-5 space-y-4 shadow-2xl">
                  <div>
                    <h3 className="font-extrabold text-base text-white">
                      {sessions.some((s) => s.id === activeSession.id)
                        ? 'Lưu thay đổi?'
                        : 'Lưu nháp buổi này?'}
                    </h3>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                      Bạn có muốn lưu lại thông tin thành viên và chi phí của{' '}
                      <span className="text-white font-semibold">{activeSession.title}</span> để
                      xem hoặc chỉnh tiếp sau không?
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={handleDiscardDraft}
                      className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold text-xs cursor-pointer transition"
                    >
                      Không lưu
                    </button>
                    <button
                      onClick={handleConfirmSaveDraft}
                      className="py-2.5 px-3 rounded-xl bg-lime-400 hover:bg-lime-300 text-slate-950 font-extrabold text-xs cursor-pointer transition"
                    >
                      Lưu nháp
                    </button>
                  </div>
                </div>
              </div>
            )}

            {showSettlement && activeSession && (
              <SettlementModal
                session={activeSession}
                memberQrs={memberQrs}
                onClose={() => setShowSettlement(false)}
              />
            )}

            {showContacts && (
              <ContactsModal
                contacts={contacts}
                memberQrs={memberQrs}
                onSaveMemberQr={handleSaveMemberQr}
                onUpdateContacts={setContacts}
                onClose={() => setShowContacts(false)}
              />
            )}
          </>
        )}

        {/* Bottom Native Tab Bar khi chạy trong APK Studio Duchv */}
        {IS_STUDIO_MODE && (
          <nav
            aria-label="Điều hướng Studio Duchv"
            className="sticky bottom-0 z-40 mt-auto bg-[#090D16]/95 backdrop-blur-md border-t border-slate-800/90 px-2 py-1.5 grid grid-cols-5 gap-1 shrink-0"
          >
            {[
              { id: 'portal', label: 'Studio', emoji: '🏠' },
              { id: 'chiabill', label: 'ChiaBill', emoji: '💸' },
              { id: 'werewolf', label: 'Ma Sói', emoji: '🐺' },
              { id: 'scoreboard', label: 'Tỷ Số', emoji: '🏆' },
              { id: 'cardscore', label: 'Điểm Bài', emoji: '🃏' },
            ].map((tab) => {
              const active = currentApp === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setCurrentApp(tab.id);
                    if (tab.id === 'chiabill') setDraftSession(null);
                  }}
                  className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl transition-all duration-200 cursor-pointer ${
                    active
                      ? 'bg-lime-400/15 text-lime-300 border border-lime-400/35 shadow-[0_0_14px_rgba(132,204,22,0.18)] -translate-y-0.5'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                  }`}
                >
                  <span className="text-base leading-none">{tab.emoji}</span>
                  <span className="text-[10px] font-bold mt-1 truncate max-w-full">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
}
