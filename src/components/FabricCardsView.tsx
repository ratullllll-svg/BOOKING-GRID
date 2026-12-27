import React, { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { REF_DATE } from '../data/demoData';
import type {
  EntityProfile,
  EntityType,
  FabricRow,
  PaymentStatus,
  PiStatus,
  ReceivingQuality,
  RightPanelTab,
} from '../types';
import { fmtNum, fmtShortDate, getEntityAlerts } from '../utils/merchLogic';
import { CardLoadMoreFooter } from './CardLoadMoreFooter';
import { TrackerCard, type TrackerMetaSegment, type TrackerStageItem } from './TrackerCard';

const INITIAL_BATCH = 24;
const PI_STATUS_OPTIONS: PiStatus[] = ['Pending', 'Received', 'Checked', 'Revised', 'Approved'];
const PAYMENT_OPTIONS: PaymentStatus[] = ['LC Shared', 'RTGS Shared', 'TT Shared', 'Pending'];

const QUALITY_OPTIONS: ReceivingQuality[] = [
  'Pass / OK',
  'Pending QC',
  'Minor Issue',
  'Hold',
  'Reject',
];

interface FabricCardsViewProps {
  rows: FabricRow[];
  allRows: FabricRow[];
  millProfiles: Record<string, EntityProfile>;
  supplierProfiles: Record<string, EntityProfile>;
  selectedSet: Set<string>;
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
  onUpdateEntityProfileFields: (
    targets: Array<{ entityType: EntityType; name: string; season?: string; buyer?: string }>,
    patch: Partial<EntityProfile>,
    toastLabel?: string
  ) => void;
}

const FabricCardsViewComponent: React.FC<FabricCardsViewProps> = ({
  rows,
  allRows,
  millProfiles,
  supplierProfiles,
  selectedSet,
  onToggleRowSelect,
  onToggleQuickInhouse,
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
      const millName = (row.mill || 'Unassigned Mill').trim();
      const cacheKey = `${millName}::${row.season || ''}::${row.buyer || ''}`;
      if (!map.has(cacheKey)) {
        map.set(
          cacheKey,
          getEntityAlerts(
            'mill',
            millName,
            supplierProfiles,
            millProfiles,
            allRows,
            REF_DATE,
            row.season,
            row.buyer
          )
        );
      }
    }
    return map;
  }, [visibleRows, supplierProfiles, millProfiles, allRows]);

  if (rows.length === 0) {
    return (
      <div className="flex-1 overflow-auto p-6 flex items-center justify-center">
        <div className="tracker-card rounded-[20px] px-6 py-10 text-center max-w-sm">
          <p className="text-sm font-semibold text-slate-800">No fabric items match</p>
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
          const millName = (r.mill || 'Unassigned Mill').trim();
          const sliceKey = `${millName}::${r.season || ''}::${r.buyer || ''}`;
          const alerts =
            alertsBySlice.get(sliceKey) ||
            getEntityAlerts(
              'mill',
              millName,
              supplierProfiles,
              millProfiles,
              allRows,
              REF_DATE,
              r.season,
              r.buyer
            );
          const prof = alerts.profile;
          const sliceTarget = [
            { entityType: 'mill' as const, name: millName, season: r.season, buyer: r.buyer },
          ];
          const isBooked = Boolean(r.bookingQty > 0 || r.materialCode || r.pc5);
          const isReady = Boolean(r.readyDate);
          const isInhouse = Boolean(r.inhouseDate);
          const isQcPass = r.receivingQuality === 'Pass / OK';
          const isRejected = r.receivingQuality === 'Reject' || r.rowColor === 'red';
          const isHold = r.receivingQuality === 'Hold' || r.receivingQuality === 'Minor Issue';

          const completedStages =
            (isBooked ? 1 : 0) + (isReady ? 1 : 0) + (isInhouse ? 1 : 0) + (isQcPass ? 1 : 0);

          const metaSegments: TrackerMetaSegment[] = [];
          if (r.season) metaSegments.push({ label: r.season, tone: 'indigo' });
          if (r.readyDate) metaSegments.push({ label: `Ready ${fmtShortDate(r.readyDate)}`, tone: 'amber' });
          if (r.inhouseDate) {
            metaSegments.push({ label: `Inhouse ${fmtShortDate(r.inhouseDate)}`, tone: 'emerald' });
          } else if (r.mill) {
            metaSegments.push({ label: r.mill, tone: 'slate' });
          }

          const warningLabel = isRejected
            ? 'QC Rejected / Issue'
            : alerts.missingPickup
              ? 'Pickup Missing'
              : alerts.etaArrived && !isInhouse
                ? 'ETA Arrived'
                : isHold
                  ? r.receivingQuality
                  : undefined;

          const warningTone: 'rose' | 'amber' = isRejected || alerts.missingPickup ? 'rose' : 'amber';

          const stages: TrackerStageItem[] = [
            {
              id: 'booked',
              label: 'Booked',
              done: isBooked,
              onToggle: () => onUpdateCell(r.id, 'bookingQty', r.bookingQty > 0 ? 0 : 100),
            },
            {
              id: 'ready',
              label: 'Ready Date',
              done: isReady,
              onToggle: () => onUpdateCell(r.id, 'readyDate', isReady ? '' : REF_DATE),
            },
            {
              id: 'inhouse',
              label: 'Inhouse',
              done: isInhouse,
              onToggle: () => onToggleQuickInhouse(r.id, !isInhouse),
            },
            {
              id: 'qc',
              label: 'QC Pass',
              done: isQcPass,
              onToggle: () =>
                onUpdateCell(r.id, 'receivingQuality', isQcPass ? 'Pending QC' : 'Pass / OK'),
            },
          ];

          const primaryTitle = r.materialCode || r.pc5 || millName;
          const secondaryCode = r.materialCode && r.pc5 ? `PC5 ${r.pc5}` : r.colorwayCode ? `CLR ${r.colorwayCode}` : undefined;

          return (
            <TrackerCard
              key={r.id}
              id={r.id}
              selected={selectedSet.has(r.id)}
              onToggleSelect={(checked) => onToggleRowSelect(r.id, checked)}
              selectLabel={`Select fabric ${primaryTitle}`}
              primaryTitle={primaryTitle}
              secondaryCode={secondaryCode}
              categoryLabel={r.sampling || r.buyer || undefined}
              metaSegments={metaSegments}
              warningLabel={warningLabel}
              warningTone={warningTone}
              completedStages={completedStages}
              totalStages={4}
              isComplete={isInhouse && isQcPass}
              completeLabel="Completed"
              primaryActionLabel={isInhouse ? 'Mark QC Pass' : 'Done: Mark Inhouse'}
              onPrimaryAction={() => {
                if (isInhouse && isQcPass) {
                  onToggleQuickInhouse(r.id, false);
                } else if (isInhouse) {
                  onUpdateCell(r.id, 'receivingQuality', 'Pass / OK');
                } else {
                  onToggleQuickInhouse(r.id, true);
                }
              }}
              quickUploadTitle={`${millName} Docs & Files`}
              onQuickUpload={() => onOpenRightPanel(millName, 'docs', r.season, r.buyer)}
              editTitle={`Edit ${millName} PI, In Date & Details`}
              onEdit={() => onOpenRightPanel(millName, 'inDate', r.season, r.buyer)}
              stages={stages}
              detailsContent={
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                  <div>
                    <dt className="text-slate-500">Buyer</dt>
                    <dd className="font-semibold text-slate-900">{r.buyer || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Mill</dt>
                    <dd className="font-semibold text-slate-900">{r.mill || '—'}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-500">Content</dt>
                    <dd className="font-medium text-slate-800">{r.contentDesc || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Look / Color</dt>
                    <dd className="font-medium text-slate-800">{r.lookColor || r.colorwayCode || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Booking Qty</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                      {fmtNum(r.bookingQty)} {r.unitsToBook || 'yds'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Received Qty</dt>
                    <dd className="font-mono font-semibold text-emerald-700 tabular-nums">
                      {r.receivingQty === '' ? '—' : fmtNum(Number(r.receivingQty))}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Received By</dt>
                    <dd className="font-medium text-slate-800">{r.receivedBy || '—'}</dd>
                  </div>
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
                    <span className="text-slate-500 font-medium">Booking Qty</span>
                    <input
                      type="number"
                      step="any"
                      value={r.bookingQty}
                      onChange={(e) =>
                        onUpdateCell(r.id, 'bookingQty', Number(e.target.value) || 0)
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Ready Date</span>
                    <input
                      type="date"
                      value={r.readyDate || ''}
                      onChange={(e) => onUpdateCell(r.id, 'readyDate', e.target.value)}
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Inhouse Date</span>
                    <input
                      type="date"
                      value={r.inhouseDate || ''}
                      onChange={(e) => onUpdateCell(r.id, 'inhouseDate', e.target.value)}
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
                    <span className="text-slate-500 font-medium">ETA</span>
                    <input
                      type="date"
                      value={prof.eta || ''}
                      onChange={(e) =>
                        onUpdateEntityProfileFields(sliceTarget, { eta: e.target.value })
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Quality</span>
                    <select
                      value={r.receivingQuality || 'Pending QC'}
                      onChange={(e) =>
                        onUpdateCell(r.id, 'receivingQuality', e.target.value as ReceivingQuality)
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 text-slate-900 font-semibold cursor-pointer focus:outline-none focus:border-slate-900"
                    >
                      {QUALITY_OPTIONS.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Received By</span>
                    <input
                      type="text"
                      value={r.receivedBy}
                      onChange={(e) => onUpdateCell(r.id, 'receivedBy', e.target.value)}
                      placeholder="Receiver..."
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Received Qty</span>
                    <input
                      type="number"
                      step="any"
                      value={r.receivingQty}
                      onChange={(e) =>
                        onUpdateCell(
                          r.id,
                          'receivingQty',
                          e.target.value === '' ? '' : Number(e.target.value)
                        )
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5 col-span-2">
                    <span className="text-slate-500 font-medium">Update Remark</span>
                    <input
                      type="text"
                      value={r.update}
                      onChange={(e) => onUpdateCell(r.id, 'update', e.target.value)}
                      placeholder="Mill status or notes..."
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <div className="col-span-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenRightPanel(millName, 'pi', r.season, r.buyer)}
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
                      aria-label={`Delete fabric ${primaryTitle}`}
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

export const FabricCardsView = React.memo(FabricCardsViewComponent);

