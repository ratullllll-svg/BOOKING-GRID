import React from 'react';

interface CardLoadMoreFooterProps {
  total: number;
  visible: number;
  batchSize: number;
  onLoadMore: () => void;
  onShowAll: () => void;
}

export const CardLoadMoreFooter: React.FC<CardLoadMoreFooterProps> = ({
  total,
  visible,
  batchSize,
  onLoadMore,
  onShowAll,
}) => {
  const remaining = total - visible;
  if (remaining <= 0) return null;

  const nextChunk = Math.min(batchSize, remaining);

  return (
    <div className="mt-3 mb-20 flex flex-wrap items-center justify-center gap-2">
      <button
        type="button"
        onClick={onLoadMore}
        className="h-[36px] px-4 rounded-full bg-slate-900 text-white text-[12px] font-semibold cursor-pointer active:scale-[0.98]"
      >
        Load {nextChunk} more ({remaining} left)
      </button>
      {remaining > batchSize && (
        <button
          type="button"
          onClick={onShowAll}
          className="h-[36px] px-4 rounded-full bg-white border border-slate-300 text-slate-700 text-[12px] font-semibold cursor-pointer hover:bg-slate-50"
        >
          Show all {total}
        </button>
      )}
    </div>
  );
};
