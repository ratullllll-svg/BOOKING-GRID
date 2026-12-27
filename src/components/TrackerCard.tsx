import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Pencil,
  Upload,
} from 'lucide-react';

export interface TrackerStageItem {
  id: string;
  label: string;
  done: boolean;
  onToggle?: () => void;
}

export interface TrackerMetaSegment {
  label: string;
  tone?: 'indigo' | 'amber' | 'emerald' | 'slate' | 'rose';
}

interface TrackerCardProps {
  id: string;
  selected: boolean;
  onToggleSelect: (checked: boolean) => void;
  selectLabel: string;
  primaryTitle: string;
  secondaryCode?: string;
  categoryLabel?: string;
  metaSegments: TrackerMetaSegment[];
  warningLabel?: string;
  warningTone?: 'rose' | 'amber';
  completedStages: number;
  totalStages: number;
  stageUnitLabel?: string;
  isComplete: boolean;
  completeLabel?: string;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  quickUploadTitle?: string;
  onQuickUpload?: () => void;
  editTitle?: string;
  onEdit?: () => void;
  stages: TrackerStageItem[];
  stagesButtonLabel?: string;
  detailsContent?: React.ReactNode;
  optionsContent?: React.ReactNode;
  accentBar?: 'emerald' | 'rose' | 'slate';
}

const META_TONE: Record<NonNullable<TrackerMetaSegment['tone']>, string> = {
  indigo: 'text-indigo-600 font-semibold',
  amber: 'text-amber-700 font-semibold',
  emerald: 'text-emerald-700 font-semibold',
  rose: 'text-rose-700 font-semibold',
  slate: 'text-slate-600 font-medium',
};

const TrackerCardComponent: React.FC<TrackerCardProps> = ({
  id,
  selected,
  onToggleSelect,
  selectLabel,
  primaryTitle,
  secondaryCode,
  categoryLabel,
  metaSegments,
  warningLabel,
  warningTone = 'rose',
  completedStages,
  totalStages,
  stageUnitLabel = 'stages',
  isComplete,
  completeLabel = 'Completed',
  primaryActionLabel,
  onPrimaryAction,
  quickUploadTitle = 'Documents & Files',
  onQuickUpload,
  editTitle = 'Edit details',
  onEdit,
  stages,
  stagesButtonLabel = 'Stages',
  detailsContent,
  optionsContent,
  accentBar,
}) => {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [stagesOpen, setStagesOpen] = useState(false);

  const safeTotal = Math.max(1, totalStages);
  const pct = Math.min(100, Math.round((completedStages / safeTotal) * 100));
  const barTone =
    accentBar || (isComplete ? 'emerald' : warningLabel ? 'rose' : 'slate');
  const barClass =
    barTone === 'emerald'
      ? 'bg-emerald-600'
      : barTone === 'rose'
        ? 'bg-rose-500'
        : 'bg-slate-900';
  const countTextClass =
    barTone === 'emerald'
      ? 'text-emerald-700 font-semibold'
      : 'text-slate-800 font-semibold';

  return (
    <article
      data-testid={`tracker-card-${id}`}
      className={`tracker-card rounded-[20px] p-3.5 sm:p-4 flex flex-col gap-3 ${
        selected ? 'tracker-card-selected' : ''
      }`}
    >
      {/* Top Row: Checkbox + Primary Code + Secondary ID + Category */}
      <div className="flex items-start gap-2.5">
        <input
          type="checkbox"
          aria-label={selectLabel}
          checked={selected}
          onChange={(e) => onToggleSelect(e.target.checked)}
          className="mt-0.5 w-[18px] h-[18px] rounded-[6px] border-slate-300 text-slate-900 accent-slate-900 cursor-pointer shrink-0"
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 leading-snug">
            <h3 className="font-mono text-[14px] font-bold text-slate-900 tracking-tight truncate max-w-full">
              {primaryTitle}
            </h3>
            {secondaryCode && (
              <span className="font-mono text-[12px] text-slate-500 truncate">
                {secondaryCode}
              </span>
            )}
            {categoryLabel && (
              <>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="text-[12px] text-slate-700 font-medium truncate">
                  {categoryLabel}
                </span>
              </>
            )}
          </div>

          {/* Inline Unboxed Metadata Row + Details Toggle */}
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
            {metaSegments.map((seg, i) => (
              <React.Fragment key={`${seg.label}-${i}`}>
                {i > 0 && (
                  <span className="text-slate-300 select-none" aria-hidden="true">
                    ·
                  </span>
                )}
                <span className={`${META_TONE[seg.tone || 'slate']} tabular-nums`}>
                  {seg.label}
                </span>
              </React.Fragment>
            ))}

            {detailsContent && (
              <button
                type="button"
                aria-expanded={detailsOpen}
                onClick={() => setDetailsOpen((v) => !v)}
                className="inline-flex items-center gap-0.5 text-[12px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer whitespace-nowrap ml-0.5"
              >
                <span>Details</span>
                {detailsOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>

          {/* Optional Overdue / Warning Pill */}
          {warningLabel && (
            <div className="mt-2">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                  warningTone === 'amber'
                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                <AlertTriangle className="w-3 h-3 shrink-0" />
                <span>{warningLabel}</span>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Expandable Details Drawer */}
      {detailsOpen && detailsContent && (
        <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 p-3 text-[12px]">
          {detailsContent}
        </div>
      )}

      {/* Subtle Divider */}
      <div className="h-px bg-slate-100" aria-hidden="true" />

      {/* Progress Row */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[12px] tabular-nums">
          <span className={countTextClass}>
            {completedStages}/{safeTotal} {stageUnitLabel}
          </span>
          <span className="font-mono text-slate-500 font-medium">{pct}%</span>
        </div>
        <div className="w-full h-[5px] rounded-full bg-slate-200/80 overflow-hidden">
          <div
            className={`h-full rounded-full ${barClass}`}
            style={{ width: `${Math.max(isComplete ? 100 : pct, completedStages > 0 ? 6 : 0)}%` }}
          />
        </div>
      </div>

      {/* Bottom Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="min-w-0 shrink">
          {isComplete ? (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer whitespace-nowrap px-1 py-1"
            >
              <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
              <span>{completeLabel}</span>
            </button>
          ) : (
            primaryActionLabel &&
            onPrimaryAction && (
              <button
                type="button"
                onClick={onPrimaryAction}
                className="h-[34px] sm:h-[36px] px-3.5 sm:px-4 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-[12px] font-semibold cursor-pointer whitespace-nowrap max-w-full truncate shadow-sm active:scale-[0.98]"
              >
                {primaryActionLabel}
              </button>
            )
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onQuickUpload && (
            <button
              type="button"
              onClick={onQuickUpload}
              aria-label={quickUploadTitle}
              title={quickUploadTitle}
              className="w-[34px] h-[34px] sm:w-[36px] sm:h-[36px] rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
          )}

          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              aria-label={editTitle}
              title={editTitle}
              className="w-[34px] h-[34px] sm:w-[36px] sm:h-[36px] rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            aria-expanded={stagesOpen}
            onClick={() => setStagesOpen((v) => !v)}
            className={`h-[34px] sm:h-[36px] px-2.5 sm:px-3 rounded-full border text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              stagesOpen
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <span>{stagesButtonLabel}</span>
            {stagesOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Stages & Option Box */}
      {stagesOpen && (
        <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3 space-y-3">
          {stages.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500">
                Stages checklist
              </div>
              <div className="flex flex-wrap gap-1.5">
                {stages.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    disabled={!st.onToggle}
                    onClick={st.onToggle}
                    className={`h-[28px] px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 border transition-colors ${
                      st.onToggle ? 'cursor-pointer' : 'cursor-default'
                    } ${
                      st.done
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <Check
                      className={`w-3 h-3 ${st.done ? 'text-emerald-600' : 'text-slate-300'}`}
                    />
                    <span>{st.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {optionsContent && (
            <div className="pt-2 border-t border-slate-200/70">{optionsContent}</div>
          )}
        </div>
      )}
    </article>
  );
};

export const TrackerCard = React.memo(TrackerCardComponent);

