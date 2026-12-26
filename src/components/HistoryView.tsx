import React, { memo, useMemo, useState } from 'react';
import {
  Cloud,
  Download,
  HardDrive,
  History as HistoryIcon,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { HistoryAction, HistoryEvent, HistorySection } from '../types';
import { makeNamedDriveId } from '../utils/workspaceSync';

interface HistoryViewProps {
  events: HistoryEvent[];
  ownerName: string;
  cloudBusy: boolean;
  onOpenNameModal: () => void;
  onManualSyncCloud: () => void;
  onClearHistory: () => void;
  onExportHistoryCsv: () => void;
}

const ALL_SECTIONS: Array<'ALL' | HistorySection> = [
  'ALL',
  'Fabric',
  'Trims',
  'Summary',
  'Test Reports',
  'Import',
  'Cloud Sync',
  'Workspace',
];

const ALL_ACTIONS: Array<'ALL' | HistoryAction> = [
  'ALL',
  'Added',
  'Edited',
  'Deleted',
  'Inhouse',
  'Imported',
  'Synced',
  'Bulk Edit',
  'Restored',
];

const ACTION_DOT_CLASSES: Record<HistoryAction, string> = {
  Added: 'bg-emerald-500',
  Edited: 'bg-[#0071e3]',
  Deleted: 'bg-rose-500',
  Inhouse: 'bg-teal-500',
  Imported: 'bg-indigo-500',
  Synced: 'bg-sky-500',
  'Bulk Edit': 'bg-amber-500',
  Restored: 'bg-emerald-600',
};

function formatHistoryTimestamp(iso: string): { dateStr: string; timeStr: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { dateStr: iso.slice(0, 10) || '—', timeStr: '' };
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  const dateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const timeStr = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  return { dateStr, timeStr };
}

function getTodayIsoPrefix(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const HistoryView: React.FC<HistoryViewProps> = memo(
  ({
    events,
    ownerName,
    cloudBusy,
    onOpenNameModal,
    onManualSyncCloud,
    onClearHistory,
    onExportHistoryCsv,
  }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [sectionFilter, setSectionFilter] = useState<'ALL' | HistorySection>('ALL');
    const [actionFilter, setActionFilter] = useState<'ALL' | HistoryAction>('ALL');
    const [confirmClear, setConfirmClear] = useState(false);

    const todayPrefix = useMemo(() => getTodayIsoPrefix(), []);
    const todayCount = useMemo(
      () => events.filter((e) => e.timestampIso.startsWith(todayPrefix)).length,
      [events, todayPrefix]
    );

    const filteredEvents = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return events.filter((ev) => {
        if (sectionFilter !== 'ALL' && ev.section !== sectionFilter) return false;
        if (actionFilter !== 'ALL' && ev.action !== actionFilter) return false;
        if (!q) return true;
        return [ev.actorName, ev.section, ev.action, ev.target, ev.details, ev.timestampIso]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
    }, [events, searchQuery, sectionFilter, actionFilter]);

    const driveId = ownerName.trim() ? makeNamedDriveId(ownerName) : null;

    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* Top KPI & Cloud Identity Header */}
        <div className="px-4 py-3 border-b border-slate-900/8 bg-white/45 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl bg-white/80 border border-slate-900/8 px-3.5 py-2 min-w-[140px]">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Total Changes
              </div>
              <div className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                {events.length}
              </div>
            </div>

            <div className="rounded-2xl bg-white/80 border border-slate-900/8 px-3.5 py-2 min-w-[140px]">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Today
              </div>
              <div className="text-lg font-bold text-[#0071e3] font-mono tabular-nums mt-0.5">
                {todayCount}
              </div>
            </div>

            <div className="rounded-2xl bg-white/80 border border-slate-900/8 px-3.5 py-2 flex items-center gap-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <HardDrive className="w-3 h-3 text-[#0071e3]" />
                  <span>Active Cloud Drive</span>
                </div>
                <div className="text-xs font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                  <span>{ownerName.trim() || 'Name not set yet'}</span>
                  {driveId && (
                    <span className="font-mono text-[11px] font-medium text-slate-500">
                      · {driveId}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenNameModal}
                className="h-7 px-3 rounded-full mac-btn-glass text-[11px] font-semibold text-slate-700 cursor-pointer flex items-center gap-1"
              >
                <UserCheck className="w-3 h-3 text-[#0071e3]" />
                <span>{ownerName.trim() ? 'Switch' : 'Set Name'}</span>
              </button>
            </div>
          </div>

          {/* Search, Filters & Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[210px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="Search change history"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search item, detail, or name..."
                className="w-full h-8 pl-8 pr-7 rounded-full mac-input text-xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear history search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              aria-label="Filter history by section"
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value as 'ALL' | HistorySection)}
              className="h-8 px-3 rounded-full mac-input text-xs font-medium text-slate-700 cursor-pointer"
            >
              {ALL_SECTIONS.map((sec) => (
                <option key={sec} value={sec}>
                  {sec === 'ALL' ? 'All Sections' : sec}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter history by action"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value as 'ALL' | HistoryAction)}
              className="h-8 px-3 rounded-full mac-input text-xs font-medium text-slate-700 cursor-pointer"
            >
              {ALL_ACTIONS.map((act) => (
                <option key={act} value={act}>
                  {act === 'ALL' ? 'All Actions' : act}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={cloudBusy}
              onClick={driveId ? onManualSyncCloud : onOpenNameModal}
              className="h-8 px-3.5 rounded-full mac-btn-primary disabled:opacity-50 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>{cloudBusy ? 'Syncing…' : driveId ? 'Sync Drive' : 'Connect Drive'}</span>
            </button>

            <button
              type="button"
              disabled={filteredEvents.length === 0}
              onClick={onExportHistoryCsv}
              className="h-8 px-3.5 rounded-full mac-btn-emerald disabled:opacity-45 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Log</span>
            </button>

            {confirmClear ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    setConfirmClear(false);
                  }}
                  className="h-8 px-3 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="h-8 px-2.5 rounded-full mac-btn-glass text-[11px] font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={events.length === 0}
                onClick={() => setConfirmClear(true)}
                className="h-8 px-3 rounded-full border border-rose-200 bg-rose-50/90 hover:bg-rose-100 disabled:opacity-45 text-rose-700 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear History</span>
              </button>
            )}
          </div>
        </div>

        {/* High-Density Audit Log Table */}
        <div className="flex-1 overflow-auto thin-scroll">
          {filteredEvents.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12">
              <div className="w-12 h-12 rounded-2xl bg-slate-900/5 text-slate-400 flex items-center justify-center mb-3">
                <HistoryIcon className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">
                {events.length === 0
                  ? 'No changes recorded yet'
                  : 'No history entries match your filter'}
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md leading-relaxed">
                {events.length === 0
                  ? 'Every cell edit, new booking row, inhouse update, summary change, Excel import, deletion, and cloud sync is logged here automatically with your Name and timestamp.'
                  : 'Try clearing the search text or changing the Section / Action filters.'}
              </p>
              {events.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSectionFilter('ALL');
                    setActionFilter('ALL');
                  }}
                  className="mt-3 px-4 py-1.5 rounded-full mac-btn-glass text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Reset History Filters
                </button>
              )}
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky-thead bg-slate-100/95 backdrop-blur-sm border-b border-slate-300/80 text-[11px] font-bold text-slate-700">
                <tr>
                  <th className="px-3.5 py-2.5 border-r border-slate-200/80 whitespace-nowrap w-[170px]">
                    Timestamp
                  </th>
                  <th className="px-3.5 py-2.5 border-r border-slate-200/80 whitespace-nowrap w-[130px]">
                    Changed By
                  </th>
                  <th className="px-3.5 py-2.5 border-r border-slate-200/80 whitespace-nowrap w-[120px]">
                    Section
                  </th>
                  <th className="px-3.5 py-2.5 border-r border-slate-200/80 whitespace-nowrap w-[120px]">
                    Action
                  </th>
                  <th className="px-3.5 py-2.5 border-r border-slate-200/80 whitespace-nowrap min-w-[180px]">
                    Item / Target
                  </th>
                  <th className="px-3.5 py-2.5 min-w-[260px]">Change Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.map((ev) => {
                  const { dateStr, timeStr } = formatHistoryTimestamp(ev.timestampIso);
                  const isToday = dateStr === todayPrefix;
                  const dotCls = ACTION_DOT_CLASSES[ev.action] || 'bg-slate-400';
                  return (
                    <tr
                      key={ev.id}
                      className="border-b border-slate-200/75 bg-white/80 hover:bg-blue-50/55 transition-colors"
                    >
                      <td className="px-3.5 py-2 border-r border-slate-200/70 whitespace-nowrap font-mono text-[11px] text-slate-600 tabular-nums">
                        <span className="font-semibold text-slate-800">
                          {isToday ? 'Today' : dateStr}
                        </span>
                        {timeStr && <span className="text-slate-400"> · {timeStr}</span>}
                      </td>
                      <td className="px-3.5 py-2 border-r border-slate-200/70 whitespace-nowrap font-semibold text-slate-900">
                        {ev.actorName}
                      </td>
                      <td className="px-3.5 py-2 border-r border-slate-200/70 whitespace-nowrap text-slate-700 font-medium">
                        {ev.section}
                      </td>
                      <td className="px-3.5 py-2 border-r border-slate-200/70 whitespace-nowrap font-semibold text-slate-800">
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${dotCls}`} />
                          <span>{ev.action}</span>
                        </span>
                      </td>
                      <td className="px-3.5 py-2 border-r border-slate-200/70 font-semibold text-slate-900 max-w-[260px] truncate">
                        {ev.target || '—'}
                      </td>
                      <td className="px-3.5 py-2 text-slate-700 max-w-[460px] truncate" title={ev.details}>
                        {ev.details || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }
);
