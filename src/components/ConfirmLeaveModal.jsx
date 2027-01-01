import React from 'react';
import { AlertTriangle } from 'lucide-react';

export default function ConfirmLeaveModal({ open, onConfirm, onCancel }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-[340px] rounded-3xl bg-[#1E293B] border border-rose-400/50 p-5 text-center space-y-4 shadow-2xl">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6 text-rose-400" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-black text-white">Xác nhận thoát trận?</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Nếu thoát giữa chừng, bạn sẽ bị tính thua và đối thủ sẽ thấy trạng thái bạn đã thoát game.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
          >
            Ở lại chơi
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-xs cursor-pointer"
          >
            Xác nhận thoát
          </button>
        </div>
      </div>
    </div>
  );
}
