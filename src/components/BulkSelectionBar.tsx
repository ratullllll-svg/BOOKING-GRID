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
      className={`border-b px-2.5 py-1 shrink-0 transition-colors duration-150 overflow-x-auto thin-scroll ${
        hasSelection
          ? 'bg-sky-50/95 border-sky-200'
          : 'bg-white/60 border-slate-200/80'
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-xs flex-nowrap">
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-bold tabular-nums whitespace-nowrap ${
              hasSelection ? 'bg-[#0071e3] text-white' : 'bg-slate-900/6 text-slate-700'
            }`}
          >
            <CheckSquare className="w-3 h-3" />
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
            className="h-[26px] px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-semibold text-slate-800 hover:text-[#005bb5] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{allVisibleSelected ? 'Deselect All' : `Select All (${visibleCount})`}</span>
          </button>

          {hasSelection && !allVisibleSelected && (
            <button
              type="button"
              onClick={() => {
                setConfirmDeleteAll(false);
                onClearSelection();
              }}
              className="text-[11px] font-semibold text-slate-600 hover:text-rose-600 cursor-pointer whitespace-nowrap shrink-0"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!hasSelection}
            onClick={() => {
              setConfirmDeleteAll(false);
              onDeleteSelected();
            }}
            aria-label={`Delete ${selectedCount} selected ${itemLabel}`}
            className="h-[26px] px-2.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-600 hover:text-white hover:border-rose-600 text-rose-700 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-rose-50 disabled:hover:text-rose-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors shrink-0"
          >
            <Trash2 className="w-3 h-3" />
            <span>Delete ({selectedCount})</span>
          </button>

          {confirmDeleteAll ? (
            <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-300 rounded-md pl-2 pr-1 py-0.5 shrink-0">
              <span className="text-[11px] font-bold text-rose-800 whitespace-nowrap">
                Delete all {visibleCount}?
              </span>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteAll(false);
                  onSelectAllAndDelete();
                }}
                className="h-[22px] px-2 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                aria-label="Cancel delete all"
                onClick={() => setConfirmDeleteAll(false)}
                className="h-[22px] w-[22px] rounded hover:bg-rose-200/70 text-rose-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3 h-3" />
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
              className="h-[26px] px-2.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors shrink-0"
            >
              <Trash2 className="w-3 h-3" />
              <span>Delete All</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
