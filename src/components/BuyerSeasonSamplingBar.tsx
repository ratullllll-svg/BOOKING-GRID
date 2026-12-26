import React, { memo, useMemo } from 'react';
import { Layers3, X } from 'lucide-react';

interface SectionRowLike {
  buyer?: string;
  season?: string;
  sampling?: string;
}

interface BuyerSeasonSamplingBarProps {
  rows: SectionRowLike[];
  selectedBuyer: string;
  selectedSeason: string;
  selectedSampling: string;
  onSelectBuyer: (buyer: string) => void;
  onSelectSeason: (season: string) => void;
  onSelectSampling: (sampling: string) => void;
  onClearSection?: () => void;
}

function aggregateCounts(values: string[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const raw of values) {
    const val = raw.trim();
    if (!val) continue;
    counts.set(val, (counts.get(val) || 0) + 1);
  }
  return Array.from(counts.entries()).sort(([a], [b]) => a.localeCompare(b));
}

export const BuyerSeasonSamplingBar: React.FC<BuyerSeasonSamplingBarProps> = memo(
  ({
    rows,
    selectedBuyer,
    selectedSeason,
    selectedSampling,
    onSelectBuyer,
    onSelectSeason,
    onSelectSampling,
    onClearSection,
  }) => {
    const buyerCounts = useMemo(
      () => aggregateCounts(rows.map((r) => r.buyer || '')),
      [rows]
    );
    const seasonCounts = useMemo(
      () => aggregateCounts(rows.map((r) => r.season || '')),
      [rows]
    );
    const samplingCounts = useMemo(
      () => aggregateCounts(rows.map((r) => r.sampling || '')),
      [rows]
    );

    const hasSectionFilter =
      selectedBuyer !== 'ALL' || selectedSeason !== 'ALL' || selectedSampling !== 'ALL';

    const pillCls = (active: boolean) =>
      `inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
        active
          ? 'bg-slate-900 text-white shadow-xs'
          : 'bg-white/85 hover:bg-white text-slate-700 border border-slate-900/10'
      }`;

    return (
      <div
        aria-label="Buyer, Season, and Sampling Sections"
        className="bg-white/45 border-b border-slate-900/8 px-3.5 py-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 shrink-0"
      >
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 shrink-0">
          <Layers3 className="w-3.5 h-3.5 text-[#0071e3]" />
          <span>Sections:</span>
        </div>

        {/* Buyer Section Buttons */}
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-0.5">
            Buyer
          </span>
          <button
            type="button"
            onClick={() => onSelectBuyer('ALL')}
            className={pillCls(selectedBuyer === 'ALL')}
          >
            <span>All</span>
          </button>
          {buyerCounts.map(([buyer, count]) => {
            const active = selectedBuyer === buyer;
            return (
              <button
                key={buyer}
                type="button"
                onClick={() => onSelectBuyer(active ? 'ALL' : buyer)}
                className={pillCls(active)}
              >
                <span>{buyer}</span>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    active ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <span className="h-3.5 w-px bg-slate-900/12 hidden sm:inline-block" aria-hidden="true" />

        {/* Season Section Buttons */}
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-0.5">
            Season
          </span>
          <button
            type="button"
            onClick={() => onSelectSeason('ALL')}
            className={pillCls(selectedSeason === 'ALL')}
          >
            <span>All</span>
          </button>
          {seasonCounts.map(([season, count]) => {
            const active = selectedSeason === season;
            return (
              <button
                key={season}
                type="button"
                onClick={() => onSelectSeason(active ? 'ALL' : season)}
                className={pillCls(active)}
              >
                <span>{season}</span>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    active ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <span className="h-3.5 w-px bg-slate-900/12 hidden sm:inline-block" aria-hidden="true" />

        {/* Sampling Section Buttons */}
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-0.5">
            Sampling
          </span>
          <button
            type="button"
            onClick={() => onSelectSampling('ALL')}
            className={pillCls(selectedSampling === 'ALL')}
          >
            <span>All</span>
          </button>
          {samplingCounts.map(([sampling, count]) => {
            const active = selectedSampling === sampling;
            return (
              <button
                key={sampling}
                type="button"
                onClick={() => onSelectSampling(active ? 'ALL' : sampling)}
                className={pillCls(active)}
              >
                <span>{sampling}</span>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    active ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {hasSectionFilter && onClearSection && (
          <button
            type="button"
            onClick={onClearSection}
            className="ml-auto inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
          >
            <X className="w-3 h-3" />
            <span>Reset Section</span>
          </button>
        )}
      </div>
    );
  }
);
