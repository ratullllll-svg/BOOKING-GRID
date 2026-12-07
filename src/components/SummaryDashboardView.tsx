import React from 'react';
import { Download } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type {
  EntityType,
  PaymentStatus,
  RightPanelTab,
  SummaryEntity,
  SummaryFilterType,
  SummaryKpiFilter,
} from '../types';
import { fmtShortDate } from '../utils/merchLogic';

interface SummaryDashboardViewProps {
  allEntities: SummaryEntity[];
  globalSearch: string;
  filterType: SummaryFilterType;
  kpiFilter: SummaryKpiFilter;
  onChangeFilterType: (t: SummaryFilterType) => void;
  onChangeKpiFilter: (k: SummaryKpiFilter) => void;
  onOpenRightPanel: (entityType: EntityType, entityName: string, tab: RightPanelTab) => void;
  onUpdateProfileField: (
    entityType: EntityType,
    entityName: string,
    field: 'piNo' | 'paymentStatus',
    value: string
  ) => void;
  onQuickMakeReq: (entityType: EntityType, entityName: string) => void;
  onQuickMarkInhouse: (entityType: EntityType, entityName: string) => void;
  onExportSummary: () => void;
}

const PAYMENT_OPTIONS: PaymentStatus[] = ['LC Shared', 'RTGS Shared', 'TT Shared', 'Pending'];

export const SummaryDashboardView: React.FC<SummaryDashboardViewProps> = ({
  allEntities,
  globalSearch,
  filterType,
  kpiFilter,
  onChangeFilterType,
  onChangeKpiFilter,
  onOpenRightPanel,
  onUpdateProfileField,
  onQuickMakeReq,
  onQuickMarkInhouse,
  onExportSummary,
}) => {
  const prefersReducedMotion = useReducedMotion();
  let entities = allEntities;
  if (filterType !== 'ALL') {
    entities = entities.filter((e) => e.type === filterType);
  }
  if (globalSearch) {
    const q = globalSearch.toLowerCase();
    entities = entities.filter((e) =>
      [e.name, e.item, e.piNo, e.inhouseStatusText, e.paymentStatus]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }

  const totalCount = entities.length;
  const inhouseCount = entities.filter((e) => e.isInhouse).length;
  const pendingCount = entities.filter((e) => !e.isInhouse).length;
  const alertCount = entities.filter((e) => e.missingPickup || e.etaArrived).length;

  let displayList = entities;
  if (kpiFilter === 'inhouse') displayList = entities.filter((e) => e.isInhouse);
  else if (kpiFilter === 'pending') displayList = entities.filter((e) => !e.isInhouse);
  else if (kpiFilter === 'alerts')
    displayList = entities.filter((e) => e.missingPickup || e.etaArrived);

  const kpiCards: {
    key: SummaryKpiFilter;
    title: string;
    val: number;
    sub: string;
    accent: string;
  }[] = [
    {
      key: 'ALL',
      title: 'Total Entities',
      val: totalCount,
      sub: 'Suppliers & Fabric Mills',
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

  return (
    <>
      <div className="bg-white/60 backdrop-blur-md border-b border-slate-900/8 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="liquid-glass-track flex items-center p-0.5 rounded-full text-[11px] font-semibold">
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
                className={`relative px-3 py-1 rounded-full cursor-pointer transition-colors ${
                  active ? 'text-slate-950' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="summaryTypeLens"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 480, damping: 36 }
                    }
                    className="liquid-glass-lens absolute inset-0 rounded-full"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onExportSummary}
          className="mac-btn-emerald px-3.5 py-1.5 rounded-full text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Summary .xlsx</span>
        </button>
      </div>

      <div className="flex-1 overflow-auto thin-scroll p-4 md:p-5">
        <div className="space-y-4 max-w-6xl mx-auto">
          {/* 4 Clickable KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            {kpiCards.map((card) => {
              const active = kpiFilter === card.key;
              return (
                <button
                  key={card.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeKpiFilter(active && card.key !== 'ALL' ? 'ALL' : card.key)}
                  className={`text-left p-4 rounded-[22px] liquid-glass transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 active:scale-[0.985] cursor-pointer ${
                    active ? 'ring-2 ring-[#0071e3] bg-white/95' : 'hover:bg-white/90'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-slate-500">{card.title}</div>
                  <div className={`text-2xl font-bold font-mono tabular-nums mt-1 ${card.accent}`}>
                    {card.val}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{card.sub}</div>
                </button>
              );
            })}
          </div>

          {/* Exact Excel Gold-Header Summary Table */}
          <div className="overflow-x-auto rounded-[20px] shadow-md border border-white/85 bg-white/88 backdrop-blur-md">
            <table className="excel-summary-table w-full border-collapse">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Supplier / Mill</th>
                  <th>Item</th>
                  <th className="min-w-[164px]">PI No.</th>
                  <th>Ready Date</th>
                  <th>Inhouse Status</th>
                  <th className="min-w-[140px]">Payment Status</th>
                  <th>Alerts / Quick Action</th>
                </tr>
              </thead>
              <tbody>
                {displayList.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500 bg-white">
                      No suppliers or fabric mills match the current summary filter.
                    </td>
                  </tr>
                ) : (
                  displayList.map((e) => (
                    <tr
                      key={`${e.entityType}-${e.name}`}
                      className={e.isInhouse ? 'excel-row-inhouse' : 'excel-row-pending'}
                    >
                      <td className="font-semibold text-[11px] text-slate-600">
                        {e.type === 'fabric' ? 'Fabric' : 'Trims'}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => onOpenRightPanel(e.entityType, e.name, 'inDate')}
                          className="font-bold text-slate-900 hover:text-blue-700 hover:underline cursor-pointer text-left"
                        >
                          {e.name}
                        </button>
                      </td>
                      <td>{e.item}</td>
                      <td className="p-0">
                        <input
                          type="text"
                          aria-label={`PI number for ${e.name}`}
                          title={e.piNo}
                          style={{
                            minWidth: `${Math.min(Math.max(String(e.piNo ?? '').length + 4, 16), 36)}ch`,
                          }}
                          value={e.piNo}
                          onChange={(ev) =>
                            onUpdateProfileField(e.entityType, e.name, 'piNo', ev.target.value)
                          }
                          className="w-full h-full px-2.5 py-1 bg-transparent font-mono text-[11px] focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </td>
                      <td className="font-mono text-right tabular-nums">
                        {e.readyDate === 'N/A' ? 'N/A' : fmtShortDate(e.readyDate)}
                      </td>
                      <td>
                        <div className="font-medium">{e.inhouseStatusText}</div>
                        {e.inhouseSubText && (
                          <div className="text-[10px] font-mono text-slate-600 tabular-nums">
                            {e.inhouseSubText}
                          </div>
                        )}
                      </td>
                      <td className="p-0">
                        <select
                          aria-label={`Payment status for ${e.name}`}
                          value={e.paymentStatus}
                          onChange={(ev) =>
                            onUpdateProfileField(
                              e.entityType,
                              e.name,
                              'paymentStatus',
                              ev.target.value
                            )
                          }
                          className="w-full min-w-[132px] h-full px-2.5 pr-6 py-1 bg-transparent text-xs font-medium focus:bg-white focus:outline-none cursor-pointer"
                        >
                          {PAYMENT_OPTIONS.map((o) => (
                            <option key={o} value={o}>
                              {o}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          {e.missingPickup && (
                            <button
                              type="button"
                              onClick={() => onOpenRightPanel(e.entityType, e.name, 'inDate')}
                              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-100/90 border border-orange-300/80 text-orange-900 text-[10px] font-bold cursor-pointer hover:bg-orange-200 transition-colors"
                            >
                              <span className="w-2 h-2 rounded-full bg-orange-500 orange-dot-pulse" />
                              <span>Pickup</span>
                            </button>
                          )}
                          {e.etaArrived && (
                            <button
                              type="button"
                              onClick={() => onQuickMakeReq(e.entityType, e.name)}
                              className="mac-btn-primary px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer"
                            >
                              Make Req
                            </button>
                          )}
                          {!e.isInhouse ? (
                            <button
                              type="button"
                              onClick={() => onQuickMarkInhouse(e.entityType, e.name)}
                              className="mac-btn-emerald px-2.5 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer"
                            >
                              Mark Inhouse
                            </button>
                          ) : (
                            <span className="text-[11px] font-semibold text-emerald-800">
                              Complete
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
};
