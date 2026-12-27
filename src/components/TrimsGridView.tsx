import React, { memo, useMemo } from 'react';
import {
  BellRing,
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  FileSearch,
  FileText,
  LayoutGrid,
  Receipt,
  SlidersHorizontal,
  Table2,
  Trash2,
} from 'lucide-react';
import { DEFAULT_BUYERS, DEFAULT_SAMPLINGS, DEFAULT_SEASONS } from '../data/demoData';
import type {
  EntityProfile,
  EntityType,
  FabricRow,
  RightPanelTab,
  TrimsRow,
  TrimsViewMode,
} from '../types';
import {
  fmtNum,
  fmtShortDate,
  getEntityAlerts,
  groupRowsByBuyerSeasonSampling,
} from '../utils/merchLogic';
import { BulkSelectionBar } from './BulkSelectionBar';
import { BuyerSeasonSamplingBar } from './BuyerSeasonSamplingBar';
import { FloatingBulkBar } from './FloatingBulkBar';
import { TrimsCardsView } from './TrimsCardsView';

interface TrimsGridViewProps {
  allRows: TrimsRow[];
  filteredRows: TrimsRow[];
  fabricRows: FabricRow[];
  supplierProfiles: Record<string, EntityProfile>;
  millProfiles: Record<string, EntityProfile>;
  viewMode: TrimsViewMode;
  onChangeViewMode: (mode: TrimsViewMode) => void;
  collapsedGroups: Record<string, boolean>;
  onToggleGroup: (key: string) => void;
  onToggleAllGroups: (collapse: boolean) => void;
  showColFilters: boolean;
  colFilters: Record<string, string>;
  onColFilterChange: (key: string, val: string) => void;
  onUpdateCell: <K extends keyof TrimsRow>(rowId: string, field: K, value: TrimsRow[K]) => void;
  onBulkUpdateRows: (ids: string[], patch: Partial<TrimsRow>) => void;
  onCycleFlag: (rowId: string) => void;
  onAddRowForSupplier: (supplierName: string) => void;
  onAddRowForSection: (buyer: string, season: string, sampling: string) => void;
  onDeleteRow: (rowId: string) => void;
  selectedIds: string[];
  onToggleRowSelect: (rowId: string, checked: boolean) => void;
  onToggleGroupSelect: (rowIds: string[], checked: boolean) => void;
  onSelectAllVisible: () => void;
  onClearSelection: () => void;
  onDeleteSelected: () => void;
  onDeleteAllVisible: () => void;
  onOpenRightPanel: (
    supplierName: string,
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

const autoCellWidth = (
  val: string | number | undefined | null,
  minChars: number = 10,
  maxChars: number = 48
): React.CSSProperties => {
  const str = String(val ?? '').trim();
  const ch = Math.min(Math.max(str.length + 4, minChars), maxChars);
  return { minWidth: `${ch}ch` };
};

interface TrimsGridRowProps {
  row: TrimsRow;
  isSelected: boolean;
  viewMode: TrimsViewMode;
  onToggleRowSelect: (rowId: string, checked: boolean) => void;
  onUpdateCell: <K extends keyof TrimsRow>(rowId: string, field: K, value: TrimsRow[K]) => void;
  onCycleFlag: (rowId: string) => void;
  onDeleteRow: (rowId: string) => void;
  onOpenRightPanel: (
    supplierName: string,
    tab: RightPanelTab,
    season?: string,
    buyer?: string
  ) => void;
}

const TrimsGridRow = memo<TrimsGridRowProps>(
  ({
    row: r,
    isSelected,
    viewMode,
    onToggleRowSelect,
    onUpdateCell,
    onCycleFlag,
    onDeleteRow,
    onOpenRightPanel,
  }) => {
    const rowCls =
      (r.rowColor === 'green' ? 'row-green' : r.rowColor === 'red' ? 'row-red' : 'row-default') +
      (isSelected ? ' row-selected' : '');
    const dotCls =
      r.rowColor === 'green'
        ? 'bg-emerald-600 border-emerald-800'
        : r.rowColor === 'red'
          ? 'bg-rose-600 border-rose-800'
          : 'bg-white border-slate-400';

    const rowTag = r.itemCode || r.itemName || r.id;

    return (
      <tr key={r.id} className={rowCls} data-testid={`trims-row-${r.id}`}>
        <td className="grid-cell text-center px-2">
          <input
            type="checkbox"
            aria-label={`Select trim row ${rowTag}`}
            checked={isSelected}
            onChange={(e) => onToggleRowSelect(r.id, e.target.checked)}
            className="rounded text-[#0071e3] cursor-pointer"
          />
        </td>
        <td className="grid-cell text-center">
          <button
            type="button"
            aria-label={`Toggle flag for trim ${rowTag}`}
            onClick={() => onCycleFlag(r.id)}
            title="Cycle Row Flag"
            className={`w-3 h-3 rounded-full border ${dotCls} cursor-pointer inline-block`}
          />
        </td>
        <td className="grid-cell">
          <input
            type="text"
            list="trims-buyer-opts"
            aria-label={`Buyer for trim ${rowTag}`}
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
            list="trims-season-opts"
            aria-label={`Season for trim ${rowTag}`}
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
            list="trims-sampling-opts"
            aria-label={`Sampling stage for trim ${rowTag}`}
            title={r.sampling}
            style={autoCellWidth(r.sampling, 11)}
            className="cell-input font-medium text-[#005bb5]"
            value={r.sampling}
            onChange={(e) => onUpdateCell(r.id, 'sampling', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <div className="flex items-center h-full">
            <input
              type="text"
              aria-label={`Supplier for ${rowTag}`}
              title={r.supplier}
              style={autoCellWidth(r.supplier, 14)}
              className="cell-input font-semibold"
              value={r.supplier}
              onChange={(e) => onUpdateCell(r.id, 'supplier', e.target.value)}
            />
            {viewMode === 'flat' && (
              <button
                type="button"
                onClick={() => onOpenRightPanel(r.supplier, 'inDate', r.season, r.buyer)}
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
            aria-label={`Item name for ${rowTag}`}
            title={r.itemName}
            style={autoCellWidth(r.itemName, 14)}
            className="cell-input"
            value={r.itemName}
            onChange={(e) => onUpdateCell(r.id, 'itemName', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="text"
            aria-label={`Item code for ${rowTag}`}
            title={r.itemCode}
            style={autoCellWidth(r.itemCode, 13)}
            className="cell-input font-mono text-[11px]"
            value={r.itemCode}
            onChange={(e) => onUpdateCell(r.id, 'itemCode', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="text"
            aria-label={`Material description for ${rowTag}`}
            title={r.materialDesc}
            style={autoCellWidth(r.materialDesc, 22, 48)}
            className="cell-input"
            value={r.materialDesc}
            onChange={(e) => onUpdateCell(r.id, 'materialDesc', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="text"
            aria-label={`Color for ${rowTag}`}
            title={r.color}
            style={autoCellWidth(r.color, 13)}
            className="cell-input"
            value={r.color}
            onChange={(e) => onUpdateCell(r.id, 'color', e.target.value)}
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
            aria-label={`Measurement for ${rowTag}`}
            title={r.measurement}
            style={autoCellWidth(r.measurement, 11)}
            className="cell-input"
            value={r.measurement}
            onChange={(e) => onUpdateCell(r.id, 'measurement', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="number"
            step="any"
            aria-label={`Garments quantity for ${rowTag}`}
            title={String(r.gmtsQty ?? '')}
            style={autoCellWidth(r.gmtsQty, 10)}
            className="cell-input text-right font-mono tabular-nums"
            value={r.gmtsQty}
            onChange={(e) => onUpdateCell(r.id, 'gmtsQty', parseFloat(e.target.value) || 0)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="number"
            step="any"
            aria-label={`Qty per garment for ${rowTag}`}
            title={String(r.qtyPerGmts ?? '')}
            style={autoCellWidth(r.qtyPerGmts, 9)}
            className="cell-input text-right font-mono tabular-nums"
            value={r.qtyPerGmts}
            onChange={(e) => onUpdateCell(r.id, 'qtyPerGmts', parseFloat(e.target.value) || 0)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="number"
            step="any"
            aria-label={`Calculated quantity for ${rowTag}`}
            title={String(r.qty ?? '')}
            style={autoCellWidth(r.qty, 10)}
            className="cell-input text-right font-mono font-semibold tabular-nums"
            value={r.qty}
            onChange={(e) => onUpdateCell(r.id, 'qty', parseFloat(e.target.value) || 0)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="number"
            step="any"
            aria-label={`Estimated booking qty for ${rowTag}`}
            title={String(r.estBookingQty ?? '')}
            style={autoCellWidth(r.estBookingQty, 10)}
            className="cell-input text-right font-mono tabular-nums"
            value={r.estBookingQty}
            onChange={(e) => onUpdateCell(r.id, 'estBookingQty', parseFloat(e.target.value) || 0)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="number"
            step="any"
            aria-label={`Actual booking qty for ${rowTag}`}
            title={String(r.actBookingQty ?? '')}
            style={autoCellWidth(r.actBookingQty, 10)}
            className="cell-input text-right font-mono font-semibold tabular-nums"
            value={r.actBookingQty}
            onChange={(e) => onUpdateCell(r.id, 'actBookingQty', parseFloat(e.target.value) || 0)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="text"
            aria-label={`Store comments for ${rowTag}`}
            title={r.storeComments}
            style={autoCellWidth(r.storeComments, 16, 40)}
            className="cell-input"
            value={r.storeComments}
            onChange={(e) => onUpdateCell(r.id, 'storeComments', e.target.value)}
          />
        </td>
        <td className="grid-cell">
          <input
            type="date"
            aria-label={`Booking date for ${rowTag}`}
            title={r.bookingDate}
            className="cell-input min-w-[124px]"
            value={r.bookingDate}
            onChange={(e) => onUpdateCell(r.id, 'bookingDate', e.target.value)}
          />
        </td>
        <td className="grid-cell text-center">
          <button
            type="button"
            aria-label={`Delete trim row ${rowTag}`}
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

export const TrimsGridView: React.FC<TrimsGridViewProps> = ({
  allRows,
  filteredRows,
  fabricRows,
  supplierProfiles,
  millProfiles,
  viewMode,
  onChangeViewMode,
  collapsedGroups,
  onToggleGroup,
  onToggleAllGroups,
  showColFilters,
  colFilters,
  onColFilterChange,
  onUpdateCell,
  onBulkUpdateRows,
  onCycleFlag,
  onAddRowForSupplier,
  onAddRowForSection,
  onDeleteRow,
  selectedIds,
  onToggleRowSelect,
  onToggleGroupSelect,
  onSelectAllVisible,
  onClearSelection,
  onDeleteSelected,
  onDeleteAllVisible,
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
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [bulkOpen, setBulkOpen] = React.useState(false);
  const [displayMode, setDisplayMode] = React.useState<'cards' | 'table'>('cards');
  const [bulkAction, setBulkAction] = React.useState('green');
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false);
  const [bulkBookingDate, setBulkBookingDate] = React.useState('');
  const [bulkSampling, setBulkSampling] = React.useState('');
  const [bulkBuyer, setBulkBuyer] = React.useState('');
  const [bulkSeason, setBulkSeason] = React.useState('');
  const [bulkComment, setBulkComment] = React.useState('');

  React.useEffect(() => {
    if (selectedIds.length === 0) {
      setBulkEditOpen(false);
      setBulkBookingDate('');
      setBulkSampling('');
      setBulkBuyer('');
      setBulkSeason('');
      setBulkComment('');
    }
  }, [selectedIds.length]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const hasSelection = selectedIds.length > 0;
  const showBulkBar = displayMode === 'table' && (bulkOpen || hasSelection);
  const activeSectionFilterCount =
    (selectedBuyer !== 'ALL' ? 1 : 0) +
    (selectedSeason !== 'ALL' ? 1 : 0) +
    (selectedSampling !== 'ALL' ? 1 : 0);
  const allVisibleSelected =
    filteredRows.length > 0 && filteredRows.every((r) => selectedSet.has(r.id));

  const totalActQty = useMemo(
    () => filteredRows.reduce((acc, r) => acc + (Number(r.actBookingQty) || 0), 0),
    [filteredRows]
  );

  const groupedBySection = useMemo(
    () => groupRowsByBuyerSeasonSampling(filteredRows),
    [filteredRows]
  );

  const groupedBySupplier = useMemo(() => {
    const map: Record<string, TrimsRow[]> = {};
    for (const r of filteredRows) {
      const s = (r.supplier || 'Unassigned Supplier').trim();
      if (!map[s]) map[s] = [];
      map[s].push(r);
    }
    return Object.keys(map)
      .sort()
      .map((supName) => {
        const sRows = map[supName];
        const totalAct = sRows.reduce((acc, x) => acc + (Number(x.actBookingQty) || 0), 0);
        const catEntries: [string, TrimsRow[]][] =
          viewMode === 'supplier_cat'
            ? Object.entries(
                sRows.reduce<Record<string, TrimsRow[]>>((acc, r) => {
                  const c = (r.itemName || 'General').trim();
                  if (!acc[c]) acc[c] = [];
                  acc[c].push(r);
                  return acc;
                }, {})
              ).sort(([a], [b]) => a.localeCompare(b))
            : [];
        return { supName, rows: sRows, totalAct, catEntries };
      });
  }, [filteredRows, viewMode]);

  const supAlertsMap = useMemo(() => {
    const out: Record<string, ReturnType<typeof getEntityAlerts>> = {};
    for (const { supName } of groupedBySupplier) {
      out[supName] = getEntityAlerts('supplier', supName, supplierProfiles, millProfiles, fabricRows);
    }
    return out;
  }, [groupedBySupplier, supplierProfiles, millProfiles, fabricRows]);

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
            aria-label="Trims display layout"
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
                { id: 'supplier_cat', label: 'Supplier → Cat' },
                { id: 'supplier', label: 'By Supplier' },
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
            aria-expanded={showBulkBar}
            onClick={() => {
              if (displayMode === 'table') {
                setBulkOpen((v) => !v);
              } else if (allVisibleSelected) {
                onClearSelection();
              } else {
                onSelectAllVisible();
              }
            }}
            className={`h-[26px] px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              showBulkBar || hasSelection
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700'
            }`}
          >
            <CheckSquare className="w-3 h-3" />
            <span>
              {displayMode === 'table'
                ? hasSelection
                  ? `Selected (${selectedIds.length})`
                  : 'Select'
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
            Act. Qty <strong className="text-slate-900">{fmtNum(totalActQty)}</strong>
          </span>
        </div>
      </div>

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

      {showBulkBar && (
        <BulkSelectionBar
          visibleCount={filteredRows.length}
          selectedCount={selectedIds.length}
          allVisibleSelected={allVisibleSelected}
          itemLabel="trim items"
          onSelectAll={onSelectAllVisible}
          onClearSelection={onClearSelection}
          onDeleteSelected={onDeleteSelected}
          onSelectAllAndDelete={onDeleteAllVisible}
        />
      )}

      {/* Main View: Reference Card Tracker OR Full Editable Spreadsheet Table */}
      {displayMode === 'cards' ? (
        <>
          <TrimsCardsView
            rows={filteredRows}
            fabricRows={fabricRows}
            supplierProfiles={supplierProfiles}
            millProfiles={millProfiles}
            selectedSet={selectedSet}
            onToggleRowSelect={onToggleRowSelect}
            onUpdateCell={onUpdateCell}
            onCycleFlag={onCycleFlag}
            onDeleteRow={onDeleteRow}
            onOpenRightPanel={onOpenRightPanel}
            onUpdateEntityProfileFields={onUpdateEntityProfileFields}
          />
          <FloatingBulkBar
            selectedCount={selectedIds.length}
            options={[
              { value: 'green', label: 'Flag: Green / Done' },
              { value: 'red', label: 'Flag: Red / Issue' },
              { value: 'default', label: 'Flag: Clear' },
            ]}
            selectedOption={bulkAction}
            onChangeOption={setBulkAction}
            markDoneLabel="Apply Flag"
            onMarkDone={() =>
              onBulkUpdateRows(selectedIds, { rowColor: bulkAction as TrimsRow['rowColor'] })
            }
            bulkEditOpen={bulkEditOpen}
            onToggleBulkEdit={() => setBulkEditOpen((v) => !v)}
            expandedControls={
              <div className="flex flex-wrap items-center gap-2 text-[11px] w-full">
                <label className="inline-flex items-center gap-1 font-semibold text-slate-600">
                  <span>Book Date:</span>
                  <input
                    type="date"
                    aria-label="Bulk Trims Booking Date"
                    value={bulkBookingDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBulkBookingDate(val);
                      if (val) onBulkUpdateRows(selectedIds, { bookingDate: val });
                    }}
                    className="h-[30px] px-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px]"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setBulkBookingDate('');
                    onBulkUpdateRows(selectedIds, { bookingDate: '' });
                  }}
                  className="h-[30px] px-2.5 rounded-full bg-white hover:bg-rose-50 border border-slate-200 text-[11px] font-semibold text-slate-700 hover:text-rose-700 cursor-pointer"
                >
                  Clear Book Date
                </button>
                <div className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    aria-label="Bulk Trims Buyer"
                    value={bulkBuyer}
                    onChange={(e) => setBulkBuyer(e.target.value)}
                    placeholder="Buyer..."
                    className="h-[30px] w-[90px] px-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]"
                  />
                  <button
                    type="button"
                    disabled={!bulkBuyer.trim()}
                    onClick={() => {
                      onBulkUpdateRows(selectedIds, { buyer: bulkBuyer.trim() });
                      setBulkBuyer('');
                    }}
                    className="h-[30px] px-2 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Set Buyer
                  </button>
                </div>
                <div className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    aria-label="Bulk Trims Season"
                    value={bulkSeason}
                    onChange={(e) => setBulkSeason(e.target.value)}
                    placeholder="Season..."
                    className="h-[30px] w-[90px] px-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]"
                  />
                  <button
                    type="button"
                    disabled={!bulkSeason.trim()}
                    onClick={() => {
                      onBulkUpdateRows(selectedIds, { season: bulkSeason.trim() });
                      setBulkSeason('');
                    }}
                    className="h-[30px] px-2 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Set Season
                  </button>
                </div>
                <div className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    aria-label="Bulk Trims Sampling"
                    value={bulkSampling}
                    onChange={(e) => setBulkSampling(e.target.value)}
                    placeholder="Sampling..."
                    className="h-[30px] w-[92px] px-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]"
                  />
                  <button
                    type="button"
                    disabled={!bulkSampling.trim()}
                    onClick={() => {
                      onBulkUpdateRows(selectedIds, { sampling: bulkSampling.trim() });
                      setBulkSampling('');
                    }}
                    className="h-[30px] px-2 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Set Sampling
                  </button>
                </div>
                <div className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    aria-label="Bulk Trims Comments"
                    value={bulkComment}
                    onChange={(e) => setBulkComment(e.target.value)}
                    placeholder="Store comments..."
                    className="h-[30px] w-[124px] px-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]"
                  />
                  <button
                    type="button"
                    disabled={!bulkComment.trim()}
                    onClick={() => {
                      onBulkUpdateRows(selectedIds, { storeComments: bulkComment.trim() });
                      setBulkComment('');
                    }}
                    className="h-[30px] px-2 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Set Note
                  </button>
                </div>
              </div>
            }
            onDeleteSelected={onDeleteSelected}
            onClearSelection={onClearSelection}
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
                  aria-label="Select all visible trims rows"
                  checked={allVisibleSelected}
                  onChange={(e) =>
                    e.target.checked ? onSelectAllVisible() : onClearSelection()
                  }
                  title="Select All Visible Trims Rows"
                  className="rounded text-[#0071e3] cursor-pointer"
                />
              </th>
              <th className="border-r border-slate-200 px-1.5 py-2 text-center min-w-[38px]">
                Flag
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[100px]">
                Buyer
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[96px]">
                Season
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[102px]">
                Sampling
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[140px]">
                Supplier
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[130px]">
                Item Name
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[124px]">
                Item Code
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[230px]">
                Material Description
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[124px]">Color</th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[96px]">Gender</th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[106px]">
                Measurement
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-right min-w-[98px]">
                Gmts Qty
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-right min-w-[88px]">
                Qty/Gmts
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-right min-w-[98px]">Qty</th>
              <th className="border-r border-slate-200 px-2 py-2 text-right min-w-[102px]">
                Est. Book
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-right min-w-[102px]">
                Act. Book
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[164px]">
                Store Comments
              </th>
              <th className="border-r border-slate-200 px-2 py-2 text-left min-w-[126px]">
                Booking Date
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
                <th className="border-r border-slate-200 p-1">{renderColFilter('supplier')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('itemName')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('itemCode')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('materialDesc')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('color')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('gender')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('measurement')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('gmtsQty')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('qtyPerGmts')}</th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('qty')}</th>
                <th className="border-r border-slate-200 p-1">
                  {renderColFilter('estBookingQty')}
                </th>
                <th className="border-r border-slate-200 p-1">
                  {renderColFilter('actBookingQty')}
                </th>
                <th className="border-r border-slate-200 p-1">
                  {renderColFilter('storeComments')}
                </th>
                <th className="border-r border-slate-200 p-1">{renderColFilter('bookingDate')}</th>
                <th className="p-1" />
              </tr>
            )}
          </thead>
          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={20} className="py-16 text-center text-slate-500 bg-white">
                  No trims rows match current filters.
                </td>
              </tr>
            ) : viewMode === 'flat' ? (
              filteredRows.map((r) => (
                <TrimsGridRow
                  key={r.id}
                  row={r}
                  isSelected={selectedSet.has(r.id)}
                  viewMode={viewMode}
                  onToggleRowSelect={onToggleRowSelect}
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
                const groupAct = group.rows.reduce(
                  (acc, x) => acc + (Number(x.actBookingQty) || 0),
                  0
                );
                return (
                  <React.Fragment key={group.key}>
                    <tr className="bg-slate-200/90 border-b border-slate-300/75">
                      <td colSpan={20} className="p-0">
                        <div className="sticky left-0 inline-flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-1.5">
                          <input
                            type="checkbox"
                            aria-label={`Select all trim items in ${group.buyer} ${group.season} ${group.sampling}`}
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
                            {group.rows.length} items · Qty {fmtNum(groupAct)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onAddRowForSection(group.buyer, group.season, group.sampling)
                            }
                            aria-label={`Add trim item to ${group.buyer} ${group.season} ${group.sampling}`}
                            className="mac-btn-dark px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                          >
                            + Item
                          </button>
                        </div>
                      </td>
                    </tr>
                    {!collapsed &&
                      group.rows.map((r) => (
                        <TrimsGridRow
                          key={r.id}
                          row={r}
                          isSelected={selectedSet.has(r.id)}
                          viewMode={viewMode}
                          onToggleRowSelect={onToggleRowSelect}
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
              groupedBySupplier.map(({ supName, rows: sRows, totalAct, catEntries }) => {
                const gKey = `sup::${supName}`;
                const collapsed = Boolean(collapsedGroups[gKey]);
                const alerts = supAlertsMap[supName];
                const supRowIds = sRows.map((r) => r.id);
                const allSupSelected =
                  sRows.length > 0 && sRows.every((r) => selectedSet.has(r.id));

                return (
                  <React.Fragment key={supName}>
                    <tr className="bg-slate-200/90 border-b border-slate-300/75">
                      <td colSpan={20} className="p-0">
                        <div className="sticky left-0 inline-flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-1.5">
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              aria-label={`Select all trim rows for supplier ${supName}`}
                              checked={allSupSelected}
                              onChange={(e) => onToggleGroupSelect(supRowIds, e.target.checked)}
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
                              <span>{supName}</span>
                            </button>
                            <span className="text-[11px] font-mono text-slate-600 tabular-nums">
                              {sRows.length} items · Qty {fmtNum(totalAct)}
                              {alerts.profile.piNo && alerts.profile.piNo !== 'not shared'
                                ? ` · PI ${alerts.profile.piNo}`
                                : ''}
                              {alerts.profile.paymentStatus &&
                              alerts.profile.paymentStatus !== 'Pending'
                                ? ` · ${alerts.profile.paymentStatus}`
                                : ''}
                            </span>
                            {alerts.isInhouse && (
                              <>
                                <span aria-hidden="true" className="text-slate-400">
                                  ·
                                </span>
                                <span className="text-[11px] font-semibold text-emerald-800">
                                  Inhouse {fmtShortDate(alerts.profile.inhouseDate)}
                                </span>
                              </>
                            )}
                            {alerts.missingPickup && (
                              <button
                                type="button"
                                onClick={() => onOpenRightPanel(supName, 'inDate')}
                                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-100/90 border border-orange-300/80 text-orange-900 text-[10px] font-bold cursor-pointer hover:bg-orange-200 transition-colors"
                              >
                                <span className="w-2 h-2 rounded-full bg-orange-500 orange-dot-pulse" />
                                <span>Pickup Missing</span>
                              </button>
                            )}
                            {alerts.etaArrived && (
                              <button
                                type="button"
                                onClick={() => onOpenRightPanel(supName, 'inDate')}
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

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenRightPanel(supName, 'inDate')}
                              aria-label={`${supName} In Date`}
                              className="mac-btn-glass px-2.5 py-1 rounded-full text-indigo-800 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Calendar className="w-3 h-3" />
                              <span>In Date</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenRightPanel(supName, 'pi')}
                              aria-label={`${supName} PI`}
                              className="mac-btn-glass px-2.5 py-1 rounded-full text-emerald-800 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 font-mono tabular-nums"
                            >
                              <Receipt className="w-3 h-3" />
                              <span>
                                PI{alerts.profile.piValue ? ` ($${fmtNum(alerts.profile.piValue)})` : ''}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenRightPanel(supName, 'docs')}
                              aria-label={`${supName} Docs`}
                              className="mac-btn-glass px-2.5 py-1 rounded-full text-amber-800 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                            >
                              <FileText className="w-3 h-3" />
                              <span>Docs</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenRightPanel(supName, 'analyzer')}
                              aria-label={`${supName} PI Analyzer`}
                              className="mac-btn-glass px-2.5 py-1 rounded-full text-[#005bb5] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                            >
                              <FileSearch className="w-3 h-3" />
                              <span>PI Analyzer</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onAddRowForSupplier(supName)}
                              aria-label={`Add trim item to ${supName}`}
                              className="mac-btn-dark px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                            >
                              + Item
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>

                    {!collapsed &&
                      (viewMode === 'supplier_cat'
                        ? catEntries.map(([cat, cRows]) => {
                            const cKey = `supcat::${supName}::${cat}`;
                            const cCollapsed = Boolean(collapsedGroups[cKey]);
                            return (
                              <React.Fragment key={cKey}>
                                <tr className="bg-white/75 border-b border-slate-200/80">
                                  <td colSpan={20} className="p-0">
                                    <div className="sticky left-0 inline-flex items-center pl-7 pr-3 py-1">
                                      <button
                                        type="button"
                                        onClick={() => onToggleGroup(cKey)}
                                        className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer"
                                      >
                                        {cCollapsed ? (
                                          <ChevronRight className="w-3 h-3 text-slate-500" />
                                        ) : (
                                          <ChevronDown className="w-3 h-3 text-slate-500" />
                                        )}
                                        <span>{cat}</span>
                                        <span className="font-mono text-[10px] font-normal text-slate-500 tabular-nums">
                                          ({cRows.length})
                                        </span>
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                                {!cCollapsed &&
                                  cRows.map((r) => (
                                    <TrimsGridRow
                                      key={r.id}
                                      row={r}
                                      isSelected={selectedSet.has(r.id)}
                                      viewMode={viewMode}
                                      onToggleRowSelect={onToggleRowSelect}
                                      onUpdateCell={onUpdateCell}
                                      onCycleFlag={onCycleFlag}
                                      onDeleteRow={onDeleteRow}
                                      onOpenRightPanel={onOpenRightPanel}
                                    />
                                  ))}
                              </React.Fragment>
                            );
                          })
                        : sRows.map((r) => (
                            <TrimsGridRow
                              key={r.id}
                              row={r}
                              isSelected={selectedSet.has(r.id)}
                              viewMode={viewMode}
                              onToggleRowSelect={onToggleRowSelect}
                              onUpdateCell={onUpdateCell}
                              onCycleFlag={onCycleFlag}
                              onDeleteRow={onDeleteRow}
                              onOpenRightPanel={onOpenRightPanel}
                            />
                          )))}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      )}

      <datalist id="trims-buyer-opts">
        {DEFAULT_BUYERS.map((b) => (
          <option key={b} value={b} />
        ))}
      </datalist>
      <datalist id="trims-season-opts">
        {DEFAULT_SEASONS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <datalist id="trims-sampling-opts">
        {DEFAULT_SAMPLINGS.map((sm) => (
          <option key={sm} value={sm} />
        ))}
      </datalist>
    </>
  );
};
