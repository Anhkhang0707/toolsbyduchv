import React, { useRef, useState } from 'react';
import { X, UserPlus, Trash2, Users, QrCode, ImagePlus } from 'lucide-react';
import { compressQrImage, getMemberQr } from '../utils/qrStorage';

export default function ContactsModal({
  contacts,
  memberQrs,
  onSaveMemberQr,
  onUpdateContacts,
  onClose,
}) {
  const [name, setName] = useState('');
  const [uploadingFor, setUploadingFor] = useState(null);
  const fileInputRef = useRef(null);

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

  const triggerQrUpload = (memberName) => {
    setUploadingFor(memberName);
    fileInputRef.current?.click();
  };

  const handleQrFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !uploadingFor) return;
    try {
      const dataUrl = await compressQrImage(file);
      onSaveMemberQr(uploadingFor, dataUrl);
    } catch {
      // ignore invalid image
    } finally {
      setUploadingFor(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-[400px] rounded-3xl bg-[#1E293B] border border-slate-700 p-5 space-y-4 shadow-2xl">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleQrFileChange}
          className="hidden"
        />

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
          Lưu tên &amp; ảnh mã QR ngân hàng của bạn bè để dùng chung cho mọi buổi chơi.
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

        <div className="max-h-64 overflow-y-auto space-y-2">
          {contacts.map((c) => {
            const qrUrl = getMemberQr(memberQrs, c);
            return (
              <div
                key={c}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900/70 border border-slate-800"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {qrUrl ? (
                    <img
                      src={qrUrl}
                      alt={`QR ${c}`}
                      className="w-8 h-8 rounded-lg object-cover bg-white p-0.5 border border-cyan-400/50 shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-500 shrink-0">
                      <QrCode className="w-4 h-4" />
                    </div>
                  )}
                  <span className="text-sm font-medium text-slate-200 truncate">{c}</span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => triggerQrUpload(c)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border cursor-pointer transition ${
                      qrUrl
                        ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300 hover:bg-cyan-500/25'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-cyan-400/50'
                    }`}
                  >
                    <ImagePlus className="w-3 h-3" />
                    <span>{qrUrl ? 'Đổi QR' : 'Thêm QR'}</span>
                  </button>

                  {qrUrl && (
                    <button
                      onClick={() => onSaveMemberQr(c, '')}
                      title="Xóa mã QR"
                      className="p-1 text-slate-500 hover:text-amber-400 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    onClick={() => handleRemove(c)}
                    title="Xóa khỏi danh bạ"
                    className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
