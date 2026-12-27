import React, { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  FileSpreadsheet,
  FlaskConical,
  LayoutGrid,
  Plus,
  Search,
  SlidersHorizontal,
  Table2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DEFAULT_BUYERS, DEFAULT_SAMPLINGS, DEFAULT_SEASONS } from '../data/demoData';
import type {
  ImportMergeMode,
  TestPackageOption,
  TestReportAccount,
  TestReportRow,
  TestReportViewMode,
  TestResultOption,
} from '../types';
import { groupRowsByBuyerSeasonSampling } from '../utils/merchLogic';
import {
  filterTestReportRows,
  getTestReportStats,
  getTestResultBadgeClass,
  TEST_PACKAGE_OPTIONS,
  TEST_REPORT_ACCOUNTS,
  TEST_RESULT_OPTIONS,
  type TestReportStatusFilter,
} from '../utils/testReportLogic';
import { BulkSelectionBar } from './BulkSelectionBar';
import { BuyerSeasonSamplingBar } from './BuyerSeasonSamplingBar';
import { FloatingBulkBar } from './FloatingBulkBar';
import { TestReportsCardsView } from './TestReportsCardsView';

interface TestReportsViewProps {
  allRows: TestReportRow[];
  activeAccount: TestReportAccount;
  onSelectAccount: (account: TestReportAccount) => void;
  extraColumnsByAccount: Record<TestReportAccount, string[]>;
  viewMode: TestReportViewMode;
  onChangeViewMode: (mode: TestReportViewMode) => void;
  collapsedGroups: Record<string, boolean>;
  onToggleGroup: (key: string) => void;
  onToggleAllGroups: (collapse: boolean) => void;
  globalSearch: string;
  buyerFilter: string;
  seasonFilter: string;
  samplingFilter: string;
  onSelectBuyerFilter: (buyer: string) => void;
  onSelectSeasonFilter: (season: string) => void;
  onSelectSamplingFilter: (sampling: string) => void;
  onClearSectionFilters: () => void;
  showColFilters: boolean;
  colFilters: Record<string, string>;
  onColFilterChange: (key: string, val: string) => void;
  onUpdateCell: <K extends keyof TestReportRow>(
    rowId: string,
    field: K,
    value: TestReportRow[K]
  ) => void;
  onBulkUpdateRows: (ids: string[], patch: Partial<TestReportRow>) => void;
  onUpdateExtraCell: (rowId: string, colName: string, value: string) => void;
  onCycleFlag: (rowId: string) => void;
  onAddRow: (
    account: TestReportAccount,
    section?: { buyer?: string; season?: string; sampling?: string }
  ) => void;
  onDeleteRow: (rowId: string) => void;
  selectedIds: string[];
  onToggleRowSelect: (rowId: string, checked: boolean) => void;
  onToggleGroupSelect: (rowIds: string[], checked: boolean) => void;
  onSelectAllVisible: (rowIds: string[]) => void;
  onClearSelection: () => void;
  onDeleteSelected: () => void;
  onDeleteAllVisible: (rowIds: string[]) => void;
  onUploadExcel: (file: File, mergeMode: ImportMergeMode) => void;
  onExportAccount: (account: TestReportAccount) => void;
}


const ACCOUNT_META: Record<
  TestReportAccount,
  { dotClass: string; badgeBg: string; subtitle: string }
> = {
  "Levi's": {
    dotClass: 'bg-rose-600',
    badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
    subtitle: "Levi's Garment & Fabric Lab Test Report Tracker",
  },
  Orbico: {
    dotClass: 'bg-[#0071e3]',
    badgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
    subtitle: 'Orbico Garment & Fabric Lab Test Report Tracker',
  },
  Liverpool: {
    dotClass: 'bg-fuchsia-600',
    badgeBg: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
    subtitle: 'Liverpool Garment & Fabric Lab Test Report Tracker',
  },
};

function autoCellWidth(val: string | number | '' | null | undefined, minCh: number): string {
  const len = String(val ?? '').length;
  return `${Math.max(minCh, len + 4)}ch`;
}

interface TestReportTableRowProps {
  row: TestReportRow;
  idx: number;
  isSelected: boolean;
  extraColumns: string[];
  onToggleRowSelect: (rowId: string, checked: boolean) => void;
  onUpdateCell: <K extends keyof TestReportRow>(
    rowId: string,
    field: K,
    value: TestReportRow[K]
  ) => void;
  onUpdateExtraCell: (rowId: string, colName: string, value: string) => void;
  onCycleFlag: (rowId: string) => void;
  onDeleteRow: (rowId: string) => void;
}

const TestReportTableRow = memo<TestReportTableRowProps>(
  ({
    row,
    idx,
    isSelected,
    extraColumns,
    onToggleRowSelect,
    onUpdateCell,
    onUpdateExtraCell,
    onCycleFlag,
    onDeleteRow,
  }) => {
    const flagDot =
      row.rowColor === 'green'
        ? 'bg-emerald-500'
        : row.rowColor === 'red'
          ? 'bg-rose-500'
          : 'bg-slate-300';

    const rowLabel = row.pc5 || row.poNo || row.styleName || `row ${idx + 1}`;

    return (
      <tr
        data-testid={`test-report-row-${row.id}`}
        className={`row-${row.rowColor || 'default'}${isSelected ? ' row-selected' : ''}`}
      >
        <td className="grid-cell text-center px-2">
          <input
            type="checkbox"
            aria-label={`Select test report row ${rowLabel}`}
            checked={isSelected}
            onChange={(e) => onToggleRowSelect(row.id, e.target.checked)}
            className="rounded text-[#0071e3] cursor-pointer"
          />
        </td>
        <td className="grid-cell text-center font-mono text-[11px] text-slate-500 tabular-nums px-1.5">
          {idx + 1}
        </td>

        <td className="grid-cell text-center">
          <button
            type="button"
            aria-label={`Cycle highlight flag for row ${idx + 1}`}
            onClick={() => onCycleFlag(row.id)}
            className="w-full h-full flex items-center justify-center cursor-pointer"
            title="Cycle row highlight (Default / Green / Red)"
          >
            <span className={`w-2.5 h-2.5 rounded-full ${flagDot} ring-2 ring-white`} />
          </button>
        </td>

        <td className="grid-cell">
          <input
            type="text"
            list="tr-buyer-opts"
            aria-label="Buyer"
            value={row.buyer || row.account}
            onChange={(e) => onUpdateCell(row.id, 'buyer', e.target.value)}
            style={{ minWidth: autoCellWidth(row.buyer || row.account, 11) }}
            className="cell-input font-semibold"
          />
        </td>

        <td className="grid-cell">
          <input
            type="text"
            list="tr-season-opts"
            aria-label="Season"
            value={row.season}
            onChange={(e) => onUpdateCell(row.id, 'season', e.target.value)}
            style={{ minWidth: autoCellWidth(row.season, 10) }}
            className="cell-input font-medium"
          />
        </td>

        <td className="grid-cell">
          <input
            type="text"
            list="tr-sampling-opts"
            aria-label="Sampling"
            value={row.sampling}
            onChange={(e) => onUpdateCell(row.id, 'sampling', e.target.value)}
            style={{ minWidth: autoCellWidth(row.sampling, 11) }}
            className="cell-input font-medium text-[#005bb5]"
          />
        </td>

        <td className="grid-cell">
          <input
            type="text"
            aria-label="PO Number"
            value={row.poNo}
            onChange={(e) => onUpdateCell(row.id, 'poNo', e.target.value)}
            style={{ minWidth: autoCellWidth(row.poNo, 14) }}
            className="cell-input font-mono font-semibold"
          />
        </td>

        <td className="grid-cell">
          <input
            type="text"
            aria-label="Style Name"
            value={row.styleName}
            onChange={(e) => onUpdateCell(row.id, 'styleName', e.target.value)}
            style={{ minWidth: autoCellWidth(row.styleName, 18) }}
            className="cell-input font-medium"
          />
        </td>

        <td className="grid-cell">
          <input
            type="text"
            aria-label="PC5"
            value={row.pc5}
            onChange={(e) => onUpdateCell(row.id, 'pc5', e.target.value)}
            style={{ minWidth: autoCellWidth(row.pc5, 13) }}
            className="cell-input font-mono font-semibold"
          />
        </td>

        <td className="grid-cell">
          <input
            type="text"
            aria-label="Colorway Code"
            value={row.colorwayCode}
            onChange={(e) => onUpdateCell(row.id, 'colorwayCode', e.target.value)}
            style={{ minWidth: autoCellWidth(row.colorwayCode, 10) }}
            className="cell-input font-mono"
          />
        </td>

        <td className="grid-cell">
          <input
            type="text"
            aria-label="Material Code"
            value={row.materialCode}
            onChange={(e) => onUpdateCell(row.id, 'materialCode', e.target.value)}
            style={{ minWidth: autoCellWidth(row.materialCode, 14) }}
            className="cell-input font-mono"
          />
        </td>

        <td className="grid-cell">
          <input
            type="text"
            aria-label="Mill"
            value={row.mill}
            onChange={(e) => onUpdateCell(row.id, 'mill', e.target.value)}
            style={{ minWidth: autoCellWidth(row.mill, 12) }}
            className="cell-input"
          />
        </td>

        <td className="grid-cell">
          <input
            type="text"
            aria-label="Wash or Color"
            value={row.washColor}
            onChange={(e) => onUpdateCell(row.id, 'washColor', e.target.value)}
            style={{ minWidth: autoCellWidth(row.washColor, 15) }}
            className="cell-input"
          />
        </td>

        <td className="grid-cell">
          <input
            type="text"
            aria-label="Lab Name"
            value={row.labName}
            onChange={(e) => onUpdateCell(row.id, 'labName', e.target.value)}
            style={{ minWidth: autoCellWidth(row.labName, 12) }}
            className="cell-input"
          />
        </td>

        {/* Dynamic Extra Extracted Excel Columns */}
        {extraColumns.map((colName) => {
          const val = row.extraFields?.[colName] ?? '';
          return (
            <td key={colName} className="grid-cell">
              <input
                type="text"
                aria-label={colName}
                value={val}
                onChange={(e) => onUpdateExtraCell(row.id, colName, e.target.value)}
                style={{ minWidth: autoCellWidth(val, 14) }}
                className="cell-input"
              />
            </td>
          );
        })}

        {/* 1. GARMENT PACKAGE */}
        <td className="grid-cell px-1">
          <select
            aria-label="Garment Package"
            value={row.garmentPackage}
            onChange={(e) =>
              onUpdateCell(row.id, 'garmentPackage', e.target.value as TestPackageOption)
            }
            className="w-full min-w-[132px] h-[25px] px-2 rounded-md border border-slate-300/80 bg-white/90 text-[11px] font-semibold text-slate-800 cursor-pointer focus:outline-none focus:border-[#0071e3]"
          >
            {TEST_PACKAGE_OPTIONS.map((opt) => (
              <option key={opt || 'empty'} value={opt}>
                {opt || '— Select —'}
              </option>
            ))}
          </select>
        </td>

        {/* 2. GARMENT REPORT NUMBER(S) */}
        <td className="grid-cell">
          <input
            type="text"
            aria-label="Garment Report Number(s)"
            value={row.garmentReportNo}
            placeholder="Enter report no..."
            onChange={(e) => onUpdateCell(row.id, 'garmentReportNo', e.target.value)}
            style={{ minWidth: autoCellWidth(row.garmentReportNo, 18) }}
            className="cell-input font-mono font-semibold"
          />
        </td>

        {/* 3. GARMENT TEST RESULT (Auto-fills Garment Report Date) */}
        <td className="grid-cell px-1">
          <select
            aria-label="Garment Test Result"
            value={row.garmentTestResult}
            onChange={(e) =>
              onUpdateCell(row.id, 'garmentTestResult', e.target.value as TestResultOption)
            }
            className={`w-full min-w-[238px] h-[25px] px-2 rounded-md border text-[11px] font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0071e3]/30 ${getTestResultBadgeClass(
              row.garmentTestResult
            )}`}
          >
            {TEST_RESULT_OPTIONS.map((opt) => (
              <option key={opt || 'empty'} value={opt}>
                {opt || '— Select Result —'}
              </option>
            ))}
          </select>
        </td>

        {/* 4. GARMENT REPORT DATE */}
        <td className="grid-cell">
          <input
            type="date"
            aria-label="Garment Report Date"
            title="Auto-filled with today's date whenever Garment Test Result is entered"
            value={row.garmentReportDate}
            onChange={(e) => onUpdateCell(row.id, 'garmentReportDate', e.target.value)}
            className="cell-input min-w-[138px]"
          />
        </td>

        {/* 5. GARMENT REPORT REMARKS */}
        <td className="grid-cell">
          <input
            type="text"
            aria-label="Garment Report Remarks"
            value={row.garmentReportRemarks}
            placeholder="Add remarks..."
            onChange={(e) => onUpdateCell(row.id, 'garmentReportRemarks', e.target.value)}
            style={{ minWidth: autoCellWidth(row.garmentReportRemarks, 24) }}
            className="cell-input"
          />
        </td>

        {/* 6. FABRIC PACKAGE */}
        <td className="grid-cell px-1">
          <select
            aria-label="Fabric Package"
            value={row.fabricPackage}
            onChange={(e) =>
              onUpdateCell(row.id, 'fabricPackage', e.target.value as TestPackageOption)
            }
            className="w-full min-w-[132px] h-[25px] px-2 rounded-md border border-slate-300/80 bg-white/90 text-[11px] font-semibold text-slate-800 cursor-pointer focus:outline-none focus:border-[#0071e3]"
          >
            {TEST_PACKAGE_OPTIONS.map((opt) => (
              <option key={opt || 'empty'} value={opt}>
                {opt || '— Select —'}
              </option>
            ))}
          </select>
        </td>

        {/* 7. FABRIC TEST # */}
        <td className="grid-cell">
          <input
            type="text"
            aria-label="Fabric Test #"
            value={row.fabricTestNo}
            placeholder="Enter test #..."
            onChange={(e) => onUpdateCell(row.id, 'fabricTestNo', e.target.value)}
            style={{ minWidth: autoCellWidth(row.fabricTestNo, 17) }}
            className="cell-input font-mono font-semibold"
          />
        </td>

        {/* 8. FABRIC TEST PASS/FAIL */}
        <td className="grid-cell px-1">
          <select
            aria-label="Fabric Test PASS/FAIL"
            value={row.fabricTestResult}
            onChange={(e) =>
              onUpdateCell(row.id, 'fabricTestResult', e.target.value as TestResultOption)
            }
            className={`w-full min-w-[238px] h-[25px] px-2 rounded-md border text-[11px] font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0071e3]/30 ${getTestResultBadgeClass(
              row.fabricTestResult
            )}`}
          >
            {TEST_RESULT_OPTIONS.map((opt) => (
              <option key={opt || 'empty'} value={opt}>
                {opt || '— Select Result —'}
              </option>
            ))}
          </select>
        </td>

        {/* 9. FABRIC REPORT REMARKS */}
        <td className="grid-cell">
          <input
            type="text"
            aria-label="Fabric Report Remarks"
            value={row.fabricReportRemarks}
            placeholder="Add remarks..."
            onChange={(e) => onUpdateCell(row.id, 'fabricReportRemarks', e.target.value)}
            style={{ minWidth: autoCellWidth(row.fabricReportRemarks, 24) }}
            className="cell-input"
          />
        </td>

        {/* Delete Action */}
        <td className="grid-cell text-center">
          <button
            type="button"
            aria-label={`Delete test report row ${idx + 1}`}
            onClick={() => onDeleteRow(row.id)}
            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }
);

export const TestReportsView: React.FC<TestReportsViewProps> = ({
  allRows,
  activeAccount,
  onSelectAccount,
  extraColumnsByAccount,
  viewMode,
  onChangeViewMode,
  collapsedGroups,
  onToggleGroup,
  onToggleAllGroups,
  globalSearch,
  buyerFilter,
  seasonFilter,
  samplingFilter,
  onSelectBuyerFilter,
  onSelectSeasonFilter,
  onSelectSamplingFilter,
  onClearSectionFilters,
  showColFilters,
  colFilters,
  onColFilterChange,
  onUpdateCell,
  onBulkUpdateRows,
  onUpdateExtraCell,
  onCycleFlag,
  onAddRow,
  onDeleteRow,
  selectedIds,
  onToggleRowSelect,
  onToggleGroupSelect,
  onSelectAllVisible,
  onClearSelection,
  onDeleteSelected,
  onDeleteAllVisible,
  onUploadExcel,
  onExportAccount,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const tableScrollerRef = useRef<HTMLDivElement>(null);
  const garmentHeaderRef = useRef<HTMLTableCellElement>(null);
  const fabricHeaderRef = useRef<HTMLTableCellElement>(null);
  const [statusFilter, setStatusFilter] = useState<TestReportStatusFilter>('ALL');
  const [localSearch, setLocalSearch] = useState('');
  const deferredLocalSearch = useDeferredValue(localSearch);
  const [uploadMergeMode, setUploadMergeMode] = useState<ImportMergeMode>('append');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [displayMode, setDisplayMode] = useState<'cards' | 'table'>('cards');
  const [bulkResultAction, setBulkResultAction] = useState<TestResultOption>('ACCEPTED');
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [bulkReportDate, setBulkReportDate] = useState('');

  useEffect(() => {
    if (selectedIds.length === 0) {
      setBulkEditOpen(false);
      setBulkReportDate('');
    }
  }, [selectedIds.length]);

  const scrollToSection = (section: 'style' | 'garment' | 'fabric') => {
    const scroller = tableScrollerRef.current;
    if (!scroller) return;
    if (section === 'style') {
      scroller.scrollTo({ left: 0, behavior: 'smooth' });
    } else if (section === 'garment' && garmentHeaderRef.current) {
      scroller.scrollTo({ left: Math.max(0, garmentHeaderRef.current.offsetLeft - 24), behavior: 'smooth' });
    } else if (section === 'fabric' && fabricHeaderRef.current) {
      scroller.scrollTo({ left: Math.max(0, fabricHeaderRef.current.offsetLeft - 24), behavior: 'smooth' });
    }
  };

  const accountCounts = useMemo(() => {
    const counts: Record<TestReportAccount, number> = {
      "Levi's": 0,
      Orbico: 0,
      Liverpool: 0,
    };
    for (const r of allRows) {
      if (counts[r.account] !== undefined) counts[r.account]++;
    }
    return counts;
  }, [allRows]);

  const accountRows = useMemo(
    () => allRows.filter((r) => r.account === activeAccount),
    [allRows, activeAccount]
  );

  const stats = useMemo(() => getTestReportStats(accountRows), [accountRows]);

  const combinedSearch = [globalSearch, deferredLocalSearch].filter(Boolean).join(' ').trim();

  const filteredRows = useMemo(
    () =>
      filterTestReportRows(
        allRows,
        activeAccount,
        combinedSearch,
        seasonFilter,
        statusFilter,
        colFilters,
        buyerFilter,
        samplingFilter
      ),
    [
      allRows,
      activeAccount,
      combinedSearch,
      seasonFilter,
      statusFilter,
      colFilters,
      buyerFilter,
      samplingFilter,
    ]
  );

  const groupedBySection = useMemo(
    () => groupRowsByBuyerSeasonSampling(filteredRows),
    [filteredRows]
  );

  // Merge configured extra columns + any extra keys found on rows for this account
  const extraColumns = useMemo(() => {
    const ordered: string[] = [];
    const seen = new Set<string>();
    for (const col of extraColumnsByAccount[activeAccount] || []) {
      if (col && !seen.has(col)) {
        seen.add(col);
        ordered.push(col);
      }
    }
    for (const r of accountRows) {
      if (!r.extraFields) continue;
      for (const k of Object.keys(r.extraFields)) {
        if (k && !seen.has(k)) {
          seen.add(k);
          ordered.push(k);
        }
      }
    }
    return ordered;
  }, [extraColumnsByAccount, activeAccount, accountRows]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const visibleIds = useMemo(() => filteredRows.map((r) => r.id), [filteredRows]);
  const visibleSelectedCount = useMemo(
    () => filteredRows.filter((r) => selectedSet.has(r.id)).length,
    [filteredRows, selectedSet]
  );
  const allVisibleSelected =
    filteredRows.length > 0 && visibleSelectedCount === filteredRows.length;

  const meta = ACCOUNT_META[activeAccount];
  const baseColCount = 14 + extraColumns.length;

  const activeSectionFilterCount =
    (buyerFilter !== 'ALL' ? 1 : 0) +
    (seasonFilter !== 'ALL' ? 1 : 0) +
    (samplingFilter !== 'ALL' ? 1 : 0);
  const showBulkBar = displayMode === 'table' && (bulkOpen || selectedIds.length > 0);

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* 1. Single Compact 40px Account + Cards|Table + Actions Toolbar */}
      <div className="bg-white border-b border-slate-200/80 px-2.5 h-[40px] flex items-center justify-between gap-2 shrink-0 overflow-x-auto thin-scroll flex-nowrap">
        <div className="flex items-center gap-2 shrink-0">
          <div
            aria-label="Test reports display layout"
            className="flex items-center bg-slate-100 p-0.5 rounded-full text-[11px] font-semibold shrink-0"
          >
            <button
              type="button"
              aria-pressed={displayMode === 'cards'}
              onClick={() => setDisplayMode('cards')}
              className={`h-[26px] px-2.5 rounded-full inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                displayMode === 'cards'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3 h-3" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              aria-pressed={displayMode === 'table'}
              onClick={() => setDisplayMode('table')}
              className={`h-[26px] px-2.5 rounded-full inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                displayMode === 'table'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="w-3 h-3" />
              <span>Table</span>
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Individual Brand Test Report Pages"
            className="inline-flex items-center liquid-glass-track p-0.5 rounded-lg text-[11px] font-semibold shrink-0"
          >
            {TEST_REPORT_ACCOUNTS.map((acct) => {
              const active = activeAccount === acct;
              const acctMeta = ACCOUNT_META[acct];
              return (
                <button
                  key={acct}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => {
                    onSelectAccount(acct);
                    setStatusFilter('ALL');
                  }}
                  className={`px-2.5 py-0.5 rounded-md cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    active ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${acctMeta.dotClass}`} />
                  <span>{acct}</span>
                  <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                    {accountCounts[acct]}
                  </span>
                </button>
              );
            })}
          </div>

          {displayMode === 'table' && (
          <div className="liquid-glass-track flex items-center p-0.5 rounded-lg text-[11px] font-semibold shrink-0">
            {(
              [
                { id: 'buyer_season_sampling', label: 'Grouped' },
                { id: 'flat', label: 'Flat' },
              ] as const
            ).map((opt) => {
              const active = viewMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeViewMode(opt.id)}
                  className={`px-2 py-0.5 rounded-md cursor-pointer whitespace-nowrap transition-colors ${
                    active ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          )}

          {displayMode === 'table' && viewMode === 'buyer_season_sampling' && (
            <div className="flex items-center gap-1 text-[11px] shrink-0">
              <button
                type="button"
                onClick={() => onToggleAllGroups(false)}
                className="font-semibold text-[#0071e3] hover:underline cursor-pointer whitespace-nowrap"
              >
                Expand
              </button>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <button
                type="button"
                onClick={() => onToggleAllGroups(true)}
                className="font-semibold text-slate-500 hover:text-slate-800 hover:underline cursor-pointer whitespace-nowrap"
              >
                Collapse
              </button>
            </div>
          )}

          <button
            type="button"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((v) => !v)}
            className={`h-[26px] px-2 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              filtersOpen || activeSectionFilterCount > 0
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Filters{activeSectionFilterCount > 0 ? ` (${activeSectionFilterCount})` : ''}</span>
          </button>

          <button
            type="button"
            aria-expanded={showBulkBar}
            onClick={() => {
              if (displayMode === 'table') {
                setBulkOpen((v) => !v);
              } else if (allVisibleSelected) {
                onClearSelection();
              } else {
                onSelectAllVisible(visibleIds);
              }
            }}
            className={`h-[26px] px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              showBulkBar || selectedIds.length > 0
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700'
            }`}
          >
            <CheckSquare className="w-3 h-3" />
            <span>
              {displayMode === 'table'
                ? selectedIds.length > 0
                  ? `Selected (${selectedIds.length})`
                  : 'Select'
                : allVisibleSelected
                  ? 'Deselect All'
                  : selectedIds.length > 0
                    ? `${selectedIds.length} Selected`
                    : `Select All (${filteredRows.length})`}
            </span>
          </button>
        </div>

        {/* Excel Upload + Row Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            aria-label="Upload Test Report Excel File"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadExcel(f, uploadMergeMode);
              e.target.value = '';
            }}
          />

          <div className="hidden 2xl:inline-flex items-center liquid-glass-track p-0.5 rounded-lg text-[10px] font-semibold shrink-0">
            <button
              type="button"
              onClick={() => scrollToSection('style')}
              className="px-2 py-0.5 rounded text-slate-700 hover:bg-white/80 cursor-pointer whitespace-nowrap"
            >
              Style
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('garment')}
              className="px-2 py-0.5 rounded text-blue-700 hover:bg-white/80 cursor-pointer whitespace-nowrap"
            >
              Garment
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('fabric')}
              className="px-2 py-0.5 rounded text-emerald-700 hover:bg-white/80 cursor-pointer whitespace-nowrap"
            >
              Fabric
            </button>
          </div>

          <div className="relative shrink-0">
            <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label={`Search ${activeAccount} test reports`}
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder={`Search ${activeAccount}...`}
              className="h-[26px] pl-7 pr-6 w-32 xl:w-40 text-[11px] rounded-md mac-input"
            />
            {localSearch && (
              <button
                type="button"
                aria-label="Clear table search"
                onClick={() => setLocalSearch('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <select
            aria-label="Excel upload merge mode"
            value={uploadMergeMode}
            onChange={(e) => setUploadMergeMode(e.target.value as ImportMergeMode)}
            className="h-[26px] px-1.5 rounded-md mac-input text-[11px] font-medium text-slate-700 cursor-pointer shrink-0"
          >
            <option value="append">Append</option>
            <option value="replace">Replace</option>
          </select>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-[26px] px-2.5 rounded-md mac-btn-primary text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Upload className="w-3 h-3" />
            <span>Upload</span>
          </button>

          <button
            type="button"
            onClick={() => onAddRow(activeAccount)}
            className="h-[26px] px-2.5 rounded-md mac-btn-dark text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3 h-3" />
            <span>Add</span>
          </button>

          <button
            type="button"
            onClick={() => onExportAccount(activeAccount)}
            className="h-[26px] px-2.5 rounded-md mac-btn-emerald text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3 h-3" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* 2. Single-Line Inline Status Filter Strip (replaces tall 84px–260px KPI boxes) */}
      <div className="h-[30px] px-2.5 bg-slate-50/75 border-b border-slate-200/80 flex items-center gap-1.5 shrink-0 overflow-x-auto thin-scroll flex-nowrap text-[11px]">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`h-[22px] px-2 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 font-medium transition-colors ${
            statusFilter === 'ALL'
              ? 'bg-slate-900 text-white'
              : 'hover:bg-slate-200/70 text-slate-700'
          }`}
        >
          <span>{activeAccount} Total</span>
          <span className="font-mono tabular-nums font-bold">{stats.total}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === 'ACCEPTED' ? 'ALL' : 'ACCEPTED'))
          }
          className={`h-[22px] px-2 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 font-medium transition-colors ${
            statusFilter === 'ACCEPTED'
              ? 'bg-emerald-600 text-white'
              : 'hover:bg-emerald-50 text-emerald-800'
          }`}
        >
          <span>Garment Accepted</span>
          <span className="font-mono tabular-nums font-bold">{stats.garmentAccepted}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) =>
              prev === 'FABRIC_ACCEPTED' ? 'ALL' : 'FABRIC_ACCEPTED'
            )
          }
          className={`h-[22px] px-2 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 font-medium transition-colors ${
            statusFilter === 'FABRIC_ACCEPTED'
              ? 'bg-[#0071e3] text-white'
              : 'hover:bg-blue-50 text-blue-900'
          }`}
        >
          <span>Fabric Accepted</span>
          <span className="font-mono tabular-nums font-bold">{stats.fabricAccepted}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === 'PENDING' ? 'ALL' : 'PENDING'))
          }
          className={`h-[22px] px-2 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 font-medium transition-colors ${
            statusFilter === 'PENDING'
              ? 'bg-amber-600 text-white'
              : 'hover:bg-amber-50 text-amber-800'
          }`}
        >
          <span>Pending</span>
          <span className="font-mono tabular-nums font-bold">{stats.pending}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) =>
              prev === 'REJECTED_OR_FAIL' ? 'ALL' : 'REJECTED_OR_FAIL'
            )
          }
          className={`h-[22px] px-2 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 font-medium transition-colors ${
            statusFilter === 'REJECTED_OR_FAIL'
              ? 'bg-rose-600 text-white'
              : 'hover:bg-rose-50 text-rose-800'
          }`}
        >
          <span>Rejected / Fail</span>
          <span className="font-mono tabular-nums font-bold">{stats.rejectedOrFail}</span>
        </button>

        <span className="ml-auto hidden lg:inline text-[11px] text-slate-500 whitespace-nowrap shrink-0">
          {meta.subtitle}
        </span>
      </div>

      {/* Collapsible Buyer / Season / Sampling Filter Drawer */}
      <BuyerSeasonSamplingBar
        rows={accountRows}
        selectedBuyer={buyerFilter}
        selectedSeason={seasonFilter}
        selectedSampling={samplingFilter}
        onSelectBuyer={onSelectBuyerFilter}
        onSelectSeason={onSelectSeasonFilter}
        onSelectSampling={onSelectSamplingFilter}
        onClearSection={onClearSectionFilters}
        expanded={filtersOpen}
        drawerOnly
      />

      {showBulkBar && (
        <BulkSelectionBar
          visibleCount={filteredRows.length}
          selectedCount={selectedIds.length}
          allVisibleSelected={allVisibleSelected}
          itemLabel="test reports"
          onSelectAll={() => onSelectAllVisible(visibleIds)}
          onClearSelection={onClearSelection}
          onDeleteSelected={onDeleteSelected}
          onSelectAllAndDelete={() => onDeleteAllVisible(visibleIds)}
        />
      )}

      {/* 3. Reference Card Tracker OR Editable Test Report Spreadsheet */}
      {displayMode === 'cards' ? (
        <>
          <TestReportsCardsView
            rows={filteredRows}
            selectedSet={selectedSet}
            onToggleRowSelect={onToggleRowSelect}
            onUpdateCell={onUpdateCell}
            onCycleFlag={onCycleFlag}
            onDeleteRow={onDeleteRow}
          />
          <FloatingBulkBar
            selectedCount={selectedIds.length}
            options={TEST_RESULT_OPTIONS.filter(Boolean).map((opt) => ({
              value: opt,
              label: opt,
            }))}
            selectedOption={bulkResultAction}
            onChangeOption={(val) => setBulkResultAction(val as TestResultOption)}
            markDoneLabel="Mark Done"
            onMarkDone={() =>
              onBulkUpdateRows(selectedIds, { garmentTestResult: bulkResultAction })
            }
            bulkEditOpen={bulkEditOpen}
            onToggleBulkEdit={() => setBulkEditOpen((v) => !v)}
            expandedControls={
              <div className="flex flex-wrap items-center gap-2 text-[11px] w-full">
                <select
                  aria-label="Bulk Garment Package"
                  defaultValue=""
                  onChange={(e) => {
                    const val = e.target.value as TestPackageOption;
                    if (!val) return;
                    onBulkUpdateRows(selectedIds, { garmentPackage: val });
                    e.target.value = '';
                  }}
                  className="h-[30px] px-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-medium cursor-pointer"
                >
                  <option value="">Garment Pkg...</option>
                  {TEST_PACKAGE_OPTIONS.filter(Boolean).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-1 font-semibold text-slate-600">
                  <span>Report Date:</span>
                  <input
                    type="date"
                    aria-label="Bulk Garment Report Date"
                    value={bulkReportDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBulkReportDate(val);
                      if (val) onBulkUpdateRows(selectedIds, { garmentReportDate: val });
                    }}
                    className="h-[30px] px-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px]"
                  />
                </label>
                <select
                  aria-label="Bulk Fabric Package"
                  defaultValue=""
                  onChange={(e) => {
                    const val = e.target.value as TestPackageOption;
                    if (!val) return;
                    onBulkUpdateRows(selectedIds, { fabricPackage: val });
                    e.target.value = '';
                  }}
                  className="h-[30px] px-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-medium cursor-pointer"
                >
                  <option value="">Fabric Pkg...</option>
                  {TEST_PACKAGE_OPTIONS.filter(Boolean).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Bulk Fabric Result"
                  defaultValue=""
                  onChange={(e) => {
                    const val = e.target.value as TestResultOption;
                    if (!val) return;
                    onBulkUpdateRows(selectedIds, { fabricTestResult: val });
                    e.target.value = '';
                  }}
                  className="h-[30px] px-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-medium cursor-pointer"
                >
                  <option value="">Fabric Result...</option>
                  {TEST_RESULT_OPTIONS.filter(Boolean).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
            }
            onDeleteSelected={onDeleteSelected}
            onClearSelection={onClearSelection}
          />
        </>
      ) : (
      <div ref={tableScrollerRef} className="flex-1 overflow-auto thin-scroll relative">
        <table className="w-max min-w-full border-collapse text-left">
          <thead className="sticky-thead">
            {/* Grouped Section Header Row */}
            <tr className="text-[10px] font-bold uppercase tracking-wider">
              <th
                colSpan={baseColCount}
                className="bg-slate-900 text-slate-100 px-3 py-1.5 border-r border-slate-700"
              >
                {activeAccount} — Style &amp; Extracted Excel Data ({filteredRows.length} rows
                {extraColumns.length > 0 ? ` · +${extraColumns.length} Excel cols` : ''})
              </th>
              <th
                ref={garmentHeaderRef}
                colSpan={5}
                className="bg-[#0b4f9c] text-white px-3 py-1.5 border-r border-blue-400/40"
              >
                Garment Testing (Selecting Garment Test Result auto-fills Report Date)
              </th>
              <th
                ref={fabricHeaderRef}
                colSpan={4}
                className="bg-emerald-800 text-white px-3 py-1.5 border-r border-emerald-500/40"
              >
                Fabric Testing
              </th>
              <th className="bg-slate-900 text-slate-300 px-2 py-1.5 text-center">Act</th>
            </tr>

            {/* Individual Column Headers */}
            <tr className="bg-slate-100/95 text-slate-700 text-[11px] font-bold uppercase tracking-wide border-b border-slate-300">
              <th className="px-2 py-2 border-r border-slate-300/80 w-[34px] text-center">
                <input
                  type="checkbox"
                  aria-label="Select all visible test report rows"
                  checked={allVisibleSelected}
                  onChange={(e) =>
                    e.target.checked ? onSelectAllVisible(visibleIds) : onClearSelection()
                  }
                  title="Select All Visible Test Report Rows"
                  className="rounded text-[#0071e3] cursor-pointer"
                />
              </th>
              <th className="px-2 py-2 border-r border-slate-300/80 min-w-[42px] text-center">#</th>
              <th className="px-1.5 py-2 border-r border-slate-300/80 min-w-[36px] text-center">
                Flag
              </th>
              <th className="px-2.5 py-2 border-r border-slate-300/80 min-w-[105px]">Buyer</th>
              <th className="px-2.5 py-2 border-r border-slate-300/80 min-w-[100px]">Season</th>
              <th className="px-2.5 py-2 border-r border-slate-300/80 min-w-[105px]">Sampling</th>
              <th className="px-2.5 py-2 border-r border-slate-300/80 min-w-[130px]">PO / Lot #</th>
              <th className="px-2.5 py-2 border-r border-slate-300/80 min-w-[165px]">Style Name</th>
              <th className="px-2.5 py-2 border-r border-slate-300/80 min-w-[125px]">PC5</th>
              <th className="px-2.5 py-2 border-r border-slate-300/80 min-w-[105px]">Colorway</th>
              <th className="px-2.5 py-2 border-r border-slate-300/80 min-w-[135px]">
                Material Code
              </th>
              <th className="px-2.5 py-2 border-r border-slate-300/80 min-w-[120px]">Mill</th>
              <th className="px-2.5 py-2 border-r border-slate-300/80 min-w-[140px]">
                Wash / Color
              </th>
              <th className="px-2.5 py-2 border-r border-slate-300/80 min-w-[120px]">Lab</th>

              {/* Dynamic Extra Excel Columns */}
              {extraColumns.map((colName) => (
                <th
                  key={colName}
                  className="px-2.5 py-2 border-r border-slate-300/80 min-w-[130px] bg-amber-50/90 text-amber-950"
                >
                  <div className="flex items-center gap-1">
                    <span>{colName}</span>
                    <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-amber-200/80 text-amber-900">
                      XLS
                    </span>
                  </div>
                </th>
              ))}

              {/* Garment Testing 5 Columns */}
              <th className="px-2.5 py-2 border-r border-blue-200 bg-blue-50/95 text-blue-950 min-w-[145px]">
                Garment Package
              </th>
              <th className="px-2.5 py-2 border-r border-blue-200 bg-blue-50/95 text-blue-950 min-w-[180px]">
                Garment Report Number(s)
              </th>
              <th className="px-2.5 py-2 border-r border-blue-200 bg-blue-50/95 text-blue-950 min-w-[250px]">
                Garment Test Result
              </th>
              <th className="px-2.5 py-2 border-r border-blue-200 bg-blue-50/95 text-blue-950 min-w-[148px]">
                Garment Report Date
              </th>
              <th className="px-2.5 py-2 border-r border-blue-200 bg-blue-50/95 text-blue-950 min-w-[230px]">
                Garment Report Remarks
              </th>

              {/* Fabric Testing 4 Columns */}
              <th className="px-2.5 py-2 border-r border-emerald-200 bg-emerald-50/95 text-emerald-950 min-w-[145px]">
                Fabric Package
              </th>
              <th className="px-2.5 py-2 border-r border-emerald-200 bg-emerald-50/95 text-emerald-950 min-w-[165px]">
                Fabric Test #
              </th>
              <th className="px-2.5 py-2 border-r border-emerald-200 bg-emerald-50/95 text-emerald-950 min-w-[250px]">
                Fabric Test PASS/FAIL
              </th>
              <th className="px-2.5 py-2 border-r border-emerald-200 bg-emerald-50/95 text-emerald-950 min-w-[230px]">
                Fabric Report Remarks
              </th>

              <th className="px-2 py-2 text-center min-w-[46px]">Del</th>
            </tr>

            {/* Optional Per-Column Filters Row */}
            {showColFilters && (
              <tr className="bg-white/95 border-b border-slate-300">
                <th className="p-1 border-r border-slate-200" />
                <th className="p-1 border-r border-slate-200" />
                <th className="p-1 border-r border-slate-200" />
                {(
                  [
                    'buyer',
                    'season',
                    'sampling',
                    'poNo',
                    'styleName',
                    'pc5',
                    'colorwayCode',
                    'materialCode',
                    'mill',
                    'washColor',
                    'labName',
                  ] as const
                ).map((k) => (
                  <th key={k} className="p-1 border-r border-slate-200">
                    <input
                      type="text"
                      value={colFilters[k] || ''}
                      onChange={(e) => onColFilterChange(k, e.target.value)}
                      placeholder="Filter..."
                      className="w-full px-1.5 py-0.5 text-[11px] rounded border border-slate-200 font-normal"
                    />
                  </th>
                ))}
                {extraColumns.map((colName) => {
                  const key = `extra::${colName}`;
                  return (
                    <th key={key} className="p-1 border-r border-slate-200">
                      <input
                        type="text"
                        value={colFilters[key] || ''}
                        onChange={(e) => onColFilterChange(key, e.target.value)}
                        placeholder="Filter..."
                        className="w-full px-1.5 py-0.5 text-[11px] rounded border border-slate-200 font-normal"
                      />
                    </th>
                  );
                })}
                {(
                  [
                    'garmentPackage',
                    'garmentReportNo',
                    'garmentTestResult',
                    'garmentReportDate',
                    'garmentReportRemarks',
                    'fabricPackage',
                    'fabricTestNo',
                    'fabricTestResult',
                    'fabricReportRemarks',
                  ] as const
                ).map((k) => (
                  <th key={k} className="p-1 border-r border-slate-200">
                    <input
                      type="text"
                      value={colFilters[k] || ''}
                      onChange={(e) => onColFilterChange(k, e.target.value)}
                      placeholder="Filter..."
                      className="w-full px-1.5 py-0.5 text-[11px] rounded border border-slate-200 font-normal"
                    />
                  </th>
                ))}
                <th className="p-1" />
              </tr>
            )}
          </thead>

          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td
                  colSpan={baseColCount + 10}
                  className="py-12 text-center bg-white/75 text-slate-500 text-xs"
                >
                  <div className="flex flex-col items-center gap-2">
                    <FlaskConical className="w-7 h-7 text-slate-400" />
                    <p className="font-semibold text-slate-700">
                      No {activeAccount} test reports match the current filter.
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3.5 py-1.5 rounded-full mac-btn-primary text-xs font-semibold cursor-pointer"
                      >
                        Upload Excel File
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddRow(activeAccount)}
                        className="px-3.5 py-1.5 rounded-full mac-btn-glass text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        + Add Row Manually
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ) : viewMode === 'buyer_season_sampling' ? (
              groupedBySection.map((group) => {
                const collapsed = Boolean(collapsedGroups[group.key]);
                const rowIds = group.rows.map((r) => r.id);
                const allGroupSelected =
                  group.rows.length > 0 && group.rows.every((r) => selectedSet.has(r.id));
                return (
                  <React.Fragment key={group.key}>
                    <tr className="bg-slate-200/90 border-b border-slate-300/75">
                      <td colSpan={baseColCount + 10} className="p-0">
                        <div className="sticky left-0 inline-flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-1.5">
                          <input
                            type="checkbox"
                            aria-label={`Select all test reports in ${group.buyer} ${group.season} ${group.sampling}`}
                            checked={allGroupSelected}
                            onChange={(e) => onToggleGroupSelect(rowIds, e.target.checked)}
                            className="rounded text-[#0071e3] cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={() => onToggleGroup(group.key)}
                            className="flex items-center gap-1.5 font-bold text-xs text-slate-900 cursor-pointer"
                          >
                            {collapsed ? (
                              <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-slate-600" />
                            )}
                            <span>{group.buyer}</span>
                            <span className="text-slate-400">›</span>
                            <span className="text-slate-800">{group.season}</span>
                            <span className="text-slate-400">›</span>
                            <span className="px-2 py-0.5 rounded-full bg-blue-100 text-[#005bb5] text-[11px]">
                              {group.sampling}
                            </span>
                          </button>
                          <span className="text-[11px] font-mono text-slate-600 tabular-nums">
                            {group.rows.length} rows
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onAddRow(activeAccount, {
                                buyer: group.buyer,
                                season: group.season,
                                sampling: group.sampling,
                              })
                            }
                            aria-label={`Add test report row to ${group.buyer} ${group.season} ${group.sampling}`}
                            className="mac-btn-dark px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                          >
                            + Row
                          </button>
                        </div>
                      </td>
                    </tr>
                    {!collapsed &&
                      group.rows.map((row, idx) => (
                        <TestReportTableRow
                          key={row.id}
                          row={row}
                          idx={idx}
                          isSelected={selectedSet.has(row.id)}
                          extraColumns={extraColumns}
                          onToggleRowSelect={onToggleRowSelect}
                          onUpdateCell={onUpdateCell}
                          onUpdateExtraCell={onUpdateExtraCell}
                          onCycleFlag={onCycleFlag}
                          onDeleteRow={onDeleteRow}
                        />
                      ))}
                  </React.Fragment>
                );
              })
            ) : (
              filteredRows.map((row, idx) => (
                <TestReportTableRow
                  key={row.id}
                  row={row}
                  idx={idx}
                  isSelected={selectedSet.has(row.id)}
                  extraColumns={extraColumns}
                  onToggleRowSelect={onToggleRowSelect}
                  onUpdateCell={onUpdateCell}
                  onUpdateExtraCell={onUpdateExtraCell}
                  onCycleFlag={onCycleFlag}
                  onDeleteRow={onDeleteRow}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
      )}

      <datalist id="tr-buyer-opts">
        {DEFAULT_BUYERS.map((b) => (
          <option key={b} value={b} />
        ))}
      </datalist>
      <datalist id="tr-season-opts">
        {DEFAULT_SEASONS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <datalist id="tr-sampling-opts">
        {DEFAULT_SAMPLINGS.map((sm) => (
          <option key={sm} value={sm} />
        ))}
      </datalist>
    </div>
  );
};
