import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ShieldCheck, X } from 'lucide-react';

interface PinPromptModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: (pin: string) => void;
  onCancel: () => void;
}

export const PinPromptModal: React.FC<PinPromptModalProps> = ({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel,
}) => {
  const [pin, setPin] = useState('7777');

  useEffect(() => {
    if (isOpen) setPin('');
  }, [isOpen]);

  if (!isOpen) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pin.trim()) return;
    onConfirm(pin.trim());
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1F2421]/45 backdrop-blur-xs sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-[#FFFDF9] border border-[#E7DFD2] rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-sm p-6 pb-safe space-y-4 animate-sheet-in"
      >
        <div className="w-10 h-1 rounded-full bg-[#D8CCB8] mx-auto sm:hidden -mt-1 mb-1" />
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#FDF4E3] text-[#A66F1C] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#1F2421]">{title}</h3>
              <p className="text-xs text-[#6B746E] mt-0.5">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-full text-[#6B746E] hover:bg-[#F3EDE2] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 rounded-xl bg-[#FDF4E3] border border-[#EED7A8] text-xs text-[#7D5112]">
          Default demo Steward PIN: <span className="font-mono-code font-bold">7777</span>
        </div>

        <input
          type="password"
          inputMode="numeric"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="Enter Steward PIN"
          className="w-full px-4 py-3 bg-white border border-[#E7DFD2] rounded-xl text-center text-lg font-mono-code tracking-widest focus:outline-none focus:border-[#2F5D46]"
        />

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="py-3 rounded-xl border border-[#D8CCB8] bg-white text-sm font-semibold text-[#59615C] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!pin.trim()}
            className="py-3 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};
