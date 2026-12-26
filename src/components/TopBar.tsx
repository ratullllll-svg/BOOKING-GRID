import React, { memo, useEffect, useRef } from 'react';
import {
  Bell,
  BellRing,
  Cloud,
  Download,
  FlaskConical,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  PanelLeft,
  Plus,
  Scissors,
  Search,
  Upload,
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
  onOpenPanelFromAlert: (entityType: EntityType, entityName: string, tab: RightPanelTab) => void;
  onQuickMakeReq: (entityType: EntityType, entityName: string) => void;
  onQuickMarkInhouse: (entityType: EntityType, entityName: string) => void;
  onQuickAddRow: () => void;
  onOpenImportModal: () => void;
  onExportActivePage: () => void;
  userEmail: string | null;
  cloudBusy: boolean;
  onSignInCloud: () => void;
  onSignOutCloud: () => void;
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
  userEmail,
  cloudBusy,
  onSignInCloud,
  onSignOutCloud,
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
  ];

  return (
    <header className="h-[52px] liquid-glass rounded-[20px] px-3 flex items-center justify-between gap-2 xl:gap-3 shrink-0 z-30 overflow-x-auto md:overflow-visible thin-scroll">
      {/* Left: Sidebar Toggle, Brand, 3-Page Liquid Segmented Switcher */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleLeftSidebar}
          aria-label="Toggle Filter Sidebar"
          aria-expanded={leftExpanded}
          title="Toggle Filter Sidebar"
          className="relative w-8 h-8 rounded-full flex items-center justify-center text-slate-700 mac-btn-glass cursor-pointer shrink-0"
        >
          <PanelLeft className="w-4 h-4" />
          {activeFilterCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#0071e3] text-white font-mono text-[9px] font-bold flex items-center justify-center tabular-nums shadow-sm ring-2 ring-white">
              {activeFilterCount}
            </span>
          )}
        </button>

        <div className="flex items-center gap-2 pr-0.5 shrink-0">
          <span className="w-7 h-7 rounded-[10px] bg-gradient-to-b from-slate-800 to-slate-950 text-white font-mono text-[11px] font-bold flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_10px_rgba(15,23,42,0.22)]">
            M
          </span>
          <span className="text-[13px] font-bold tracking-[-0.02em] text-slate-900 whitespace-nowrap hidden lg:inline">
            MERCHGRID
          </span>
        </div>

        <nav
          aria-label="Primary Workspace Views"
          className="flex items-center liquid-glass-track p-1 rounded-full text-[11px] font-semibold shrink-0"
        >
          {navItems.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSwitchPage(item.id)}
                className={`relative px-2.5 xl:px-3 py-1 rounded-full cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors duration-200 ${
                  active ? 'text-slate-950' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="liquid-glass-lens absolute inset-0 rounded-full -z-10"
                  />
                )}
                {item.icon}
                <span className="2xl:hidden">{item.shortLabel}</span>
                <span className="hidden 2xl:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Center: Season, Buyer, Sampling & Global Search */}
      <div className="flex items-center gap-1.5 flex-1 max-w-2xl min-w-0 py-0.5">
        <select
          aria-label="Filter by Season"
          value={seasons.includes(selectedSeason) ? selectedSeason : 'ALL'}
          onChange={(e) => onSeasonChange(e.target.value)}
          className="h-[32px] px-2.5 rounded-full mac-input text-[11px] font-medium text-slate-700 hidden xl:block cursor-pointer shrink-0"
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
          className="h-[32px] px-2.5 rounded-full mac-input text-[11px] font-medium text-slate-700 hidden xl:block cursor-pointer shrink-0"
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
          className="h-[32px] px-2.5 rounded-full mac-input text-[11px] font-medium text-slate-700 hidden xl:block cursor-pointer shrink-0"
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

      {/* Right: Notification Bell + Tactile macOS Pill Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="relative">
          <button
            ref={bellBtnRef}
            type="button"
            onClick={onToggleNotif}
            aria-label={`Live Pickup and ETA Alerts (${alerts.length})`}
            aria-expanded={notifOpen}
            title="Live Pickup & ETA Alerts"
            className="relative h-[32px] px-3 rounded-full mac-btn-glass text-slate-700 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Bell className="w-3.5 h-3.5" />
            <span className="font-mono text-[11px] font-bold text-slate-800 tabular-nums">
              {alerts.length}
            </span>
            {alerts.length > 0 && (
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500 orange-dot-pulse absolute -top-0.5 -right-0.5 ring-2 ring-white" />
            )}
          </button>

          {notifMounted && (
            <div
              ref={popoverRef}
              role="dialog"
              aria-label="Live Alerts and Inbound Warnings"
              className={`absolute right-0 top-[42px] w-[405px] max-h-[75vh] liquid-glass-modal rounded-[24px] z-50 flex flex-col overflow-hidden origin-top-right ${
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
                                onClick={() => onOpenPanelFromAlert(a.entityType, a.entityName, 'inDate')}
                                className="px-3 py-1 rounded-full bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-semibold cursor-pointer transition-all active:scale-95"
                              >
                                Enter Pickup Date
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onQuickMakeReq(a.entityType, a.entityName)}
                                  className="px-3 py-1 rounded-full mac-btn-primary text-[11px] font-semibold cursor-pointer"
                                >
                                  Check &amp; Make Req
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onQuickMarkInhouse(a.entityType, a.entityName)}
                                  className="px-3 py-1 rounded-full mac-btn-emerald text-[11px] font-semibold cursor-pointer"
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

        {activePage !== 'summary' && (
          <button
            type="button"
            onClick={onQuickAddRow}
            className="h-[32px] px-2.5 xl:px-3 rounded-full mac-btn-dark text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Row</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenImportModal}
          className="h-[32px] px-2.5 xl:px-3 rounded-full mac-btn-glass text-slate-700 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5 text-[#0071e3]" />
          <span className="hidden md:inline">
            Import<span className="hidden 2xl:inline"> Excel</span>
          </span>
        </button>

        <button
          type="button"
          onClick={onExportActivePage}
          className="h-[32px] px-2.5 xl:px-3 rounded-full mac-btn-emerald text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden md:inline">
            Export<span className="hidden 2xl:inline"> .xlsx</span>
          </span>
        </button>

        {/* Firebase Cloud Auth & Sync Pill */}
        {userEmail ? (
          <div className="flex items-center gap-1 liquid-glass-track p-0.5 rounded-full shrink-0">
            <button
              type="button"
              disabled={cloudBusy}
              onClick={onManualSyncCloud}
              title={`Signed in as ${userEmail} — Click to sync full workspace to Firestore`}
              className="h-[28px] px-2.5 rounded-full mac-btn-primary disabled:opacity-50 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>{cloudBusy ? 'Syncing…' : 'Sync'}</span>
              <span className="hidden 2xl:inline">{cloudBusy ? '' : 'Cloud'}</span>
            </button>
            <button
              type="button"
              onClick={onSignOutCloud}
              aria-label={`Sign out (${userEmail})`}
              title={`Sign out (${userEmail})`}
              className="w-7 h-7 rounded-full flex items-center justify-center text-slate-600 hover:text-rose-600 hover:bg-white/80 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={cloudBusy}
            onClick={onSignInCloud}
            title="Sign in with Google to sync workspace with Firebase Firestore"
            className="h-[32px] px-2.5 xl:px-3 rounded-full mac-btn-primary disabled:opacity-50 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>
              <span className="hidden 2xl:inline">Cloud </span>Sign In
            </span>
          </button>
        )}
      </div>
    </header>
  );
});
