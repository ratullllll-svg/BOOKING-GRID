import React, { memo, useMemo } from 'react';
import {
  BellRing,
  Calendar,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  FileSearch,
  FileText,
  LayoutGrid,
  Receipt,
  RotateCcw,
  SlidersHorizontal,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { DEFAULT_BUYERS, DEFAULT_SAMPLINGS, DEFAULT_SEASONS } from '../data/demoData';
import type {
  EntityProfile,
  EntityType,
  FabricBulkSettings,
  FabricRow,
  FabricViewMode,
  ReceivingQuality,
  RightPanelTab,
} from '../types';
import {
  fmtNum,
  getEntityAlerts,
  getMillInhouseStats,
  getQualityClass,
  groupRowsByBuyerSeasonSampling,
} from '../utils/merchLogic';
import { BuyerSeasonSamplingBar } from './BuyerSeasonSamplingBar';
import { FabricCardsView } from './FabricCardsView';
import { FloatingBulkBar } from './FloatingBulkBar';

interface FabricGridViewProps {
  allRows: FabricRow[];
  filteredRows: FabricRow[];
  millProfiles: Record<string, EntityProfile>;
  supplierProfiles: Record<string, EntityProfile>;
  viewMode: FabricViewMode;
  onChangeViewMode: (mode: FabricViewMode) => void;
  collapsedGroups: Record<string, boolean>;
  onToggleGroup: (key: string) => void;
  onToggleAllGroups: (collapse: boolean) => void;
  showColFilters: boolean;
  colFilters: Record<string, string>;
  onColFilterChange: (key: string, val: string) => void;
  bulk: FabricBulkSettings;
  onUpdateBulk: <K extends keyof FabricBulkSettings>(key: K, val: FabricBulkSettings[K]) => void;
  selectedIds: string[];
  onToggleRowSelect: (rowId: string, checked: boolean) => void;
  onToggleMillSelect: (millName: string, checked: boolean) => void;
  onToggleGroupSelect: (rowIds: string[], checked: boolean) => void;
  onToggleSelectAll: (checked: boolean) => void;
  onSelectAllVisibleOnly: () => void;
  onClearSelection: () => void;
  onApplyBulkSelected: () => void;
  onClearInhouseSelected: () => void;
  onDeleteSelected: () => void;
  onDeleteAllVisible: () => void;
  onToggleQuickInhouse: (rowId: string, checked: boolean) => void;
  onUpdateCell: <K extends keyof FabricRow>(rowId: string, field: K, value: FabricRow[K]) => void;
  onCycleFlag: (rowId: string) => void;
  onAddRowForMill: (millName: string) => void;
  onAddRowForSection: (buyer: string, season: string, sampling: string) => void;
  onDeleteRow: (rowId: string) => void;
  onOpenRightPanel: (
    millName: string,
    tab: RightPanelTab,
    season?: string,
    buyer?: string
  ) => void;
  onUpdateEntityProfileFields: (
    targets: Array<{ entityType: EntityType; name: string; season?: string; buyer?: string }>,
    patch: Partial<EntityProfile>,
    toastLabel?: string
  ) => void;
  selectedBuyer: string;
  selectedSeason: string;
  selectedSampling: string;
  onSelectBuyer: (buyer: string) => void;
  onSelectSeason: (season: string) => void;
  onSelectSampling: (sampling: string) => void;
  onClearSectionFilters: () => void;
}

const QUALITY_OPTIONS: ReceivingQuality[] = [
  'Pass / OK',
  'Pending QC',
  'Minor Issue',
  'Hold',
  'Reject',
];

const autoCellWidth = (
  val: string | number | undefined | null,
  minChars: number = 10,
  maxChars: number = 48
): React.CSSProperties => {
  const str = String(val ?? '').trim();
  const ch = Math.min(Math.max(str.length + 4, minChars), maxChars);
  return { minWidth: `${ch}ch` };
};

interface FabricGridRowProps {
  row: FabricRow;
  isSelected: boolean;
  viewMode: FabricViewMode;
  onToggleRowSelect: (rowId: string, checked: boolean) => void;
  onToggleQuickInhouse: (rowId: string, checked: boolean) => void;
  onUpdateCell: <K extends keyof FabricRow>(rowId: string, field: K, value: FabricRow[K]) => void;
  onCycleFlag: (rowId: string) => void;
  onDeleteRow: (rowId: string) => void;
  onOpenRightPanel: (
    millName: string,
    tab: RightPanelTab,
    season?: string,
    buyer?: string
  ) => void;
}

const FabricGridRow = memo<FabricGridRowProps>(
  ({
    row: r,
    isSelected,
    viewMode,
    onToggleRowSelect,
    onToggleQuickInhouse,
    onUpdateCell,
    onCycleFlag,
    onDeleteRow,
    onOpenRightPanel,
  }) => {
    const isInhouse = Boolean(r.inhouseDate);
    const rowCls =
      (r.rowColor === 'red'
        ? 'row-red'
        : isInhouse || r.rowColor === 'green'
          ? 'row-green'
          : 'row-default') + (isSelected ? ' row-selected' : '');

    const dotCls =
      r.rowColor === 'red'
        ? 'bg-rose-600 border-rose-800'
        : isInhouse || r.rowColor === 'green'
          ? 'bg-emerald-600 border-emerald-800'
          : 'bg-white border-slate-400';

    const rowTag = r.materialCode || r.pc5 || r.id;

    let varianceNode: React.ReactNode = null;
    if (r.receivingQty !== '' && r.receivingQty !== null && r.receivingQty !== undefined) {
      const diff = (Number(r.receivingQty) || 0) - (Number(r.bookingQty) || 0);
      if (diff < 0) {
        varianceNode = (
          <span
            className="text-[10px] font-mono font-bold text-rose-700 bg-rose-100 px-1 rounded ml-0.5 tabular-nums shrink-0"
            title={`Short by ${Math.abs(diff)}`}
          >
            {diff}
          </span>
        );
      } else if (diff > 0) {
        varianceNode = (
          <span
            className="text-[10px] font-mono font-bold text-blue-700 bg-blue-100 px-1 rounded ml-0.5 tabular-nums shrink-0"
            title={`Excess by +${diff}`}
          >
            +{diff}
          </span>
        );
      }
    }

    const qVal = r.receivingQuality || 'Pending QC';

    return (
      <tr key={r.id} className={rowCls} data-testid={`fabric-row-${r.id}`}>
        <td className="grid-cell text-center px-2">
          <input
            type="checkbox"
            aria-label={`Select fabric row ${rowTag}`}
            checked={isSelected}
            onChange={(e) => onToggleRowSelect(r.id, e.target.checked)}
            className="rounded text-blue-600 cursor-pointer"
          />
        </td>
        <td className="grid-cell text-center">
          <button
            type="button"
            aria-label={`Toggle row flag for ${rowTag}`}
            onClick={() => onCycleFlag(r.id)}
            title="Cycle Row Flag"
            className={`w-3 h-3 rounded-full border ${dotCls} cursor-pointer inline-block`}
          />
        </td>
        <td className="grid-cell">
          <input
            type="text"
            list="fabric-buyer-opts"
            aria-label={`Buyer for ${rowTag}`}
            title={r.buyer}
            style={autoCellWidth(r.buyer, 11)}
            className="cell-input font-semibold"
            value={r.buyer}
            onChange={(e) => onUpdateCell(r.id, 'buyer', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="text"
            list="fabric-season-opts"
            aria-label={`Season for ${rowTag}`}
            title={r.season}
            style={autoCellWidth(r.season, 10)}
            className="cell-input font-medium"
            value={r.season}
            onChange={(e) => onUpdateCell(r.id, 'season', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="text"
            list="fabric-sampling-opts"
            aria-label={`Sampling stage for ${rowTag}`}
            title={r.sampling}
            style={autoCellWidth(r.sampling, 11)}
            className="cell-input font-medium text-[#005bb5]"
            value={r.sampling}
            onChange={(e) => onUpdateCell(r.id, 'sampling', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="text"
            aria-label={`PC5 for ${rowTag}`}
            title={r.pc5}
            style={autoCellWidth(r.pc5, 12)}
            className="cell-input font-mono text-[11px]"
            value={r.pc5}
            onChange={(e) => onUpdateCell(r.id, 'pc5', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="text"
            aria-label={`Colorway code for ${rowTag}`}
            title={r.colorwayCode}
            style={autoCellWidth(r.colorwayCode, 14)}
            className="cell-input font-mono text-[11px]"
            value={r.colorwayCode}
            onChange={(e) => onUpdateCell(r.id, 'colorwayCode', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="text"
            aria-label={`Gender for ${rowTag}`}
            title={r.gender}
            style={autoCellWidth(r.gender, 10)}
            className="cell-input"
            value={r.gender}
            onChange={(e) => onUpdateCell(r.id, 'gender', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="text"
            aria-label={`Content description for ${rowTag}`}
            title={r.contentDesc}
            style={autoCellWidth(r.contentDesc, 26, 52)}
            className="cell-input"
            value={r.contentDesc}
            onChange={(e) => onUpdateCell(r.id, 'contentDesc', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="text"
            aria-label={`Material code for ${rowTag}`}
            title={r.materialCode}
            style={autoCellWidth(r.materialCode, 14)}
            className="cell-input font-mono font-semibold text-[11px]"
            value={r.materialCode}
            onChange={(e) => onUpdateCell(r.id, 'materialCode', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="text"
            aria-label={`Colorway look for ${rowTag}`}
            title={r.lookColor}
            style={autoCellWidth(r.lookColor, 16)}
            className="cell-input"
            value={r.lookColor}
            onChange={(e) => onUpdateCell(r.id, 'lookColor', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <div className="flex items-center h-full">
            <input
              type="text"
              aria-label={`Mill for ${rowTag}`}
              title={r.mill}
              style={autoCellWidth(r.mill, 12)}
              className="cell-input font-semibold"
              value={r.mill}
              onChange={(e) => onUpdateCell(r.id, 'mill', e.target.value)}
            />
            {viewMode === 'flat' && (
              <button
                type="button"
                onClick={() => onOpenRightPanel(r.mill, 'inDate', r.season, r.buyer)}
                title={`Open ${r.mill} details`}
                className="px-1.5 text-[10px] font-semibold text-indigo-700 hover:underline cursor-pointer shrink-0"
              >
                PI
              </button>
            )}
          </div>
        </td>
        <td className="grid-cell">
          <input
            type="text"
            aria-label={`Units for ${rowTag}`}
            title={r.unitsToBook}
            style={autoCellWidth(r.unitsToBook, 7)}
            className="cell-input text-center font-mono text-[11px]"
            value={r.unitsToBook}
            onChange={(e) => onUpdateCell(r.id, 'unitsToBook', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="number"
            step="any"
            aria-label={`Booking quantity for ${rowTag}`}
            title={String(r.bookingQty ?? '')}
            style={autoCellWidth(r.bookingQty, 11)}
            className="cell-input text-right font-mono font-semibold tabular-nums"
            value={r.bookingQty}
            onChange={(e) => onUpdateCell(r.id, 'bookingQty', parseFloat(e.target.value) || 0)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="text"
            aria-label={`Update remark for ${rowTag}`}
            title={r.update}
            style={autoCellWidth(r.update, 16, 40)}
            className="cell-input"
            value={r.update}
            onChange={(e) => onUpdateCell(r.id, 'update', e.target.value)}
          />
        </td>
        <td className="grid-cell border-r border-slate-300">
          <input
            type="date"
            aria-label={`Ready date for ${rowTag}`}
            title={r.readyDate}
            className="cell-input min-w-[124px]"
            value={r.readyDate}
            onChange={(e) => onUpdateCell(r.id, 'readyDate', e.target.value)}
          />
        </td>

        {/* Quick 1-Click Inhouse Button */}
        <td className="grid-cell text-center px-1">
          <button
            type="button"
            aria-pressed={isInhouse}
            aria-label={isInhouse ? `Clear inhouse for ${rowTag}` : `Fill inhouse for ${rowTag}`}
            onClick={() => onToggleQuickInhouse(r.id, !isInhouse)}
            className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-all duration-150 ${
              isInhouse
                ? 'mac-btn-emerald'
                : 'bg-slate-900/6 hover:bg-emerald-100 text-slate-700 hover:text-emerald-800 border border-slate-900/8'
            }`}
          >
            {isInhouse ? 'IN' : 'Fill'}
          </button>
        </td>

        {/* Inhouse Date */}
        <td className="grid-cell">
          <input
            type="date"
            aria-label={`Inhouse date for ${rowTag}`}
            title={r.inhouseDate}
            className="cell-input font-semibold min-w-[124px]"
            value={r.inhouseDate}
            onChange={(e) => onUpdateCell(r.id, 'inhouseDate', e.target.value)}
          />
        </td>

        {/* Received By */}
        <td className="grid-cell">
          <input
            type="text"
            aria-label={`Received by for ${rowTag}`}
            title={r.receivedBy}
            style={autoCellWidth(r.receivedBy, 12)}
            className="cell-input font-medium"
            value={r.receivedBy}
            placeholder="Person..."
            onChange={(e) => onUpdateCell(r.id, 'receivedBy', e.target.value)}
          />
        </td>

        {/* Receiving Qty + Variance */}
        <td className="grid-cell px-1">
          <div className="flex items-center justify-end h-full">
            <input
              type="number"
              step="any"
              aria-label={`Receiving quantity for ${rowTag}`}
              title={String(r.receivingQty ?? '')}
              style={autoCellWidth(r.receivingQty, 10)}
              className="cell-input text-right font-mono font-semibold tabular-nums px-1"
              value={r.receivingQty}
              placeholder="0"
              onChange={(e) =>
                onUpdateCell(
                  r.id,
                  'receivingQty',
                  e.target.value === '' ? '' : parseFloat(e.target.value) || 0
                )
              }
            />
            {varianceNode}
          </div>
        </td>

        {/* Receiving Quality */}
        <td className="grid-cell px-1">
          <select
            aria-label={`Receiving quality for ${rowTag}`}
            value={qVal}
            onChange={(e) =>
              onUpdateCell(r.id, 'receivingQuality', e.target.value as ReceivingQuality)
            }
            className={`w-full min-w-[110px] h-[24px] rounded-full border text-[10px] font-bold px-2 cursor-pointer focus:outline-none transition-colors ${getQualityClass(
              qVal
            )}`}
          >
            {QUALITY_OPTIONS.map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>
        </td>

        <td className="grid-cell text-center">
          <button
            type="button"
            aria-label={`Delete fabric row ${rowTag}`}
            onClick={() => onDeleteRow(r.id)}
            title="Delete Row"
            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }
);

export const FabricGridView: React.FC<FabricGridViewProps> = ({
  allRows,
  filteredRows,
  millProfiles,
  supplierProfiles,
  viewMode,
  onChangeViewMode,
  collapsedGroups,
  onToggleGroup,
  onToggleAllGroups,
  showColFilters,
  colFilters,
  onColFilterChange,
  bulk,
  onUpdateBulk,
  selectedIds,
  onToggleRowSelect,
  onToggleMillSelect,
  onToggleGroupSelect,
  onToggleSelectAll,
  onSelectAllVisibleOnly,
  onClearSelection,
  onApplyBulkSelected,
  onClearInhouseSelected,
  onDeleteSelected,
  onDeleteAllVisible,
  onToggleQuickInhouse,
  onUpdateCell,
  onCycleFlag,
  onAddRowForMill,
  onAddRowForSection,
  onDeleteRow,
  onOpenRightPanel,
  onUpdateEntityProfileFields,
  selectedBuyer,
  selectedSeason,
  selectedSampling,
  onSelectBuyer,
  onSelectSeason,
  onSelectSampling,
  onClearSectionFilters,
}) => {
  const [confirmDeleteAll, setConfirmDeleteAll] = React.useState(false);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [bulkOpen, setBulkOpen] = React.useState(false);
  const [displayMode, setDisplayMode] = React.useState<'cards' | 'table'>('cards');
  const [bulkEditDrawerOpen, setBulkEditDrawerOpen] = React.useState(false);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const hasSelection = selectedIds.length > 0;
  const showBulkBar = displayMode === 'table' && (bulkOpen || hasSelection);
  const activeSectionFilterCount =
    (selectedBuyer !== 'ALL' ? 1 : 0) +
    (selectedSeason !== 'ALL' ? 1 : 0) +
    (selectedSampling !== 'ALL' ? 1 : 0);
  const allVisibleSelected =
    filteredRows.length > 0 && filteredRows.every((r) => selectedSet.has(r.id));

  React.useEffect(() => {
    if (filteredRows.length === 0) setConfirmDeleteAll(false);
  }, [filteredRows.length]);

  const totals = useMemo(() => {
    let inhouse = 0;
    let book = 0;
    let rec = 0;
    for (const r of filteredRows) {
      if (r.inhouseDate) inhouse++;
      book += Number(r.bookingQty) || 0;
      rec += Number(r.receivingQty) || 0;
    }
    return { inhouse, book, rec };
  }, [filteredRows]);

  const groupedByMill = useMemo(() => {
    const map: Record<string, FabricRow[]> = {};
    for (const r of filteredRows) {
      const m = (r.mill || 'Unassigned Mill').trim();
      if (!map[m]) map[m] = [];
      map[m].push(r);
    }
    return Object.keys(map)
      .sort()
      .map((millName) => ({ millName, rows: map[millName] }));
  }, [filteredRows]);

  const groupedBySection = useMemo(
    () => groupRowsByBuyerSeasonSampling(filteredRows),
    [filteredRows]
  );

  const millMetaMap = useMemo(() => {
    const out: Record<
      string,
      { stats: ReturnType<typeof getMillInhouseStats>; alerts: ReturnType<typeof getEntityAlerts> }
    > = {};
    for (const { millName } of groupedByMill) {
      out[millName] = {
        stats: getMillInhouseStats(allRows, millName),
        alerts: getEntityAlerts('mill', millName, supplierProfiles, millProfiles, allRows),
      };
    }
    return out;
  }, [groupedByMill, allRows, supplierProfiles, millProfiles]);

  const renderColFilter = (key: string) => (
    <input
      type="text"
      aria-label={`Filter ${key}`}
      value={colFilters[key] || ''}
      onChange={(e) => onColFilterChange(key, e.target.value)}
      placeholder="Filter..."
      className="w-full px-1.5 py-0.5 text-[11px] bg-white border border-slate-300 rounded font-normal focus:outline-none focus:border-blue-500"
    />
  );

  return (
    <>
      {/* Single Compact 40px Toolbar — Cards | Table + Filters + Stats */}
      <div className="bg-white border-b border-slate-200/80 px-2.5 h-[40px] flex items-center justify-between gap-2 shrink-0 overflow-x-auto thin-scroll flex-nowrap">
        <div className="flex items-center gap-2 shrink-0">
          <div
            aria-label="Fabric display layout"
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

          {displayMode === 'table' && (
          <div className="liquid-glass-track flex items-center p-0.5 rounded-lg text-[11px] font-semibold shrink-0">
            {(
              [
                { id: 'mill', label: 'By Mill' },
                { id: 'buyer_season_sampling', label: 'Buyer · Season · Sampling' },
                { id: 'flat', label: 'Flat' },
              ] as const
            ).map((opt) => {
              const active = viewMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeViewMode(opt.id)}
                  className={`px-2.5 py-0.5 rounded-md cursor-pointer whitespace-nowrap transition-colors ${
                    active ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          )}

          {displayMode === 'table' && viewMode !== 'flat' && (
            <div className="flex items-center gap-1.5 text-[11px] shrink-0">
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

          <span className="h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />

          <button
            type="button"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((v) => !v)}
            className={`h-[26px] px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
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
            aria-expanded={showBulkBar || bulkEditDrawerOpen}
            onClick={() => {
              if (displayMode === 'table') {
                setBulkOpen((v) => !v);
              } else if (allVisibleSelected) {
                onClearSelection();
              } else {
                onSelectAllVisibleOnly();
              }
            }}
            className={`h-[26px] px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              showBulkBar || hasSelection
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700'
            }`}
          >
            <CheckSquare className="w-3 h-3" />
            <span>
              {displayMode === 'table'
                ? hasSelection
                  ? `Auto-Fill (${selectedIds.length})`
                  : 'Auto-Fill & Select'
                : allVisibleSelected
                  ? 'Deselect All'
                  : hasSelection
                    ? `${selectedIds.length} Selected`
                    : `Select All (${filteredRows.length})`}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono text-slate-600 tabular-nums shrink-0 whitespace-nowrap">
          <span>
            <strong className="text-slate-900">{filteredRows.length}</strong>/{allRows.length} rows
          </span>
          <span aria-hidden="true">·</span>
          <span>
            IN <strong className="text-emerald-700">{totals.inhouse}/{filteredRows.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Book <strong className="text-slate-900">{fmtNum(totals.book)}</strong>
          </span>
          <span className="hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline">
            Rec <strong className="text-emerald-700">{fmtNum(totals.rec)}</strong> yds
          </span>
        </div>
      </div>

      {/* Collapsible Buyer / Season / Sampling Filter Drawer */}
      <BuyerSeasonSamplingBar
        rows={allRows}
        selectedBuyer={selectedBuyer}
        selectedSeason={selectedSeason}
        selectedSampling={selectedSampling}
        onSelectBuyer={onSelectBuyer}
        onSelectSeason={onSelectSeason}
        onSelectSampling={onSelectSampling}
        onClearSection={onClearSectionFilters}
        expanded={filtersOpen}
        drawerOnly
      />

      {/* Contextual Bulk Auto-Fill Inhouse Bar (shown when rows are selected or toggled open) */}
      {showBulkBar && (
      <div
        className={`border-b px-2.5 py-1.5 shrink-0 transition-colors duration-150 overflow-x-auto thin-scroll ${
          hasSelection ? 'bg-emerald-50/90 border-emerald-200' : 'bg-slate-50/90 border-slate-200/80'
        }`}
      >
        <div className="flex items-center gap-2 text-xs flex-nowrap">
          <div className="flex items-center gap-1.5 pr-2.5 border-r border-slate-900/10">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono text-[11px] font-bold tabular-nums transition-colors ${
                hasSelection
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-900/7 text-slate-700'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>{selectedIds.length} selected</span>
            </span>
            <button
              type="button"
              disabled={filteredRows.length === 0}
              onClick={() => {
                setConfirmDeleteAll(false);
                if (allVisibleSelected) onClearSelection();
                else onSelectAllVisibleOnly();
              }}
              aria-label={
                allVisibleSelected
                  ? 'Deselect all visible fabric rows'
                  : `Select all ${filteredRows.length} visible fabric rows`
              }
              className="mac-btn-glass h-[27px] px-2.5 rounded-full disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-semibold text-slate-800 hover:text-[#005bb5] cursor-pointer whitespace-nowrap"
            >
              {allVisibleSelected ? 'Deselect All' : `Select All (${filteredRows.length})`}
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

          <div className="flex items-center gap-1.5">
            <label htmlFor="bulkInhouseDate" className="text-[11px] font-semibold text-slate-600">
              Inhouse Date
            </label>
            <input
              id="bulkInhouseDate"
              type="date"
              value={bulk.date}
              onChange={(e) => onUpdateBulk('date', e.target.value)}
              className="mac-input h-[29px] px-2.5 rounded-xl font-mono text-[11px]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="bulkReceivedBy" className="text-[11px] font-semibold text-slate-600">
              Received By
            </label>
            <input
              id="bulkReceivedBy"
              type="text"
              value={bulk.personName}
              onChange={(e) => onUpdateBulk('personName', e.target.value)}
              placeholder="Person name..."
              className="mac-input h-[29px] w-[106px] px-2.5 rounded-xl text-xs font-medium"
            />
          </div>

          <div className="mac-input flex items-center gap-1.5 rounded-full px-3 h-[29px]">
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={bulk.autoQty}
                onChange={(e) => onUpdateBulk('autoQty', e.target.checked)}
                className="rounded text-emerald-600 cursor-pointer"
              />
              <span>Auto Qty = Book Qty</span>
            </label>
            {!bulk.autoQty && (
              <input
                type="number"
                step="any"
                aria-label="Custom receiving quantity"
                value={bulk.customQty}
                onChange={(e) => onUpdateBulk('customQty', e.target.value)}
                placeholder="Qty"
                className="w-[68px] h-[21px] px-2 border border-slate-300 rounded-full font-mono text-[11px] bg-white focus:outline-none focus:border-[#0071e3]"
              />
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="bulkQualitySelect" className="text-[11px] font-semibold text-slate-600">
              Quality
            </label>
            <select
              id="bulkQualitySelect"
              value={bulk.quality}
              onChange={(e) => onUpdateBulk('quality', e.target.value as ReceivingQuality)}
              className="mac-input h-[29px] px-2.5 rounded-xl text-[11px] font-semibold cursor-pointer"
            >
              {QUALITY_OPTIONS.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
          </div>

          <label
            className={`flex items-center gap-1.5 px-3 h-[29px] rounded-full border text-[11px] font-semibold cursor-pointer transition-all duration-150 ${
              bulk.autoFillOnCheck
                ? 'bg-sky-500/12 border-sky-400/50 text-[#005bb5]'
                : 'bg-white/75 border-slate-900/10 text-slate-600 hover:bg-white'
            }`}
            title="When ON, checking any fabric row immediately fills Inhouse Date, Person Name, Receiving Qty & Quality"
          >
            <input
              type="checkbox"
              checked={bulk.autoFillOnCheck}
              onChange={(e) => onUpdateBulk('autoFillOnCheck', e.target.checked)}
              className="rounded text-[#0071e3] cursor-pointer"
            />
            <span>Auto-fill on Check</span>
          </label>

          <div className="flex flex-wrap items-center gap-1.5 ml-auto">
            <button
              type="button"
              disabled={!hasSelection}
              onClick={onApplyBulkSelected}
              className="mac-btn-emerald h-[29px] px-3 rounded-full disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Auto-Fill Selected</span>
            </button>
            <button
              type="button"
              disabled={!hasSelection}
              onClick={onClearInhouseSelected}
              className="mac-btn-glass h-[29px] px-3 rounded-full disabled:opacity-45 disabled:cursor-not-allowed hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 text-slate-700 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear Inhouse</span>
            </button>
            <button
              type="button"
              disabled={!hasSelection}
              onClick={() => {
                setConfirmDeleteAll(false);
                onDeleteSelected();
              }}
              aria-label={`Delete ${selectedIds.length} selected fabric rows`}
              className="h-[29px] px-3 rounded-full border border-rose-300 bg-rose-50 hover:bg-rose-600 hover:text-white hover:border-rose-600 text-rose-700 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-rose-50 disabled:hover:text-rose-700 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Selected ({selectedIds.length})</span>
            </button>
            {confirmDeleteAll ? (
              <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-300 rounded-full pl-2.5 pr-1 py-0.5">
                <span className="text-[11px] font-bold text-rose-800 whitespace-nowrap">
                  Delete all {filteredRows.length}?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteAll(false);
                    onDeleteAllVisible();
                  }}
                  className="h-[24px] px-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  aria-label="Cancel delete all fabric rows"
                  onClick={() => setConfirmDeleteAll(false)}
                  className="h-[24px] w-[24px] rounded-full hover:bg-rose-200/70 text-rose-700 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={filteredRows.length === 0}
                onClick={() => {
                  onSelectAllVisibleOnly();
                  setConfirmDeleteAll(true);
                }}
                aria-label={`Select all and delete all ${filteredRows.length} visible fabric rows`}
                className="h-[29px] px-3 rounded-full bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Select All &amp; Delete</span>
              </button>
            )}
          </div>
        </div>
      </div>
      )}

      {/* Main View: Reference Card Tracker OR Full Editable Spreadsheet Table */}
      {displayMode === 'cards' ? (
        <>
          <FabricCardsView
            rows={filteredRows}
            allRows={allRows}
            millProfiles={millProfiles}
            supplierProfiles={supplierProfiles}
            selectedSet={selectedSet}
            onToggleRowSelect={onToggleRowSelect}
            onToggleQuickInhouse={onToggleQuickInhouse}
            onUpdateCell={onUpdateCell}
            onCycleFlag={onCycleFlag}
            onDeleteRow={onDeleteRow}
            onOpenRightPanel={onOpenRightPanel}
            onUpdateEntityProfileFields={onUpdateEntityProfileFields}
          />
          <FloatingBulkBar
            selectedCount={selectedIds.length}
            options={QUALITY_OPTIONS.map((q) => ({ value: q, label: q }))}
            selectedOption={bulk.quality}
            onChangeOption={(val) => onUpdateBulk('quality', val as ReceivingQuality)}
            markDoneLabel="Mark Done"
            onMarkDone={onApplyBulkSelected}
            bulkEditOpen={bulkEditDrawerOpen}
            onToggleBulkEdit={() => setBulkEditDrawerOpen((v) => !v)}
            onDeleteSelected={onDeleteSelected}
            onClearSelection={() => {
              setBulkEditDrawerOpen(false);
              onClearSelection();
            }}
            expandedControls={
              <>
                <input
                  type="date"
                  aria-label="Bulk inhouse date"
                  value={bulk.date}
                  onChange={(e) => onUpdateBulk('date', e.target.value)}
                  className="h-[30px] px-2.5 rounded-full bg-slate-50 border border-slate-200 font-mono text-[11px]"
                />
                <input
                  type="text"
                  aria-label="Bulk received by"
                  value={bulk.personName}
                  onChange={(e) => onUpdateBulk('personName', e.target.value)}
                  placeholder="Received by..."
                  className="h-[30px] w-[120px] px-2.5 rounded-full bg-slate-50 border border-slate-200 text-[11px]"
                />
                <label className="inline-flex items-center gap-1.5 px-2.5 h-[30px] rounded-full bg-slate-50 border border-slate-200 text-[11px] font-medium whitespace-nowrap cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bulk.autoQty}
                    onChange={(e) => onUpdateBulk('autoQty', e.target.checked)}
                    className="rounded accent-emerald-600"
                  />
                  <span>Auto Qty</span>
                </label>
                <button
                  type="button"
                  onClick={onClearInhouseSelected}
                  className="h-[30px] px-3 rounded-full bg-white hover:bg-rose-50 border border-slate-200 text-[11px] font-semibold text-slate-700 hover:text-rose-700 whitespace-nowrap cursor-pointer"
                >
                  Clear Inhouse
                </button>
              </>
            }
          />
        </>
      ) : (
      <div className="flex-1 overflow-auto thin-scroll relative">
        <table className="border-collapse w-max min-w-full text-xs">
          <thead className="sticky-thead">
            <tr className="bg-slate-100 text-[11px] font-semibold text-slate-700 border-b border-slate-300/80">
              <th className="border-r border-slate-300 px-2 py-2 text-center w-[34px]">
                <input
                  type="checkbox"
                  aria-label="Select all visible fabric rows"
                  checked={allVisibleSelected}
                  onChange={(e) => onToggleSelectAll(e.target.checked)}
                  title="Select All Visible Fabric Rows"
                  className="rounded text-blue-600 cursor-pointer"
                />
              </th>
              <th className="border-r border-slate-200 px-1.5 py-2 text-center min-w-[38px]">
                Flag
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[100px]">Buyer</th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[96px]">Season</th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[102px]">
                Sampling
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[112px]">PC5</th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[132px]">
                Colorway
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[96px]">Gender</th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[270px]">
                Content Description
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[132px]">
                Material Code
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[148px]">
                Colorway Look
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[118px]">Mill</th>
              <th className="border-r border-slate-200 px-2 py-2 text-center min-w-[68px]">
                Units
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-right min-w-[104px]">
                Booking Qty
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[160px]">
                Update
              </th>
              <th className="border-r border-slate-300 px-2 py-2 text-left min-w-[126px]">
                Ready Date
              </th>
              <th
                className="bg-emerald-50 text-emerald-900 border-r border-emerald-200 px-2 py-2 text-center min-w-[74px]"
                title="1-click auto-fill Inhouse Date, Person, Qty & Quality"
              >
                Inhouse
              </th>
              <th className="bg-emerald-50 text-emerald-900 border-r border-emerald-200 px-2 py-2 text-left min-w-[126px]">
                Inhouse Date
              </th>
              <th className="bg-emerald-50 text-emerald-900 border-r border-emerald-200 px-2 py-2 text-left min-w-[116px]">
                Received By
              </th>
              <th className="bg-emerald-50 text-emerald-900 border-r border-emerald-200 px-2 py-2 text-right min-w-[118px]">
                Rec. Qty
              </th>
              <th className="bg-emerald-50 text-emerald-900 border-r border-emerald-200 px-2 py-2 text-left min-w-[120px]">
                Rec. Quality
              </th>
              <th className="px-1.5 py-2 text-center min-w-[38px]" aria-label="Actions" />
            </tr>
            {showColFilters && (
              <tr className="bg-slate-50 border-b border-slate-300">
                <th className="border-r border-slate-200 p-1" />
                <th className="border-r border-slate-200 p-1" />
                <th className="border-r border-slate-200 p-1">{renderColFilter('buyer')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('season')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('sampling')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('pc5')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('colorwayCode')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('gender')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('contentDesc')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('materialCode')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('lookColor')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('mill')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('unitsToBook')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('bookingQty')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('update')}</th>
                <th className="border-r border-slate-300 p-1">{renderColFilter('readyDate')}</th>
                <th className="bg-emerald-50/50 border-r border-emerald-200 p-1" />
                <th className="bg-emerald-50/50 border-r border-emerald-200 p-1">
                  {renderColFilter('inhouseDate')}
                </th>
                <th className="bg-emerald-50/50 border-r border-emerald-200 p-1">
                  {renderColFilter('receivedBy')}
                </th>
                <th className="bg-emerald-50/50 border-r border-emerald-200 p-1">
                  {renderColFilter('receivingQty')}
                </th>
                <th className="bg-emerald-50/50 border-r border-emerald-200 p-1">
                  {renderColFilter('receivingQuality')}
                </th>
                <th className="p-1" />
              </tr>
            )}
          </thead>
          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={22} className="py-16 text-center text-slate-500 bg-white">
                  No fabric rows match current filters.
                </td>
              </tr>
            ) : viewMode === 'flat' ? (
              filteredRows.map((r) => (
                <FabricGridRow
                  key={r.id}
                  row={r}
                  isSelected={selectedSet.has(r.id)}
                  viewMode={viewMode}
                  onToggleRowSelect={onToggleRowSelect}
                  onToggleQuickInhouse={onToggleQuickInhouse}
                  onUpdateCell={onUpdateCell}
                  onCycleFlag={onCycleFlag}
                  onDeleteRow={onDeleteRow}
                  onOpenRightPanel={onOpenRightPanel}
                />
              ))
            ) : viewMode === 'buyer_season_sampling' ? (
              groupedBySection.map((group) => {
                const collapsed = Boolean(collapsedGroups[group.key]);
                const rowIds = group.rows.map((r) => r.id);
                const allGroupSelected =
                  group.rows.length > 0 && group.rows.every((r) => selectedSet.has(r.id));
                const inhouseCount = group.rows.filter((r) => Boolean(r.inhouseDate)).length;
                const bookQty = group.rows.reduce((s, r) => s + (Number(r.bookingQty) || 0), 0);
                const recQty = group.rows.reduce((s, r) => s + (Number(r.receivingQty) || 0), 0);

                return (
                  <React.Fragment key={group.key}>
                    <tr className="bg-slate-200/90 border-b border-slate-300/75">
                      <td colSpan={22} className="p-0">
                        <div className="sticky left-0 inline-flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-1.5">
                          <input
                            type="checkbox"
                            aria-label={`Select all rows in ${group.buyer} ${group.season} ${group.sampling}`}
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
                            {group.rows.length} rows · {inhouseCount}/{group.rows.length} Inhouse · Rec:{' '}
                            {fmtNum(recQty)}/{fmtNum(bookQty)} yds
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onAddRowForSection(group.buyer, group.season, group.sampling)
                            }
                            aria-label={`Add fabric row to ${group.buyer} ${group.season} ${group.sampling}`}
                            className="mac-btn-dark px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                          >
                            + Fabric
                          </button>
                        </div>
                      </td>
                    </tr>
                    {!collapsed &&
                      group.rows.map((r) => (
                        <FabricGridRow
                          key={r.id}
                          row={r}
                          isSelected={selectedSet.has(r.id)}
                          viewMode={viewMode}
                          onToggleRowSelect={onToggleRowSelect}
                          onToggleQuickInhouse={onToggleQuickInhouse}
                          onUpdateCell={onUpdateCell}
                          onCycleFlag={onCycleFlag}
                          onDeleteRow={onDeleteRow}
                          onOpenRightPanel={onOpenRightPanel}
                        />
                      ))}
                  </React.Fragment>
                );
              })
            ) : (
              groupedByMill.map(({ millName, rows: mRows }) => {
                const gKey = `mill::${millName}`;
                const collapsed = Boolean(collapsedGroups[gKey]);
                const { stats, alerts } = millMetaMap[millName];
                const allMillSelected =
                  mRows.length > 0 && mRows.every((r) => selectedSet.has(r.id));

                return (
                  <React.Fragment key={millName}>
                    <tr className="bg-slate-200/90 border-b border-slate-300/75">
                      <td colSpan={22} className="p-0">
                        <div className="sticky left-0 inline-flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-1.5">
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              aria-label={`Select all fabric rows for mill ${millName}`}
                              checked={allMillSelected}
                              onChange={(e) => onToggleMillSelect(millName, e.target.checked)}
                              title={`Select All in ${millName}`}
                              className="rounded text-[#0071e3] cursor-pointer"
                            />
                            <button
                              type="button"
                              onClick={() => onToggleGroup(gKey)}
                              className="flex items-center gap-1.5 font-bold text-xs text-slate-900 cursor-pointer"
                            >
                              {collapsed ? (
                                <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-slate-600" />
                              )}
                              <span>{millName}</span>
                            </button>
                            <span className="text-[11px] font-mono text-slate-600 tabular-nums">
                              {mRows.length} rows
                            </span>
                            <span aria-hidden="true" className="text-slate-400">
                              ·
                            </span>
                            <span
                              className={`text-[11px] font-mono font-semibold tabular-nums ${
                                stats.allInhouse
                                  ? 'text-emerald-800'
                                  : stats.inhouseRows > 0
                                    ? 'text-emerald-700'
                                    : 'text-slate-600'
                              }`}
                            >
                              {stats.inhouseRows}/{stats.totalRows} Inhouse · Rec:{' '}
                              {fmtNum(stats.totalRecQty)}/{fmtNum(stats.totalBookQty)} yds
                              {alerts.profile.piNo && alerts.profile.piNo !== 'not shared'
                                ? ` · PI ${alerts.profile.piNo}`
                                : ''}
                              {alerts.profile.paymentStatus &&
                              alerts.profile.paymentStatus !== 'Pending'
                                ? ` · ${alerts.profile.paymentStatus}`
                                : ''}
                            </span>

                            {alerts.missingPickup && (
                              <button
                                type="button"
                                onClick={() => onOpenRightPanel(millName, 'inDate')}
                                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-100/90 border border-orange-300/80 text-orange-900 text-[10px] font-bold cursor-pointer hover:bg-orange-200 transition-colors"
                              >
                                <span className="w-2 h-2 rounded-full bg-orange-500 orange-dot-pulse" />
                                <span>Pickup Missing</span>
                              </button>
                            )}
                            {alerts.etaArrived && (
                              <button
                                type="button"
                                onClick={() => onOpenRightPanel(millName, 'inDate')}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-100/90 border border-sky-300/80 text-sky-900 text-[10px] font-bold cursor-pointer hover:bg-sky-200 transition-colors"
                              >
                                <BellRing className="w-3 h-3" />
                                <span>ETA Arrived</span>
                              </button>
                            )}
                          </div>

                          <span
                            className="h-4 w-px bg-slate-900/12 hidden sm:inline-block"
                            aria-hidden="true"
                          />

                          {/* Mill-Level Sub-Section Controls */}
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenRightPanel(millName, 'inDate')}
                              aria-label={`${millName} In Date`}
                              className="mac-btn-glass px-2.5 py-1 rounded-full text-indigo-800 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Calendar className="w-3 h-3" />
                              <span>In Date</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenRightPanel(millName, 'pi')}
                              aria-label={`${millName} PI`}
                              className="mac-btn-glass px-2.5 py-1 rounded-full text-emerald-800 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 font-mono tabular-nums"
                            >
                              <Receipt className="w-3 h-3" />
                              <span>
                                PI{alerts.profile.piValue ? ` ($${fmtNum(alerts.profile.piValue)})` : ''}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenRightPanel(millName, 'docs')}
                              aria-label={`${millName} Docs`}
                              className="mac-btn-glass px-2.5 py-1 rounded-full text-amber-800 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                            >
                              <FileText className="w-3 h-3" />
                              <span>Docs</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenRightPanel(millName, 'analyzer')}
                              aria-label={`${millName} PI Analyzer`}
                              className="mac-btn-glass px-2.5 py-1 rounded-full text-[#005bb5] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                            >
                              <FileSearch className="w-3 h-3" />
                              <span>PI Analyzer</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onAddRowForMill(millName)}
                              aria-label={`Add fabric row to ${millName}`}
                              className="mac-btn-dark px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                            >
                              + Fabric
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                    {!collapsed &&
                      mRows.map((r) => (
                        <FabricGridRow
                          key={r.id}
                          row={r}
                          isSelected={selectedSet.has(r.id)}
                          viewMode={viewMode}
                          onToggleRowSelect={onToggleRowSelect}
                          onToggleQuickInhouse={onToggleQuickInhouse}
                          onUpdateCell={onUpdateCell}
                          onCycleFlag={onCycleFlag}
                          onDeleteRow={onDeleteRow}
                          onOpenRightPanel={onOpenRightPanel}
                        />
                      ))}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      )}

      <datalist id="fabric-buyer-opts">
        {DEFAULT_BUYERS.map((b) => (
          <option key={b} value={b} />
        ))}
      </datalist>
      <datalist id="fabric-season-opts">
        {DEFAULT_SEASONS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <datalist id="fabric-sampling-opts">
        {DEFAULT_SAMPLINGS.map((sm) => (
          <option key={sm} value={sm} />
        ))}
      </datalist>
    </>
  );
};
