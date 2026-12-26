import React, { useEffect, useState } from 'react';
import { CheckSquare, Trash2, X } from 'lucide-react';

interface BulkSelectionBarProps {
  visibleCount: number;
  selectedCount: number;
  allVisibleSelected: boolean;
  itemLabel: string;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onDeleteSelected: () => void;
  onSelectAllAndDelete: () => void;
}

export const BulkSelectionBar: React.FC<BulkSelectionBarProps> = ({
  visibleCount,
  selectedCount,
  allVisibleSelected,
  itemLabel,
  onSelectAll,
  onClearSelection,
  onDeleteSelected,
  onSelectAllAndDelete,
}) => {
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const hasSelection = selectedCount > 0;

  useEffect(() => {
    if (visibleCount === 0) setConfirmDeleteAll(false);
  }, [visibleCount]);

  return (
    <div
      className={`border-b px-3.5 py-1.5 shrink-0 transition-all duration-200 ${
        hasSelection ? 'liquid-glass-active-bar' : 'bg-white/50 border-slate-900/8'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono text-[11px] font-bold tabular-nums transition-colors ${
              hasSelection
                ? 'bg-[#0071e3] text-white shadow-sm'
                : 'bg-slate-900/7 text-slate-700'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>{selectedCount} selected</span>
          </span>

          <button
            type="button"
            disabled={visibleCount === 0}
            onClick={() => {
              setConfirmDeleteAll(false);
              if (allVisibleSelected) onClearSelection();
              else onSelectAll();
            }}
            aria-label={
              allVisibleSelected
                ? `Deselect all ${itemLabel}`
                : `Select all ${visibleCount} visible ${itemLabel}`
            }
            className="mac-btn-glass h-[28px] px-3 rounded-full disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-semibold text-slate-800 hover:text-[#005bb5] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <CheckSquare className="w-3.5 h-3.5 text-[#0071e3]" />
            <span>{allVisibleSelected ? 'Deselect All' : `Select All (${visibleCount})`}</span>
          </button>

          {hasSelection && !allVisibleSelected && (
            <button
              type="button"
              onClick={() => {
                setConfirmDeleteAll(false);
                onClearSelection();
              }}
              className="text-[11px] font-semibold text-slate-600 hover:text-rose-600 cursor-pointer transition-colors"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
          <button
            type="button"
            disabled={!hasSelection}
            onClick={() => {
              setConfirmDeleteAll(false);
              onDeleteSelected();
            }}
            aria-label={`Delete ${selectedCount} selected ${itemLabel}`}
            className="h-[28px] px-3 rounded-full border border-rose-300 bg-rose-50 hover:bg-rose-600 hover:text-white hover:border-rose-600 text-rose-700 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-rose-50 disabled:hover:text-rose-700 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Selected ({selectedCount})</span>
          </button>

          {confirmDeleteAll ? (
            <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-300 rounded-full pl-2.5 pr-1 py-0.5">
              <span className="text-[11px] font-bold text-rose-800 whitespace-nowrap">
                Delete all {visibleCount}?
              </span>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteAll(false);
                  onSelectAllAndDelete();
                }}
                className="h-[24px] px-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                aria-label="Cancel delete all"
                onClick={() => setConfirmDeleteAll(false)}
                className="h-[24px] w-[24px] rounded-full hover:bg-rose-200/70 text-rose-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={visibleCount === 0}
              onClick={() => {
                onSelectAll();
                setConfirmDeleteAll(true);
              }}
              aria-label={`Select all and delete all ${visibleCount} visible ${itemLabel}`}
              className="h-[28px] px-3 rounded-full bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Select All &amp; Delete</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
