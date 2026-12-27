import React, { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type {
  TestPackageOption,
  TestReportRow,
  TestResultOption,
} from '../types';
import { fmtShortDate } from '../utils/merchLogic';
import { TEST_PACKAGE_OPTIONS, TEST_RESULT_OPTIONS } from '../utils/testReportLogic';
import { CardLoadMoreFooter } from './CardLoadMoreFooter';
import { TrackerCard, type TrackerMetaSegment, type TrackerStageItem } from './TrackerCard';

const INITIAL_BATCH = 24;

interface TestReportsCardsViewProps {
  rows: TestReportRow[];
  selectedSet: Set<string>;
  onToggleRowSelect: (rowId: string, checked: boolean) => void;
  onUpdateCell: <K extends keyof TestReportRow>(
    rowId: string,
    field: K,
    value: TestReportRow[K]
  ) => void;
  onCycleFlag: (rowId: string) => void;
  onDeleteRow: (rowId: string) => void;
}

const TestReportsCardsViewComponent: React.FC<TestReportsCardsViewProps> = ({
  rows,
  selectedSet,
  onToggleRowSelect,
  onUpdateCell,
  onCycleFlag,
  onDeleteRow,
}) => {
  const [visibleCount, setVisibleCount] = useState(INITIAL_BATCH);

  useEffect(() => {
    setVisibleCount((prev) => (rows.length < prev ? INITIAL_BATCH : prev));
  }, [rows.length]);

  const visibleRows = useMemo(
    () => (rows.length > visibleCount ? rows.slice(0, visibleCount) : rows),
    [rows, visibleCount]
  );

  if (rows.length === 0) {
    return (
      <div className="flex-1 overflow-auto p-6 flex items-center justify-center">
        <div className="tracker-card rounded-[20px] px-6 py-10 text-center max-w-sm">
          <p className="text-sm font-semibold text-slate-800">No test reports match</p>
          <p className="text-xs text-slate-500 mt-1">
            Switch account pills below or clear your filters to view lab test reports.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto thin-scroll p-3 bg-[#f3f5f8]">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
        {visibleRows.map((row) => {
          const gPkg = Boolean(row.garmentPackage);
          const gRes = row.garmentTestResult === 'ACCEPTED';
          const fPkg = Boolean(row.fabricPackage);
          const fRes = row.fabricTestResult === 'ACCEPTED';
          const isRejected =
            row.garmentTestResult === 'REJECTED' ||
            row.garmentTestResult === 'FAIL BUT REPORT NOT PUBLISHED' ||
            row.fabricTestResult === 'REJECTED' ||
            row.fabricTestResult === 'FAIL BUT REPORT NOT PUBLISHED';
          const isPending =
            row.garmentTestResult === 'PENDING' || row.fabricTestResult === 'PENDING';

          const completedStages =
            (gPkg ? 1 : 0) + (gRes ? 1 : 0) + (fPkg ? 1 : 0) + (fRes ? 1 : 0);

          const metaSegments: TrackerMetaSegment[] = [];
          if (row.season) metaSegments.push({ label: row.season, tone: 'indigo' });
          if (row.garmentReportDate) {
            metaSegments.push({
              label: `Report ${fmtShortDate(row.garmentReportDate)}`,
              tone: 'amber',
            });
          } else if (row.labName) {
            metaSegments.push({ label: row.labName, tone: 'amber' });
          }
          if (row.mill) metaSegments.push({ label: row.mill, tone: 'emerald' });

          const warningLabel = isRejected
            ? 'Lab Test Failed / Rejected'
            : isPending
              ? 'Pending Lab Result'
              : undefined;

          const stages: TrackerStageItem[] = [
            {
              id: 'g-pkg',
              label: 'Garment Pkg',
              done: gPkg,
              onToggle: () =>
                onUpdateCell(row.id, 'garmentPackage', gPkg ? '' : 'FULL TEST'),
            },
            {
              id: 'g-res',
              label: 'Garment Pass',
              done: gRes,
              onToggle: () =>
                onUpdateCell(row.id, 'garmentTestResult', gRes ? '' : 'ACCEPTED'),
            },
            {
              id: 'f-pkg',
              label: 'Fabric Pkg',
              done: fPkg,
              onToggle: () =>
                onUpdateCell(row.id, 'fabricPackage', fPkg ? '' : 'FULL TEST'),
            },
            {
              id: 'f-res',
              label: 'Fabric Pass',
              done: fRes,
              onToggle: () =>
                onUpdateCell(row.id, 'fabricTestResult', fRes ? '' : 'ACCEPTED'),
            },
          ];

          const primaryTitle = row.pc5 || row.poNo || row.styleName || 'Test Report';
          const secondaryCode = row.poNo && row.pc5 ? `PO ${row.poNo}` : row.materialCode || undefined;
          const allAccepted = gRes && fRes;

          return (
            <TrackerCard
              key={row.id}
              id={row.id}
              selected={selectedSet.has(row.id)}
              onToggleSelect={(checked) => onToggleRowSelect(row.id, checked)}
              selectLabel={`Select test report ${primaryTitle}`}
              primaryTitle={primaryTitle}
              secondaryCode={secondaryCode}
              categoryLabel={row.sampling || row.account}
              metaSegments={metaSegments}
              warningLabel={warningLabel}
              warningTone={isRejected ? 'rose' : 'amber'}
              completedStages={completedStages}
              totalStages={4}
              isComplete={allAccepted}
              completeLabel="Accepted"
              primaryActionLabel={gRes ? 'Mark Fabric Accepted' : 'Mark Garment Accepted'}
              onPrimaryAction={() => {
                if (allAccepted) {
                  onUpdateCell(row.id, 'garmentTestResult', '');
                } else if (gRes) {
                  onUpdateCell(row.id, 'fabricTestResult', 'ACCEPTED');
                } else {
                  onUpdateCell(row.id, 'garmentTestResult', 'ACCEPTED');
                }
              }}
              stages={stages}
              detailsContent={
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                  <div>
                    <dt className="text-slate-500">Account / Buyer</dt>
                    <dd className="font-semibold text-slate-900">{row.buyer || row.account}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Style Name</dt>
                    <dd className="font-semibold text-slate-900">{row.styleName || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Wash / Color</dt>
                    <dd className="font-medium text-slate-800">{row.washColor || row.colorwayCode || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Lab</dt>
                    <dd className="font-medium text-slate-800">{row.labName || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Garment Report</dt>
                    <dd className="font-mono text-slate-900">{row.garmentReportNo || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Fabric Report</dt>
                    <dd className="font-mono text-slate-900">{row.fabricTestNo || '—'}</dd>
                  </div>
                  {(row.garmentReportRemarks || row.fabricReportRemarks) && (
                    <div className="col-span-2">
                      <dt className="text-slate-500">Remarks</dt>
                      <dd className="text-slate-700">
                        {[row.garmentReportRemarks, row.fabricReportRemarks]
                          .filter(Boolean)
                          .join(' · ')}
                      </dd>
                    </div>
                  )}
                </dl>
              }
              optionsContent={
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Garment Package</span>
                    <select
                      value={row.garmentPackage}
                      onChange={(e) =>
                        onUpdateCell(row.id, 'garmentPackage', e.target.value as TestPackageOption)
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-semibold text-slate-900 cursor-pointer focus:outline-none focus:border-slate-900"
                    >
                      {TEST_PACKAGE_OPTIONS.map((o) => (
                        <option key={o || 'empty'} value={o}>
                          {o || 'Select...'}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Garment Result</span>
                    <select
                      value={row.garmentTestResult}
                      onChange={(e) =>
                        onUpdateCell(row.id, 'garmentTestResult', e.target.value as TestResultOption)
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-semibold text-slate-900 cursor-pointer focus:outline-none focus:border-slate-900"
                    >
                      {TEST_RESULT_OPTIONS.map((o) => (
                        <option key={o || 'empty'} value={o}>
                          {o || 'Select...'}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Garment Report No</span>
                    <input
                      type="text"
                      value={row.garmentReportNo}
                      onChange={(e) => onUpdateCell(row.id, 'garmentReportNo', e.target.value)}
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Report Date</span>
                    <input
                      type="date"
                      value={row.garmentReportDate || ''}
                      onChange={(e) => onUpdateCell(row.id, 'garmentReportDate', e.target.value)}
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Fabric Package</span>
                    <select
                      value={row.fabricPackage}
                      onChange={(e) =>
                        onUpdateCell(row.id, 'fabricPackage', e.target.value as TestPackageOption)
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-semibold text-slate-900 cursor-pointer focus:outline-none focus:border-slate-900"
                    >
                      {TEST_PACKAGE_OPTIONS.map((o) => (
                        <option key={o || 'empty'} value={o}>
                          {o || 'Select...'}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Fabric Result</span>
                    <select
                      value={row.fabricTestResult}
                      onChange={(e) =>
                        onUpdateCell(row.id, 'fabricTestResult', e.target.value as TestResultOption)
                      }
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-semibold text-slate-900 cursor-pointer focus:outline-none focus:border-slate-900"
                    >
                      {TEST_RESULT_OPTIONS.map((o) => (
                        <option key={o || 'empty'} value={o}>
                          {o || 'Select...'}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Fabric Test #</span>
                    <input
                      type="text"
                      value={row.fabricTestNo}
                      onChange={(e) => onUpdateCell(row.id, 'fabricTestNo', e.target.value)}
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-slate-500 font-medium">Wash / Color</span>
                    <input
                      type="text"
                      value={row.washColor}
                      onChange={(e) => onUpdateCell(row.id, 'washColor', e.target.value)}
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5 col-span-2">
                    <span className="text-slate-500 font-medium">Garment Remarks</span>
                    <input
                      type="text"
                      value={row.garmentReportRemarks}
                      onChange={(e) => onUpdateCell(row.id, 'garmentReportRemarks', e.target.value)}
                      placeholder="Garment test notes..."
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5 col-span-2">
                    <span className="text-slate-500 font-medium">Fabric Remarks</span>
                    <input
                      type="text"
                      value={row.fabricReportRemarks}
                      onChange={(e) => onUpdateCell(row.id, 'fabricReportRemarks', e.target.value)}
                      placeholder="Fabric test notes..."
                      className="h-[32px] px-2 rounded-lg bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </label>
                  <div className="col-span-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onCycleFlag(row.id)}
                      className="h-[32px] flex-1 px-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100 cursor-pointer"
                    >
                      Flag: {row.rowColor === 'green' ? 'Green' : row.rowColor === 'red' ? 'Red' : 'Default'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRow(row.id)}
                      aria-label={`Delete test report ${primaryTitle}`}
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

export const TestReportsCardsView = React.memo(TestReportsCardsViewComponent);

