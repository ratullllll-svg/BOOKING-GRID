import React from 'react';
import {
  CalendarRange,
  ChevronLeft,
  Download,
  FileSpreadsheet,
  Flag,
  Pin,
  SlidersHorizontal,
} from 'lucide-react';
import type { FilterState, PageId } from '../types';

interface LeftFilterSidebarProps {
  expanded: boolean;
  pinned: boolean;
  activePage: PageId;
  activeFilterCount: number;
  filters: FilterState;
  showColFilters: boolean;
  seasons: string[];
  buyers: string[];
  entities: string[];
  categories: string[];
  onExpand: () => void;
  onCollapse: (forceUnpin?: boolean) => void;
  onScheduleCollapse: () => void;
  onTogglePin: () => void;
  onSetFilter: <K extends keyof FilterState>(key: K, val: FilterState[K]) => void;
  onToggleColFilters: (checked: boolean) => void;
  onClearAllFilters: () => void;
  onResetDemoData: () => void;
  onOpenImportModal: () => void;
  onExportActivePage: () => void;
}

export const LeftFilterSidebar: React.FC<LeftFilterSidebarProps> = ({
  expanded,
  pinned,
  activePage,
  activeFilterCount,
  filters,
  showColFilters,
  seasons,
  buyers,
  entities,
  categories,
  onExpand,
  onCollapse,
  onScheduleCollapse,
  onTogglePin,
  onSetFilter,
  onToggleColFilters,
  onClearAllFilters,
  onResetDemoData,
  onOpenImportModal,
  onExportActivePage,
}) => {
  const isFabric = activePage === 'fabric';

  const pillClass = (active: boolean) =>
    `px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-all duration-150 ${
      active
        ? 'mac-btn-primary'
        : 'mac-btn-glass text-slate-700'
    }`;

  const flagOptions: { val: string; lbl: string; dot: string }[] = [
    { val: 'ALL', lbl: 'All', dot: 'bg-slate-400' },
    { val: 'default', lbl: 'Pending', dot: 'bg-white border border-slate-400' },
    { val: 'green', lbl: 'Booked / OK', dot: 'bg-emerald-600' },
    { val: 'red', lbl: 'Urgent', dot: 'bg-rose-600' },
  ];

  return (
    <aside
      aria-label="Filters and Views Sidebar"
      onMouseEnter={onExpand}
      onMouseLeave={onScheduleCollapse}
      style={{ width: expanded ? 280 : 48 }}
      className="liquid-glass rounded-[20px] flex flex-col overflow-hidden shrink-0 z-20 transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
    >
      {!expanded ? (
        /* Slim 48px Rounded Floating Icon Rail */
        <div className="flex flex-col items-center py-3 gap-2 h-full w-[48px]">
          <button
            type="button"
            onClick={onExpand}
            aria-label="Open Filter Panel"
            title="Open Filters"
            className="relative w-8 h-8 rounded-full flex items-center justify-center text-slate-600 hover:bg-white/90 hover:text-slate-900 hover:shadow-xs cursor-pointer transition-all duration-150"
          >
            <SlidersHorizontal className="w-4 h-4" />
            {activeFilterCount > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#0071e3] ring-2 ring-white" />
            )}
          </button>
          <button
            type="button"
            onClick={onExpand}
            aria-label="Season and Buyer Filters"
            title="Season & Buyer"
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-white/90 hover:text-slate-900 hover:shadow-xs cursor-pointer transition-all duration-150"
          >
            <CalendarRange className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onExpand}
            aria-label="Status Filters"
            title="Status Filters"
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-white/90 hover:text-slate-900 hover:shadow-xs cursor-pointer transition-all duration-150"
          >
            <Flag className="w-4 h-4" />
          </button>
          <div className="w-5 h-px bg-slate-900/10 my-1" />
          <button
            type="button"
            onClick={onOpenImportModal}
            aria-label="Import Excel File"
            title="Import Excel"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#0071e3] hover:bg-blue-50/90 cursor-pointer transition-all duration-150"
          >
            <FileSpreadsheet className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onExportActivePage}
            aria-label="Export Excel File"
            title="Export .xlsx"
            className="w-8 h-8 rounded-full flex items-center justify-center text-emerald-700 hover:bg-emerald-50/90 cursor-pointer transition-all duration-150"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      ) : (
        /* Expanded 280px Frosted Glass Filter Drawer */
        <div className="flex flex-col h-full w-[280px]">
          <div className="px-3.5 py-2.5 border-b border-slate-900/8 flex items-center justify-between bg-white/40 shrink-0">
            <div className="flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-700" />
              <span className="text-xs font-bold text-slate-900">Filters &amp; Views</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onTogglePin}
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-all ${
                  pinned
                    ? 'mac-btn-primary'
                    : 'mac-btn-glass text-slate-600 hover:text-slate-900'
                }`}
              >
                <Pin className="w-3 h-3" />
                <span>{pinned ? 'Pinned' : 'Pin'}</span>
              </button>
              <button
                type="button"
                aria-label="Collapse Filter Sidebar"
                onClick={() => onCollapse(true)}
                className="w-6 h-6 rounded-full flex items-center justify-center text-slate-500 hover:bg-white/90 hover:text-slate-900 cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto thin-scroll p-3.5 space-y-4 text-xs">
            {/* Season */}
            <div>
              <div className="text-[11px] font-semibold text-slate-600 mb-1.5">Season</div>
              <div className="flex flex-wrap gap-1.5">
                {['ALL', ...seasons].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onSetFilter('season', s)}
                    className={pillClass(filters.season === s)}
                  >
                    {s === 'ALL' ? 'All' : s}
                  </button>
                ))}
              </div>
            </div>

            {/* Buyer */}
            <div>
              <div className="text-[11px] font-semibold text-slate-600 mb-1.5">Buyer</div>
              <div className="flex flex-wrap gap-1.5">
                {['ALL', ...buyers].map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => onSetFilter('buyer', b)}
                    className={pillClass(filters.buyer === b)}
                  >
                    {b === 'ALL' ? 'All' : b}
                  </button>
                ))}
              </div>
            </div>

            {/* Supplier / Mill Dropdown */}
            <div>
              <label
                htmlFor="sideEntitySelect"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {isFabric ? 'Fabric Mill' : 'Trims Supplier'}
              </label>
              <select
                id="sideEntitySelect"
                value={entities.includes(filters.entity) ? filters.entity : 'ALL'}
                onChange={(e) => onSetFilter('entity', e.target.value)}
                className="w-full rounded-xl px-2.5 py-1.5 mac-input text-xs cursor-pointer"
              >
                <option value="ALL">
                  All {isFabric ? 'Mills' : 'Suppliers'} ({entities.length})
                </option>
                {entities.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
            </div>

            {/* Category / Gender Dropdown */}
            <div>
              <label
                htmlFor="sideCatSelect"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                {isFabric ? 'Gender' : 'Item Category'}
              </label>
              <select
                id="sideCatSelect"
                value={categories.includes(filters.category) ? filters.category : 'ALL'}
                onChange={(e) => onSetFilter('category', e.target.value)}
                className="w-full rounded-xl px-2.5 py-1.5 mac-input text-xs cursor-pointer"
              >
                <option value="ALL">
                  All {isFabric ? 'Genders' : 'Categories'} ({categories.length})
                </option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Fabric Contextual Filters */}
            {isFabric && (
              <div className="space-y-3 border-t border-slate-900/8 pt-3">
                <div>
                  <div className="text-[11px] font-semibold text-emerald-800 mb-1.5">
                    Fabric Inhouse Status
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(['ALL', 'inhouse', 'pending'] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => onSetFilter('inhouseState', opt)}
                        className={pillClass(filters.inhouseState === opt)}
                      >
                        {opt === 'ALL' ? 'All' : opt === 'inhouse' ? 'Inhouse' : 'Pending'}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="sideQualitySelect"
                    className="block text-[11px] font-semibold text-emerald-800 mb-1"
                  >
                    Receiving Quality
                  </label>
                  <select
                    id="sideQualitySelect"
                    value={filters.recQuality}
                    onChange={(e) => onSetFilter('recQuality', e.target.value)}
                    className="w-full rounded-xl px-2.5 py-1.5 mac-input text-xs cursor-pointer"
                  >
                    <option value="ALL">All Qualities</option>
                    <option value="Pass / OK">Pass / OK</option>
                    <option value="Pending QC">Pending QC</option>
                    <option value="Minor Issue">Minor Issue</option>
                    <option value="Hold">Hold</option>
                    <option value="Reject">Reject</option>
                  </select>
                </div>
              </div>
            )}

            {/* Row Flag */}
            <div className="border-t border-slate-900/8 pt-3">
              <div className="text-[11px] font-semibold text-slate-600 mb-1.5">Row Flag</div>
              <div className="grid grid-cols-2 gap-1.5">
                {flagOptions.map((fd) => (
                  <button
                    key={fd.val}
                    type="button"
                    onClick={() => onSetFilter('rowColor', fd.val)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-medium cursor-pointer transition-all ${
                      filters.rowColor === fd.val
                        ? 'mac-btn-dark'
                        : 'mac-btn-glass text-slate-700'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${fd.dot}`} />
                    <span>{fd.lbl}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* PI Status */}
            <div>
              <div className="text-[11px] font-semibold text-slate-600 mb-1.5">
                PI Status (Supplier / Mill)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['ALL', 'Pending', 'Received', 'Checked', 'Revised', 'Approved'].map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => onSetFilter('piStatus', o)}
                    className={pillClass(filters.piStatus === o)}
                  >
                    {o === 'ALL' ? 'All' : o}
                  </button>
                ))}
              </div>
            </div>

            {/* PI EBS Entry */}
            <div>
              <div className="text-[11px] font-semibold text-slate-600 mb-1.5">PI EBS Entry</div>
              <div className="flex flex-wrap gap-1.5">
                {['ALL', 'Done', 'Pending', 'N/A'].map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => onSetFilter('piEbsStatus', o)}
                    className={pillClass(filters.piEbsStatus === o)}
                  >
                    {o === 'ALL' ? 'All' : o}
                  </button>
                ))}
              </div>
            </div>

            {/* Documents Shared */}
            <div>
              <div className="text-[11px] font-semibold text-slate-600 mb-1.5">
                Documents Shared
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['ALL', 'Yes', 'No', 'Partial'].map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => onSetFilter('docsShared', o)}
                    className={pillClass(filters.docsShared === o)}
                  >
                    {o === 'ALL' ? 'All' : o}
                  </button>
                ))}
              </div>
            </div>

            {/* Date Range Filter */}
            <div className="border-t border-slate-900/8 pt-3">
              <label
                htmlFor="sideDateField"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                Date Range
              </label>
              <select
                id="sideDateField"
                value={filters.dateField}
                onChange={(e) =>
                  onSetFilter('dateField', e.target.value as 'bookingDate' | 'inhouseDate')
                }
                className="w-full rounded-xl px-2.5 py-1.5 mac-input text-xs mb-1.5 cursor-pointer"
              >
                <option value="bookingDate">Booking / Ready Date</option>
                <option value="inhouseDate">Inhouse Date</option>
              </select>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="date"
                  aria-label="Date range from"
                  value={filters.dateFrom}
                  onChange={(e) => onSetFilter('dateFrom', e.target.value)}
                  className="rounded-xl px-2 py-1 font-mono text-[10px] mac-input"
                />
                <input
                  type="date"
                  aria-label="Date range to"
                  value={filters.dateTo}
                  onChange={(e) => onSetFilter('dateTo', e.target.value)}
                  className="rounded-xl px-2 py-1 font-mono text-[10px] mac-input"
                />
              </div>
            </div>

            {/* Inline Column Filters Toggle */}
            <div className="border-t border-slate-900/8 pt-3 flex items-center justify-between">
              <label htmlFor="toggleColFilterSwitch" className="text-xs font-medium text-slate-700 cursor-pointer">
                Inline Column Filters
              </label>
              <input
                id="toggleColFilterSwitch"
                type="checkbox"
                checked={showColFilters}
                onChange={(e) => onToggleColFilters(e.target.checked)}
                className="w-4 h-4 rounded accent-[#0071e3] cursor-pointer"
              />
            </div>

            {/* Actions */}
            <div className="border-t border-slate-900/8 pt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onClearAllFilters}
                className="py-1.5 px-3 rounded-full border border-rose-200/90 bg-rose-50/90 hover:bg-rose-100 text-rose-700 font-semibold text-[11px] cursor-pointer transition-all active:scale-95"
              >
                Clear Filters
              </button>
              <button
                type="button"
                onClick={onResetDemoData}
                className="py-1.5 px-3 rounded-full mac-btn-glass text-slate-700 font-semibold text-[11px] cursor-pointer"
              >
                Reset Demo
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
