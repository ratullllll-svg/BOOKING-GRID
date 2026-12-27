import React, { useEffect, useMemo, useState } from 'react';
import type {
  DocsSharedStatus,
  EntityProfile,
  EntityType,
  PaymentStatus,
  PiEbsStatus,
  PiStatus,
  RightPanelTab,
  SummaryEntity,
} from '../types';
import { fmtNum, fmtShortDate } from '../utils/merchLogic';
import { CardLoadMoreFooter } from './CardLoadMoreFooter';
import type { SummaryTargetEntity } from './SummaryDashboardView';
import { TrackerCard, type TrackerMetaSegment, type TrackerStageItem } from './TrackerCard';

const INITIAL_BATCH = 24;

const PAYMENT_OPTIONS: PaymentStatus[] = ['LC Shared', 'RTGS Shared', 'TT Shared', 'Pending'];
const PI_STATUS_OPTIONS: PiStatus[] = ['Pending', 'Received', 'Checked', 'Revised', 'Approved'];
const EBS_OPTIONS: PiEbsStatus[] = ['Pending', 'Done', 'N/A'];
const DOCS_OPTIONS: DocsSharedStatus[] = ['Yes', 'No', 'Partial'];

interface SummaryCardsViewProps {
  entities: SummaryEntity[];
  isSeparated: boolean;
  selectedSet: Set<string>;
  onToggleSelectKey: (key: string, checked: boolean) => void;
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
  resolveTargets: (row: SummaryEntity) => SummaryTargetEntity[];
}

const SummaryCardsViewComponent: React.FC<SummaryCardsViewProps> = ({
  entities,
  isSeparated,
  selectedSet,
  onToggleSelectKey,
  onOpenRightPanel,
  onUpdateProfileFieldsForTargets,
  onQuickMakeReqForTargets,
  onQuickMarkInhouseForTargets,
  onQuickClearInhouseForTargets,
  resolveTargets,
}) => {
  const [visibleCount, setVisibleCount] = useState(INITIAL_BATCH);

  useEffect(() => {
    setVisibleCount((prev) => (entities.length < prev ? INITIAL_BATCH : prev));
  }, [entities.length]);

  const visibleEntities = useMemo(
    () => (entities.length > visibleCount ? entities.slice(0, visibleCount) : entities),
    [entities, visibleCount]
  );

  if (entities.length === 0) {
    return (
      <div className="flex-1 overflow-auto p-6 flex items-center justify-center">
        <div className="tracker-card rounded-[20px] px-6 py-10 text-center max-w-sm">
          <p className="text-sm font-semibold text-slate-800">No suppliers or mills match</p>
          <p className="text-xs text-slate-500 mt-1">
            Adjust your filter or Buyer pills below to see summary cards.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto thin-scroll p-3 bg-[#f3f5f8]">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
        {visibleEntities.map((e) => {
          const targets = resolveTargets(e);
          const isBooked = e.rowCount > 0;
          const isPiApproved = e.piStatus === 'Checked' || e.piStatus === 'Approved';
          const isDocsReady = e.docsShared === 'Yes' || e.paymentStatus !== 'Pending';
          const isInhouse = e.isInhouse;
          const completedStages =
            (isBooked ? 1 : 0) + (isPiApproved ? 1 : 0) + (isDocsReady ? 1 : 0) + (isInhouse ? 1 : 0);

          const metaSegments: TrackerMetaSegment[] = [];
          if (e.season) metaSegments.push({ label: e.season, tone: 'indigo' });
          if (e.eta) {
            metaSegments.push({ label: `ETA ${fmtShortDate(e.eta)}`, tone: 'amber' });
          } else if (e.readyDate) {
            metaSegments.push({ label: `Ready ${fmtShortDate(e.readyDate)}`, tone: 'amber' });
          }
          if (e.piNo) {
            metaSegments.push({ label: `PI ${e.piNo}`, tone: 'emerald' });
          } else if (e.inhouseDate) {
            metaSegments.push({ label: `Inhouse ${fmtShortDate(e.inhouseDate)}`, tone: 'emerald' });
          }

          const warningLabel = e.missingPickup
            ? 'Pickup Missing'
            : e.etaArrived
              ? 'ETA Arrived'
              : undefined;

          const stages: TrackerStageItem[] = [
            { id: 'booked', label: `${e.rowCount} rows`, done: isBooked },
            {
              id: 'pi',
              label: `PI ${e.piStatus}`,
              done: isPiApproved,
              onToggle: () =>
                onUpdateProfileFieldsForTargets(targets, {
                  piStatus: isPiApproved ? 'Pending' : 'Approved',
                }),
            },
            {
              id: 'docs',
              label: 'Docs / Pay',
              done: isDocsReady,
              onToggle: () =>
                onUpdateProfileFieldsForTargets(targets, {
                  docsShared: e.docsShared === 'Yes' ? 'No' : 'Yes',
                }),
            },
            {
              id: 'inhouse',
              label: 'Inhouse',
              done: isInhouse,
              onToggle: () => {
                if (isInhouse) onQuickClearInhouseForTargets(targets);
                else onQuickMarkInhouseForTargets(targets);
              },
            },
          ];

          return (
            <TrackerCard
              key={e.key}
              id={e.key}
              selected={selectedSet.has(e.key)}
              onToggleSelect={(checked) => onToggleSelectKey(e.key, checked)}
              selectLabel={`Select ${e.name} ${e.season} ${e.buyer}`}
              primaryTitle={e.name}
              secondaryCode={e.type === 'fabric' ? 'Fabric Mill' : 'Trims'}
              categoryLabel={e.buyer || undefined}
              metaSegments={metaSegments}
              warningLabel={warningLabel}
              warningTone={e.missingPickup ? 'rose' : 'amber'}
              completedStages={completedStages}
              totalStages={4}
              isComplete={isInhouse}
              completeLabel="Completed"
              primaryActionLabel={e.etaArrived ? 'Check & Make Req' : 'Done: Mark Inhouse'}
              onPrimaryAction={() => {
                if (isInhouse) onQuickClearInhouseForTargets(targets);
                else if (e.etaArrived) onQuickMakeReqForTargets(targets);
                else onQuickMarkInhouseForTargets(targets);
              }}
              quickUploadTitle={`Open Docs for ${e.name}`}
              onQuickUpload={() =>
                onOpenRightPanel(
                  e.entityType,
                  e.name,
                  'docs',
                  isSeparated ? e.season : undefined,
                  isSeparated ? e.buyer : undefined
                )
              }
              editTitle={`Edit all details for ${e.name}`}
              onEdit={() =>
                onOpenRightPanel(
                  e.entityType,
                  e.name,
                  'inDate',
                  isSeparated ? e.season : undefined,
                  isSeparated ? e.buyer : undefined
                )
              }
              stages={stages}
              detailsContent={
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                  <div>
                    <dt className="text-slate-500">Item</dt>
                    <dd className="font-semibold text-slate-900">{e.item || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Status</dt>
                    <dd className="font-semibold text-slate-900">{e.inhouseStatusText}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Book Qty</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                      {fmtNum(e.totalBookQty)} {e.qtyUnit}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Rec Qty</dt>
                    <dd className="font-mono font-semibold text-emerald-700 tabular-nums">
                      {fmtNum(e.totalRecQty)} {e.qtyUnit}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Payment</dt>
                    <dd className="font-medium text-slate-800">{e.paymentStatus}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Docs Shared</dt>
                    <dd className="font-medium text-slate-800">{e.docsShared}</dd>
                  </div>
                </dl>
              }
              optionsContent={
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">PI No</span>
                    <input
                      type="text"
                      value={e.piNo}
                      onChange={(ev) =>
                        onUpdateProfileFieldsForTargets(targets, { piNo: ev.target.value })
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">PI Status</span>
                    <select
                      value={e.piStatus}
                      onChange={(ev) =>
                        onUpdateProfileFieldsForTargets(targets, {
                          piStatus: ev.target.value as PiStatus,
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
                      value={e.paymentStatus}
                      onChange={(ev) =>
                        onUpdateProfileFieldsForTargets(targets, {
                          paymentStatus: ev.target.value as PaymentStatus,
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
                    <span className="text-slate-500 font-medium">Docs Shared</span>
                    <select
                      value={e.docsShared}
                      onChange={(ev) =>
                        onUpdateProfileFieldsForTargets(targets, {
                          docsShared: ev.target.value as DocsSharedStatus,
                        })
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-semibold text-slate-900 cursor-pointer focus:outline-none focus:border-slate-900"
                    >
                      {DOCS_OPTIONS.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Booking Date</span>
                    <input
                      type="date"
                      value={e.bookingDate || ''}
                      onChange={(ev) =>
                        onUpdateProfileFieldsForTargets(targets, {
                          bookingDate: ev.target.value,
                        })
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Est. Ready Date</span>
                    <input
                      type="date"
                      value={e.estReadyDate || ''}
                      onChange={(ev) =>
                        onUpdateProfileFieldsForTargets(targets, {
                          estReadyDate: ev.target.value,
                        })
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Act. Ready Date</span>
                    <input
                      type="date"
                      value={e.actReadyDate || ''}
                      onChange={(ev) =>
                        onUpdateProfileFieldsForTargets(targets, {
                          actReadyDate: ev.target.value,
                        })
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">ETA</span>
                    <input
                      type="date"
                      value={e.eta || ''}
                      onChange={(ev) =>
                        onUpdateProfileFieldsForTargets(targets, { eta: ev.target.value })
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Inhouse Date</span>
                    <input
                      type="date"
                      value={e.inhouseDate || ''}
                      onChange={(ev) => {
                        const val = ev.target.value;
                        if (val) onQuickMarkInhouseForTargets(targets, val);
                        else onQuickClearInhouseForTargets(targets);
                      }}
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">PI EBS Entry</span>
                    <select
                      value={e.piEbsStatus}
                      onChange={(ev) =>
                        onUpdateProfileFieldsForTargets(targets, {
                          piEbsStatus: ev.target.value as PiEbsStatus,
                        })
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-semibold text-slate-900 cursor-pointer focus:outline-none focus:border-slate-900"
                    >
                      {EBS_OPTIONS.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              }
            />
          );
        })}
      </div>
      <CardLoadMoreFooter
        total={entities.length}
        visible={visibleEntities.length}
        batchSize={INITIAL_BATCH}
        onLoadMore={() => setVisibleCount((prev) => prev + INITIAL_BATCH)}
        onShowAll={() => setVisibleCount(entities.length)}
      />
    </div>
  );
};

export const SummaryCardsView = React.memo(SummaryCardsViewComponent);

