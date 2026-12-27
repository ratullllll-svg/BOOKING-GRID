import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  Edit3,
  Layers,
  LayoutGrid,
  SlidersHorizontal,
  Table2,
  X,
} from 'lucide-react';
import type {
  DocsSharedStatus,
  EntityProfile,
  EntityType,
  PaymentStatus,
  PiStatus,
  RightPanelTab,
  SummaryEntity,
  SummaryFilterType,
  SummaryKpiFilter,
  SummaryViewMode,
} from '../types';
import { FloatingBulkBar } from './FloatingBulkBar';
import { SummaryCardsView } from './SummaryCardsView';

export interface SummaryTargetEntity {
  entityType: EntityType;
  name: string;
  season?: string;
  buyer?: string;
}

interface SummaryDashboardViewProps {
  allEntities: SummaryEntity[];
  globalSearch: string;
  filterType: SummaryFilterType;
  kpiFilter: SummaryKpiFilter;
  viewMode: SummaryViewMode;
  selectedBuyer: string;
  selectedSeason: string;
  selectedKeys: string[];
  onChangeFilterType: (t: SummaryFilterType) => void;
  onChangeKpiFilter: (k: SummaryKpiFilter) => void;
  onChangeViewMode: (m: SummaryViewMode) => void;
  onSelectBuyer: (buyer: string) => void;
  onSelectSeason: (season: string) => void;
  onClearCategoryFilters: () => void;
  onToggleSelectKey: (key: string, checked: boolean) => void;
  onToggleSelectAllVisible: (keys: string[], checked: boolean) => void;
  onClearSelection: () => void;
  onOpenRightPanel: (
    entityType: EntityType,
    entityName: string,
    tab: RightPanelTab,
    season?: string,
    buyer?: string
  ) => void;
  onUpdateProfileFieldsForTargets: (
    targets: SummaryTargetEntity[],
    patch: Partial<EntityProfile>,
    toastLabel?: string
  ) => void;
  onQuickMakeReqForTargets: (targets: SummaryTargetEntity[]) => void;
  onQuickMarkInhouseForTargets: (targets: SummaryTargetEntity[], inhouseDate?: string) => void;
  onQuickClearInhouseForTargets: (targets: SummaryTargetEntity[]) => void;
  onExportSummary: () => void;
}

const PAYMENT_OPTIONS: PaymentStatus[] = ['LC Shared', 'RTGS Shared', 'TT Shared', 'Pending'];
const PI_STATUS_OPTIONS: PiStatus[] = ['Pending', 'Received', 'Checked', 'Revised', 'Approved'];
const DOCS_OPTIONS: DocsSharedStatus[] = ['Yes', 'No', 'Partial'];

function aggregateCategoryCounts(
  entities: SummaryEntity[],
  picker: (e: SummaryEntity) => string[]
): [string, number][] {
  const counts = new Map<string, number>();
  for (const e of entities) {
    const vals = new Set(picker(e).map((v) => v.trim()).filter(Boolean));
    for (const v of vals) {
      counts.set(v, (counts.get(v) || 0) + 1);
    }
  }
  return Array.from(counts.entries()).sort(([a], [b]) => a.localeCompare(b));
}

export const SummaryDashboardView: React.FC<SummaryDashboardViewProps> = ({
  allEntities,
  globalSearch,
  filterType,
  kpiFilter,
  viewMode,
  selectedBuyer,
  selectedSeason,
  selectedKeys,
  onChangeFilterType,
  onChangeKpiFilter,
  onChangeViewMode,
  onSelectBuyer,
  onSelectSeason,
  onClearCategoryFilters,
  onToggleSelectKey,
  onToggleSelectAllVisible,
  onClearSelection,
  onOpenRightPanel,
  onUpdateProfileFieldsForTargets,
  onQuickMakeReqForTargets,
  onQuickMarkInhouseForTargets,
  onQuickClearInhouseForTargets,
  onExportSummary,
}) => {
  const [batchItem, setBatchItem] = useState('');
  const [batchPiNo, setBatchPiNo] = useState('');
  const [batchBookingDate, setBatchBookingDate] = useState('');
  const [batchEstReadyDate, setBatchEstReadyDate] = useState('');
  const [batchReadyDate, setBatchReadyDate] = useState('');
  const [batchEta, setBatchEta] = useState('');
  const [batchInhouseDate, setBatchInhouseDate] = useState('');
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [displayMode, setDisplayMode] = useState<'cards' | 'table'>('cards');
  const [bulkSummaryAction, setBulkSummaryAction] = useState('inhouse');
  const [bulkEditOpen, setBulkEditOpen] = useState(false);

  useEffect(() => {
    if (selectedKeys.length === 0) {
      setBatchItem('');
      setBatchPiNo('');
      setBatchBookingDate('');
      setBatchEstReadyDate('');
      setBatchReadyDate('');
      setBatchEta('');
      setBatchInhouseDate('');
      setBulkEditOpen(false);
    }
  }, [selectedKeys.length]);

  const isSeparated = viewMode !== 'combined';

  // Count how many Season/Buyer entries each supplier or mill spans
  const sliceCountByBaseKey = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of allEntities) {
      counts.set(e.baseKey, (counts.get(e.baseKey) || 0) + 1);
    }
    return counts;
  }, [allEntities]);

  const typeFilteredEntities = useMemo(() => {
    if (filterType === 'ALL') return allEntities;
    return allEntities.filter((e) => e.type === filterType);
  }, [allEntities, filterType]);

  const seasonCounts = useMemo(
    () => aggregateCategoryCounts(typeFilteredEntities, (e) => e.seasons),
    [typeFilteredEntities]
  );

  const buyerCounts = useMemo(
    () => aggregateCategoryCounts(typeFilteredEntities, (e) => e.buyers),
    [typeFilteredEntities]
  );

  const entities = useMemo(() => {
    let list = typeFilteredEntities;
    if (selectedSeason !== 'ALL') {
      list = list.filter((e) => e.seasons.includes(selectedSeason));
    }
    if (selectedBuyer !== 'ALL') {
      list = list.filter((e) => e.buyers.includes(selectedBuyer));
    }
    if (globalSearch) {
      const q = globalSearch.toLowerCase();
      list = list.filter((e) =>
        [
          e.name,
          e.season,
          e.buyer,
          e.item,
          e.piNo,
          e.piStatus,
          e.inhouseStatusText,
          e.paymentStatus,
          e.docsShared,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q)
      );
    }
    return list;
  }, [typeFilteredEntities, selectedSeason, selectedBuyer, globalSearch]);

  const totalCount = entities.length;
  const inhouseCount = entities.filter((e) => e.isInhouse).length;
  const pendingCount = entities.filter((e) => !e.isInhouse).length;
  const alertCount = entities.filter((e) => e.missingPickup || e.etaArrived).length;

  const displayList = useMemo(() => {
    if (kpiFilter === 'inhouse') return entities.filter((e) => e.isInhouse);
    if (kpiFilter === 'pending') return entities.filter((e) => !e.isInhouse);
    if (kpiFilter === 'alerts') return entities.filter((e) => e.missingPickup || e.etaArrived);
    return entities;
  }, [entities, kpiFilter]);

  const groupedSections = useMemo(() => {
    if (viewMode !== 'season_buyer') return null;
    const map = new Map<
      string,
      { key: string; season: string; buyer: string; items: SummaryEntity[] }
    >();
    for (const e of displayList) {
      const sKey = `${e.season}::${e.buyer}`;
      let grp = map.get(sKey);
      if (!grp) {
        grp = { key: sKey, season: e.season, buyer: e.buyer, items: [] };
        map.set(sKey, grp);
      }
      grp.items.push(e);
    }
    return Array.from(map.values());
  }, [displayList, viewMode]);

  const toTarget = (e: SummaryEntity): SummaryTargetEntity =>
    isSeparated
      ? { entityType: e.entityType, name: e.name, season: e.season, buyer: e.buyer }
      : { entityType: e.entityType, name: e.name };

  const selectedSet = new Set(selectedKeys);
  const selectedEntities = allEntities.filter((e) => selectedSet.has(e.key));
  const selectedTargets: SummaryTargetEntity[] = selectedEntities.map(toTarget);
  const visibleKeys = displayList.map((e) => e.key);
  const allVisibleSelected =
    displayList.length > 0 && displayList.every((e) => selectedSet.has(e.key));
  const multiSyncActive = selectedEntities.length >= 2;
  const hasCategoryFilter = selectedBuyer !== 'ALL' || selectedSeason !== 'ALL';

  const resolveTargets = (row: SummaryEntity): SummaryTargetEntity[] => {
    if (multiSyncActive && selectedSet.has(row.key)) {
      return selectedTargets;
    }
    return [toTarget(row)];
  };

  const pillCls = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
      active
        ? 'bg-slate-900 text-white shadow-xs'
        : 'bg-white/85 hover:bg-white text-slate-700 border border-slate-900/10'
    }`;

  const kpiCards: {
    key: SummaryKpiFilter;
    title: string;
    val: number;
    sub: string;
    accent: string;
  }[] = [
    {
      key: 'ALL',
      title: isSeparated ? 'Season & Buyer Entries' : 'Total Entities',
      val: totalCount,
      sub: isSeparated ? 'Separated per Season & Buyer' : 'Suppliers & Fabric Mills',
      accent: 'text-slate-900',
    },
    {
      key: 'inhouse',
      title: 'Inhouse',
      val: inhouseCount,
      sub: 'Received completely',
      accent: 'text-emerald-700',
    },
    {
      key: 'pending',
      title: 'Pending / In-Transit',
      val: pendingCount,
      sub: 'Awaiting delivery',
      accent: 'text-blue-700',
    },
    {
      key: 'alerts',
      title: 'Active Alerts',
      val: alertCount,
      sub: 'Pickup missing / ETA arrived',
      accent: 'text-orange-600',
    },
  ];

  const colSpanCount = isSeparated ? 15 : 14;

  const renderEntityRow = (e: SummaryEntity) => {
    const isSelected = selectedSet.has(e.key);
    const targets = resolveTargets(e);
    const isLinked = multiSyncActive && isSelected;
    const splitTotal = sliceCountByBaseKey.get(e.baseKey) || 1;
    const rowClass = isSelected
      ? 'bg-blue-50/85'
      : e.isInhouse
        ? 'excel-row-inhouse'
        : 'excel-row-pending';

    return (
      <tr key={e.key} className={rowClass}>
        <td className="text-center">
          <input
            type="checkbox"
            aria-label={`Select ${e.name} ${e.season} ${e.buyer}`}
            checked={isSelected}
            onChange={(ev) => onToggleSelectKey(e.key, ev.target.checked)}
            className="rounded text-[#0071e3] cursor-pointer"
          />
        </td>
        <td className="font-semibold text-[11px] text-slate-600 whitespace-nowrap">
          {e.type === 'fabric' ? 'Fabric' : 'Trims'}
        </td>
        <td className="font-semibold text-[11px] text-slate-800 whitespace-nowrap">
          {e.season}
        </td>
        {isSeparated && (
          <td className="font-semibold text-[11px] text-slate-800 whitespace-nowrap">
            {e.buyer}
          </td>
        )}
        <td className="whitespace-nowrap">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onOpenRightPanel(
                  e.entityType,
                  e.name,
                  'inDate',
                  isSeparated ? e.season : undefined,
                  isSeparated ? e.buyer : undefined
                )
              }
              className="font-bold text-slate-900 hover:text-blue-700 hover:underline cursor-pointer text-left"
            >
              {e.name}
            </button>
            {isLinked && (
              <span className="inline-block px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-800 text-[9px] font-bold">
                Linked
              </span>
            )}
          </div>
          <div className="text-[10px] text-slate-500 font-medium tabular-nums">
            {!isSeparated && e.buyer ? `${e.buyer} · ` : ''}
            {e.rowCount} {e.rowCount === 1 ? 'row' : 'rows'}
            {isSeparated && splitTotal > 1 ? ` · ${splitTotal} categories` : ''}
          </div>
        </td>
        <td className="p-0">
          <input
            type="text"
            aria-label={`Item for ${e.name} ${e.season} ${e.buyer}`}
            title={e.item}
            value={e.item}
            onChange={(ev) =>
              onUpdateProfileFieldsForTargets(targets, {
                itemLabel: ev.target.value,
              })
            }
            className="w-full h-full px-2 py-1 bg-transparent text-[11px] focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </td>
        <td className="p-0">
          <input
            type="text"
            aria-label={`PI number for ${e.name} ${e.season} ${e.buyer}`}
            title={e.piNo}
            style={{
              minWidth: `${Math.min(Math.max(String(e.piNo ?? '').length + 1, 10), 17)}ch`,
            }}
            value={e.piNo}
            onChange={(ev) =>
              onUpdateProfileFieldsForTargets(targets, { piNo: ev.target.value })
            }
            className="w-full h-full px-1.5 py-1 bg-transparent font-mono text-[11px] focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </td>
        <td className="p-0">
          <select
            aria-label={`PI status for ${e.name} ${e.season} ${e.buyer}`}
            value={e.piStatus}
            onChange={(ev) =>
              onUpdateProfileFieldsForTargets(targets, {
                piStatus: ev.target.value as PiStatus,
              })
            }
            className="w-full min-w-[88px] h-full px-1 py-1 bg-transparent text-[11px] font-medium focus:bg-white focus:outline-none cursor-pointer"
          >
            {PI_STATUS_OPTIONS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </td>
        <td className="p-0">
          <input
            type="date"
            aria-label={`Booking date for ${e.name} ${e.season} ${e.buyer}`}
            value={e.bookingDate || ''}
            onChange={(ev) =>
              onUpdateProfileFieldsForTargets(targets, {
                bookingDate: ev.target.value,
              })
            }
            className="w-[126px] h-full px-1 py-1 bg-transparent font-mono text-[11px] tabular-nums focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </td>
        <td className="py-1 px-1">
          <div className="space-y-0.5 w-[132px]">
            <label className="flex items-center gap-1 text-[10px] text-slate-500">
              <span className="w-[22px] font-semibold shrink-0">Est</span>
              <input
                type="date"
                aria-label={`Est ready date for ${e.name} ${e.season} ${e.buyer}`}
                value={e.estReadyDate || ''}
                onChange={(ev) =>
                  onUpdateProfileFieldsForTargets(targets, {
                    estReadyDate: ev.target.value,
                  })
                }
                className="flex-1 min-w-0 px-1 py-0.5 rounded bg-white/70 border border-slate-900/10 font-mono text-[11px] tabular-nums focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </label>
            <label className="flex items-center gap-1 text-[10px] text-slate-500">
              <span className="w-[22px] font-semibold shrink-0">Act</span>
              <input
                type="date"
                aria-label={`Act ready date for ${e.name} ${e.season} ${e.buyer}`}
                value={e.actReadyDate || ''}
                onChange={(ev) =>
                  onUpdateProfileFieldsForTargets(targets, {
                    actReadyDate: ev.target.value,
                  })
                }
                className="flex-1 min-w-0 px-1 py-0.5 rounded bg-white/70 border border-slate-900/10 font-mono text-[11px] tabular-nums focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </label>
          </div>
        </td>
        <td className="p-0">
          <input
            type="date"
            aria-label={`ETA for ${e.name} ${e.season} ${e.buyer}`}
            value={e.eta || ''}
            onChange={(ev) =>
              onUpdateProfileFieldsForTargets(targets, { eta: ev.target.value })
            }
            className="w-[126px] h-full px-1 py-1 bg-transparent font-mono text-[11px] tabular-nums focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </td>
        <td className="py-1 px-1.5">
          <div className="space-y-0.5">
            <input
              type="date"
              aria-label={`Inhouse date for ${e.name} ${e.season} ${e.buyer}`}
              value={e.inhouseDate}
              onChange={(ev) => {
                const val = ev.target.value;
                if (val) {
                  onQuickMarkInhouseForTargets(targets, val);
                } else {
                  onQuickClearInhouseForTargets(targets);
                }
              }}
              className="w-full px-1 py-0.5 rounded bg-white/70 border border-slate-900/10 font-mono text-[11px] tabular-nums focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <div className="text-[10px] font-medium text-slate-600 leading-tight tabular-nums whitespace-nowrap">
              {e.inhouseStatusText}
              {e.inhouseSubText ? ` · ${e.inhouseSubText}` : ''}
            </div>
          </div>
        </td>
        <td className="p-0">
          <select
            aria-label={`Payment status for ${e.name} ${e.season} ${e.buyer}`}
            value={e.paymentStatus}
            onChange={(ev) =>
              onUpdateProfileFieldsForTargets(targets, {
                paymentStatus: ev.target.value as PaymentStatus,
              })
            }
            className="w-full min-w-[94px] h-full px-1 py-1 bg-transparent text-[11px] font-medium focus:bg-white focus:outline-none cursor-pointer"
          >
            {PAYMENT_OPTIONS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </td>
        <td className="p-0">
          <select
            aria-label={`Docs shared for ${e.name} ${e.season} ${e.buyer}`}
            value={e.docsShared}
            onChange={(ev) =>
              onUpdateProfileFieldsForTargets(targets, {
                docsShared: ev.target.value as DocsSharedStatus,
              })
            }
            className="w-full min-w-[64px] h-full px-1 py-1 bg-transparent text-[11px] font-medium focus:bg-white focus:outline-none cursor-pointer"
          >
            {DOCS_OPTIONS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </td>
        <td>
          <div className="flex flex-wrap items-center gap-1">
            {e.missingPickup && (
              <button
                type="button"
                onClick={() =>
                  onOpenRightPanel(
                    e.entityType,
                    e.name,
                    'inDate',
                    isSeparated ? e.season : undefined,
                    isSeparated ? e.buyer : undefined
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-100/90 border border-orange-300/80 text-orange-900 text-[10px] font-bold cursor-pointer hover:bg-orange-200 transition-colors"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-orange-500 orange-dot-pulse" />
                <span>Pickup</span>
              </button>
            )}
            {e.etaArrived && (
              <button
                type="button"
                onClick={() => onQuickMakeReqForTargets(targets)}
                className="mac-btn-primary px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer"
              >
                Make Req
              </button>
            )}
            {!e.isInhouse ? (
              <button
                type="button"
                onClick={() => onQuickMarkInhouseForTargets(targets)}
                className="mac-btn-emerald px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer"
              >
                Mark Inhouse
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onQuickClearInhouseForTargets(targets)}
                title="Clear Inhouse Status"
                className="px-2 py-0.5 rounded-full bg-emerald-100/90 text-emerald-800 hover:bg-rose-100 hover:text-rose-800 text-[10px] font-semibold cursor-pointer transition-colors"
              >
                Complete
              </button>
            )}
            <button
              type="button"
              aria-label={`Edit all details for ${e.name} ${e.season} ${e.buyer}`}
              onClick={() =>
                onOpenRightPanel(
                  e.entityType,
                  e.name,
                  'inDate',
                  isSeparated ? e.season : undefined,
                  isSeparated ? e.buyer : undefined
                )
              }
              className="mac-btn-glass px-2 py-0.5 rounded-full text-[10px] font-semibold text-slate-700 hover:text-[#005bb5] inline-flex items-center gap-1 cursor-pointer"
            >
              <Edit3 className="w-2.5 h-2.5" />
              <span>Details</span>
            </button>
          </div>
        </td>
      </tr>
    );
  };

  const activeCategoryCount =
    (selectedSeason !== 'ALL' ? 1 : 0) + (selectedBuyer !== 'ALL' ? 1 : 0);

  return (
    <>
      <div className="bg-white border-b border-slate-200/80 px-2.5 h-[40px] flex items-center justify-between gap-2 shrink-0 overflow-x-auto thin-scroll flex-nowrap">
        <div className="flex items-center gap-2 shrink-0">
          <div
            aria-label="Summary display layout"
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

          <div className="liquid-glass-track flex items-center p-0.5 rounded-lg text-[11px] font-semibold shrink-0">
            {(
              [
                { id: 'ALL', label: `All (${allEntities.length})` },
                { id: 'trims', label: 'Trims Suppliers' },
                { id: 'fabric', label: 'Fabric Mills' },
              ] as const
            ).map((opt) => {
              const active = filterType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeFilterType(opt.id)}
                  className={`px-2.5 py-0.5 rounded-md cursor-pointer whitespace-nowrap transition-colors ${
                    active ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div
            aria-label="Summary view grouping"
            className="liquid-glass-track flex items-center p-0.5 rounded-lg text-[11px] font-semibold shrink-0"
          >
            {(
              [
                { id: 'season_buyer', label: 'Season & Buyer' },
                { id: 'separated', label: 'Separated' },
                { id: 'combined', label: 'Combined' },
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

          <span className="h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />

          <button
            type="button"
            aria-expanded={categoriesOpen}
            onClick={() => setCategoriesOpen((v) => !v)}
            className={`h-[26px] px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              categoriesOpen || activeCategoryCount > 0
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Categories{activeCategoryCount > 0 ? ` (${activeCategoryCount})` : ''}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onExportSummary}
          className="mac-btn-emerald h-[26px] px-2.5 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3 h-3" />
          <span>Export .xlsx</span>
        </button>
      </div>

      {/* Collapsible Season & Buyer Category Filter Drawer */}
      {categoriesOpen && (
        <div
          aria-label="Summary Season and Buyer Categories"
          className="bg-slate-50/90 border-b border-slate-200/80 px-2.5 py-1.5 flex flex-col gap-1.5 shrink-0"
        >
          <div className="flex items-center gap-1 overflow-x-auto thin-scroll flex-nowrap">
            <span className="text-[11px] font-semibold text-slate-500 w-[56px] shrink-0">
              Season
            </span>
            <button
              type="button"
              onClick={() => onSelectSeason('ALL')}
              className={pillCls(selectedSeason === 'ALL')}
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

          <div className="flex items-center gap-1 overflow-x-auto thin-scroll flex-nowrap">
            <span className="text-[11px] font-semibold text-slate-500 w-[56px] shrink-0">
              Buyer
            </span>
            <button
              type="button"
              onClick={() => onSelectBuyer('ALL')}
              className={pillCls(selectedBuyer === 'ALL')}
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

            {hasCategoryFilter && (
              <button
                type="button"
                onClick={onClearCategoryFilters}
                className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                <X className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Single-Line Inline KPI Status & Quick Select Strip */}
      <div className="bg-slate-50/85 border-b border-slate-200/80 px-2.5 min-h-[32px] py-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 shrink-0">
        <div className="flex items-center gap-1 text-[11px] whitespace-nowrap shrink-0">
          {kpiCards.map((card, idx) => {
            const active = kpiFilter === card.key;
            const shortLabel =
              card.key === 'ALL'
                ? 'All'
                : card.key === 'pending'
                  ? 'Pending'
                  : card.key === 'alerts'
                    ? 'Alerts'
                    : card.title;
            return (
              <React.Fragment key={card.key}>
                {idx > 0 && (
                  <span className="text-slate-300 select-none" aria-hidden="true">
                    ·
                  </span>
                )}
                <button
                  type="button"
                  aria-pressed={active}
                  title={`${card.title} — ${card.sub}`}
                  onClick={() => onChangeKpiFilter(active && card.key !== 'ALL' ? 'ALL' : card.key)}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-900 text-white font-semibold'
                      : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 font-medium'
                  }`}
                >
                  <span>{shortLabel}</span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      active ? 'text-white' : card.accent
                    }`}
                  >
                    {card.val}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={displayList.length === 0}
            onClick={() => onToggleSelectAllVisible(visibleKeys, !allVisibleSelected)}
            aria-label={
              allVisibleSelected
                ? 'Deselect all visible suppliers and mills'
                : `Select all ${displayList.length} visible suppliers and mills`
            }
            className={`h-[22px] px-2 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
              selectedEntities.length > 0
                ? 'bg-[#0071e3] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <CheckSquare className="w-3 h-3" />
            <span>
              {allVisibleSelected
                ? `Deselect (${selectedEntities.length})`
                : selectedEntities.length > 0
                  ? `${selectedEntities.length} selected`
                  : `Select All (${displayList.length})`}
            </span>
          </button>

          {selectedEntities.length > 0 && (
            <button
              type="button"
              onClick={onClearSelection}
              className="h-[22px] px-1.5 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 hover:text-rose-600 inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <X className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Conditional Multi-Supplier Bulk Edit Bar (Table mode) */}
      {displayMode === 'table' && selectedEntities.length > 0 && (
        <div className="bg-blue-50/90 border-b border-blue-200/90 px-2.5 py-1.5 shrink-0 overflow-x-auto thin-scroll">
          <div className="flex items-center gap-2 text-[11px] flex-nowrap whitespace-nowrap">
            {selectedEntities.length === 1 && (
              <button
                type="button"
                onClick={() =>
                  onOpenRightPanel(
                    selectedEntities[0].entityType,
                    selectedEntities[0].name,
                    'inDate',
                    isSeparated ? selectedEntities[0].season : undefined,
                    isSeparated ? selectedEntities[0].buyer : undefined
                  )
                }
                className="mac-btn-primary h-[26px] px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>
                  Edit Details ({selectedEntities[0].name}
                  {isSeparated ? ` · ${selectedEntities[0].buyer}` : ''})
                </span>
              </button>
            )}
            {multiSyncActive && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-100/90 border border-indigo-200 text-indigo-900 font-semibold shrink-0">
                <Layers className="w-3 h-3 text-indigo-700 shrink-0" />
                <span>Multi-Edit Sync ({selectedEntities.length})</span>
              </span>
            )}
              <div className="flex items-center gap-2 text-[11px] flex-nowrap">
                <span className="font-bold text-slate-700 mr-1">
                  Apply to all {selectedEntities.length} selected:
                </span>

                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    aria-label="Bulk Item label"
                    placeholder="Item..."
                    value={batchItem}
                    onChange={(e) => setBatchItem(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && batchItem.trim()) {
                        onUpdateProfileFieldsForTargets(
                          selectedTargets,
                          { itemLabel: batchItem.trim() },
                          `Updated Item on ${selectedTargets.length} selected`
                        );
                        setBatchItem('');
                      }
                    }}
                    className="mac-input h-[28px] w-[110px] px-2.5 rounded-lg text-[11px]"
                  />
                  <button
                    type="button"
                    disabled={!batchItem.trim()}
                    onClick={() => {
                      onUpdateProfileFieldsForTargets(
                        selectedTargets,
                        { itemLabel: batchItem.trim() },
                        `Updated Item on ${selectedTargets.length} selected`
                      );
                      setBatchItem('');
                    }}
                    className="mac-btn-glass h-[28px] px-2 rounded-lg text-[10px] font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Set Item
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    aria-label="Bulk PI number"
                    placeholder="PI No..."
                    value={batchPiNo}
                    onChange={(e) => setBatchPiNo(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && batchPiNo.trim()) {
                        onUpdateProfileFieldsForTargets(
                          selectedTargets,
                          { piNo: batchPiNo.trim() },
                          `Updated PI No. on ${selectedTargets.length} selected`
                        );
                        setBatchPiNo('');
                      }
                    }}
                    className="mac-input h-[28px] w-[116px] px-2.5 rounded-lg font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    disabled={!batchPiNo.trim()}
                    onClick={() => {
                      onUpdateProfileFieldsForTargets(
                        selectedTargets,
                        { piNo: batchPiNo.trim() },
                        `Updated PI No. on ${selectedTargets.length} selected`
                      );
                      setBatchPiNo('');
                    }}
                    className="mac-btn-glass h-[28px] px-2 rounded-lg text-[10px] font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Set PI
                  </button>
                </div>

                <label className="flex items-center gap-1 font-semibold text-slate-600">
                  <span>Ready:</span>
                  <input
                    type="date"
                    aria-label="Bulk Ready Date"
                    value={batchReadyDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBatchReadyDate(val);
                      if (val) {
                        onUpdateProfileFieldsForTargets(
                          selectedTargets,
                          { actReadyDate: val },
                          `Updated Ready Date on ${selectedTargets.length} selected`
                        );
                      }
                    }}
                    className="mac-input h-[28px] px-2 rounded-lg font-mono text-[11px]"
                  />
                </label>

                <label className="flex items-center gap-1 font-semibold text-slate-600">
                  <span>ETA:</span>
                  <input
                    type="date"
                    aria-label="Bulk ETA Date"
                    value={batchEta}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBatchEta(val);
                      if (val) {
                        onUpdateProfileFieldsForTargets(
                          selectedTargets,
                          { eta: val },
                          `Updated ETA on ${selectedTargets.length} selected`
                        );
                      }
                    }}
                    className="mac-input h-[28px] px-2 rounded-lg font-mono text-[11px]"
                  />
                </label>

                <label className="flex items-center gap-1 font-semibold text-slate-600">
                  <span>Inhouse:</span>
                  <input
                    type="date"
                    aria-label="Bulk Inhouse Date"
                    value={batchInhouseDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBatchInhouseDate(val);
                      if (val) {
                        onQuickMarkInhouseForTargets(selectedTargets, val);
                      }
                    }}
                    className="mac-input h-[28px] px-2 rounded-lg font-mono text-[11px]"
                  />
                </label>

                <select
                  aria-label="Bulk PI Status"
                  defaultValue=""
                  onChange={(e) => {
                    const val = e.target.value as PiStatus;
                    if (!val) return;
                    onUpdateProfileFieldsForTargets(
                      selectedTargets,
                      { piStatus: val },
                      `Updated PI Status (${val}) on ${selectedTargets.length} selected`
                    );
                    e.target.value = '';
                  }}
                  className="mac-input h-[28px] px-2 rounded-lg text-[11px] font-medium cursor-pointer"
                >
                  <option value="">PI Status...</option>
                  {PI_STATUS_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Bulk Payment Status"
                  defaultValue=""
                  onChange={(e) => {
                    const val = e.target.value as PaymentStatus;
                    if (!val) return;
                    onUpdateProfileFieldsForTargets(
                      selectedTargets,
                      { paymentStatus: val },
                      `Updated Payment (${val}) on ${selectedTargets.length} selected`
                    );
                    e.target.value = '';
                  }}
                  className="mac-input h-[28px] px-2 rounded-lg text-[11px] font-medium cursor-pointer"
                >
                  <option value="">Payment...</option>
                  {PAYMENT_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Bulk Docs Shared"
                  defaultValue=""
                  onChange={(e) => {
                    const val = e.target.value as DocsSharedStatus;
                    if (!val) return;
                    onUpdateProfileFieldsForTargets(
                      selectedTargets,
                      { docsShared: val },
                      `Updated Docs (${val}) on ${selectedTargets.length} selected`
                    );
                    e.target.value = '';
                  }}
                  className="mac-input h-[28px] px-2 rounded-lg text-[11px] font-medium cursor-pointer"
                >
                  <option value="">Docs...</option>
                  {DOCS_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => onQuickMakeReqForTargets(selectedTargets)}
                  className="mac-btn-primary h-[28px] px-2.5 rounded-full text-[11px] font-semibold cursor-pointer"
                >
                  Make All Req
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onQuickMarkInhouseForTargets(selectedTargets, batchInhouseDate || undefined)
                  }
                  className="mac-btn-emerald h-[28px] px-2.5 rounded-full text-[11px] font-semibold cursor-pointer"
                >
                  Mark All Inhouse
                </button>
                <button
                  type="button"
                  onClick={() => onQuickClearInhouseForTargets(selectedTargets)}
                  className="mac-btn-glass h-[26px] px-2.5 rounded-md text-[11px] font-semibold text-slate-700 hover:text-rose-600 cursor-pointer shrink-0"
                >
                  Clear Inhouse
                </button>
              </div>
          </div>
        </div>
      )}

      {/* Main View: Reference Card Tracker OR Editable Gold-Header Summary Table */}
      {displayMode === 'cards' ? (
        <>
          <SummaryCardsView
            entities={displayList}
            isSeparated={isSeparated}
            selectedSet={selectedSet}
            onToggleSelectKey={onToggleSelectKey}
            onOpenRightPanel={onOpenRightPanel}
            onUpdateProfileFieldsForTargets={onUpdateProfileFieldsForTargets}
            onQuickMakeReqForTargets={onQuickMakeReqForTargets}
            onQuickMarkInhouseForTargets={onQuickMarkInhouseForTargets}
            onQuickClearInhouseForTargets={onQuickClearInhouseForTargets}
            resolveTargets={resolveTargets}
          />
          <FloatingBulkBar
            selectedCount={selectedEntities.length}
            options={[
              { value: 'inhouse', label: 'Mark Inhouse' },
              { value: 'req', label: 'Check & Make Req' },
              { value: 'pi_approved', label: 'PI Approved' },
              { value: 'docs_yes', label: 'Docs Shared: Yes' },
              { value: 'clear_inhouse', label: 'Clear Inhouse' },
            ]}
            selectedOption={bulkSummaryAction}
            onChangeOption={setBulkSummaryAction}
            markDoneLabel="Mark Done"
            onMarkDone={() => {
              if (bulkSummaryAction === 'inhouse') {
                onQuickMarkInhouseForTargets(selectedTargets);
              } else if (bulkSummaryAction === 'req') {
                onQuickMakeReqForTargets(selectedTargets);
              } else if (bulkSummaryAction === 'pi_approved') {
                onUpdateProfileFieldsForTargets(
                  selectedTargets,
                  { piStatus: 'Approved' },
                  `Approved PI on ${selectedTargets.length} selected`
                );
              } else if (bulkSummaryAction === 'docs_yes') {
                onUpdateProfileFieldsForTargets(
                  selectedTargets,
                  { docsShared: 'Yes' },
                  `Marked Docs Shared on ${selectedTargets.length} selected`
                );
              } else if (bulkSummaryAction === 'clear_inhouse') {
                onQuickClearInhouseForTargets(selectedTargets);
              }
            }}
            bulkEditOpen={bulkEditOpen}
            onToggleBulkEdit={() => setBulkEditOpen((v) => !v)}
            expandedControls={
              <div className="flex flex-wrap items-center gap-2 text-[11px] w-full">
                <label className="inline-flex items-center gap-1 font-semibold text-slate-600">
                  <span>Book:</span>
                  <input
                    type="date"
                    aria-label="Bulk card Booking Date"
                    value={batchBookingDate}
                    onChange={(ev) => {
                      const val = ev.target.value;
                      setBatchBookingDate(val);
                      if (val) {
                        onUpdateProfileFieldsForTargets(
                          selectedTargets,
                          { bookingDate: val },
                          `Updated Booking Date on ${selectedTargets.length} selected`
                        );
                      }
                    }}
                    className="h-[30px] px-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px]"
                  />
                </label>
                <label className="inline-flex items-center gap-1 font-semibold text-slate-600">
                  <span>Est Ready:</span>
                  <input
                    type="date"
                    aria-label="Bulk card Est Ready Date"
                    value={batchEstReadyDate}
                    onChange={(ev) => {
                      const val = ev.target.value;
                      setBatchEstReadyDate(val);
                      if (val) {
                        onUpdateProfileFieldsForTargets(
                          selectedTargets,
                          { estReadyDate: val },
                          `Updated Est Ready Date on ${selectedTargets.length} selected`
                        );
                      }
                    }}
                    className="h-[30px] px-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px]"
                  />
                </label>
                <label className="inline-flex items-center gap-1 font-semibold text-slate-600">
                  <span>Act Ready:</span>
                  <input
                    type="date"
                    aria-label="Bulk card Act Ready Date"
                    value={batchReadyDate}
                    onChange={(ev) => {
                      const val = ev.target.value;
                      setBatchReadyDate(val);
                      if (val) {
                        onUpdateProfileFieldsForTargets(
                          selectedTargets,
                          { actReadyDate: val },
                          `Updated Act Ready Date on ${selectedTargets.length} selected`
                        );
                      }
                    }}
                    className="h-[30px] px-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px]"
                  />
                </label>
                <label className="inline-flex items-center gap-1 font-semibold text-slate-600">
                  <span>ETA:</span>
                  <input
                    type="date"
                    aria-label="Bulk card ETA Date"
                    value={batchEta}
                    onChange={(ev) => {
                      const val = ev.target.value;
                      setBatchEta(val);
                      if (val) {
                        onUpdateProfileFieldsForTargets(
                          selectedTargets,
                          { eta: val },
                          `Updated ETA on ${selectedTargets.length} selected`
                        );
                      }
                    }}
                    className="h-[30px] px-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px]"
                  />
                </label>
                <label className="inline-flex items-center gap-1 font-semibold text-slate-600">
                  <span>Inhouse:</span>
                  <input
                    type="date"
                    aria-label="Bulk card Inhouse Date"
                    value={batchInhouseDate}
                    onChange={(ev) => {
                      const val = ev.target.value;
                      setBatchInhouseDate(val);
                      if (val) onQuickMarkInhouseForTargets(selectedTargets, val);
                    }}
                    className="h-[30px] px-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px]"
                  />
                </label>
                <select
                  aria-label="Bulk card PI Status"
                  defaultValue=""
                  onChange={(ev) => {
                    const val = ev.target.value as PiStatus;
                    if (!val) return;
                    onUpdateProfileFieldsForTargets(
                      selectedTargets,
                      { piStatus: val },
                      `Updated PI Status (${val}) on ${selectedTargets.length} selected`
                    );
                    ev.target.value = '';
                  }}
                  className="h-[30px] px-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-medium cursor-pointer"
                >
                  <option value="">PI Status...</option>
                  {PI_STATUS_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Bulk card Payment Status"
                  defaultValue=""
                  onChange={(ev) => {
                    const val = ev.target.value as PaymentStatus;
                    if (!val) return;
                    onUpdateProfileFieldsForTargets(
                      selectedTargets,
                      { paymentStatus: val },
                      `Updated Payment (${val}) on ${selectedTargets.length} selected`
                    );
                    ev.target.value = '';
                  }}
                  className="h-[30px] px-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-medium cursor-pointer"
                >
                  <option value="">Payment...</option>
                  {PAYMENT_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Bulk card Docs Shared"
                  defaultValue=""
                  onChange={(ev) => {
                    const val = ev.target.value as DocsSharedStatus;
                    if (!val) return;
                    onUpdateProfileFieldsForTargets(
                      selectedTargets,
                      { docsShared: val },
                      `Updated Docs (${val}) on ${selectedTargets.length} selected`
                    );
                    ev.target.value = '';
                  }}
                  className="h-[30px] px-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-medium cursor-pointer"
                >
                  <option value="">Docs...</option>
                  {DOCS_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
            }
            onClearSelection={onClearSelection}
          />
        </>
      ) : (
      <div className="flex-1 overflow-auto thin-scroll bg-white/95">
        <table className="excel-summary-table w-full border-collapse">
              <thead>
                <tr>
                  <th className="w-[28px] text-center">
                    <input
                      type="checkbox"
                      aria-label="Select all visible summary entities"
                      checked={allVisibleSelected}
                      onChange={(e) => onToggleSelectAllVisible(visibleKeys, e.target.checked)}
                      className="rounded text-[#0071e3] cursor-pointer"
                    />
                  </th>
                  <th className="w-[46px]">Type</th>
                  <th className="min-w-[68px]">Season</th>
                  {isSeparated && <th className="min-w-[64px]">Buyer</th>}
                  <th className="min-w-[118px]">Supplier / Mill</th>
                  <th className="min-w-[104px]">Item</th>
                  <th className="min-w-[104px]">PI No.</th>
                  <th className="min-w-[90px]">PI Status</th>
                  <th className="w-[126px]">Booking Date</th>
                  <th className="w-[132px]">Ready Date</th>
                  <th className="w-[126px]">ETA</th>
                  <th className="min-w-[140px]">Inhouse Date &amp; Status</th>
                  <th className="min-w-[94px]">Payment Status</th>
                  <th className="min-w-[64px]">Docs</th>
                  <th className="min-w-[152px]">Alerts / Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayList.length === 0 ? (
                  <tr>
                    <td colSpan={colSpanCount} className="py-12 text-center text-slate-500 bg-white">
                      No suppliers or fabric mills match the current Season / Buyer filter.
                    </td>
                  </tr>
                ) : groupedSections ? (
                  groupedSections.map((section) => {
                    const sectionKeys = section.items.map((item) => item.key);
                    const sectionSelected =
                      section.items.length > 0 &&
                      section.items.every((item) => selectedSet.has(item.key));
                    const sectionInhouse = section.items.filter((item) => item.isInhouse).length;
                    const trimsCount = section.items.filter((item) => item.type === 'trims').length;
                    const fabricCount = section.items.filter(
                      (item) => item.type === 'fabric'
                    ).length;

                    return (
                      <React.Fragment key={section.key}>
                        <tr className="bg-slate-100/95 border-y border-slate-200">
                          <td className="text-center py-1.5">
                            <input
                              type="checkbox"
                              aria-label={`Select all in ${section.season} ${section.buyer}`}
                              checked={sectionSelected}
                              onChange={(ev) =>
                                onToggleSelectAllVisible(sectionKeys, ev.target.checked)
                              }
                              className="rounded text-[#0071e3] cursor-pointer"
                            />
                          </td>
                          <td colSpan={colSpanCount - 1} className="py-1.5 px-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <div className="flex items-center gap-2 font-bold text-slate-900">
                                <span className="text-[#005bb5]">{section.season}</span>
                                <span className="text-slate-400">·</span>
                                <span>{section.buyer}</span>
                                <span className="font-mono text-[10px] font-semibold text-slate-500 tabular-nums">
                                  ({section.items.length}{' '}
                                  {section.items.length === 1 ? 'entry' : 'entries'}
                                  {trimsCount > 0 && fabricCount > 0
                                    ? ` · ${trimsCount} Trims, ${fabricCount} Fabric`
                                    : trimsCount > 0
                                      ? ' · Trims'
                                      : ' · Fabric'}
                                  )
                                </span>
                              </div>
                              <div className="font-mono text-[10px] font-semibold text-slate-600 tabular-nums">
                                Inhouse {sectionInhouse}/{section.items.length}
                              </div>
                            </div>
                          </td>
                        </tr>
                        {section.items.map(renderEntityRow)}
                      </React.Fragment>
                    );
                  })
                ) : (
                  displayList.map(renderEntityRow)
                )}
              </tbody>
            </table>
          </div>
      )}
    </>
  );
};
