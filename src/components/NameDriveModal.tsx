import React, { useEffect, useRef, useState } from 'react';
import { Cloud, HardDrive, History, Sparkles, UserCheck, X } from 'lucide-react';
import { GlassModal } from './GlassModal';
import { makeNamedDriveId } from '../utils/workspaceSync';

interface NameDriveModalProps {
  open: boolean;
  currentName: string;
  recentNames: string[];
  cloudBusy: boolean;
  historyCount: number;
  onClose: () => void;
  onSubmitName: (name: string) => void | Promise<void>;
}

export const NameDriveModal: React.FC<NameDriveModalProps> = ({
  open,
  currentName,
  recentNames,
  cloudBusy,
  historyCount,
  onClose,
  onSubmitName,
}) => {
  const [draftName, setDraftName] = useState(currentName || '');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setDraftName(currentName || '');
      const t = window.setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 60);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [open, currentName]);

  const trimmed = draftName.trim();
  const previewDriveId = makeNamedDriveId(trimmed || 'Your Name');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed || cloudBusy) return;
    void onSubmitName(trimmed);
  };

  return (
    <GlassModal
      open={open}
      onClose={onClose}
      ariaLabel={currentName ? 'Switch Name or Cloud Drive' : 'Enter Your Name to Open Cloud Drive'}
      maxWidthClass="max-w-md"
    >
      <div className="px-6 py-4 border-b border-slate-900/8 flex items-center justify-between bg-white/55">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-[12px] bg-[#0071e3]/10 text-[#0071e3] flex items-center justify-center shrink-0">
            <HardDrive className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 truncate">
              {currentName ? 'Your Cloud Drive & Name' : 'Welcome to MERCHGRID'}
            </h2>
            <p className="text-[11px] text-slate-500 truncate">
              Personal cloud server — no Gmail sign-in needed
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Name Drive dialog"
          className="w-7 h-7 rounded-full mac-btn-glass flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <div>
          <label
            htmlFor="nameDriveInput"
            className="block text-xs font-bold text-slate-800 mb-1.5"
          >
            Your Name
          </label>
          <input
            ref={inputRef}
            id="nameDriveInput"
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder="Enter your name (e.g. Rahat)"
            maxLength={60}
            className="w-full h-10 px-3.5 rounded-xl mac-input text-sm font-semibold text-slate-900"
          />
          <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
            Every booking, edit, and change history entry saves directly under your Name across browsers and devices.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-900/8 bg-white/65 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-500 flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 text-[#0071e3]" />
              Cloud Drive ID
            </span>
            <span className="font-mono font-bold text-slate-800">
              {trimmed ? previewDriveId : 'drive_…'}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-500 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-emerald-600" />
              Saved History Events
            </span>
            <span className="font-mono font-semibold text-slate-700 tabular-nums">
              {historyCount}
            </span>
          </div>
        </div>

        {recentNames.length > 0 && (
          <div>
            <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
              Saved Names on This Browser
            </div>
            <div className="flex flex-wrap gap-1.5">
              {recentNames.map((name) => {
                const isSelected = name.toLowerCase() === trimmed.toLowerCase();
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setDraftName(name)}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-all flex items-center gap-1.5 ${
                      isSelected ? 'mac-btn-dark' : 'mac-btn-glass text-slate-700'
                    }`}
                  >
                    <UserCheck className="w-3 h-3" />
                    <span>{name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-900/8">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-full mac-btn-glass text-xs font-semibold text-slate-700 cursor-pointer"
          >
            {currentName ? 'Cancel' : 'Use Later'}
          </button>
          <button
            type="submit"
            disabled={!trimmed || cloudBusy}
            className="h-9 px-5 rounded-full mac-btn-primary disabled:opacity-50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{cloudBusy ? 'Connecting…' : 'Open My Drive'}</span>
          </button>
        </div>
      </form>
    </GlassModal>
  );
};
