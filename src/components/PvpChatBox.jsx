import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { playChatSound } from '../utils/soundEffects';

export default function PvpChatBox({
  messages = [],
  currentUserKey,
  onSend,
  title = 'Trò chuyện',
  heightClass = 'h-[150px]',
}) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef(null);
  const lastMsgIdRef = useRef(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
    const latest = messages[messages.length - 1];
    if (latest && latest.id !== lastMsgIdRef.current) {
      const isInitialLoad = lastMsgIdRef.current === null;
      lastMsgIdRef.current = latest.id;
      if (!isInitialLoad && latest.senderKey !== currentUserKey) {
        playChatSound();
      }
    }
  }, [messages, currentUserKey]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await onSend(trimmed);
      setText('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-2xl bg-slate-900/85 border border-slate-700/80 p-3 flex flex-col gap-2">
      <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-200">
        <MessageCircle className="w-3.5 h-3.5 text-sky-400" />
        <span>{title}</span>
      </div>

      <div
        ref={listRef}
        className={`${heightClass} overflow-y-auto space-y-1.5 pr-1 text-xs bg-slate-950/60 rounded-xl p-2 border border-slate-800`}
      >
        {messages.length === 0 ? (
          <p className="text-[11px] text-slate-500 text-center py-4">
            Chưa có tin nhắn nào. Hãy gửi lời chào!
          </p>
        ) : (
          messages.map((m) => {
            const isMe = m.senderKey === currentUserKey;
            return (
              <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                <span className="text-[10px] font-bold text-slate-400 mb-0.5 px-1">
                  {isMe ? 'Bạn' : m.senderName}
                </span>
                <div
                  className={`max-w-[85%] px-2.5 py-1.5 rounded-xl break-words ${
                    isMe
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'bg-slate-800 text-slate-100 border border-slate-700'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-1.5">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={200}
          placeholder="Nhập tin nhắn..."
          className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus:border-sky-400"
        />
        <button
          type="submit"
          disabled={!text.trim() || sending}
          className="px-3 py-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-40 text-slate-950 font-extrabold text-xs flex items-center gap-1 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Gửi</span>
        </button>
      </form>
    </div>
  );
}
