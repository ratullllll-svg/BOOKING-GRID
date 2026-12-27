import React, { memo, useState } from 'react';
import {
  CalendarRange,
  ChevronLeft,
  Download,
  FileSpreadsheet,
  Flag,
  RotateCcw,
  SlidersHorizontal,
  UploadCloud,
} from 'lucide-react';
import type { FilterState, PageId } from '../types';

export type SidebarSectionId = 'all' | 'seasonBuyer' | 'status' | 'import' | 'export';

interface LeftFilterSidebarProps {
  expanded: boolean;
  pinned?: boolean;
  activePage: PageId;
  activeFilterCount: number;
  filters: FilterState;
  showColFilters: boolean;
  seasons: string[];
  buyers: string[];
  samplings: string[];
  entities: string[];
  categories: string[];
  onExpand: () => void;
  onCollapse: (forceUnpin?: boolean) => void;
  onScheduleCollapse?: () => void;
  onTogglePin?: () => void;
  onSetFilter: <K extends keyof FilterState>(key: K, val: FilterState[K]) => void;
  onToggleColFilters: (checked: boolean) => void;
  onClearAllFilters: () => void;
  onResetDemoData: () => void;
  onOpenImportModal: () => void;
  onExportActivePage: () => void;
}

const SECTION_META: Record<
  SidebarSectionId,
  { title: string; subtitle: string; icon: React.ReactNode }
> = {
  all: {
    title: 'All Filters & Views',
    subtitle: 'Full workspace filters & tools',
    icon: <SlidersHorizontal className="w-3.5 h-3.5 text-slate-700" />,
  },
  seasonBuyer: {
    title: 'Season & Buyer',
    subtitle: 'Season, buyer, sampling & dates',
    icon: <CalendarRange className="w-3.5 h-3.5 text-[#0071e3]" />,
  },
  status: {
    title: 'Status Filters',
    subtitle: 'Inhouse, quality, flag, PI & docs',
    icon: <Flag className="w-3.5 h-3.5 text-amber-600" />,
  },
  import: {
    title: 'Import Excel',
    subtitle: 'Upload .xlsx, .xls or .csv data',
    icon: <FileSpreadsheet className="w-3.5 h-3.5 text-[#0071e3]" />,
  },
  export: {
    title: 'Export Excel',
    subtitle: 'Download active grid as .xlsx',
    icon: <Download className="w-3.5 h-3.5 text-emerald-700" />,
  },
};

const PAGE_LABELS: Record<PageId, string> = {
  trims: 'Trims Booking Grid',
  fabric: 'Fabric Mill Booking Grid',
  summary: 'Summary Dashboard',
  testReports: 'Lab Test Reports',
  history: 'Change History',
};

export const LeftFilterSidebar: React.FC<LeftFilterSidebarProps> = memo(({
  expanded,
  activePage,
  activeFilterCount,
  filters,
  showColFilters,
  seasons,
  buyers,
  samplings,
  entities,
  categories,
  onExpand,
  onCollapse,
  onSetFilter,
  onToggleColFilters,
  onClearAllFilters,
  onResetDemoData,
  onOpenImportModal,
  onExportActivePage,
}) => {
  const [activeSection, setActiveSection] = useState<SidebarSectionId>('all');
  const isFabric = activePage === 'fabric';

  const hasSeasonBuyerFilter =
    filters.season !== 'ALL' ||
    filters.buyer !== 'ALL' ||
    filters.sampling !== 'ALL' ||
    filters.entity !== 'ALL' ||
    filters.category !== 'ALL' ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo);

  const hasStatusFilter =
    (isFabric && (filters.inhouseState !== 'ALL' || filters.recQuality !== 'ALL')) ||
    filters.rowColor !== 'ALL' ||
    filters.piStatus !== 'ALL' ||
    filters.piEbsStatus !== 'ALL' ||
    filters.docsShared !== 'ALL';

  const handleRailClick = (section: SidebarSectionId) => {
    if (expanded && activeSection === section) {
      onCollapse(true);
      return;
    }
    setActiveSection(section);
    if (!expanded) {
      onExpand();
    }
  };

  const clearSeasonBuyerFilters = () => {
    onSetFilter('season', 'ALL');
    onSetFilter('buyer', 'ALL');
    onSetFilter('sampling', 'ALL');
    onSetFilter('entity', 'ALL');
    onSetFilter('category', 'ALL');
    onSetFilter('dateFrom', '');
    onSetFilter('dateTo', '');
  };

  const clearStatusFilters = () => {
    onSetFilter('inhouseState', 'ALL');
    onSetFilter('recQuality', 'ALL');
    onSetFilter('rowColor', 'ALL');
    onSetFilter('piStatus', 'ALL');
    onSetFilter('piEbsStatus', 'ALL');
    onSetFilter('docsShared', 'ALL');
  };

  const pillClass = (active: boolean) =>
    `px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors duration-150 ${
      active
        ? 'mac-btn-primary'
        : 'mac-btn-glass text-slate-700'
    }`;

  const railButtonClass = (section: SidebarSectionId, baseColor: string, activeBg: string) => {
    const isActive = expanded && activeSection === section;
    return `relative w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all duration-150 ${
      isActive
        ? `${activeBg} text-white shadow-sm ring-2 ring-white/80`
        : `${baseColor} hover:bg-white/90 hover:shadow-xs`
    }`;
  };

  const flagOptions: { val: string; lbl: string; dot: string }[] = [
    { val: 'ALL', lbl: 'All', dot: 'bg-slate-400' },
    { val: 'default', lbl: 'Pending', dot: 'bg-white border border-slate-400' },
    { val: 'green', lbl: 'Booked / OK', dot: 'bg-emerald-600' },
    { val: 'red', lbl: 'Urgent', dot: 'bg-rose-600' },
  ];

  const renderSeasonBuyerContent = () => (
    <>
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

      {/* Sampling */}
      <div>
        <div className="text-[11px] font-semibold text-slate-600 mb-1.5">Sampling</div>
        <div className="flex flex-wrap gap-1.5">
          {['ALL', ...samplings].map((sm) => (
            <button
              key={sm}
              type="button"
              onClick={() => onSetFilter('sampling', sm)}
              className={pillClass(filters.sampling === sm)}
            >
              {sm === 'ALL' ? 'All' : sm}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          <input
            type="date"
            aria-label="Date range from"
            value={filters.dateFrom}
            onChange={(e) => onSetFilter('dateFrom', e.target.value)}
            className="min-h-[34px] rounded-xl px-2 py-1 font-mono text-[11px] mac-input"
          />
          <input
            type="date"
            aria-label="Date range to"
            value={filters.dateTo}
            onChange={(e) => onSetFilter('dateTo', e.target.value)}
            className="min-h-[34px] rounded-xl px-2 py-1 font-mono text-[11px] mac-input"
          />
        </div>
      </div>
    </>
  );

  const renderStatusContent = () => (
    <>
      {/* Fabric Contextual Filters */}
      {isFabric && (
        <div className="space-y-3 pb-3 border-b border-slate-900/8">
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
      <div>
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
    </>
  );

  const meta = SECTION_META[activeSection];

  return (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-40 flex p-2 md:static md:inset-auto md:z-20 md:p-0 md:h-full shrink-0'
          : 'hidden md:flex md:h-full shrink-0 z-20'
      }
    >
      {expanded && (
        <button
          type="button"
          aria-label="Close Filter Backdrop"
          onClick={() => onCollapse(true)}
          className="fixed inset-0 bg-slate-900/35 md:hidden cursor-pointer"
        />
      )}
      <aside
        aria-label="Filters and Views Sidebar"
        className={`relative z-10 bg-white border border-slate-200/80 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] rounded-[18px] flex flex-row overflow-hidden shrink-0 h-full transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          expanded ? 'w-[min(328px,92vw)] md:w-[328px]' : 'w-[48px]'
        }`}
      >
      {/* Persistent 48px Interactive Icon Rail */}
      <div className="flex flex-col items-center py-3 gap-2 h-full w-[48px] shrink-0">
        <button
          type="button"
          onClick={() => handleRailClick('all')}
          aria-label="Open Filter Panel"
          aria-pressed={expanded && activeSection === 'all'}
          title="All Filters & Views"
          className={railButtonClass('all', 'text-slate-600 hover:text-slate-900', 'bg-slate-900')}
        >
          <SlidersHorizontal className="w-4 h-4" />
          {activeFilterCount > 0 && !(expanded && activeSection === 'all') && (
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#0071e3] ring-2 ring-white" />
          )}
        </button>
        <button
          type="button"
          onClick={() => handleRailClick('seasonBuyer')}
          aria-label="Season and Buyer Filters"
          aria-pressed={expanded && activeSection === 'seasonBuyer'}
          title="Season & Buyer"
          className={railButtonClass(
            'seasonBuyer',
            'text-slate-500 hover:text-slate-900',
            'bg-[#0071e3]'
          )}
        >
          <CalendarRange className="w-4 h-4" />
          {hasSeasonBuyerFilter && !(expanded && activeSection === 'seasonBuyer') && (
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#0071e3] ring-2 ring-white" />
          )}
        </button>
        <button
          type="button"
          onClick={() => handleRailClick('status')}
          aria-label="Status Filters"
          aria-pressed={expanded && activeSection === 'status'}
          title="Status Filters"
          className={railButtonClass(
            'status',
            'text-slate-500 hover:text-slate-900',
            'bg-amber-600'
          )}
        >
          <Flag className="w-4 h-4" />
          {hasStatusFilter && !(expanded && activeSection === 'status') && (
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white" />
          )}
        </button>
        <div className="w-5 h-px bg-slate-900/10 my-1" />
        <button
          type="button"
          onClick={() => handleRailClick('import')}
          aria-label="Import Excel File"
          aria-pressed={expanded && activeSection === 'import'}
          title="Import Excel"
          className={railButtonClass(
            'import',
            'text-[#0071e3] hover:bg-blue-50/90',
            'bg-[#0071e3]'
          )}
        >
          <FileSpreadsheet className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => handleRailClick('export')}
          aria-label="Export Excel File"
          aria-pressed={expanded && activeSection === 'export'}
          title="Export .xlsx"
          className={railButtonClass(
            'export',
            'text-emerald-700 hover:bg-emerald-50/90',
            'bg-emerald-700'
          )}
        >
          <Download className="w-4 h-4" />
        </button>
      </div>

      {/* Expanded Drawer */}
      {expanded && (
        <div className="flex flex-col h-full flex-1 min-w-0 md:w-[280px] md:flex-none border-l border-slate-900/8">
          <div className="px-3.5 py-2.5 border-b border-slate-900/8 flex items-center justify-between bg-white/40 shrink-0 gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {meta.icon}
                <span className="text-xs font-bold text-slate-900 truncate">{meta.title}</span>
              </div>
              <div className="text-[10px] text-slate-500 truncate mt-0.5">{meta.subtitle}</div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {activeSection !== 'all' && (
                <button
                  type="button"
                  onClick={() => setActiveSection('all')}
                  className="px-2 py-0.5 rounded-full mac-btn-glass text-[10px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  All
                </button>
              )}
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
            {activeSection === 'all' && (
              <>
                {renderSeasonBuyerContent()}

                <div className="border-t border-slate-900/8 pt-3 space-y-4">
                  {renderStatusContent()}
                </div>

                {/* Inline Column Filters Toggle */}
                <div className="border-t border-slate-900/8 pt-3 flex items-center justify-between">
                  <label
                    htmlFor="toggleColFilterSwitch"
                    className="text-xs font-medium text-slate-700 cursor-pointer"
                  >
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
              </>
            )}

            {activeSection === 'seasonBuyer' && (
              <>
                {renderSeasonBuyerContent()}
                <div className="border-t border-slate-900/8 pt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={clearSeasonBuyerFilters}
                    disabled={!hasSeasonBuyerFilter}
                    className="flex-1 py-1.5 px-3 rounded-full border border-rose-200/90 bg-rose-50/90 hover:bg-rose-100 disabled:opacity-40 text-rose-700 font-semibold text-[11px] cursor-pointer transition-all flex items-center justify-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Clear Season &amp; Buyer</span>
                  </button>
                </div>
              </>
            )}

            {activeSection === 'status' && (
              <>
                {renderStatusContent()}
                <div className="border-t border-slate-900/8 pt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={clearStatusFilters}
                    disabled={!hasStatusFilter}
                    className="flex-1 py-1.5 px-3 rounded-full border border-rose-200/90 bg-rose-50/90 hover:bg-rose-100 disabled:opacity-40 text-rose-700 font-semibold text-[11px] cursor-pointer transition-all flex items-center justify-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Clear Status Filters</span>
                  </button>
                </div>
              </>
            )}

            {activeSection === 'import' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-blue-200/80 bg-blue-50/70 p-3.5 space-y-2">
                  <div className="flex items-center gap-2 text-[#0071e3] font-bold text-xs">
                    <UploadCloud className="w-4 h-4 shrink-0" />
                    <span>Import Spreadsheet</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Upload <strong className="text-slate-800">.xlsx</strong>,{' '}
                    <strong className="text-slate-800">.xls</strong>, or{' '}
                    <strong className="text-slate-800">.csv</strong> files and assign Buyer,
                    Season, and Sampling individually per row.
                  </p>
                  <div className="text-[10px] text-slate-500 pt-1">
                    Current View: <strong className="text-slate-700">{PAGE_LABELS[activePage]}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenImportModal}
                  className="w-full py-2.5 px-4 rounded-xl mac-btn-primary text-xs font-semibold cursor-pointer flex items-center justify-center gap-2"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Open Import Excel Tool</span>
                </button>
              </div>
            )}

            {activeSection === 'export' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs">
                    <Download className="w-4 h-4 shrink-0" />
                    <span>Export Active Sheet</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Downloads all currently visible rows from{' '}
                    <strong className="text-slate-800">{PAGE_LABELS[activePage]}</strong> into a
                    formatted Excel workbook (<strong className="text-slate-800">.xlsx</strong>).
                  </p>
                  {activeFilterCount > 0 && (
                    <div className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1.5">
                      {activeFilterCount} active filter{activeFilterCount === 1 ? '' : 's'} applied —
                      only matching rows will be exported.
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onExportActivePage}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer transition-colors shadow-sm flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Download .xlsx Now</span>
                </button>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={onClearAllFilters}
                    className="w-full py-1.5 px-3 rounded-full mac-btn-glass text-[11px] font-semibold text-slate-700 cursor-pointer"
                  >
                    Clear Filters First
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      </aside>
    </div>
  );
});
