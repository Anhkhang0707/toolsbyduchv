import React, { useState } from 'react';
import { X, UserPlus, Trash2, Users } from 'lucide-react';

export default function ContactsModal({ contacts, onUpdateContacts, onClose }) {
  const [name, setName] = useState('');

  const handleAdd = () => {
    const clean = name.trim();
    if (!clean) return;
    if (contacts.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setName('');
      return;
    }
    onUpdateContacts([...contacts, clean]);
    setName('');
  };

  const handleRemove = (target) => {
    onUpdateContacts(contacts.filter((c) => c !== target));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-[400px] rounded-3xl bg-[#1E293B] border border-slate-700 p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-base text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-cyan-400" />
            Danh bạ nhóm quen
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-400">
          Lưu tên bạn bè hay chơi chung để bấm chọn nhanh 1 chạm khi tạo buổi mới.
        </p>

        <div className="flex gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            placeholder="Nhập tên bạn bè..."
            className="flex-1 bg-slate-900 border border-slate-700 focus:border-cyan-400 rounded-xl px-3.5 py-2 text-sm text-white outline-none"
          />
          <button
            onClick={handleAdd}
            className="px-3.5 py-2 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Lưu
          </button>
        </div>

        <div className="max-h-60 overflow-y-auto space-y-1.5">
          {contacts.map((c) => (
            <div
              key={c}
              className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900/70 border border-slate-800"
            >
              <span className="text-sm font-medium text-slate-200">{c}</span>
              <button
                onClick={() => handleRemove(c)}
                className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
