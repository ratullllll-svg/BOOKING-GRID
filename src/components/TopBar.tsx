import React, { memo, useEffect, useRef } from 'react';
import {
  Bell,
  BellRing,
  Cloud,
  Download,
  FlaskConical,
  History,
  Layers,
  LayoutDashboard,
  PanelLeft,
  Plus,
  Scissors,
  Search,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type { AlertItem, EntityType, PageId, RightPanelTab } from '../types';
import { fmtShortDate } from '../utils/merchLogic';
import { REF_DATE } from '../data/demoData';
import { useAnimatedPresence } from '../hooks/useAnimatedPresence';
import { POPOVER_SPRING_ENTER_MS, POPOVER_SPRING_EXIT_MS } from '../utils/modalTransition';

interface TopBarProps {
  activePage: PageId;
  onSwitchPage: (page: PageId) => void;
  leftExpanded: boolean;
  onToggleLeftSidebar: () => void;
  activeFilterCount: number;
  seasons: string[];
  buyers: string[];
  samplings: string[];
  selectedSeason: string;
  selectedBuyer: string;
  selectedSampling: string;
  onSeasonChange: (val: string) => void;
  onBuyerChange: (val: string) => void;
  onSamplingChange: (val: string) => void;
  globalSearch: string;
  onGlobalSearchChange: (val: string) => void;
  alerts: AlertItem[];
  notifOpen: boolean;
  onToggleNotif: () => void;
  onCloseNotif: () => void;
  onOpenPanelFromAlert: (
    entityType: EntityType,
    entityName: string,
    tab: RightPanelTab,
    season?: string,
    buyer?: string
  ) => void;
  onQuickMakeReq: (
    entityType: EntityType,
    entityName: string,
    season?: string,
    buyer?: string
  ) => void;
  onQuickMarkInhouse: (
    entityType: EntityType,
    entityName: string,
    season?: string,
    buyer?: string
  ) => void;
  onQuickAddRow: () => void;
  onOpenImportModal: () => void;
  onExportActivePage: () => void;
  ownerName: string;
  historyCount: number;
  cloudBusy: boolean;
  onOpenNameModal: () => void;
  onManualSyncCloud: () => void;
}

export const TopBar: React.FC<TopBarProps> = memo(({
  activePage,
  onSwitchPage,
  leftExpanded,
  onToggleLeftSidebar,
  activeFilterCount,
  seasons,
  buyers,
  samplings,
  selectedSeason,
  selectedBuyer,
  selectedSampling,
  onSeasonChange,
  onBuyerChange,
  onSamplingChange,
  globalSearch,
  onGlobalSearchChange,
  alerts,
  notifOpen,
  onToggleNotif,
  onCloseNotif,
  onOpenPanelFromAlert,
  onQuickMakeReq,
  onQuickMarkInhouse,
  onQuickAddRow,
  onOpenImportModal,
  onExportActivePage,
  ownerName,
  historyCount,
  cloudBusy,
  onOpenNameModal,
  onManualSyncCloud,
}) => {
  const popoverRef = useRef<HTMLDivElement>(null);
  const bellBtnRef = useRef<HTMLButtonElement>(null);
  const { mounted: notifMounted, isClosing: notifClosing } = useAnimatedPresence(
    notifOpen,
    POPOVER_SPRING_EXIT_MS,
    POPOVER_SPRING_ENTER_MS
  );

  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        bellBtnRef.current &&
        !bellBtnRef.current.contains(target)
      ) {
        onCloseNotif();
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseNotif();
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [notifOpen, onCloseNotif]);

  const navItems: { id: PageId; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    { id: 'trims', label: 'Trims Grid', shortLabel: 'Trims', icon: <Scissors className="w-3.5 h-3.5" /> },
    { id: 'fabric', label: 'Fabric Grid', shortLabel: 'Fabric', icon: <Layers className="w-3.5 h-3.5" /> },
    {
      id: 'summary',
      label: 'Summary Dashboard',
      shortLabel: 'Summary',
      icon: <LayoutDashboard className="w-3.5 h-3.5" />,
    },
    {
      id: 'testReports',
      label: 'Test Reports',
      shortLabel: 'Test Reports',
      icon: <FlaskConical className="w-3.5 h-3.5" />,
    },
    {
      id: 'history',
      label: 'History',
      shortLabel: 'History',
      icon: <History className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <header className="h-[52px] bg-white rounded-[18px] border border-slate-200/80 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] px-3 flex items-center justify-between gap-2 shrink-0 z-30 overflow-x-auto md:overflow-visible thin-scroll">
      {/* Left: Brand Lockup & Primary Workspace Views */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleLeftSidebar}
          aria-label="Toggle Filter Sidebar"
          aria-expanded={leftExpanded}
          title="Toggle Filter Sidebar"
          className="relative w-9 h-9 rounded-full flex items-center justify-center text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer shrink-0 transition-colors"
        >
          <PanelLeft className="w-4 h-4" />
          {activeFilterCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-slate-900 text-white font-mono text-[9px] font-bold flex items-center justify-center tabular-nums shadow-sm ring-2 ring-white">
              {activeFilterCount}
            </span>
          )}
        </button>

        <div className="flex items-center gap-2 pr-1 shrink-0">
          <span className="w-8 h-8 rounded-[10px] border border-slate-200 bg-white text-slate-900 font-mono text-[11px] font-bold flex items-center justify-center shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
            M
          </span>
          <span className="text-[14px] font-bold tracking-[-0.02em] text-slate-900 whitespace-nowrap hidden xl:inline">
            MERCHGRID
          </span>
        </div>

        <nav
          aria-label="Primary Workspace Views"
          className="flex items-center bg-slate-100/90 p-1 rounded-full text-[11px] font-semibold shrink-0"
        >
          {navItems.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                onClick={() => onSwitchPage(item.id)}
                className={`relative px-2.5 xl:px-3 py-1.5 rounded-full cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-150 ${
                  active
                    ? 'bg-slate-900 text-white shadow-[0_3px_10px_-3px_rgba(15,23,42,0.45)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span>{item.shortLabel}</span>
                {item.id === 'history' && historyCount > 0 && (
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {historyCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Center: Season, Buyer, Sampling & Global Search */}
      <div className="flex items-center gap-1.5 shrink-0 min-w-[150px] md:flex-1 md:shrink md:max-w-2xl md:min-w-0 py-0.5 overflow-hidden">
        <select
          aria-label="Filter by Season"
          value={seasons.includes(selectedSeason) ? selectedSeason : 'ALL'}
          onChange={(e) => onSeasonChange(e.target.value)}
          className="h-[32px] px-2.5 rounded-full mac-input text-[11px] font-medium text-slate-700 hidden xl:block cursor-pointer shrink-0 max-w-[115px]"
        >
          <option value="ALL">All Seasons</option>
          {seasons.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Buyer"
          value={buyers.includes(selectedBuyer) ? selectedBuyer : 'ALL'}
          onChange={(e) => onBuyerChange(e.target.value)}
          className="h-[32px] px-2.5 rounded-full mac-input text-[11px] font-medium text-slate-700 hidden xl:block cursor-pointer shrink-0 max-w-[110px]"
        >
          <option value="ALL">All Buyers</option>
          {buyers.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Sampling"
          value={samplings.includes(selectedSampling) ? selectedSampling : 'ALL'}
          onChange={(e) => onSamplingChange(e.target.value)}
          className="h-[32px] px-2.5 rounded-full mac-input text-[11px] font-medium text-slate-700 hidden 2xl:block cursor-pointer shrink-0 max-w-[120px]"
        >
          <option value="ALL">All Samplings</option>
          {samplings.map((sm) => (
            <option key={sm} value={sm}>
              {sm}
            </option>
          ))}
        </select>

        <div className="relative flex-1 min-w-[64px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Global search"
            value={globalSearch}
            onChange={(e) => onGlobalSearchChange(e.target.value)}
            placeholder="Search mill, supplier, code, color, receiver..."
            className="w-full h-[32px] pl-8 pr-7 text-xs rounded-full mac-input"
          />
          {globalSearch && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onGlobalSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Right: Reference-Style Circular Controls (Alert Bell, Add, Cloud Sync, Owner, Upload/Export) */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="relative">
          <button
            ref={bellBtnRef}
            type="button"
            onClick={onToggleNotif}
            aria-label={`Live Pickup and ETA Alerts (${alerts.length})`}
            aria-expanded={notifOpen}
            title="Live Pickup & ETA Alerts"
            className={`relative h-9 px-3 rounded-full flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 border transition-colors ${
              alerts.length > 0
                ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-600'
                : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span className="font-mono text-[12px] font-bold tabular-nums">
              {alerts.length}
            </span>
          </button>

          {notifMounted && (
            <div
              ref={popoverRef}
              role="dialog"
              aria-label="Live Alerts and Inbound Warnings"
              className={`fixed right-3 top-[66px] md:absolute md:right-0 md:top-[42px] w-[min(405px,calc(100vw-24px))] max-h-[75vh] liquid-glass-modal rounded-[24px] z-50 flex flex-col overflow-hidden origin-top-right ${
                notifClosing
                  ? 'popover-spring-exit pointer-events-none'
                  : 'popover-spring-enter'
              }`}
            >
                <div className="px-4 py-3 border-b border-slate-900/8 flex items-center justify-between bg-white/45">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-500 orange-dot-pulse" />
                    <span className="text-xs font-bold text-slate-900">
                      Live Alerts &amp; Inbound Warnings
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                    Ref: {REF_DATE}
                  </span>
                </div>
                <div className="overflow-y-auto thin-scroll p-3 space-y-2.5 max-h-[60vh]">
                  {alerts.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-500">
                      All suppliers &amp; fabric mills are on track. Zero pending warnings.
                    </div>
                  ) : (
                    alerts.map((a) => {
                      const isPickup = a.type === 'pickup';
                      return (
                        <div
                          key={a.id}
                          className={`rounded-2xl border p-3 transition-colors ${
                            isPickup
                              ? 'bg-orange-50/85 border-orange-200/80'
                              : 'bg-blue-50/85 border-blue-200/80'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {isPickup ? (
                                <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
                              ) : (
                                <BellRing className="w-3.5 h-3.5 text-[#0071e3] shrink-0" />
                              )}
                              <span className="font-bold text-xs text-slate-900 truncate">
                                {a.entityName}
                              </span>
                              <span className="text-[11px] text-slate-500 shrink-0">
                                · {a.entityType === 'mill' ? 'Fabric Mill' : 'Trims'}
                              </span>
                            </div>
                            <span
                              className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                                isPickup ? 'text-orange-700' : 'text-[#0071e3]'
                              }`}
                            >
                              {fmtShortDate(a.date)}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-700 mt-1">{a.label}</p>
                          <div className="flex items-center gap-1.5 mt-2.5">
                            {isPickup ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenPanelFromAlert(
                                    a.entityType,
                                    a.entityName,
                                    'inDate',
                                    a.season,
                                    a.buyer
                                  )
                                }
                                className="px-3 py-1.5 rounded-full bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-semibold cursor-pointer transition-all active:scale-95"
                              >
                                Enter Pickup Date
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onQuickMakeReq(
                                      a.entityType,
                                      a.entityName,
                                      a.season,
                                      a.buyer
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-full mac-btn-primary text-[11px] font-semibold cursor-pointer"
                                >
                                  Check &amp; Make Req
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onQuickMarkInhouse(
                                      a.entityType,
                                      a.entityName,
                                      a.season,
                                      a.buyer
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-full mac-btn-emerald text-[11px] font-semibold cursor-pointer"
                                >
                                  Mark Inhouse
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
              </div>
            </div>
          )}
        </div>

        {activePage !== 'summary' && activePage !== 'history' && (
          <button
            type="button"
            onClick={onQuickAddRow}
            title="Add Row"
            className="h-9 px-3 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Add</span>
          </button>
        )}

        <button
          type="button"
          disabled={cloudBusy}
          onClick={ownerName ? onManualSyncCloud : onOpenNameModal}
          title={
            ownerName
              ? `Sync ${ownerName}'s Cloud Drive with server`
              : 'Enter your Name to connect Cloud Drive'
          }
          aria-label={cloudBusy ? 'Syncing Cloud Drive' : ownerName ? 'Sync Cloud Drive' : 'Connect Cloud Drive'}
          className="w-9 h-9 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 disabled:opacity-50 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
        >
          <Cloud className={`w-4 h-4 ${cloudBusy ? 'animate-pulse' : ''}`} />
        </button>

        <button
          type="button"
          onClick={onOpenNameModal}
          title={
            ownerName
              ? `Active Cloud Drive: ${ownerName} — Click to switch Name or Drive`
              : 'Enter your Name to open your personal Cloud Drive'
          }
          aria-label={ownerName ? `Cloud Drive Owner: ${ownerName}` : 'Enter your Name'}
          className="h-9 px-2.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap max-w-[125px] shrink-0 transition-colors"
        >
          <UserCheck className="w-4 h-4 text-slate-700 shrink-0" />
          <span className="truncate hidden xl:inline">{ownerName || 'Name'}</span>
        </button>

        <button
          type="button"
          onClick={onExportActivePage}
          title="Export .xlsx"
          aria-label="Export .xlsx"
          className="w-9 h-9 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
        >
          <Download className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenImportModal}
          title="Import Excel"
          aria-label="Import Excel"
          className="w-9 h-9 rounded-full bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center cursor-pointer shrink-0 shadow-[0_4px_12px_-4px_rgba(15,23,42,0.5)] transition-all active:scale-[0.97]"
        >
          <Upload className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
});
