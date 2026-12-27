import React, { memo } from 'react';

export interface BuyerPillItem {
  id: string;
  label: string;
  count: number;
  dotColorClass: string;
}

interface FloatingBuyerBarProps {
  items: BuyerPillItem[];
  activeId: string;
  onSelect: (id: string) => void;
}

const DOT_PALETTE = [
  'bg-sky-500',
  'bg-emerald-500',
  'bg-rose-500',
  'bg-indigo-500',
  'bg-amber-500',
  'bg-fuchsia-500',
];

export function pickBuyerDotClass(label: string, index: number): string {
  const low = label.toLowerCase();
  if (low === 'all') return 'bg-slate-400';
  if (low.includes('levi')) return 'bg-slate-900';
  if (low.includes('orbico')) return 'bg-sky-500';
  if (low.includes('liverpool')) return 'bg-emerald-500';
  if (low.includes('dockers')) return 'bg-indigo-500';
  if (low.includes('gap')) return 'bg-amber-500';
  return DOT_PALETTE[index % DOT_PALETTE.length];
}

export const FloatingBuyerBar: React.FC<FloatingBuyerBarProps> = memo(
  ({ items, activeId, onSelect }) => {
    if (items.length === 0) return null;

    return (
      <nav
        aria-label="Buyer Quick Filter Bar"
        className="shrink-0 h-[44px] flex items-center justify-start sm:justify-center gap-1.5 px-2 overflow-x-auto thin-scroll flex-nowrap"
      >
        {items.map((item) => {
          const active = activeId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(item.id)}
              className={`h-[34px] px-3.5 rounded-full text-[12px] font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-all active:scale-[0.98] ${
                active
                  ? 'bg-slate-900 text-white shadow-[0_6px_16px_-6px_rgba(15,23,42,0.45)]'
                  : 'bg-white hover:bg-slate-50 text-slate-800 border border-slate-200/90 shadow-[0_2px_6px_-2px_rgba(15,23,42,0.06)]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-2 h-2 rounded-full shrink-0 ${
                  active ? 'bg-white' : item.dotColorClass
                }`}
              />
              <span>{item.label}</span>
              <span
                className={`font-mono text-[11px] font-semibold tabular-nums ${
                  active ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </nav>
    );
  }
);
