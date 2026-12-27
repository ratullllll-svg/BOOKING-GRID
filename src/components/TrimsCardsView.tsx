import React, { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { REF_DATE } from '../data/demoData';
import type {
  EntityProfile,
  EntityType,
  FabricRow,
  PaymentStatus,
  PiStatus,
  RightPanelTab,
  TrimsRow,
} from '../types';
import { fmtNum, fmtShortDate, getEntityAlerts } from '../utils/merchLogic';
import { CardLoadMoreFooter } from './CardLoadMoreFooter';
import { TrackerCard, type TrackerMetaSegment, type TrackerStageItem } from './TrackerCard';

const INITIAL_BATCH = 24;
const PI_STATUS_OPTIONS: PiStatus[] = ['Pending', 'Received', 'Checked', 'Revised', 'Approved'];
const PAYMENT_OPTIONS: PaymentStatus[] = ['LC Shared', 'RTGS Shared', 'TT Shared', 'Pending'];

interface TrimsCardsViewProps {
  rows: TrimsRow[];
  fabricRows: FabricRow[];
  supplierProfiles: Record<string, EntityProfile>;
  millProfiles: Record<string, EntityProfile>;
  selectedSet: Set<string>;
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
  onUpdateEntityProfileFields: (
    targets: Array<{ entityType: EntityType; name: string; season?: string; buyer?: string }>,
    patch: Partial<EntityProfile>,
    toastLabel?: string
  ) => void;
}

const TrimsCardsViewComponent: React.FC<TrimsCardsViewProps> = ({
  rows,
  fabricRows,
  supplierProfiles,
  millProfiles,
  selectedSet,
  onToggleRowSelect,
  onUpdateCell,
  onCycleFlag,
  onDeleteRow,
  onOpenRightPanel,
  onUpdateEntityProfileFields,
}) => {
  const [visibleCount, setVisibleCount] = useState(INITIAL_BATCH);

  useEffect(() => {
    setVisibleCount((prev) => (rows.length < prev ? INITIAL_BATCH : prev));
  }, [rows.length]);

  const visibleRows = useMemo(
    () => (rows.length > visibleCount ? rows.slice(0, visibleCount) : rows),
    [rows, visibleCount]
  );

  const alertsBySlice = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getEntityAlerts>>();
    for (let i = 0; i < visibleRows.length; i += 1) {
      const row = visibleRows[i];
      const supName = (row.supplier || 'Unassigned Supplier').trim();
      const cacheKey = `${supName}::${row.season || ''}::${row.buyer || ''}`;
      if (!map.has(cacheKey)) {
        map.set(
          cacheKey,
          getEntityAlerts(
            'supplier',
            supName,
            supplierProfiles,
            millProfiles,
            fabricRows,
            REF_DATE,
            row.season,
            row.buyer
          )
        );
      }
    }
    return map;
  }, [visibleRows, supplierProfiles, millProfiles, fabricRows]);

  if (rows.length === 0) {
    return (
      <div className="flex-1 overflow-auto p-6 flex items-center justify-center">
        <div className="tracker-card rounded-[20px] px-6 py-10 text-center max-w-sm">
          <p className="text-sm font-semibold text-slate-800">No trims items match</p>
          <p className="text-xs text-slate-500 mt-1">
            Adjust your Buyer, Season, Sampling, or search filters to view rows.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto thin-scroll p-3 bg-[#f3f5f8]">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
        {visibleRows.map((r) => {
          const supName = (r.supplier || 'Unassigned Supplier').trim();
          const sliceKey = `${supName}::${r.season || ''}::${r.buyer || ''}`;
          const alerts =
            alertsBySlice.get(sliceKey) ||
            getEntityAlerts(
              'supplier',
              supName,
              supplierProfiles,
              millProfiles,
              fabricRows,
              REF_DATE,
              r.season,
              r.buyer
            );
          const prof = alerts.profile;
          const sliceTarget = [
            { entityType: 'supplier' as const, name: supName, season: r.season, buyer: r.buyer },
          ];
          const isBooked = Boolean(r.bookingDate || r.actBookingQty > 0);
          const isPiChecked = prof.piStatus === 'Checked' || prof.piStatus === 'Approved';
          const isDocsShared = prof.docsShared === 'Yes';
          const isInhouse = Boolean(alerts.isInhouse || r.rowColor === 'green');
          const isRed = r.rowColor === 'red';

          const completedStages =
            (isBooked ? 1 : 0) + (isPiChecked ? 1 : 0) + (isDocsShared ? 1 : 0) + (isInhouse ? 1 : 0);

          const metaSegments: TrackerMetaSegment[] = [];
          if (r.season) metaSegments.push({ label: r.season, tone: 'indigo' });
          if (r.bookingDate) {
            metaSegments.push({ label: `Book ${fmtShortDate(r.bookingDate)}`, tone: 'amber' });
          }
          if (isInhouse && prof.inhouseDate) {
            metaSegments.push({ label: `Inhouse ${fmtShortDate(prof.inhouseDate)}`, tone: 'emerald' });
          } else {
            metaSegments.push({ label: `${fmtNum(r.actBookingQty || r.qty)} pcs`, tone: 'emerald' });
          }

          const warningLabel = isRed
            ? 'Flagged Issue'
            : alerts.missingPickup
              ? 'Pickup Missing'
              : alerts.etaArrived
                ? 'ETA Arrived'
                : undefined;

          const warningTone: 'rose' | 'amber' = isRed || alerts.missingPickup ? 'rose' : 'amber';

          const stages: TrackerStageItem[] = [
            {
              id: 'booked',
              label: 'Booked',
              done: isBooked,
              onToggle: () => onUpdateCell(r.id, 'bookingDate', r.bookingDate ? '' : REF_DATE),
            },
            {
              id: 'pi',
              label: `PI ${prof.piStatus}`,
              done: isPiChecked,
              onToggle: () =>
                onUpdateEntityProfileFields(sliceTarget, {
                  piStatus: isPiChecked ? 'Pending' : 'Approved',
                }),
            },
            {
              id: 'docs',
              label: 'Docs Shared',
              done: isDocsShared,
              onToggle: () =>
                onUpdateEntityProfileFields(sliceTarget, {
                  docsShared: isDocsShared ? 'No' : 'Yes',
                }),
            },
            {
              id: 'inhouse',
              label: 'Inhouse',
              done: isInhouse,
              onToggle: () =>
                onUpdateEntityProfileFields(sliceTarget, {
                  inhouseDate: isInhouse ? '' : REF_DATE,
                  reqMade: true,
                }),
            },
          ];

          const primaryTitle = r.itemCode || r.itemName || supName;

          return (
            <TrackerCard
              key={r.id}
              id={r.id}
              selected={selectedSet.has(r.id)}
              onToggleSelect={(checked) => onToggleRowSelect(r.id, checked)}
              selectLabel={`Select trim ${primaryTitle}`}
              primaryTitle={primaryTitle}
              secondaryCode={supName}
              categoryLabel={r.itemName || r.sampling || undefined}
              metaSegments={metaSegments}
              warningLabel={warningLabel}
              warningTone={warningTone}
              completedStages={completedStages}
              totalStages={4}
              isComplete={isInhouse}
              completeLabel="Completed"
              primaryActionLabel={isInhouse ? 'Completed: Clear Inhouse' : 'Mark Inhouse'}
              onPrimaryAction={() =>
                onUpdateEntityProfileFields(
                  sliceTarget,
                  { inhouseDate: isInhouse ? '' : REF_DATE, reqMade: true },
                  isInhouse
                    ? `Cleared Inhouse for ${supName}`
                    : `${supName} marked Inhouse (${REF_DATE})`
                )
              }
              quickUploadTitle={`${supName} Docs & Files`}
              onQuickUpload={() => onOpenRightPanel(supName, 'docs', r.season, r.buyer)}
              editTitle={`Edit ${supName} PI & Details`}
              onEdit={() => onOpenRightPanel(supName, 'pi', r.season, r.buyer)}
              stages={stages}
              detailsContent={
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                  <div>
                    <dt className="text-slate-500">Buyer</dt>
                    <dd className="font-semibold text-slate-900">{r.buyer || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Sampling</dt>
                    <dd className="font-semibold text-slate-900">{r.sampling || '—'}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-500">Material Description</dt>
                    <dd className="font-medium text-slate-800">{r.materialDesc || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Color</dt>
                    <dd className="font-medium text-slate-800">{r.color || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Gmts Qty</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                      {fmtNum(r.gmtsQty)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Est Booking</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                      {fmtNum(r.estBookingQty)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Act Booking</dt>
                    <dd className="font-mono font-semibold text-emerald-700 tabular-nums">
                      {fmtNum(r.actBookingQty)}
                    </dd>
                  </div>
                  {r.storeComments && (
                    <div className="col-span-2">
                      <dt className="text-slate-500">Store Comments</dt>
                      <dd className="text-slate-700">{r.storeComments}</dd>
                    </div>
                  )}
                </dl>
              }
              optionsContent={
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Buyer</span>
                    <input
                      type="text"
                      value={r.buyer}
                      onChange={(e) => onUpdateCell(r.id, 'buyer', e.target.value)}
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 text-slate-900 font-medium focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Season</span>
                    <input
                      type="text"
                      value={r.season}
                      onChange={(e) => onUpdateCell(r.id, 'season', e.target.value)}
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 text-slate-900 font-medium focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Sampling</span>
                    <input
                      type="text"
                      value={r.sampling}
                      onChange={(e) => onUpdateCell(r.id, 'sampling', e.target.value)}
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 text-slate-900 font-medium focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Act Booking Qty</span>
                    <input
                      type="number"
                      step="any"
                      value={r.actBookingQty}
                      onChange={(e) =>
                        onUpdateCell(r.id, 'actBookingQty', Number(e.target.value) || 0)
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Booking Date</span>
                    <input
                      type="date"
                      value={r.bookingDate || ''}
                      onChange={(e) => onUpdateCell(r.id, 'bookingDate', e.target.value)}
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Ready Date</span>
                    <input
                      type="date"
                      value={prof.actReadyDate || ''}
                      onChange={(e) =>
                        onUpdateEntityProfileFields(sliceTarget, {
                          actReadyDate: e.target.value,
                        })
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">PI Status</span>
                    <select
                      value={prof.piStatus}
                      onChange={(e) =>
                        onUpdateEntityProfileFields(sliceTarget, {
                          piStatus: e.target.value as PiStatus,
                        })
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-semibold text-slate-900 cursor-pointer focus:outline-none focus:border-slate-900"
                    >
                      {PI_STATUS_OPTIONS.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Payment Status</span>
                    <select
                      value={prof.paymentStatus}
                      onChange={(e) =>
                        onUpdateEntityProfileFields(sliceTarget, {
                          paymentStatus: e.target.value as PaymentStatus,
                        })
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-semibold text-slate-900 cursor-pointer focus:outline-none focus:border-slate-900"
                    >
                      {PAYMENT_OPTIONS.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Inhouse Date</span>
                    <input
                      type="date"
                      value={prof.inhouseDate || ''}
                      onChange={(e) =>
                        onUpdateEntityProfileFields(sliceTarget, {
                          inhouseDate: e.target.value,
                          reqMade: Boolean(e.target.value) || prof.reqMade,
                        })
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Store Comments</span>
                    <input
                      type="text"
                      value={r.storeComments}
                      onChange={(e) => onUpdateCell(r.id, 'storeComments', e.target.value)}
                      placeholder="Add notes..."
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <div className="col-span-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenRightPanel(supName, 'pi', r.season, r.buyer)}
                      className="h-[32px] px-2.5 rounded-lg bg-white border border-slate-200 text-[#005bb5] font-semibold hover:bg-blue-50 cursor-pointer whitespace-nowrap"
                    >
                      PI &amp; Docs
                    </button>
                    <button
                      type="button"
                      onClick={() => onCycleFlag(r.id)}
                      className="h-[32px] flex-1 px-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100 cursor-pointer"
                    >
                      Flag: {r.rowColor === 'green' ? 'Green' : r.rowColor === 'red' ? 'Red' : 'Default'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRow(r.id)}
                      aria-label={`Delete trim ${primaryTitle}`}
                      title="Delete row"
                      className="h-[32px] w-[32px] rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 inline-flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              }
            />
          );
        })}
      </div>
      <CardLoadMoreFooter
        total={rows.length}
        visible={visibleRows.length}
        batchSize={INITIAL_BATCH}
        onLoadMore={() => setVisibleCount((prev) => prev + INITIAL_BATCH)}
        onShowAll={() => setVisibleCount(rows.length)}
      />
    </div>
  );
};

export const TrimsCardsView = React.memo(TrimsCardsViewComponent);

