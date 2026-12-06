import React, { useMemo, useRef, useState, useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { FileSpreadsheet, UploadCloud, X } from 'lucide-react';
import type { ImportMergeMode, ImportTargetType, PendingImportData } from '../types';

interface ImportModalProps {
  open: boolean;
  pendingData: PendingImportData | null;
  onClose: () => void;
  onSelectFile: (file: File) => void;
  onConfirmImport: (
    target: ImportTargetType,
    mergeMode: ImportMergeMode,
    allowedSections: string[]
  ) => void;
}

const APPLE_SPRING = {
  type: 'spring' as const,
  stiffness: 400,
  damping: 32,
  mass: 0.85,
};

export const ImportModal: React.FC<ImportModalProps> = ({
  open,
  pendingData,
  onClose,
  onSelectFile,
  onConfirmImport,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<ImportTargetType>('fabric');
  const [mergeMode, setMergeMode] = useState<ImportMergeMode>('append');
  const [selectedSections, setSelectedSections] = useState<string[]>([]);
  const prefersReducedMotion = useReducedMotion();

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

  useEffect(() => {
    if (pendingData) {
      setTarget(pendingData.detectedType);
      setSelectedSections(allSections);
    }
  }, [pendingData, allSections]);

  const previewCols = pendingData ? pendingData.headers.slice(0, 6) : [];
  const previewRows = pendingData ? pendingData.rows.slice(0, 5) : [];

  const toggleSection = (sec: string, checked: boolean) => {
    setSelectedSections((prev) =>
      checked ? Array.from(new Set([...prev, sec])) : prev.filter((s) => s !== sec)
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Smart Excel or CSV Import"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-md flex items-center justify-center p-4"
        >
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, scale: 0.95, y: 12 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 8 }
            }
            transition={prefersReducedMotion ? { duration: 0.01 } : APPLE_SPRING}
            className="liquid-glass-strong rounded-[26px] max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-900/8 flex items-center justify-between bg-white/45">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#0071e3]" />
                <h2 className="text-xs font-bold text-slate-900">Smart Excel / CSV Import</h2>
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
                className="w-full border-2 border-dashed border-slate-300/90 hover:border-[#0071e3] bg-white/70 hover:bg-white/95 rounded-[20px] p-6 text-center cursor-pointer transition-all"
              >
                <UploadCloud className="w-8 h-8 text-[#0071e3] mx-auto mb-2" />
                <p className="font-semibold text-slate-800">
                  Click to select or drag &amp; drop .XLSX, .XLS, or .CSV
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Auto-trims headers &amp; detects Fabric Grid, AAA Trims Grid, or Trim Chart AA
                </p>
              </button>

              {pendingData && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-blue-200/90 bg-blue-50/85 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-blue-950">{pendingData.fileName}</div>
                      <div className="text-[11px] text-blue-700">
                        {pendingData.rows.length} rows detected · Auto-detected:{' '}
                        {pendingData.detectedType.toUpperCase()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Import target grid"
                        value={target}
                        onChange={(e) => setTarget(e.target.value as ImportTargetType)}
                        className="rounded-full px-3 py-1 mac-input text-xs font-semibold cursor-pointer"
                      >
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

                  <div className="border border-slate-900/10 rounded-2xl overflow-x-auto bg-white/90">
                    <table className="w-full text-[11px] border-collapse">
                      <thead className="bg-slate-100/90 text-slate-700">
                        <tr>
                          {previewCols.map((c) => (
                            <th key={c} className="p-2 text-left border-b border-r">
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {previewRows.map((r, i) => (
                          <tr key={i}>
                            {previewCols.map((c) => (
                              <td key={c} className="p-2 border-r truncate max-w-[140px]">
                                {r[c]}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-900/8 bg-white/45 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-full mac-btn-glass text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!pendingData || pendingData.rows.length === 0}
                onClick={() => onConfirmImport(target, mergeMode, selectedSections)}
                className="px-5 py-1.5 rounded-full mac-btn-primary disabled:opacity-40 text-xs font-semibold cursor-pointer"
              >
                Import Rows
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
