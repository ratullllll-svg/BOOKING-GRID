import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCheck, FileSpreadsheet, UploadCloud, X } from 'lucide-react';
import { DEFAULT_BUYERS, DEFAULT_SAMPLINGS, DEFAULT_SEASONS } from '../data/demoData';
import type {
  ImportConfirmOptions,
  ImportMergeMode,
  ImportRowAssignment,
  ImportTargetType,
  PendingImportData,
  TestReportAccount,
} from '../types';
import { detectRowBuyerSeasonSampling } from '../utils/merchLogic';
import { detectAccountFromSheetName } from '../utils/testReportLogic';
import { GlassModal } from './GlassModal';

interface ImportModalProps {
  open: boolean;
  pendingData: PendingImportData | null;
  activeTestAccount: TestReportAccount;
  activeBuyerFilter: string;
  activeSeasonFilter: string;
  activeSamplingFilter: string;
  onClose: () => void;
  onSelectFile: (file: File) => void;
  onConfirmImport: (options: ImportConfirmOptions) => void;
}

interface FlattenedImportRow {
  sheetName: string;
  headers: string[];
  raw: Record<string, string>;
  detected: ImportRowAssignment;
  sheetAccount: TestReportAccount | null;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  open,
  pendingData,
  activeTestAccount,
  activeBuyerFilter,
  activeSeasonFilter,
  activeSamplingFilter,
  onClose,
  onSelectFile,
  onConfirmImport,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<ImportTargetType>('fabric');
  const [mergeMode, setMergeMode] = useState<ImportMergeMode>('append');
  const [selectedSections, setSelectedSections] = useState<string[]>([]);

  const initialDefaultBuyer =
    activeBuyerFilter !== 'ALL' ? activeBuyerFilter : "Levi's";
  const initialDefaultSeason =
    activeSeasonFilter !== 'ALL' ? activeSeasonFilter : 'H2 2027';

  const [defaultBuyer, setDefaultBuyer] = useState<string>(initialDefaultBuyer);
  const [defaultSeason, setDefaultSeason] = useState<string>(initialDefaultSeason);
  const [defaultSampling, setDefaultSampling] = useState<string>(
    activeSamplingFilter !== 'ALL' ? activeSamplingFilter : 'Proto'
  );
  const [rowAssignments, setRowAssignments] = useState<ImportRowAssignment[]>([]);
  const [manualFlags, setManualFlags] = useState<
    Array<{ buyer?: boolean; season?: boolean; sampling?: boolean }>
  >([]);

  const sectionColumn = useMemo(() => {
    if (!pendingData) return null;
    return pendingData.headers.find((h) => h.toLowerCase() === 'section') || null;
  }, [pendingData]);

  const allSections = useMemo(() => {
    if (!pendingData || !sectionColumn) return [];
    return Array.from(
      new Set(pendingData.rows.map((r) => r[sectionColumn]).filter(Boolean))
    );
  }, [pendingData, sectionColumn]);

  const flattenedRows = useMemo<FlattenedImportRow[]>(() => {
    if (!pendingData) return [];
    const sheets =
      target === 'testReports' && pendingData.sheets && pendingData.sheets.length > 0
        ? pendingData.sheets.filter((s) => s.headers.length > 0 && s.rows.length > 0)
        : [
            {
              name: pendingData.fileName,
              headers: pendingData.headers,
              rows: pendingData.rows,
            },
          ];

    const out: FlattenedImportRow[] = [];
    for (const s of sheets) {
      const detectedList = detectRowBuyerSeasonSampling(s.headers, s.rows);
      const sheetAcct = detectAccountFromSheetName(s.name);
      s.rows.forEach((raw, idx) => {
        out.push({
          sheetName: s.name,
          headers: s.headers,
          raw,
          detected: detectedList[idx] || { buyer: '', season: '', sampling: '' },
          sheetAccount: sheetAcct,
        });
      });
    }
    return out;
  }, [pendingData, target]);

  // Reset modal controls when a new file is loaded
  useEffect(() => {
    if (!pendingData) return;
    const nextTarget = pendingData.detectedType;
    setTarget(nextTarget);
    setMergeMode(pendingData.initialMergeMode || 'append');
    setSelectedSections(allSections);

    const defBuyer =
      activeBuyerFilter !== 'ALL'
        ? activeBuyerFilter
        : nextTarget === 'testReports'
          ? activeTestAccount
          : "Levi's";
    const defSeason =
      activeSeasonFilter !== 'ALL'
        ? activeSeasonFilter
        : nextTarget === 'trims' || nextTarget === 'trimchart'
          ? 'S3 2027'
          : 'H2 2027';
    const defSampling =
      activeSamplingFilter !== 'ALL'
        ? activeSamplingFilter
        : nextTarget === 'testReports'
          ? 'Lab Test'
          : 'Proto';

    setDefaultBuyer(defBuyer);
    setDefaultSeason(defSeason);
    setDefaultSampling(defSampling);
  }, [
    pendingData,
    allSections,
    activeTestAccount,
    activeBuyerFilter,
    activeSeasonFilter,
    activeSamplingFilter,
  ]);

  // Re-initialize per-row Buyer / Season / Sampling when target or file rows change
  useEffect(() => {
    if (!pendingData) {
      setRowAssignments([]);
      setManualFlags([]);
      return;
    }
    setRowAssignments(
      flattenedRows.map((item) => ({
        buyer:
          item.detected.buyer ||
          (target === 'testReports' && item.sheetAccount ? item.sheetAccount : defaultBuyer),
        season: item.detected.season || defaultSeason,
        sampling: item.detected.sampling || defaultSampling,
      }))
    );
    setManualFlags(
      flattenedRows.map((item) => ({
        buyer: Boolean(item.detected.buyer),
        season: Boolean(item.detected.season),
        sampling: Boolean(item.detected.sampling),
      }))
    );
    // Intentionally only rebuild row assignments when file or target changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingData, target, flattenedRows.length]);

  const handleDefaultChange = (field: keyof ImportRowAssignment, val: string) => {
    if (field === 'buyer') setDefaultBuyer(val);
    if (field === 'season') setDefaultSeason(val);
    if (field === 'sampling') setDefaultSampling(val);

    setRowAssignments((prev) =>
      prev.map((row, idx) =>
        manualFlags[idx]?.[field] ? row : { ...row, [field]: val }
      )
    );
  };

  const handleRowFieldChange = (
    idx: number,
    field: keyof ImportRowAssignment,
    val: string
  ) => {
    setManualFlags((prev) => {
      const next = [...prev];
      next[idx] = { ...(next[idx] || {}), [field]: true };
      return next;
    });
    setRowAssignments((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  };

  const handleApplyDefaultsToAllRows = () => {
    setRowAssignments((prev) =>
      prev.map((row) => ({
        buyer: defaultBuyer.trim() || row.buyer,
        season: defaultSeason.trim() || row.season,
        sampling: defaultSampling.trim() || row.sampling,
      }))
    );
    setManualFlags(flattenedRows.map(() => ({})));
  };

  const previewCols = pendingData ? pendingData.headers.slice(0, 4) : [];
  const multiSheet =
    target === 'testReports' &&
    Boolean(pendingData?.sheets && pendingData.sheets.filter((s) => s.rows.length > 0).length > 1);

  const toggleSection = (sec: string, checked: boolean) => {
    setSelectedSections((prev) =>
      checked ? Array.from(new Set([...prev, sec])) : prev.filter((s) => s !== sec)
    );
  };

  return (
    <GlassModal
      open={open}
      onClose={onClose}
      ariaLabel="Smart Excel or CSV Import"
      maxWidthClass="max-w-5xl"
      panelClassName="max-h-[90vh] flex flex-col"
    >
      <div className="px-5 py-3.5 border-b border-slate-900/8 flex items-center justify-between bg-white/45 shrink-0">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#0071e3]" />
            <h2 className="text-xs font-bold text-slate-900">
              Smart Excel / CSV Import — Buyer, Season &amp; Sampling Assignment
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close import modal"
            onClick={onClose}
            className="w-7 h-7 rounded-full mac-btn-glass flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto thin-scroll space-y-4 flex-1 text-xs">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onSelectFile(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full border-2 border-dashed border-slate-300/90 hover:border-[#0071e3] bg-white/70 hover:bg-white/95 rounded-[20px] p-5 text-center cursor-pointer transition-all"
          >
            <UploadCloud className="w-7 h-7 text-[#0071e3] mx-auto mb-1.5" />
            <p className="font-semibold text-slate-800">
              Click to select or drag &amp; drop .XLSX, .XLS, or .CSV
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Enter Buyer, Season &amp; Sampling individually for each imported row or apply defaults in one click
            </p>
          </button>

          {pendingData && (
            <div className="space-y-3">
              {/* Target & Mode Header */}
              <div className="rounded-2xl border border-blue-200/90 bg-blue-50/85 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-blue-950">{pendingData.fileName}</div>
                  <div className="text-[11px] text-blue-700 font-mono tabular-nums">
                    {flattenedRows.length} rows ready · Auto-detected:{' '}
                    {pendingData.detectedType.toUpperCase()}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Import target grid"
                    value={target}
                    onChange={(e) => setTarget(e.target.value as ImportTargetType)}
                    className="rounded-full px-3 py-1 mac-input text-xs font-semibold cursor-pointer"
                  >
                    <option value="testReports">
                      Target: Test Reports (Levi&apos;s / Orbico / Liverpool)
                    </option>
                    <option value="fabric">Target: Fabric Grid</option>
                    <option value="trims">Target: Trims Grid (AAA)</option>
                    <option value="trimchart">Target: Trim Chart AA</option>
                  </select>
                  <select
                    aria-label="Import merge mode"
                    value={mergeMode}
                    onChange={(e) => setMergeMode(e.target.value as ImportMergeMode)}
                    className="rounded-full px-3 py-1 mac-input text-xs font-semibold cursor-pointer"
                  >
                    <option value="append">Append Rows</option>
                    <option value="replace">Replace Grid</option>
                  </select>
                </div>
              </div>

              {/* Batch Defaults & Quick Fill Bar */}
              <div className="rounded-2xl border border-slate-900/10 bg-white/85 px-3.5 py-2.5 flex flex-wrap items-end gap-2.5">
                <div className="flex-1 min-w-[130px]">
                  <label
                    htmlFor="importDefaultBuyer"
                    className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1"
                  >
                    Default Buyer
                  </label>
                  <input
                    id="importDefaultBuyer"
                    type="text"
                    list="import-buyer-opts"
                    value={defaultBuyer}
                    onChange={(e) => handleDefaultChange('buyer', e.target.value)}
                    placeholder="e.g. Levi's, Orbico..."
                    className="w-full h-[30px] px-2.5 rounded-xl mac-input text-xs font-semibold"
                  />
                </div>
                <div className="flex-1 min-w-[120px]">
                  <label
                    htmlFor="importDefaultSeason"
                    className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1"
                  >
                    Default Season
                  </label>
                  <input
                    id="importDefaultSeason"
                    type="text"
                    list="import-season-opts"
                    value={defaultSeason}
                    onChange={(e) => handleDefaultChange('season', e.target.value)}
                    placeholder="e.g. H2 2027, SS27..."
                    className="w-full h-[30px] px-2.5 rounded-xl mac-input text-xs font-semibold"
                  />
                </div>
                <div className="flex-1 min-w-[130px]">
                  <label
                    htmlFor="importDefaultSampling"
                    className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1"
                  >
                    Default Sampling
                  </label>
                  <input
                    id="importDefaultSampling"
                    type="text"
                    list="import-sampling-opts"
                    value={defaultSampling}
                    onChange={(e) => handleDefaultChange('sampling', e.target.value)}
                    placeholder="e.g. Proto, Fit, SMS, PP..."
                    className="w-full h-[30px] px-2.5 rounded-xl mac-input text-xs font-semibold"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyDefaultsToAllRows}
                  className="h-[30px] px-3.5 rounded-full mac-btn-glass text-[#005bb5] text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Apply to All Rows</span>
                </button>
              </div>

              {target === 'trimchart' && sectionColumn && allSections.length > 0 && (
                <div className="bg-amber-50/85 border border-amber-200 rounded-2xl p-3">
                  <div className="text-[11px] font-bold text-amber-900 mb-1.5">
                    Filter Trim Chart Sections to Import:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {allSections.map((sec) => (
                      <label
                        key={sec}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-amber-300 text-[11px] font-medium cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedSections.includes(sec)}
                          onChange={(e) => toggleSection(sec, e.target.checked)}
                        />
                        <span>{sec}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Per-Row Manual Entry Table */}
              <div className="border border-slate-900/10 rounded-2xl overflow-auto max-h-[320px] thin-scroll bg-white/95">
                <table className="w-full text-[11px] border-collapse">
                  <thead className="bg-slate-100 text-slate-700 sticky top-0 z-10">
                    <tr>
                      <th className="p-2 text-center border-b border-r w-10">#</th>
                      {multiSheet && (
                        <th className="p-2 text-left border-b border-r min-w-[90px]">Sheet</th>
                      )}
                      <th className="p-2 text-left border-b border-r bg-blue-50/90 text-blue-950 min-w-[130px]">
                        Buyer (Manual Entry)
                      </th>
                      <th className="p-2 text-left border-b border-r bg-blue-50/90 text-blue-950 min-w-[120px]">
                        Season (Manual Entry)
                      </th>
                      <th className="p-2 text-left border-b border-r bg-blue-50/90 text-blue-950 min-w-[130px]">
                        Sampling (Manual Entry)
                      </th>
                      {previewCols.map((c) => (
                        <th key={c} className="p-2 text-left border-b border-r min-w-[110px]">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {flattenedRows.map((item, idx) => {
                      const assign = rowAssignments[idx] || {
                        buyer: defaultBuyer,
                        season: defaultSeason,
                        sampling: defaultSampling,
                      };
                      const rowCols = item.headers.slice(0, 4);
                      return (
                        <tr key={idx} data-testid={`import-assign-row-${idx}`}>
                          <td className="p-1.5 text-center border-r font-mono text-slate-500 tabular-nums">
                            {idx + 1}
                          </td>
                          {multiSheet && (
                            <td className="p-1.5 border-r font-medium text-slate-700 truncate max-w-[110px]">
                              {item.sheetName}
                            </td>
                          )}
                          <td className="p-1 border-r bg-blue-50/25">
                            <input
                              type="text"
                              list="import-buyer-opts"
                              aria-label={`Row ${idx + 1} Buyer`}
                              value={assign.buyer}
                              onChange={(e) =>
                                handleRowFieldChange(idx, 'buyer', e.target.value)
                              }
                              className="w-full h-[26px] px-2 rounded border border-slate-300/80 bg-white text-[11px] font-semibold focus:outline-none focus:border-[#0071e3]"
                            />
                          </td>
                          <td className="p-1 border-r bg-blue-50/25">
                            <input
                              type="text"
                              list="import-season-opts"
                              aria-label={`Row ${idx + 1} Season`}
                              value={assign.season}
                              onChange={(e) =>
                                handleRowFieldChange(idx, 'season', e.target.value)
                              }
                              className="w-full h-[26px] px-2 rounded border border-slate-300/80 bg-white text-[11px] font-medium focus:outline-none focus:border-[#0071e3]"
                            />
                          </td>
                          <td className="p-1 border-r bg-blue-50/25">
                            <input
                              type="text"
                              list="import-sampling-opts"
                              aria-label={`Row ${idx + 1} Sampling`}
                              value={assign.sampling}
                              onChange={(e) =>
                                handleRowFieldChange(idx, 'sampling', e.target.value)
                              }
                              className="w-full h-[26px] px-2 rounded border border-slate-300/80 bg-white text-[11px] font-semibold text-[#005bb5] focus:outline-none focus:border-[#0071e3]"
                            />
                          </td>
                          {rowCols.map((c) => (
                            <td
                              key={c}
                              className="p-2 border-r truncate max-w-[140px] text-slate-700"
                              title={item.raw[c]}
                            >
                              {item.raw[c]}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-900/8 bg-white/45 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-500">
            Tip: Each row&apos;s Buyer, Season &amp; Sampling creates its matching workspace section automatically.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-full mac-btn-glass text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!pendingData || flattenedRows.length === 0}
              onClick={() =>
                onConfirmImport({
                  target,
                  mergeMode,
                  allowedSections: selectedSections,
                  defaultBuyer: defaultBuyer.trim(),
                  defaultSeason: defaultSeason.trim(),
                  defaultSampling: defaultSampling.trim(),
                  rowAssignments,
                  testReportFallbackAccount: activeTestAccount,
                })
              }
              className="px-5 py-1.5 rounded-full mac-btn-primary disabled:opacity-40 text-xs font-semibold cursor-pointer"
            >
              Import Rows
            </button>
          </div>
        </div>

        <datalist id="import-buyer-opts">
          {DEFAULT_BUYERS.map((b) => (
            <option key={b} value={b} />
          ))}
        </datalist>
        <datalist id="import-season-opts">
          {DEFAULT_SEASONS.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <datalist id="import-sampling-opts">
          {DEFAULT_SAMPLINGS.map((sm) => (
            <option key={sm} value={sm} />
          ))}
        </datalist>
    </GlassModal>
  );
};
