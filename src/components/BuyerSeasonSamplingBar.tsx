import React, { memo, useMemo } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';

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
  /** Controlled expanded state for the detailed chip drawer. */
  expanded?: boolean;
  onToggleExpanded?: () => void;
  /** Hide the compact trigger bar when parent embeds its own inline toggle button. */
  drawerOnly?: boolean;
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
    expanded = false,
    onToggleExpanded,
    drawerOnly = false,
  }) => {
    const buyerCounts = useMemo(() => aggregateCounts(rows.map((r) => r.buyer || '')), [rows]);
    const seasonCounts = useMemo(() => aggregateCounts(rows.map((r) => r.season || '')), [rows]);
    const samplingCounts = useMemo(
      () => aggregateCounts(rows.map((r) => r.sampling || '')),
      [rows]
    );

    const activeCount =
      (selectedBuyer !== 'ALL' ? 1 : 0) +
      (selectedSeason !== 'ALL' ? 1 : 0) +
      (selectedSampling !== 'ALL' ? 1 : 0);

    const chipCls = (active: boolean) =>
      `inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
        active
          ? 'bg-slate-900 text-white'
          : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200'
      }`;

    if (drawerOnly && !expanded) {
      return null;
    }

    return (
      <div
        aria-label="Buyer, Season, and Sampling Sections"
        className="bg-slate-50/90 border-b border-slate-200/80 px-2.5 py-1.5 flex flex-col gap-1.5 shrink-0"
      >
        {!drawerOnly && (
          <div className="flex items-center gap-1.5 overflow-x-auto thin-scroll flex-nowrap">
            {onToggleExpanded && (
              <button
                type="button"
                aria-expanded={expanded}
                onClick={onToggleExpanded}
                className={`h-[26px] px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  expanded || activeCount > 0
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Filters{activeCount > 0 ? ` (${activeCount})` : ''}</span>
              </button>
            )}

            <select
              aria-label="Quick filter by Buyer"
              value={selectedBuyer}
              onChange={(e) => onSelectBuyer(e.target.value)}
              className="h-[26px] px-2 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-700 cursor-pointer shrink-0"
            >
              <option value="ALL">All Buyers</option>
              {buyerCounts.map(([buyer, count]) => (
                <option key={buyer} value={buyer}>
                  {buyer} ({count})
                </option>
              ))}
            </select>

            <select
              aria-label="Quick filter by Season"
              value={selectedSeason}
              onChange={(e) => onSelectSeason(e.target.value)}
              className="h-[26px] px-2 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-700 cursor-pointer shrink-0"
            >
              <option value="ALL">All Seasons</option>
              {seasonCounts.map(([season, count]) => (
                <option key={season} value={season}>
                  {season} ({count})
                </option>
              ))}
            </select>

            <select
              aria-label="Quick filter by Sampling"
              value={selectedSampling}
              onChange={(e) => onSelectSampling(e.target.value)}
              className="h-[26px] px-2 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-700 cursor-pointer shrink-0"
            >
              <option value="ALL">All Samplings</option>
              {samplingCounts.map(([sampling, count]) => (
                <option key={sampling} value={sampling}>
                  {sampling} ({count})
                </option>
              ))}
            </select>

            {activeCount > 0 && onClearSection && (
              <button
                type="button"
                onClick={onClearSection}
                className="ml-auto h-[26px] inline-flex items-center gap-1 px-2 rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                <X className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        )}

        {(drawerOnly || expanded) && (
          <div className="flex flex-col gap-1.5 pt-0.5">
            <div className="flex items-center gap-1 overflow-x-auto thin-scroll flex-nowrap">
              <span className="text-[11px] font-semibold text-slate-500 w-[60px] shrink-0">
                Buyer
              </span>
              <button
                type="button"
                onClick={() => onSelectBuyer('ALL')}
                className={chipCls(selectedBuyer === 'ALL')}
              >
                All
              </button>
              {buyerCounts.map(([buyer, count]) => {
                const active = selectedBuyer === buyer;
                return (
                  <button
                    key={buyer}
                    type="button"
                    onClick={() => onSelectBuyer(active ? 'ALL' : buyer)}
                    className={chipCls(active)}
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

            <div className="flex items-center gap-1 overflow-x-auto thin-scroll flex-nowrap">
              <span className="text-[11px] font-semibold text-slate-500 w-[60px] shrink-0">
                Season
              </span>
              <button
                type="button"
                onClick={() => onSelectSeason('ALL')}
                className={chipCls(selectedSeason === 'ALL')}
              >
                All
              </button>
              {seasonCounts.map(([season, count]) => {
                const active = selectedSeason === season;
                return (
                  <button
                    key={season}
                    type="button"
                    onClick={() => onSelectSeason(active ? 'ALL' : season)}
                    className={chipCls(active)}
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

            <div className="flex items-center gap-1 overflow-x-auto thin-scroll flex-nowrap">
              <span className="text-[11px] font-semibold text-slate-500 w-[60px] shrink-0">
                Sampling
              </span>
              <button
                type="button"
                onClick={() => onSelectSampling('ALL')}
                className={chipCls(selectedSampling === 'ALL')}
              >
                All
              </button>
              {samplingCounts.map(([sampling, count]) => {
                const active = selectedSampling === sampling;
                return (
                  <button
                    key={sampling}
                    type="button"
                    onClick={() => onSelectSampling(active ? 'ALL' : sampling)}
                    className={chipCls(active)}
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

              {activeCount > 0 && onClearSection && (
                <button
                  type="button"
                  onClick={onClearSection}
                  className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <X className="w-3 h-3" />
                  <span>Reset Filters</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
);
