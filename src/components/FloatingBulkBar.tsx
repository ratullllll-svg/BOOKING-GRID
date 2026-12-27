import React, { useState } from 'react';
import { Check, CheckCheck, ChevronDown, ChevronUp, Pencil, Trash2, X } from 'lucide-react';

export interface BulkActionOption {
  value: string;
  label: string;
}

interface FloatingBulkBarProps {
  selectedCount: number;
  title?: string;
  options: BulkActionOption[];
  selectedOption: string;
  onChangeOption: (value: string) => void;
  markDoneLabel?: string;
  onMarkDone: () => void;
  onOpenBulkEdit?: () => void;
  onDeleteSelected?: () => void;
  onClearSelection: () => void;
  /** Optional inline expandable bulk-edit controls rendered when user clicks "Bulk Edit" */
  expandedControls?: React.ReactNode;
  bulkEditOpen?: boolean;
  onToggleBulkEdit?: () => void;
}

export const FloatingBulkBar: React.FC<FloatingBulkBarProps> = ({
  selectedCount,
  title = 'Bulk actions',
  options,
  selectedOption,
  onChangeOption,
  markDoneLabel = 'Mark Done',
  onMarkDone,
  onOpenBulkEdit,
  onDeleteSelected,
  onClearSelection,
  expandedControls,
  bulkEditOpen = false,
  onToggleBulkEdit,
}) => {
  const [minimized, setMinimized] = useState(false);

  if (selectedCount === 0) return null;

  const handleBulkEditClick = () => {
    if (onToggleBulkEdit) {
      onToggleBulkEdit();
    } else if (onOpenBulkEdit) {
      onOpenBulkEdit();
    }
  };

  return (
    <div
      role="region"
      aria-label="Bulk actions bar"
      className="mx-2 mb-1.5 rounded-[20px] bg-white border border-slate-200/90 shadow-md px-3.5 py-2 shrink-0 z-20"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[12px] font-semibold text-slate-900 whitespace-nowrap">
            {title}
          </span>
          <span className="font-mono text-[11px] font-semibold text-slate-500 tabular-nums whitespace-nowrap">
            · {selectedCount} selected
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMinimized((v) => !v)}
          className="text-[11px] font-medium text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{minimized ? 'Expand' : 'Minimize'}</span>
          {minimized ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {!minimized && (
        <>
          <div className="mt-2 flex items-center gap-2 overflow-x-auto thin-scroll flex-nowrap">
            {options.length > 0 && (
              <select
                aria-label="Select bulk action"
                value={selectedOption}
                onChange={(e) => onChangeOption(e.target.value)}
                className="h-[34px] px-3 pr-7 rounded-full bg-slate-50 border border-slate-200 text-[12px] font-medium text-slate-800 cursor-pointer shrink-0 max-w-[175px] focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              >
                {options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={onMarkDone}
              className="h-[34px] px-4 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 shadow-[0_4px_12px_-4px_rgba(16,185,129,0.55)] transition-colors active:scale-[0.98]"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>{markDoneLabel}</span>
            </button>

            {(onToggleBulkEdit || onOpenBulkEdit) && (
              <button
                type="button"
                aria-expanded={bulkEditOpen}
                onClick={handleBulkEditClick}
                className={`h-[34px] px-3.5 rounded-full border text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  bulkEditOpen
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Bulk Edit</span>
              </button>
            )}

            {onDeleteSelected && (
              <button
                type="button"
                onClick={onDeleteSelected}
                aria-label={`Delete ${selectedCount} selected items`}
                className="h-[34px] px-3 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClearSelection}
              aria-label="Clear selection"
              title="Clear selection"
              className="ml-auto w-[34px] h-[34px] rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-800 inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {bulkEditOpen && expandedControls && (
            <div className="mt-2 pt-2 border-t border-slate-100 flex items-center gap-2 overflow-x-auto thin-scroll flex-nowrap">
              {expandedControls}
            </div>
          )}
        </>
      )}

      {minimized && (
        <div className="sr-only">
          <Check className="w-3 h-3" />
          {selectedCount} rows selected
        </div>
      )}
    </div>
  );
};
