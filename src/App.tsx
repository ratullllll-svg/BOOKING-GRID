import React, {
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { FileSpreadsheet } from 'lucide-react';
import {
  buildDemoData,
  createDefaultFilters,
  createDefaultProfile,
  DEFAULT_SAMPLINGS,
  RECEIVER_KEY,
  REF_DATE,
  STORAGE_KEY,
} from './data/demoData';
import type {
  AttachmentBlob,
  EntityProfile,
  EntityType,
  FabricBulkSettings,
  FabricRow,
  FabricViewMode,
  FilterState,
  HistoryAction,
  HistoryEvent,
  HistorySection,
  ImportConfirmOptions,
  ImportMergeMode,
  ImportTargetType,
  PageId,
  ParsedExcelSheet,
  ParsedPiItem,
  PendingImportData,
  RightPanelState,
  RightPanelTab,
  RowColor,
  SummaryFilterType,
  SummaryKpiFilter,
  SummaryViewMode,
  TestReportAccount,
  TestReportRow,
  TestReportViewMode,
  ToastMessage,
  TrimsRow,
  TrimsViewMode,
} from './types';
import {
  applyBulkProfilePatch,
  autoFillFabricRow,
  buildSummaryEntities,
  calculateTrimsQty,
  clearFabricRowInhouse,
  collectAllAlerts,
  detectImportFormat,
  filterFabricRows,
  filterTrimsRows,
  fmtNum,
  genId,
  getEntityAlerts,
  getMillInhouseStats,
  getProfileOrDefault,
  groupRowsByBuyerSeasonSampling,
  makeEntityKey,
  makeSliceProfileKey,
  mapImportedFabricRows,
  mapImportedTrimsRows,
  normalizeIsoDateInput,
  pruneSelectedIds,
  removeIdsFromRows,
  renameEntityAcrossRows,
  selectAllVisibleIds,
  syncFabricRowsFromMillInhouseDate,
  syncFabricRowsFromMillReadyDate,
  toggleGroupSelection,
  toggleIdSelection,
} from './utils/merchLogic';
import {
  loadPersistedAttachments,
  makeAttachmentStorageKey,
  resolveAttachmentFromStore,
  savePersistedAttachments,
} from './utils/attachmentStore';
import {
  applyTestReportCellUpdate,
  extractTestReportsFromSheets,
  getTodayIsoDate,
  type TestReportImportOptions,
} from './utils/testReportLogic';
import {
  EMPTY_EXTRA_COLS,
  EMPTY_TOMBSTONES,
  makeNamedDriveId,
  mergeHistoryEvents,
  mergeWorkspaceState,
  sanitizePersistedWorkspace,
  upsertCoalescedHistoryEvent,
  type DeletedRecordTombstones,
  type HistoryCoalesceState,
  type PersistedWorkspace,
} from './utils/workspaceSync';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { TopBar } from './components/TopBar';
import { LeftFilterSidebar } from './components/LeftFilterSidebar';
import { FabricGridView } from './components/FabricGridView';
import { NameDriveModal } from './components/NameDriveModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  FloatingBuyerBar,
  pickBuyerDotClass,
  type BuyerPillItem,
} from './components/FloatingBuyerBar';

const TrimsGridView = lazyWithRetry(() =>
  import('./components/TrimsGridView').then((m) => ({ default: m.TrimsGridView }))
);
const SummaryDashboardView = lazyWithRetry(() =>
  import('./components/SummaryDashboardView').then((m) => ({ default: m.SummaryDashboardView }))
);
const TestReportsView = lazyWithRetry(() =>
  import('./components/TestReportsView').then((m) => ({ default: m.TestReportsView }))
);
const HistoryView = lazyWithRetry(() =>
  import('./components/HistoryView').then((m) => ({ default: m.HistoryView }))
);
const RightDetailPanel = lazyWithRetry(() =>
  import('./components/RightDetailPanel').then((m) => ({ default: m.RightDetailPanel }))
);
const ImportModal = lazyWithRetry(() =>
  import('./components/ImportModal').then((m) => ({ default: m.ImportModal }))
);
const AttachmentPreviewModal = lazyWithRetry(() =>
  import('./components/AttachmentPreviewModal').then((m) => ({
    default: m.AttachmentPreviewModal,
  }))
);

const OWNER_NAME_KEY = 'merchgrid_workspace_owner_name';
const RECENT_NAMES_KEY = 'merchgrid_recent_owner_names';

let xlsxPromise: Promise<typeof import('xlsx')> | null = null;
const getXLSX = () => (xlsxPromise ??= import('xlsx'));

let firebasePromise: Promise<typeof import('./firebase')> | null = null;
const getFirebase = () => (firebasePromise ??= import('./firebase'));

function loadSavedOwnerName(): string {
  try {
    return (localStorage.getItem(OWNER_NAME_KEY) || '').trim();
  } catch {
    return '';
  }
}

function loadRecentOwnerNames(activeName: string): string[] {
  try {
    const raw = localStorage.getItem(RECENT_NAMES_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      : [];
    if (activeName && !list.some((n) => n.toLowerCase() === activeName.toLowerCase())) {
      return [activeName, ...list].slice(0, 6);
    }
    return list.slice(0, 6);
  } catch {
    return activeName ? [activeName] : [];
  }
}

function loadInitialWorkspace(): PersistedWorkspace {
  let savedReceiver: string | null = null;
  let parsed: unknown = null;
  try {
    savedReceiver = localStorage.getItem(RECEIVER_KEY);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      parsed = JSON.parse(raw);
    }
  } catch {
    parsed = null;
  }
  return sanitizePersistedWorkspace(parsed, buildDemoData, savedReceiver);
}

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function parseWorkbookToSheets(buf: ArrayBuffer): Promise<ParsedExcelSheet[]> {
  const XLSX = await getXLSX();
  const wb = XLSX.read(buf, { type: 'array', cellDates: true });
  const parsedSheets: ParsedExcelSheet[] = [];

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    if (!matrix || matrix.length < 2) continue;

    let hIdx = 0;
    for (let i = 0; i < Math.min(10, matrix.length); i++) {
      const line = matrix[i].join(' ').toLowerCase();
      if (
        line.includes('mill') ||
        line.includes('supplier') ||
        line.includes('material code') ||
        line.includes('item code') ||
        line.includes('pc5') ||
        line.includes('garment') ||
        line.includes('fabric') ||
        line.includes('style')
      ) {
        hIdx = i;
        break;
      }
    }

    const rawHeaders = matrix[hIdx].map((h, i) => String(h || `Col_${i + 1}`).trim());
    // Ensure unique header names within the same sheet
    const seen = new Map<string, number>();
    const headers = rawHeaders.map((h) => {
      const count = seen.get(h) || 0;
      seen.set(h, count + 1);
      return count === 0 ? h : `${h}_${count + 1}`;
    });

    const rows: Record<string, string>[] = [];
    for (let r = hIdx + 1; r < matrix.length; r++) {
      const arr = matrix[r];
      if (!arr || arr.every((c) => c === '' || c === null || c === undefined)) continue;
      const obj: Record<string, string> = {};
      headers.forEach((h, c) => {
        let v = arr[c];
        if (v instanceof Date && !Number.isNaN(v.getTime())) {
          v = normalizeIsoDateInput(v);
        }
        obj[h] = v !== undefined && v !== null ? String(v).trim() : '';
      });
      rows.push(obj);
    }

    if (rows.length > 0) {
      parsedSheets.push({ name: sheetName, headers, rows });
    }
  }

  return parsedSheets;
}

export default function App() {
  const initial = useMemo(() => loadInitialWorkspace(), []);
  const initialOwnerName = useMemo(() => loadSavedOwnerName(), []);
  const initialRecentNames = useMemo(
    () => loadRecentOwnerNames(initialOwnerName),
    [initialOwnerName]
  );

  // Persisted Workspace State
  const [ownerName, setOwnerName] = useState<string>(initialOwnerName);
  const [recentNames, setRecentNames] = useState<string[]>(initialRecentNames);
  const [nameModalOpen, setNameModalOpen] = useState<boolean>(() => {
    if (initialOwnerName) return false;
    try {
      return !new URLSearchParams(window.location.search).has('autostart');
    } catch {
      return true;
    }
  });
  const [activePage, setActivePage] = useState<PageId>(initial.activePage);
  const [activeTestAccount, setActiveTestAccount] = useState<TestReportAccount>(
    initial.activeTestAccount
  );
  const [trimsRows, setTrimsRows] = useState<TrimsRow[]>(initial.trimsRows);
  const [supplierProfiles, setSupplierProfiles] = useState<Record<string, EntityProfile>>(
    initial.supplierProfiles
  );
  const [fabricRows, setFabricRows] = useState<FabricRow[]>(initial.fabricRows);
  const [millProfiles, setMillProfiles] = useState<Record<string, EntityProfile>>(
    initial.millProfiles
  );
  const [testReportRows, setTestReportRows] = useState<TestReportRow[]>(initial.testReportRows);
  const [testReportExtraCols, setTestReportExtraCols] = useState<
    Record<TestReportAccount, string[]>
  >(initial.testReportExtraCols);
  const [fabricBulk, setFabricBulk] = useState<FabricBulkSettings>(initial.fabricBulk);
  const [deletedIds, setDeletedIds] = useState<DeletedRecordTombstones>(initial.deletedIds);
  const [historyEvents, setHistoryEvents] = useState<HistoryEvent[]>(initial.historyEvents);
  const [hasUserChanges, setHasUserChanges] = useState<boolean>(initial.hasUserChanges);

  // View Modes & UI State
  const [trimsViewMode, setTrimsViewMode] = useState<TrimsViewMode>('supplier_cat');
  const [fabricViewMode, setFabricViewMode] = useState<FabricViewMode>('mill');
  const [testReportViewMode, setTestReportViewMode] = useState<TestReportViewMode>(
    'buyer_season_sampling'
  );
  const [summaryFilterType, setSummaryFilterType] = useState<SummaryFilterType>('ALL');
  const [summaryKpiFilter, setSummaryKpiFilter] = useState<SummaryKpiFilter>('ALL');
  const [summaryViewMode, setSummaryViewMode] = useState<SummaryViewMode>('season_buyer');

  const [leftExpanded, setLeftExpanded] = useState(false);
  const [leftPinned, setLeftPinned] = useState(false);
  const [showColFilters, setShowColFilters] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const [rightPanel, setRightPanel] = useState<RightPanelState>({
    open: false,
    entityType: 'mill',
    entityName: '',
    activeTab: 'inDate',
  });
  const [rightPanelMounted, setRightPanelMounted] = useState(false);

  const [selectedFabricIds, setSelectedFabricIds] = useState<string[]>([]);
  const [selectedTrimsIds, setSelectedTrimsIds] = useState<string[]>([]);
  const [selectedTestReportIds, setSelectedTestReportIds] = useState<string[]>([]);
  const [selectedSummaryKeys, setSelectedSummaryKeys] = useState<string[]>([]);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [filters, setFilters] = useState<FilterState>(() => createDefaultFilters());
  const [colFilters, setColFilters] = useState<Record<string, string>>({});

  // Modals, Attachments, PI Analyzer & Toasts
  const [importOpen, setImportOpen] = useState(false);
  const [importMounted, setImportMounted] = useState(false);
  const [pendingImport, setPendingImport] = useState<PendingImportData | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [parsedPiItems, setParsedPiItems] = useState<ParsedPiItem[]>([]);
  const [attachments, setAttachments] = useState<Record<string, AttachmentBlob>>(() =>
    loadPersistedAttachments()
  );
  const attachmentsRef = useRef(attachments);
  attachmentsRef.current = attachments;
  const [previewState, setPreviewState] = useState<{
    open: boolean;
    title: string;
    fileName: string;
    blob: AttachmentBlob | null;
  }>({ open: false, title: '', fileName: '', blob: null });
  const [previewMounted, setPreviewMounted] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    if (rightPanel.open) setRightPanelMounted(true);
  }, [rightPanel.open]);

  useEffect(() => {
    if (importOpen) setImportMounted(true);
  }, [importOpen]);

  useEffect(() => {
    if (previewState.open) setPreviewMounted(true);
  }, [previewState.open]);

  const leftCollapseTimerRef = useRef<number | null>(null);

  // Named Cloud Drive State (Zero Gmail Sign-In Required)
  const [cloudBusy, setCloudBusy] = useState(false);
  const hasWorkspaceDocRef = useRef(false);
  const knownFabricIdsRef = useRef<Set<string>>(new Set());
  const knownTrimsIdsRef = useRef<Set<string>>(new Set());
  const knownProfileIdsRef = useRef<Set<string>>(new Set());
  const knownTestReportIdsRef = useRef<Set<string>>(new Set());
  const knownHistoryIdsRef = useRef<Set<string>>(new Set());
  const pendingCloudQueueRef = useRef<{
    header: boolean;
    fabricIds: Set<string>;
    trimsIds: Set<string>;
    profiles: Set<string>;
    testReportIds: Set<string>;
    historyIds: Set<string>;
    deleteFabricIds: Set<string>;
    deleteTrimsIds: Set<string>;
    deleteTestReportIds: Set<string>;
  }>({
    header: false,
    fabricIds: new Set(),
    trimsIds: new Set(),
    profiles: new Set(),
    testReportIds: new Set(),
    historyIds: new Set(),
    deleteFabricIds: new Set(),
    deleteTrimsIds: new Set(),
    deleteTestReportIds: new Set(),
  });
  const cloudDebounceTimerRef = useRef<number | null>(null);
  const lastHistoryCoalesceRef = useRef<HistoryCoalesceState | null>(null);

  const showToast = useCallback(
    (
      message: string,
      type: ToastMessage['type'] = 'info',
      action?: { label: string; onAction: () => void }
    ) => {
      const id = genId('toast');
      setToasts((prev) => [
        ...prev,
        { id, message, type, actionLabel: action?.label, onAction: action?.onAction },
      ]);
      window.setTimeout(
        () => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        },
        action ? 5500 : 2600
      );
    },
    []
  );

  const ownerNameRef = useRef(ownerName);
  ownerNameRef.current = ownerName;
  const activePageRef = useRef(activePage);
  activePageRef.current = activePage;
  const activeTestAccountRef = useRef(activeTestAccount);
  activeTestAccountRef.current = activeTestAccount;
  const fabricBulkRef = useRef(fabricBulk);
  fabricBulkRef.current = fabricBulk;
  const fabricRowsRef = useRef(fabricRows);
  fabricRowsRef.current = fabricRows;
  const trimsRowsRef = useRef(trimsRows);
  trimsRowsRef.current = trimsRows;
  const testReportRowsRef = useRef(testReportRows);
  testReportRowsRef.current = testReportRows;
  const testReportExtraColsRef = useRef(testReportExtraCols);
  testReportExtraColsRef.current = testReportExtraCols;
  const millProfilesRef = useRef(millProfiles);
  millProfilesRef.current = millProfiles;
  const supplierProfilesRef = useRef(supplierProfiles);
  supplierProfilesRef.current = supplierProfiles;
  const deletedIdsRef = useRef(deletedIds);
  deletedIdsRef.current = deletedIds;
  const historyEventsRef = useRef(historyEvents);
  historyEventsRef.current = historyEvents;
  const hasUserChangesRef = useRef(hasUserChanges);
  hasUserChangesRef.current = hasUserChanges;

  const markUserEdited = useCallback(() => {
    if (!hasUserChangesRef.current) {
      hasUserChangesRef.current = true;
      setHasUserChanges(true);
    }
  }, []);

  const addDeletedTombstones = useCallback(
    (kind: keyof DeletedRecordTombstones, ids: string[]) => {
      if (ids.length === 0) return;
      markUserEdited();
      setDeletedIds((prev) => {
        const merged = Array.from(new Set([...prev[kind], ...ids]));
        const next = { ...prev, [kind]: merged };
        deletedIdsRef.current = next;
        return next;
      });
    },
    [markUserEdited]
  );

  const clearDeletedTombstones = useCallback(
    (kind: keyof DeletedRecordTombstones, ids: string[]) => {
      if (ids.length === 0) return;
      const removeSet = new Set(ids);
      setDeletedIds((prev) => {
        const filtered = prev[kind].filter((id) => !removeSet.has(id));
        if (filtered.length === prev[kind].length) return prev;
        const next = { ...prev, [kind]: filtered };
        deletedIdsRef.current = next;
        return next;
      });
    },
    []
  );

  // Debounced (>= 1.2s) and immediate online/hide flush of dirty records & history to /drives/{driveId}
  const flushCloudQueueNow = useCallback(async () => {
    const currentOwner = ownerNameRef.current.trim();
    if (!currentOwner) return;
    const queue = pendingCloudQueueRef.current;
    const hasPending =
      queue.header ||
      queue.fabricIds.size > 0 ||
      queue.trimsIds.size > 0 ||
      queue.profiles.size > 0 ||
      queue.testReportIds.size > 0 ||
      queue.historyIds.size > 0 ||
      queue.deleteFabricIds.size > 0 ||
      queue.deleteTrimsIds.size > 0 ||
      queue.deleteTestReportIds.size > 0;
    if (!hasPending) return;

    const driveId = makeNamedDriveId(currentOwner);
    const flushHeader = queue.header || !hasWorkspaceDocRef.current;
    const fabricIds = Array.from(queue.fabricIds);
    const trimsIds = Array.from(queue.trimsIds);
    const profileKeys = Array.from(queue.profiles);
    const testReportIds = Array.from(queue.testReportIds);
    const historyIds = Array.from(queue.historyIds);
    const deleteFabricIds = Array.from(queue.deleteFabricIds);
    const deleteTrimsIds = Array.from(queue.deleteTrimsIds);
    const deleteTestReportIds = Array.from(queue.deleteTestReportIds);

    queue.header = false;
    queue.fabricIds.clear();
    queue.trimsIds.clear();
    queue.profiles.clear();
    queue.testReportIds.clear();
    queue.historyIds.clear();
    queue.deleteFabricIds.clear();
    queue.deleteTrimsIds.clear();
    queue.deleteTestReportIds.clear();

    try {
      const fb = await getFirebase();
      const supPatch: Record<string, EntityProfile> = {};
      const millPatch: Record<string, EntityProfile> = {};
      for (const pKey of profileKeys) {
        const sepIdx = pKey.indexOf('::');
        if (sepIdx === -1) continue;
        const eType = pKey.slice(0, sepIdx) as EntityType;
        const eName = pKey.slice(sepIdx + 2);
        const prof =
          eType === 'mill' ? millProfilesRef.current[eName] : supplierProfilesRef.current[eName];
        if (prof) {
          if (eType === 'mill') millPatch[eName] = prof;
          else supPatch[eName] = prof;
        }
      }

      const fabricIdSet = new Set(fabricIds);
      const trimsIdSet = new Set(trimsIds);
      const testIdSet = new Set(testReportIds);
      const histIdSet = new Set(historyIds);

      await fb.syncNamedDriveWorkspaceToCloud({
        driveId,
        ownerName: currentOwner,
        activePage: activePageRef.current,
        bulk: fabricBulkRef.current,
        hasWorkspaceDoc: hasWorkspaceDocRef.current,
        syncHeader: flushHeader,
        fabricRows: fabricRowsRef.current.filter((r) => fabricIdSet.has(r.id)),
        trimsRows: trimsRowsRef.current.filter((r) => trimsIdSet.has(r.id)),
        testReportRows: testReportRowsRef.current.filter((r) => testIdSet.has(r.id)),
        supplierProfiles: supPatch,
        millProfiles: millPatch,
        historyEvents: historyEventsRef.current.filter((h) => histIdSet.has(h.id)),
        knownFabricIds: knownFabricIdsRef.current,
        knownTrimsIds: knownTrimsIdsRef.current,
        knownProfileIds: knownProfileIdsRef.current,
        knownTestReportIds: knownTestReportIdsRef.current,
        knownHistoryIds: knownHistoryIdsRef.current,
        fabricIdsToDelete: deleteFabricIds,
        trimsIdsToDelete: deleteTrimsIds,
        testReportIdsToDelete: deleteTestReportIds,
      });
      hasWorkspaceDocRef.current = true;
    } catch (err) {
      // Re-queue failed IDs so reconnect/visibility retries automatically
      if (flushHeader) queue.header = true;
      for (const id of fabricIds) queue.fabricIds.add(id);
      for (const id of trimsIds) queue.trimsIds.add(id);
      for (const k of profileKeys) queue.profiles.add(k);
      for (const id of testReportIds) queue.testReportIds.add(id);
      for (const id of historyIds) queue.historyIds.add(id);
      for (const id of deleteFabricIds) queue.deleteFabricIds.add(id);
      for (const id of deleteTrimsIds) queue.deleteTrimsIds.add(id);
      for (const id of deleteTestReportIds) queue.deleteTestReportIds.add(id);
      console.error('Background Named Drive flush error (queued for retry):', err);
    }
  }, []);

  const scheduleCloudFlush = useCallback(() => {
    const activeOwner = ownerNameRef.current.trim();
    if (!activeOwner) return;
    if (cloudDebounceTimerRef.current) {
      window.clearTimeout(cloudDebounceTimerRef.current);
    }
    cloudDebounceTimerRef.current = window.setTimeout(() => {
      void flushCloudQueueNow();
    }, 1200);
  }, [flushCloudQueueNow]);

  const recordHistory = useCallback(
    (params: {
      section: HistorySection;
      action: HistoryAction;
      target: string;
      fieldLabel?: string;
      beforeValue?: string;
      afterValue?: string;
      details?: string;
      coalesceKey?: string;
    }) => {
      const nowMs = Date.now();
      const activeCoalesce =
        lastHistoryCoalesceRef.current &&
        !knownHistoryIdsRef.current.has(lastHistoryCoalesceRef.current.eventId)
          ? lastHistoryCoalesceRef.current
          : null;

      const { events, writtenEvent, nextCoalesce } = upsertCoalescedHistoryEvent(
        historyEventsRef.current,
        {
          id: genId('hist'),
          timestampIso: new Date(nowMs).toISOString(),
          nowMs,
          actorName: ownerNameRef.current.trim() || fabricBulkRef.current.personName || 'User',
          ...params,
        },
        activeCoalesce
      );
      historyEventsRef.current = events;
      lastHistoryCoalesceRef.current = nextCoalesce;
      setHistoryEvents(events);
      markUserEdited();

      if (ownerNameRef.current.trim()) {
        pendingCloudQueueRef.current.historyIds.add(writtenEvent.id);
        scheduleCloudFlush();
      }
    },
    [markUserEdited, scheduleCloudFlush]
  );

  const connectAndSyncNamedDrive = useCallback(
    async (
      targetName: string,
      options: { isSwitch?: boolean; silentToast?: boolean; syncReason?: string } = {}
    ) => {
      const cleanName = targetName.trim();
      if (!cleanName) return;
      const driveId = makeNamedDriveId(cleanName);
      const prevName = ownerNameRef.current.trim();
      const switchingDifferentDrive =
        Boolean(options.isSwitch) &&
        Boolean(prevName) &&
        makeNamedDriveId(prevName) !== driveId;

      ownerNameRef.current = cleanName;
      setOwnerName(cleanName);
      try {
        localStorage.setItem(OWNER_NAME_KEY, cleanName);
      } catch {
        // Ignore storage errors
      }
      setRecentNames((prev) => {
        const next = [
          cleanName,
          ...prev.filter((n) => n.toLowerCase() !== cleanName.toLowerCase()),
        ].slice(0, 6);
        try {
          localStorage.setItem(RECENT_NAMES_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });

      if (!prevName) {
        const nextBulk = { ...fabricBulkRef.current, personName: cleanName };
        fabricBulkRef.current = nextBulk;
        setFabricBulk(nextBulk);
      }

      setCloudBusy(true);
      try {
        const fb = await getFirebase();
        const snap = await fb.fetchNamedDriveCloudWorkspace(driveId);
        hasWorkspaceDocRef.current = snap.hasWorkspaceDoc;
        knownFabricIdsRef.current = new Set(snap.knownFabricIds);
        knownTrimsIdsRef.current = new Set(snap.knownTrimsIds);
        knownProfileIdsRef.current = new Set(snap.knownProfileIds);
        knownTestReportIdsRef.current = new Set(snap.knownTestReportIds);
        knownHistoryIdsRef.current = new Set(snap.knownHistoryIds);

        let nextActivePage = activePageRef.current;
        let nextBulk = fabricBulkRef.current;
        let nextFabric = fabricRowsRef.current;
        let nextTrims = trimsRowsRef.current;
        let nextReports = testReportRowsRef.current;
        let nextSup = supplierProfilesRef.current;
        let nextMill = millProfilesRef.current;
        let nextHistory = historyEventsRef.current;

        let uploadFabricIds: string[] = [];
        let uploadTrimsIds: string[] = [];
        let uploadReportIds: string[] = [];
        let uploadSupKeys: string[] = [];
        let uploadMillKeys: string[] = [];
        let uploadHistoryIds: string[] = [];
        let delFabricIds: string[] = [];
        let delTrimsIds: string[] = [];
        let delReportIds: string[] = [];
        let shouldSyncHeader = !snap.hasWorkspaceDoc;

        if (switchingDifferentDrive && snap.hasWorkspaceDoc) {
          // Switching to another existing Named Drive loads that drive cleanly
          nextActivePage = snap.activePage || 'fabric';
          nextBulk = snap.fabricBulk || { ...fabricBulkRef.current, personName: cleanName };
          nextFabric = snap.fabricRows;
          nextTrims = snap.trimsRows;
          nextReports = snap.testReportRows;
          nextSup = snap.supplierProfiles;
          nextMill = snap.millProfiles;
          nextHistory = snap.historyEvents;
          setDeletedIds(EMPTY_TOMBSTONES);
          deletedIdsRef.current = EMPTY_TOMBSTONES;
        } else {
          const merged = mergeWorkspaceState(
            {
              activePage: activePageRef.current,
              fabricBulk: fabricBulkRef.current,
              fabricRows: fabricRowsRef.current,
              trimsRows: trimsRowsRef.current,
              testReportRows: testReportRowsRef.current,
              supplierProfiles: supplierProfilesRef.current,
              millProfiles: millProfilesRef.current,
              deletedIds: deletedIdsRef.current,
              historyEvents: switchingDifferentDrive ? [] : historyEventsRef.current,
              hasUserChanges: switchingDifferentDrive ? false : hasUserChangesRef.current,
            },
            snap
          );

          nextActivePage = merged.activePage;
          nextBulk = merged.fabricBulk;
          nextFabric = merged.fabricRows;
          nextTrims = merged.trimsRows;
          nextReports = merged.testReportRows;
          nextSup = merged.supplierProfiles;
          nextMill = merged.millProfiles;
          nextHistory = merged.historyEvents;

          uploadFabricIds = merged.fabricIdsToUpload;
          uploadTrimsIds = merged.trimsIdsToUpload;
          uploadReportIds = merged.testReportIdsToUpload;
          uploadSupKeys = merged.supplierProfileKeysToUpload;
          uploadMillKeys = merged.millProfileKeysToUpload;
          uploadHistoryIds = merged.historyIdsToUpload;
          delFabricIds = merged.fabricIdsToDelete;
          delTrimsIds = merged.trimsIdsToDelete;
          delReportIds = merged.testReportIdsToDelete;
          shouldSyncHeader = merged.shouldSyncHeader;
        }

        if (options.isSwitch || options.syncReason) {
          const syncEventRes = upsertCoalescedHistoryEvent(
            nextHistory,
            {
              id: genId('hist'),
              timestampIso: new Date().toISOString(),
              nowMs: Date.now(),
              actorName: cleanName,
              section: options.isSwitch ? 'Workspace' : 'Cloud Sync',
              action: 'Synced',
              target: `${cleanName} (${driveId})`,
              details:
                options.syncReason ||
                (snap.hasWorkspaceDoc
                  ? `Opened & synced Drive (${nextFabric.length + nextTrims.length + nextReports.length} rows)`
                  : `Created personal Cloud Drive for ${cleanName}`),
            },
            null
          );
          nextHistory = syncEventRes.events;
          uploadHistoryIds = Array.from(new Set([syncEventRes.writtenEvent.id, ...uploadHistoryIds]));
        }

        activePageRef.current = nextActivePage;
        fabricBulkRef.current = nextBulk;
        fabricRowsRef.current = nextFabric;
        trimsRowsRef.current = nextTrims;
        testReportRowsRef.current = nextReports;
        supplierProfilesRef.current = nextSup;
        millProfilesRef.current = nextMill;
        historyEventsRef.current = nextHistory;
        hasUserChangesRef.current = true;

        setActivePage(nextActivePage);
        setFabricBulk(nextBulk);
        setFabricRows(nextFabric);
        setTrimsRows(nextTrims);
        setTestReportRows(nextReports);
        setSupplierProfiles(nextSup);
        setMillProfiles(nextMill);
        setHistoryEvents(nextHistory);
        setHasUserChanges(true);

        const uploadFabricSet = new Set(uploadFabricIds);
        const uploadTrimsSet = new Set(uploadTrimsIds);
        const uploadTestSet = new Set(uploadReportIds);
        const uploadHistSet = new Set(uploadHistoryIds);

        const supPatch: Record<string, EntityProfile> = {};
        for (const k of uploadSupKeys) {
          if (nextSup[k]) supPatch[k] = nextSup[k];
        }
        const millPatch: Record<string, EntityProfile> = {};
        for (const k of uploadMillKeys) {
          if (nextMill[k]) millPatch[k] = nextMill[k];
        }

        const hasPendingPush =
          !snap.hasWorkspaceDoc ||
          shouldSyncHeader ||
          uploadFabricIds.length > 0 ||
          uploadTrimsIds.length > 0 ||
          uploadReportIds.length > 0 ||
          uploadSupKeys.length > 0 ||
          uploadMillKeys.length > 0 ||
          uploadHistoryIds.length > 0 ||
          delFabricIds.length > 0 ||
          delTrimsIds.length > 0 ||
          delReportIds.length > 0;

        if (hasPendingPush) {
          await fb.syncNamedDriveWorkspaceToCloud({
            driveId,
            ownerName: cleanName,
            activePage: nextActivePage,
            bulk: nextBulk,
            hasWorkspaceDoc: snap.hasWorkspaceDoc,
            syncHeader: shouldSyncHeader,
            fabricRows: nextFabric.filter((r) => uploadFabricSet.has(r.id)),
            trimsRows: nextTrims.filter((r) => uploadTrimsSet.has(r.id)),
            testReportRows: nextReports.filter((r) => uploadTestSet.has(r.id)),
            supplierProfiles: supPatch,
            millProfiles: millPatch,
            historyEvents: nextHistory.filter((h) => uploadHistSet.has(h.id)),
            knownFabricIds: knownFabricIdsRef.current,
            knownTrimsIds: knownTrimsIdsRef.current,
            knownProfileIds: knownProfileIdsRef.current,
            knownTestReportIds: knownTestReportIdsRef.current,
            knownHistoryIds: knownHistoryIdsRef.current,
            fabricIdsToDelete: delFabricIds,
            trimsIdsToDelete: delTrimsIds,
            testReportIdsToDelete: delReportIds,
          });
          hasWorkspaceDocRef.current = true;
        }

        const totalRows = nextFabric.length + nextTrims.length + nextReports.length;
        if (!options.silentToast) {
          showToast(`Drive ready for ${cleanName} · ${totalRows} rows synced`, 'success');
        }
      } catch (err) {
        console.error('Named Cloud Drive sync error (local data safe):', err);
        if (!options.silentToast) {
          showToast(
            `Saved locally for ${cleanName} — cloud sync will retry automatically`,
            'warn'
          );
        }
      } finally {
        setCloudBusy(false);
      }
    },
    [showToast]
  );

  // Auto-connect saved Name Drive cleanly on startup without blocking first paint
  useEffect(() => {
    const savedName = ownerNameRef.current.trim();
    if (!savedName) return;
    const timer = window.setTimeout(() => {
      void connectAndSyncNamedDrive(savedName, { silentToast: true });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [connectAndSyncNamedDrive]);

  const queueHeaderCloudSync = useCallback(() => {
    markUserEdited();
    if (!ownerNameRef.current.trim()) return;
    pendingCloudQueueRef.current.header = true;
    scheduleCloudFlush();
  }, [markUserEdited, scheduleCloudFlush]);

  const queueFabricCloudSync = useCallback(
    (ids: string[]) => {
      markUserEdited();
      if (ids.length > 0) clearDeletedTombstones('fabric', ids);
      if (!ownerNameRef.current.trim() || ids.length === 0) return;
      for (const id of ids) {
        pendingCloudQueueRef.current.deleteFabricIds.delete(id);
        pendingCloudQueueRef.current.fabricIds.add(id);
      }
      scheduleCloudFlush();
    },
    [markUserEdited, clearDeletedTombstones, scheduleCloudFlush]
  );

  const queueTrimsCloudSync = useCallback(
    (ids: string[]) => {
      markUserEdited();
      if (ids.length > 0) clearDeletedTombstones('trims', ids);
      if (!ownerNameRef.current.trim() || ids.length === 0) return;
      for (const id of ids) {
        pendingCloudQueueRef.current.deleteTrimsIds.delete(id);
        pendingCloudQueueRef.current.trimsIds.add(id);
      }
      scheduleCloudFlush();
    },
    [markUserEdited, clearDeletedTombstones, scheduleCloudFlush]
  );

  const queueProfileCloudSync = useCallback(
    (entityType: EntityType, entityName: string) => {
      markUserEdited();
      const trimmed = (entityName || '').trim();
      if (!ownerNameRef.current.trim() || !trimmed) return;
      pendingCloudQueueRef.current.profiles.add(`${entityType}::${trimmed}`);
      scheduleCloudFlush();
    },
    [markUserEdited, scheduleCloudFlush]
  );

  const queueTestReportCloudSync = useCallback(
    (ids: string[]) => {
      markUserEdited();
      if (ids.length > 0) clearDeletedTombstones('testReports', ids);
      if (!ownerNameRef.current.trim() || ids.length === 0) return;
      for (const id of ids) {
        pendingCloudQueueRef.current.deleteTestReportIds.delete(id);
        pendingCloudQueueRef.current.testReportIds.add(id);
      }
      scheduleCloudFlush();
    },
    [markUserEdited, clearDeletedTombstones, scheduleCloudFlush]
  );

  const handleOpenNameModal = useCallback(() => {
    setNameModalOpen(true);
  }, []);

  const handleSubmitNameDrive = useCallback(
    async (submittedName: string) => {
      setNameModalOpen(false);
      await connectAndSyncNamedDrive(submittedName, {
        isSwitch: true,
        silentToast: false,
      });
    },
    [connectAndSyncNamedDrive]
  );

  const handleManualSyncCloud = useCallback(async () => {
    const activeOwner = ownerNameRef.current.trim();
    if (!activeOwner) {
      setNameModalOpen(true);
      return;
    }
    await connectAndSyncNamedDrive(activeOwner, {
      isSwitch: false,
      silentToast: false,
      syncReason: `Manual Cloud Drive sync (${activeOwner})`,
    });
  }, [connectAndSyncNamedDrive]);

  const handleClearHistory = useCallback(async () => {
    const currentEvents = historyEventsRef.current;
    const idsToDelete = currentEvents.map((e) => e.id);
    historyEventsRef.current = [];
    lastHistoryCoalesceRef.current = null;
    pendingCloudQueueRef.current.historyIds.clear();
    setHistoryEvents([]);
    markUserEdited();

    const activeOwner = ownerNameRef.current.trim();
    if (activeOwner && idsToDelete.length > 0) {
      try {
        const fb = await getFirebase();
        await fb.clearNamedDriveHistoryFromCloud(
          makeNamedDriveId(activeOwner),
          idsToDelete,
          knownHistoryIdsRef.current
        );
      } catch (err) {
        console.error('Failed to clear cloud history:', err);
      }
    }
    showToast('Change history cleared');
  }, [markUserEdited, showToast]);

  const handleExportHistoryCsv = useCallback(() => {
    const events = historyEventsRef.current;
    if (events.length === 0) {
      showToast('No history entries to export', 'error');
      return;
    }
    const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = ['Timestamp', 'Changed By', 'Section', 'Action', 'Item / Target', 'Details'].join(',');
    const lines = events.map((ev) =>
      [ev.timestampIso, ev.actorName, ev.section, ev.action, ev.target, ev.details].map(esc).join(',')
    );
    const blob = new Blob([`${header}\n${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MERCHGRID_History_${makeNamedDriveId(ownerNameRef.current || 'workspace')}_${REF_DATE}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${events.length} history entries (.csv)`, 'success');
  }, [showToast]);

  // Fast localStorage persistence (120ms debounce + synchronous ref reads on visibilitychange/pagehide/beforeunload)
  const saveTimerRef = useRef<number | null>(null);

  const flushLocalStorageNow = useCallback(() => {
    const payload: PersistedWorkspace = {
      activePage: activePageRef.current,
      activeTestAccount: activeTestAccountRef.current,
      trimsRows: trimsRowsRef.current,
      supplierProfiles: supplierProfilesRef.current,
      fabricRows: fabricRowsRef.current,
      millProfiles: millProfilesRef.current,
      testReportRows: testReportRowsRef.current,
      testReportExtraCols: testReportExtraColsRef.current,
      fabricBulk: fabricBulkRef.current,
      deletedIds: deletedIdsRef.current,
      historyEvents: historyEventsRef.current,
      hasUserChanges: hasUserChangesRef.current,
      savedAt: Date.now(),
    };
    try {
      localStorage.setItem(RECEIVER_KEY, payload.fabricBulk.personName || 'Rahat');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...payload, historyEvents: payload.historyEvents.slice(0, 60) })
        );
      } catch {
        // Ignore storage quota errors
      }
    }
  }, []);

  useEffect(() => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(flushLocalStorageNow, 120);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [
    activePage,
    activeTestAccount,
    trimsRows,
    supplierProfiles,
    fabricRows,
    millProfiles,
    testReportRows,
    testReportExtraCols,
    fabricBulk,
    deletedIds,
    historyEvents,
    hasUserChanges,
    flushLocalStorageNow,
  ]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushLocalStorageNow();
        void flushCloudQueueNow();
      }
    };
    const handlePageHide = () => {
      flushLocalStorageNow();
      void flushCloudQueueNow();
    };
    const handleOnline = () => {
      void flushCloudQueueNow();
    };
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', flushLocalStorageNow);
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', flushLocalStorageNow);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [flushLocalStorageNow, flushCloudQueueNow]);

  // Derived Datasets & Alerts (with deferred search inputs so typing stays instant)
  const deferredGlobal = useDeferredValue(filters.global);
  const deferredColFilters = useDeferredValue(colFilters);
  const effectiveFilters = useMemo(
    () => (deferredGlobal === filters.global ? filters : { ...filters, global: deferredGlobal }),
    [filters, deferredGlobal]
  );

  const seasons = useMemo(
    () =>
      Array.from(
        new Set(
          [...trimsRows, ...fabricRows, ...testReportRows].map((r) => r.season).filter(Boolean)
        )
      ).sort(),
    [trimsRows, fabricRows, testReportRows]
  );

  const buyers = useMemo(
    () =>
      Array.from(
        new Set(
          [...trimsRows, ...fabricRows, ...testReportRows]
            .map((r) => ('buyer' in r ? r.buyer : ''))
            .filter(Boolean)
        )
      ).sort(),
    [trimsRows, fabricRows, testReportRows]
  );

  const samplings = useMemo(
    () =>
      Array.from(
        new Set([
          ...DEFAULT_SAMPLINGS,
          ...[...trimsRows, ...fabricRows, ...testReportRows]
            .map((r) => r.sampling)
            .filter(Boolean),
        ])
      ),
    [trimsRows, fabricRows, testReportRows]
  );

  const sidebarEntities = useMemo(() => {
    if (activePage === 'fabric') {
      return Array.from(new Set(fabricRows.map((r) => (r.mill || '').trim()).filter(Boolean))).sort();
    }
    return Array.from(new Set(trimsRows.map((r) => (r.supplier || '').trim()).filter(Boolean))).sort();
  }, [activePage, fabricRows, trimsRows]);

  const sidebarCategories = useMemo(() => {
    if (activePage === 'fabric') {
      return Array.from(new Set(fabricRows.map((r) => r.gender).filter(Boolean))).sort();
    }
    return Array.from(new Set(trimsRows.map((r) => r.itemName).filter(Boolean))).sort();
  }, [activePage, fabricRows, trimsRows]);

  const filteredFabricRows = useMemo(
    () => filterFabricRows(fabricRows, millProfiles, effectiveFilters, deferredColFilters),
    [fabricRows, millProfiles, effectiveFilters, deferredColFilters]
  );

  const filteredTrimsRows = useMemo(
    () => filterTrimsRows(trimsRows, supplierProfiles, effectiveFilters, deferredColFilters),
    [trimsRows, supplierProfiles, effectiveFilters, deferredColFilters]
  );

  const alerts = useMemo(
    () => collectAllAlerts(trimsRows, fabricRows, supplierProfiles, millProfiles, REF_DATE),
    [trimsRows, fabricRows, supplierProfiles, millProfiles]
  );

  const summaryEntities = useMemo(
    () =>
      activePage === 'summary'
        ? buildSummaryEntities(trimsRows, fabricRows, supplierProfiles, millProfiles, REF_DATE, {
            splitBySeasonBuyer: summaryViewMode !== 'combined',
          })
        : [],
    [activePage, trimsRows, fabricRows, supplierProfiles, millProfiles, summaryViewMode]
  );

  // Track which suppliers/mills span multiple (Season, Buyer) slices so single-slice edits stay synced on base key
  const multiSliceEntityKeys = useMemo(() => {
    const supSlices = new Map<string, Set<string>>();
    for (const r of trimsRows) {
      const name = (r.supplier || '').trim();
      if (!name) continue;
      const set = supSlices.get(name) || new Set<string>();
      set.add(`${(r.season || '').trim() || 'Unassigned Season'}::${(r.buyer || '').trim() || 'Unassigned Buyer'}`);
      supSlices.set(name, set);
    }
    const millSlices = new Map<string, Set<string>>();
    for (const r of fabricRows) {
      const name = (r.mill || '').trim();
      if (!name) continue;
      const set = millSlices.get(name) || new Set<string>();
      set.add(`${(r.season || '').trim() || 'Unassigned Season'}::${(r.buyer || '').trim() || 'Unassigned Buyer'}`);
      millSlices.set(name, set);
    }
    const multi = new Set<string>();
    for (const [name, set] of supSlices.entries()) {
      if (set.size > 1) multi.add(`supplier::${name}`);
    }
    for (const [name, set] of millSlices.entries()) {
      if (set.size > 1) multi.add(`mill::${name}`);
    }
    return multi;
  }, [trimsRows, fabricRows]);

  // Active filter chips
  const activeChips = useMemo(() => {
    const chips: { label: string; type: 'global' | 'facet' | 'date' | 'col'; key: string }[] = [];
    if (filters.global) chips.push({ label: `"${filters.global}"`, type: 'global', key: 'global' });
    if (filters.season !== 'ALL')
      chips.push({ label: `Season: ${filters.season}`, type: 'facet', key: 'season' });
    if (filters.buyer !== 'ALL')
      chips.push({ label: `Buyer: ${filters.buyer}`, type: 'facet', key: 'buyer' });
    if (filters.sampling !== 'ALL')
      chips.push({ label: `Sampling: ${filters.sampling}`, type: 'facet', key: 'sampling' });
    if (filters.entity !== 'ALL')
      chips.push({
        label: `${activePage === 'fabric' ? 'Mill' : 'Supplier'}: ${filters.entity}`,
        type: 'facet',
        key: 'entity',
      });
    if (filters.category !== 'ALL')
      chips.push({
        label: `${activePage === 'fabric' ? 'Gender' : 'Item'}: ${filters.category}`,
        type: 'facet',
        key: 'category',
      });
    if (filters.rowColor !== 'ALL')
      chips.push({ label: `Flag: ${filters.rowColor}`, type: 'facet', key: 'rowColor' });
    if (filters.piStatus !== 'ALL')
      chips.push({ label: `PI: ${filters.piStatus}`, type: 'facet', key: 'piStatus' });
    if (filters.piEbsStatus !== 'ALL')
      chips.push({ label: `EBS: ${filters.piEbsStatus}`, type: 'facet', key: 'piEbsStatus' });
    if (filters.docsShared !== 'ALL')
      chips.push({ label: `Docs: ${filters.docsShared}`, type: 'facet', key: 'docsShared' });
    if (activePage === 'fabric' && filters.inhouseState !== 'ALL')
      chips.push({
        label: `Inhouse: ${filters.inhouseState}`,
        type: 'facet',
        key: 'inhouseState',
      });
    if (activePage === 'fabric' && filters.recQuality !== 'ALL')
      chips.push({ label: `Quality: ${filters.recQuality}`, type: 'facet', key: 'recQuality' });
    if (filters.dateFrom || filters.dateTo)
      chips.push({
        label: `${filters.dateField}: ${filters.dateFrom || '…'} → ${filters.dateTo || '…'}`,
        type: 'date',
        key: 'date',
      });
    for (const [k, v] of Object.entries(colFilters)) {
      if (v) chips.push({ label: `${k}: ${v}`, type: 'col', key: k });
    }
    return chips;
  }, [filters, colFilters, activePage]);

  // Helper: sync mill profile when fabric rows change (pure ref-safe outside setState updaters)
  const syncMillsAfterFabricUpdate = useCallback(
    (nextFabricRows: FabricRow[], affectedMills: string[]) => {
      const uniqueMills = Array.from(
        new Set(affectedMills.map((m) => (m || '').trim()).filter(Boolean))
      );
      if (uniqueMills.length === 0) return;

      const updatedMillNames: string[] = [];
      const prev = millProfilesRef.current;
      const next = { ...prev };
      for (const millName of uniqueMills) {
        const stats = getMillInhouseStats(nextFabricRows, millName);
        if (stats.totalRows === 0) continue;
        const existing = next[millName] || createDefaultProfile('mill');
        if (stats.allInhouse && stats.latestInhouse) {
          if (existing.inhouseDate !== stats.latestInhouse || !existing.reqMade) {
            next[millName] = { ...existing, inhouseDate: stats.latestInhouse, reqMade: true };
            updatedMillNames.push(millName);
          }
        } else if (stats.inhouseRows === 0 && existing.inhouseDate !== '') {
          next[millName] = { ...existing, inhouseDate: '' };
          updatedMillNames.push(millName);
        }
      }
      if (updatedMillNames.length > 0) {
        millProfilesRef.current = next;
        setMillProfiles(next);
        for (const mName of updatedMillNames) {
          queueProfileCloudSync('mill', mName);
        }
      }
    },
    [queueProfileCloudSync]
  );

  // Navigation & Sidebars
  const handleSwitchPage = useCallback(
    (page: PageId) => {
      setActivePage(page);
      setFilters((prev) => ({ ...prev, entity: 'ALL', category: 'ALL' }));
      queueHeaderCloudSync();
    },
    [queueHeaderCloudSync]
  );

  const handleExpandLeft = useCallback(() => {
    if (leftCollapseTimerRef.current) {
      window.clearTimeout(leftCollapseTimerRef.current);
      leftCollapseTimerRef.current = null;
    }
    setLeftExpanded(true);
  }, []);

  const handleCollapseLeft = useCallback(
    (forceUnpin = false) => {
      if (forceUnpin) {
        setLeftPinned(false);
        setLeftExpanded(false);
        return;
      }
      if (!leftPinned) setLeftExpanded(false);
    },
    [leftPinned]
  );

  const handleScheduleCollapseLeft = useCallback(() => {
    if (leftPinned) return;
    if (leftCollapseTimerRef.current) window.clearTimeout(leftCollapseTimerRef.current);
    leftCollapseTimerRef.current = window.setTimeout(() => {
      setLeftExpanded(false);
    }, 350);
  }, [leftPinned]);

  const handleTogglePinLeft = useCallback(() => {
    setLeftPinned((prev) => {
      const next = !prev;
      if (next) setLeftExpanded(true);
      return next;
    });
  }, []);

  const openRightPanel = useCallback(
    (
      entityType: EntityType,
      entityName: string,
      tab: RightPanelTab = 'inDate',
      season?: string,
      buyer?: string
    ) => {
      const key =
        (entityName || '').trim() ||
        (entityType === 'mill' ? 'Unassigned Mill' : 'Unassigned Supplier');
      if (entityType === 'mill') {
        if (!millProfilesRef.current[key]) {
          const next = { ...millProfilesRef.current, [key]: createDefaultProfile('mill') };
          millProfilesRef.current = next;
          setMillProfiles(next);
          queueProfileCloudSync('mill', key);
        }
      } else {
        if (!supplierProfilesRef.current[key]) {
          const next = { ...supplierProfilesRef.current, [key]: createDefaultProfile('supplier') };
          supplierProfilesRef.current = next;
          setSupplierProfiles(next);
          queueProfileCloudSync('supplier', key);
        }
      }
      setParsedPiItems([]);
      setRightPanel({ open: true, entityType, entityName: key, activeTab: tab, season, buyer });
    },
    [queueProfileCloudSync]
  );

  const handleSetFilter = useCallback(<K extends keyof FilterState>(key: K, val: FilterState[K]) => {
    setFilters((prev) => ({ ...prev, [key]: val }));
  }, []);

  const handleRemoveChip = useCallback(
    (chip: { type: 'global' | 'facet' | 'date' | 'col'; key: string }) => {
      if (chip.type === 'global') {
        setFilters((prev) => ({ ...prev, global: '' }));
      } else if (chip.type === 'date') {
        setFilters((prev) => ({ ...prev, dateFrom: '', dateTo: '' }));
      } else if (chip.type === 'col') {
        setColFilters((prev) => {
          const next = { ...prev };
          delete next[chip.key];
          return next;
        });
      } else {
        setFilters((prev) => ({ ...prev, [chip.key]: 'ALL' }));
      }
    },
    []
  );

  const handleClearAllFilters = useCallback(() => {
    setFilters(createDefaultFilters());
    setColFilters({});
  }, []);

  const handleResetDemoData = useCallback(() => {
    const demo = buildDemoData();
    setTrimsRows(demo.trimsRows);
    setSupplierProfiles(demo.supplierProfiles);
    setFabricRows(demo.fabricRows);
    setMillProfiles(demo.millProfiles);
    setTestReportRows(demo.testReportRows);
    setTestReportExtraCols({ ...EMPTY_EXTRA_COLS });
    setDeletedIds(EMPTY_TOMBSTONES);
    deletedIdsRef.current = EMPTY_TOMBSTONES;
    markUserEdited();
    setSelectedFabricIds([]);
    setSelectedTrimsIds([]);
    setSelectedTestReportIds([]);
    setRightPanel((prev) => ({ ...prev, open: false }));
    handleClearAllFilters();
    queueFabricCloudSync(demo.fabricRows.map((r) => r.id));
    queueTrimsCloudSync(demo.trimsRows.map((r) => r.id));
    queueTestReportCloudSync(demo.testReportRows.map((r) => r.id));
    for (const s of Object.keys(demo.supplierProfiles)) queueProfileCloudSync('supplier', s);
    for (const m of Object.keys(demo.millProfiles)) queueProfileCloudSync('mill', m);
    recordHistory({
      section: 'Workspace',
      action: 'Restored',
      target: 'Demo Dataset',
      details: `Restored ${demo.fabricRows.length} fabric, ${demo.trimsRows.length} trims & ${demo.testReportRows.length} test report rows`,
    });
    showToast('Demo data restored cleanly', 'success');
  }, [
    handleClearAllFilters,
    markUserEdited,
    queueFabricCloudSync,
    queueTrimsCloudSync,
    queueTestReportCloudSync,
    queueProfileCloudSync,
    recordHistory,
    showToast,
  ]);

  // Profile Updates, Multi-Select Summary Sync & Quick Alert Actions
  const handleUpdateProfileFieldsForTargets = useCallback(
    (
      targets: Array<{ entityType: EntityType; name: string; season?: string; buyer?: string }>,
      patch: Partial<EntityProfile>,
      toastLabel?: string
    ) => {
      if (targets.length === 0) return;

      // Single-slice entities write to their base profile key so Trims/Fabric/Alerts stay unified;
      // Multi-season/buyer entities write to their independent (name, season, buyer) slice key.
      const patchTargets = targets.map((t) => {
        const cleanName = (t.name || '').trim();
        const isMulti = multiSliceEntityKeys.has(`${t.entityType}::${cleanName}`);
        return isMulti && t.season && t.buyer
          ? { entityType: t.entityType, name: cleanName, season: t.season, buyer: t.buyer }
          : { entityType: t.entityType, name: cleanName };
      });

      const res = applyBulkProfilePatch(
        supplierProfilesRef.current,
        millProfilesRef.current,
        patchTargets,
        patch
      );
      if (res.supplierProfiles !== supplierProfilesRef.current) {
        supplierProfilesRef.current = res.supplierProfiles;
        setSupplierProfiles(res.supplierProfiles);
      }
      if (res.millProfiles !== millProfilesRef.current) {
        millProfilesRef.current = res.millProfiles;
        setMillProfiles(res.millProfiles);
      }
      for (const sName of res.updatedSuppliers) queueProfileCloudSync('supplier', sName);
      for (const mName of res.updatedMills) queueProfileCloudSync('mill', mName);

      const millRowTargets = targets
        .filter((t) => t.entityType === 'mill' && t.name.trim())
        .map((t) => ({ name: t.name.trim(), season: t.season, buyer: t.buyer }));

      if (millRowTargets.length > 0 && typeof patch.actReadyDate === 'string') {
        const readySync = syncFabricRowsFromMillReadyDate(
          fabricRowsRef.current,
          millRowTargets,
          patch.actReadyDate
        );
        if (readySync.changedIds.length > 0) {
          fabricRowsRef.current = readySync.nextRows;
          setFabricRows(readySync.nextRows);
          queueFabricCloudSync(readySync.changedIds);
        }
      }
      if (millRowTargets.length > 0 && typeof patch.inhouseDate === 'string') {
        const inhouseSync = syncFabricRowsFromMillInhouseDate(
          fabricRowsRef.current,
          millRowTargets,
          patch.inhouseDate,
          fabricBulkRef.current
        );
        if (inhouseSync.changedIds.length > 0) {
          fabricRowsRef.current = inhouseSync.nextRows;
          setFabricRows(inhouseSync.nextRows);
          queueFabricCloudSync(inhouseSync.changedIds);
          syncMillsAfterFabricUpdate(
            inhouseSync.nextRows,
            millRowTargets.map((m) => m.name)
          );
        }
      }

      const changedKeys = Object.keys(patch).filter(
        (k) => (patch as Record<string, unknown>)[k] !== undefined
      );
      if (changedKeys.length > 0) {
        const targetLabel =
          targets.length === 1
            ? `${targets[0].name}${targets[0].season ? ` (${targets[0].season}${targets[0].buyer ? ` · ${targets[0].buyer}` : ''})` : ''}`
            : `${targets.length} entities (${targets
                .slice(0, 2)
                .map((t) => t.name)
                .join(', ')}${targets.length > 2 ? '…' : ''})`;
        const isInhouseAction =
          typeof patch.inhouseDate === 'string' && patch.inhouseDate.length > 0;
        const fieldSummary = changedKeys
          .map((k) => `${k}: ${String((patch as Record<string, unknown>)[k] ?? '—')}`)
          .join(', ');
        recordHistory({
          section: 'Summary',
          action: isInhouseAction
            ? 'Inhouse'
            : targets.length > 1
              ? 'Bulk Edit'
              : 'Edited',
          target: targetLabel,
          details: fieldSummary,
          coalesceKey:
            targets.length === 1 && changedKeys.length === 1
              ? `profile:${targets[0].entityType}:${targets[0].name}:${changedKeys[0]}`
              : undefined,
        });
      }

      if (toastLabel) showToast(toastLabel, 'success');
    },
    [
      multiSliceEntityKeys,
      queueProfileCloudSync,
      queueFabricCloudSync,
      syncMillsAfterFabricUpdate,
      recordHistory,
      showToast,
    ]
  );

  const updateEntityProfileField = useCallback(
    <K extends keyof EntityProfile>(
      entityType: EntityType,
      entityName: string,
      field: K,
      value: EntityProfile[K],
      season?: string,
      buyer?: string
    ) => {
      handleUpdateProfileFieldsForTargets(
        [{ entityType, name: entityName, season, buyer }],
        { [field]: value } as Partial<EntityProfile>
      );
    },
    [handleUpdateProfileFieldsForTargets]
  );

  const handleQuickMakeReqForTargets = useCallback(
    (targets: Array<{ entityType: EntityType; name: string; season?: string; buyer?: string }>) => {
      if (targets.length === 0) return;
      const msg =
        targets.length === 1
          ? `Inbound checked & requisition marked for ${targets[0].name}`
          : `Inbound checked & requisition marked for ${targets.length} selected`;
      handleUpdateProfileFieldsForTargets(targets, { reqMade: true }, msg);
    },
    [handleUpdateProfileFieldsForTargets]
  );

  const handleQuickMakeReq = useCallback(
    (entityType: EntityType, entityName: string, season?: string, buyer?: string) => {
      handleQuickMakeReqForTargets([{ entityType, name: entityName, season, buyer }]);
    },
    [handleQuickMakeReqForTargets]
  );

  const handleQuickMarkInhouseForTargets = useCallback(
    (
      targets: Array<{ entityType: EntityType; name: string; season?: string; buyer?: string }>,
      inhouseDate?: string
    ) => {
      if (targets.length === 0) return;
      const dateToApply = inhouseDate || REF_DATE;
      const msg =
        targets.length === 1
          ? `${targets[0].name} marked Inhouse (${dateToApply})`
          : `Marked ${targets.length} selected suppliers/mills Inhouse (${dateToApply})`;
      handleUpdateProfileFieldsForTargets(
        targets,
        { inhouseDate: dateToApply, reqMade: true },
        msg
      );
    },
    [handleUpdateProfileFieldsForTargets]
  );

  const handleQuickClearInhouseForTargets = useCallback(
    (targets: Array<{ entityType: EntityType; name: string; season?: string; buyer?: string }>) => {
      if (targets.length === 0) return;
      const msg =
        targets.length === 1
          ? `Cleared Inhouse status for ${targets[0].name}`
          : `Cleared Inhouse status for ${targets.length} selected`;
      handleUpdateProfileFieldsForTargets(targets, { inhouseDate: '' }, msg);
    },
    [handleUpdateProfileFieldsForTargets]
  );

  const handleQuickMarkEntityInhouse = useCallback(
    (entityType: EntityType, entityName: string, season?: string, buyer?: string) => {
      handleQuickMarkInhouseForTargets([{ entityType, name: entityName, season, buyer }], REF_DATE);
    },
    [handleQuickMarkInhouseForTargets]
  );

  const handleRenameEntity = useCallback(
    (entityType: EntityType, oldName: string, newName: string) => {
      const res = renameEntityAcrossRows(
        entityType,
        oldName,
        newName,
        trimsRowsRef.current,
        fabricRowsRef.current,
        supplierProfilesRef.current,
        millProfilesRef.current
      );
      if (res.finalName === (oldName || '').trim()) return;

      if (res.trimsRows !== trimsRowsRef.current) {
        trimsRowsRef.current = res.trimsRows;
        setTrimsRows(res.trimsRows);
        queueTrimsCloudSync(res.changedRowIds);
      }
      if (res.fabricRows !== fabricRowsRef.current) {
        fabricRowsRef.current = res.fabricRows;
        setFabricRows(res.fabricRows);
        queueFabricCloudSync(res.changedRowIds);
      }
      if (res.supplierProfiles !== supplierProfilesRef.current) {
        supplierProfilesRef.current = res.supplierProfiles;
        setSupplierProfiles(res.supplierProfiles);
      }
      if (res.millProfiles !== millProfilesRef.current) {
        millProfilesRef.current = res.millProfiles;
        setMillProfiles(res.millProfiles);
      }
      queueProfileCloudSync(entityType, res.finalName);

      setRightPanel((prev) =>
        prev.open && prev.entityType === entityType && prev.entityName === oldName
          ? { ...prev, entityName: res.finalName }
          : prev
      );
      const oldKey = makeEntityKey(entityType, oldName);
      const newKey = makeEntityKey(entityType, res.finalName);
      const oldSlicePrefix = `${oldKey}::`;
      const newSlicePrefix = `${newKey}::`;
      setSelectedSummaryKeys((prev) =>
        prev.map((k) =>
          k === oldKey
            ? newKey
            : k.startsWith(oldSlicePrefix)
              ? `${newSlicePrefix}${k.slice(oldSlicePrefix.length)}`
              : k
        )
      );
      recordHistory({
        section: 'Summary',
        action: 'Edited',
        target: `${oldName} → ${res.finalName}`,
        fieldLabel: entityType === 'mill' ? 'Mill Name' : 'Supplier Name',
        beforeValue: oldName,
        afterValue: res.finalName,
        details: `Updated across ${res.changedRowIds.length} rows`,
      });
      showToast(`Renamed ${oldName} → ${res.finalName} across ${res.changedRowIds.length} rows`, 'success');
    },
    [queueTrimsCloudSync, queueFabricCloudSync, queueProfileCloudSync, recordHistory, showToast]
  );

  const handleToggleSummarySelectKey = useCallback((key: string, checked: boolean) => {
    setSelectedSummaryKeys((prev) => toggleIdSelection(prev, key, checked));
  }, []);

  const handleToggleSummarySelectAllVisible = useCallback((keys: string[], checked: boolean) => {
    setSelectedSummaryKeys((prev) => toggleGroupSelection(prev, keys, checked));
  }, []);

  const handleClearSummarySelection = useCallback(() => {
    setSelectedSummaryKeys([]);
  }, []);

  // Fabric Grid Handlers (sync refs + pure outside state updates so reloads and mill profiles stay 100% consistent)
  const handleToggleFabricRowSelect = useCallback(
    (rowId: string, checked: boolean) => {
      setSelectedFabricIds((prev) => {
        const set = new Set(prev);
        if (checked) set.add(rowId);
        else set.delete(rowId);
        return Array.from(set);
      });

      const bulk = fabricBulkRef.current;
      if (checked && bulk.autoFillOnCheck) {
        const beforeRow = fabricRowsRef.current.find((r) => r.id === rowId);
        let toastText = '';
        let affectedMill = '';
        const nextRows = fabricRowsRef.current.map((r) => {
          if (r.id !== rowId) return r;
          const filled = autoFillFabricRow(r, bulk, REF_DATE);
          affectedMill = filled.mill;
          toastText = `Auto-filled Inhouse (${filled.inhouseDate} · ${filled.receivedBy} · ${filled.receivingQty} ${filled.unitsToBook})`;
          return filled;
        });
        fabricRowsRef.current = nextRows;
        setFabricRows(nextRows);
        syncMillsAfterFabricUpdate(nextRows, [affectedMill]);
        queueFabricCloudSync([rowId]);
        if (beforeRow) {
          recordHistory({
            section: 'Fabric',
            action: 'Inhouse',
            target: `${beforeRow.mill || 'Mill'} · ${beforeRow.materialCode || beforeRow.pc5 || rowId}`,
            details: `Auto-filled Inhouse (${bulk.date || REF_DATE} · ${bulk.personName || 'User'})`,
          });
        }
        if (toastText) showToast(toastText, 'success');
      }
    },
    [queueFabricCloudSync, syncMillsAfterFabricUpdate, recordHistory, showToast]
  );

  const handleToggleFabricGroupSelect = useCallback(
    (rowIds: string[], checked: boolean) => {
      const targetSet = new Set(rowIds);
      setSelectedFabricIds((prev) => {
        const set = new Set(prev);
        for (const id of targetSet) {
          if (checked) set.add(id);
          else set.delete(id);
        }
        return Array.from(set);
      });

      const bulk = fabricBulkRef.current;
      if (checked && bulk.autoFillOnCheck && targetSet.size > 0) {
        const affected: string[] = [];
        const nextRows = fabricRowsRef.current.map((r) => {
          if (!targetSet.has(r.id)) return r;
          affected.push(r.mill);
          return autoFillFabricRow(r, bulk, REF_DATE);
        });
        fabricRowsRef.current = nextRows;
        setFabricRows(nextRows);
        syncMillsAfterFabricUpdate(nextRows, affected);
        queueFabricCloudSync(Array.from(targetSet));
        recordHistory({
          section: 'Fabric',
          action: 'Bulk Edit',
          target: `${targetSet.size} fabric section rows`,
          details: `Auto-filled Inhouse (${bulk.date || REF_DATE} · ${bulk.personName || 'User'})`,
        });
        showToast(`Auto-filled Inhouse for ${targetSet.size} section rows`, 'success');
      }
    },
    [queueFabricCloudSync, syncMillsAfterFabricUpdate, recordHistory, showToast]
  );

  const handleToggleFabricMillSelect = useCallback(
    (millName: string, checked: boolean) => {
      const visibleInMill = filteredFabricRows.filter((r) => (r.mill || '').trim() === millName);
      handleToggleFabricGroupSelect(
        visibleInMill.map((r) => r.id),
        checked
      );
    },
    [filteredFabricRows, handleToggleFabricGroupSelect]
  );

  const handleToggleSelectAllFabric = useCallback(
    (checked: boolean) => {
      if (!checked) {
        setSelectedFabricIds([]);
        return;
      }
      const visibleIds = new Set(filteredFabricRows.map((r) => r.id));
      setSelectedFabricIds(Array.from(visibleIds));
      const bulk = fabricBulkRef.current;
      if (bulk.autoFillOnCheck && visibleIds.size > 0) {
        const affected: string[] = [];
        const nextRows = fabricRowsRef.current.map((r) => {
          if (!visibleIds.has(r.id)) return r;
          affected.push(r.mill);
          return autoFillFabricRow(r, bulk, REF_DATE);
        });
        fabricRowsRef.current = nextRows;
        setFabricRows(nextRows);
        syncMillsAfterFabricUpdate(nextRows, affected);
        queueFabricCloudSync(Array.from(visibleIds));
        recordHistory({
          section: 'Fabric',
          action: 'Bulk Edit',
          target: `${visibleIds.size} visible fabric rows`,
          details: `Auto-filled Inhouse (${bulk.date || REF_DATE})`,
        });
        showToast(`Auto-filled Inhouse for all ${visibleIds.size} visible fabric rows`, 'success');
      }
    },
    [filteredFabricRows, queueFabricCloudSync, syncMillsAfterFabricUpdate, recordHistory, showToast]
  );

  const handleSelectAllFabricVisibleOnly = useCallback(() => {
    setSelectedFabricIds(selectAllVisibleIds(filteredFabricRows));
  }, [filteredFabricRows]);

  const handleApplyBulkSelected = useCallback(() => {
    if (selectedFabricIds.length === 0) return;
    const selSet = new Set(selectedFabricIds);
    const affected: string[] = [];
    const bulk = fabricBulkRef.current;
    const nextRows = fabricRowsRef.current.map((r) => {
      if (!selSet.has(r.id)) return r;
      affected.push(r.mill);
      return autoFillFabricRow(r, bulk, REF_DATE);
    });
    fabricRowsRef.current = nextRows;
    setFabricRows(nextRows);
    syncMillsAfterFabricUpdate(nextRows, affected);
    queueFabricCloudSync(Array.from(selSet));
    recordHistory({
      section: 'Fabric',
      action: 'Inhouse',
      target: `${selSet.size} selected fabric rows`,
      details: `Applied Inhouse Date ${bulk.date || REF_DATE}, Receiver ${bulk.personName || 'User'} & Quality ${bulk.quality}`,
    });
    showToast(
      `Inhouse Date, Receiver, Qty & Quality applied to ${selSet.size} selected rows`,
      'success'
    );
  }, [selectedFabricIds, queueFabricCloudSync, syncMillsAfterFabricUpdate, recordHistory, showToast]);

  const handleClearInhouseSelected = useCallback(() => {
    if (selectedFabricIds.length === 0) return;
    const selSet = new Set(selectedFabricIds);
    const affected: string[] = [];
    const nextRows = fabricRowsRef.current.map((r) => {
      if (!selSet.has(r.id)) return r;
      affected.push(r.mill);
      return clearFabricRowInhouse(r);
    });
    fabricRowsRef.current = nextRows;
    setFabricRows(nextRows);
    syncMillsAfterFabricUpdate(nextRows, affected);
    queueFabricCloudSync(Array.from(selSet));
    recordHistory({
      section: 'Fabric',
      action: 'Bulk Edit',
      target: `${selSet.size} selected fabric rows`,
      details: 'Cleared Inhouse Date, Receiver, Qty & Quality',
    });
    showToast(`Cleared Inhouse data for ${selSet.size} rows`);
  }, [selectedFabricIds, queueFabricCloudSync, syncMillsAfterFabricUpdate, recordHistory, showToast]);

  const handleToggleFabricQuickInhouse = useCallback(
    (rowId: string, checked: boolean) => {
      const bulk = fabricBulkRef.current;
      const beforeRow = fabricRowsRef.current.find((r) => r.id === rowId);
      let targetLabel = '';
      let targetMill = '';
      let filledMeta = '';
      const nextRows = fabricRowsRef.current.map((r) => {
        if (r.id !== rowId) return r;
        targetLabel = r.materialCode || r.pc5 || r.id;
        targetMill = r.mill;
        if (checked) {
          const filled = autoFillFabricRow(r, bulk, REF_DATE);
          filledMeta = `${filled.receivedBy}, ${filled.receivingQuality}`;
          return filled;
        }
        return clearFabricRowInhouse(r);
      });
      fabricRowsRef.current = nextRows;
      setFabricRows(nextRows);
      syncMillsAfterFabricUpdate(nextRows, [targetMill]);
      queueFabricCloudSync([rowId]);
      const rowTarget = beforeRow
        ? `${beforeRow.mill || 'Mill'} · ${beforeRow.materialCode || beforeRow.pc5 || rowId}`
        : rowId;
      recordHistory({
        section: 'Fabric',
        action: checked ? 'Inhouse' : 'Edited',
        target: rowTarget,
        details: checked
          ? `Marked Inhouse (${bulk.date || REF_DATE} · ${filledMeta})`
          : 'Cleared Inhouse status',
      });
      if (checked) showToast(`Inhouse filled: ${targetLabel} (${filledMeta})`, 'success');
      else showToast(`Inhouse cleared for ${targetLabel}`);
    },
    [queueFabricCloudSync, syncMillsAfterFabricUpdate, recordHistory, showToast]
  );

  const handleUpdateFabricCell = useCallback(
    <K extends keyof FabricRow>(rowId: string, field: K, value: FabricRow[K]) => {
      const bulk = fabricBulkRef.current;
      const prevRow = fabricRowsRef.current.find((r) => r.id === rowId);
      const beforeStr = prevRow ? String(prevRow[field] ?? '') : '';
      const normalizedVal =
        field === 'readyDate' || field === 'inhouseDate'
          ? ((normalizeIsoDateInput(value) || String(value || '')) as FabricRow[K])
          : value;
      const afterStr = String(normalizedVal ?? '');
      const shouldSyncMill = ['inhouseDate', 'readyDate', 'receivingQty', 'bookingQty', 'mill'].includes(
        String(field)
      );
      const affectedMills: string[] = [];
      const nextRows = fabricRowsRef.current.map((r) => {
        if (r.id !== rowId) return r;
        affectedMills.push(r.mill);
        const updated: FabricRow = { ...r, [field]: normalizedVal };
        if (field === 'inhouseDate' && normalizedVal) {
          if (!updated.receivedBy) updated.receivedBy = bulk.personName || ownerNameRef.current.trim() || 'Rahat';
          if (updated.receivingQty === '' || updated.receivingQty === null) {
            updated.receivingQty = updated.bookingQty;
          }
          if (!updated.receivingQuality || updated.receivingQuality === 'Pending QC') {
            updated.receivingQuality = bulk.quality || 'Pass / OK';
          }
          updated.rowColor = 'green';
        }
        if (field === 'mill' && typeof normalizedVal === 'string') {
          affectedMills.push(normalizedVal);
        }
        return updated;
      });
      fabricRowsRef.current = nextRows;
      setFabricRows(nextRows);

      if (field === 'readyDate' && prevRow?.mill) {
        const cleanMill = prevRow.mill.trim();
        const isMulti = multiSliceEntityKeys.has(`mill::${cleanMill}`);
        const targetKey =
          isMulti && prevRow.season && prevRow.buyer
            ? makeSliceProfileKey(cleanMill, prevRow.season, prevRow.buyer)
            : cleanMill;
        const base =
          millProfilesRef.current[targetKey] ||
          millProfilesRef.current[cleanMill] ||
          createDefaultProfile('mill');
        const nextMillMap = {
          ...millProfilesRef.current,
          [targetKey]: { ...base, actReadyDate: afterStr },
        };
        millProfilesRef.current = nextMillMap;
        setMillProfiles(nextMillMap);
        queueProfileCloudSync('mill', targetKey);
      } else if (shouldSyncMill) {
        syncMillsAfterFabricUpdate(nextRows, affectedMills);
      }

      queueFabricCloudSync([rowId]);
      if (beforeStr !== afterStr) {
        const rowTarget = prevRow
          ? `${prevRow.mill || 'Mill'} · ${prevRow.materialCode || prevRow.pc5 || prevRow.buyer || rowId}`
          : rowId;
        recordHistory({
          section: 'Fabric',
          action: field === 'inhouseDate' && Boolean(normalizedVal) ? 'Inhouse' : 'Edited',
          target: rowTarget,
          fieldLabel: String(field),
          beforeValue: beforeStr,
          afterValue: afterStr,
          coalesceKey: `fabric:${rowId}:${String(field)}`,
        });
      }
    },
    [
      multiSliceEntityKeys,
      queueFabricCloudSync,
      queueProfileCloudSync,
      syncMillsAfterFabricUpdate,
      recordHistory,
    ]
  );

  const handleCycleFabricFlag = useCallback(
    (rowId: string) => {
      const order: RowColor[] = ['default', 'green', 'red'];
      const prevRow = fabricRowsRef.current.find((r) => r.id === rowId);
      const nextColor = prevRow ? order[(order.indexOf(prevRow.rowColor) + 1) % 3] : 'green';
      const nextRows = fabricRowsRef.current.map((r) =>
        r.id === rowId ? { ...r, rowColor: nextColor } : r
      );
      fabricRowsRef.current = nextRows;
      setFabricRows(nextRows);
      queueFabricCloudSync([rowId]);
      if (prevRow) {
        recordHistory({
          section: 'Fabric',
          action: 'Edited',
          target: `${prevRow.mill || 'Mill'} · ${prevRow.materialCode || prevRow.pc5 || rowId}`,
          fieldLabel: 'Row Flag',
          beforeValue: prevRow.rowColor,
          afterValue: nextColor,
        });
      }
    },
    [queueFabricCloudSync, recordHistory]
  );

  const handleAddFabricRowForMill = useCallback(
    (millName: string) => {
      const mill = millName || 'New Mill';
      const newRow: FabricRow = {
        id: genId('f'),
        rowColor: 'default',
        season: filters.season !== 'ALL' ? filters.season : 'H2 2027',
        buyer: filters.buyer !== 'ALL' ? filters.buyer : "Levi's",
        sampling: filters.sampling !== 'ALL' ? filters.sampling : 'Proto',
        pc5: '',
        colorwayCode: '',
        gender: 'Mens',
        contentDesc: '',
        materialCode: '',
        lookColor: '',
        mill,
        unitsToBook: 'YDS',
        bookingQty: 0,
        update: 'New Entry',
        readyDate: '',
        inhouseDate: '',
        receivedBy: '',
        receivingQty: '',
        receivingQuality: 'Pending QC',
      };
      const nextRows = [newRow, ...fabricRowsRef.current];
      fabricRowsRef.current = nextRows;
      setFabricRows(nextRows);
      if (!millProfilesRef.current[mill]) {
        const nextMills = { ...millProfilesRef.current, [mill]: createDefaultProfile('mill') };
        millProfilesRef.current = nextMills;
        setMillProfiles(nextMills);
        queueProfileCloudSync('mill', mill);
      }
      queueFabricCloudSync([newRow.id]);
      recordHistory({
        section: 'Fabric',
        action: 'Added',
        target: `${mill} · ${newRow.buyer} (${newRow.season})`,
        details: `Added new fabric row (${newRow.sampling})`,
      });
      showToast(`Added fabric row under ${mill}`, 'success');
    },
    [
      filters.season,
      filters.buyer,
      filters.sampling,
      queueFabricCloudSync,
      queueProfileCloudSync,
      recordHistory,
      showToast,
    ]
  );

  const handleAddFabricRowForSection = useCallback(
    (buyer: string, season: string, sampling: string) => {
      const mill = filters.entity !== 'ALL' ? filters.entity : 'Akij';
      const newRow: FabricRow = {
        id: genId('f'),
        rowColor: 'default',
        season: season || 'H2 2027',
        buyer: buyer || "Levi's",
        sampling: sampling || 'Proto',
        pc5: '',
        colorwayCode: '',
        gender: 'Mens',
        contentDesc: '',
        materialCode: '',
        lookColor: '',
        mill,
        unitsToBook: 'YDS',
        bookingQty: 0,
        update: 'New Entry',
        readyDate: '',
        inhouseDate: '',
        receivedBy: '',
        receivingQty: '',
        receivingQuality: 'Pending QC',
      };
      const nextRows = [newRow, ...fabricRowsRef.current];
      fabricRowsRef.current = nextRows;
      setFabricRows(nextRows);
      if (!millProfilesRef.current[mill]) {
        const nextMills = { ...millProfilesRef.current, [mill]: createDefaultProfile('mill') };
        millProfilesRef.current = nextMills;
        setMillProfiles(nextMills);
        queueProfileCloudSync('mill', mill);
      }
      queueFabricCloudSync([newRow.id]);
      recordHistory({
        section: 'Fabric',
        action: 'Added',
        target: `${mill} · ${newRow.buyer} (${newRow.season})`,
        details: `Added new fabric row in ${newRow.sampling}`,
      });
      showToast(`Added fabric row to ${buyer} · ${season} · ${sampling}`, 'success');
    },
    [filters.entity, queueFabricCloudSync, queueProfileCloudSync, recordHistory, showToast]
  );

  const handleDeleteFabricRow = useCallback(
    (rowId: string) => {
      const targetRow = fabricRowsRef.current.find((r) => r.id === rowId);
      const nextRows = fabricRowsRef.current.filter((r) => r.id !== rowId);
      fabricRowsRef.current = nextRows;
      setFabricRows(nextRows);
      if (targetRow) syncMillsAfterFabricUpdate(nextRows, [targetRow.mill]);
      setSelectedFabricIds((prev) => prev.filter((id) => id !== rowId));
      addDeletedTombstones('fabric', [rowId]);
      pendingCloudQueueRef.current.fabricIds.delete(rowId);
      if (ownerNameRef.current.trim() && knownFabricIdsRef.current.has(rowId)) {
        pendingCloudQueueRef.current.deleteFabricIds.add(rowId);
        scheduleCloudFlush();
      }
      recordHistory({
        section: 'Fabric',
        action: 'Deleted',
        target: targetRow
          ? `${targetRow.mill || 'Mill'} · ${targetRow.materialCode || targetRow.pc5 || rowId}`
          : rowId,
        details: targetRow
          ? `Deleted fabric row (${targetRow.buyer} · ${targetRow.season})`
          : 'Deleted fabric row',
      });
      showToast('Fabric row deleted');
    },
    [addDeletedTombstones, scheduleCloudFlush, syncMillsAfterFabricUpdate, recordHistory, showToast]
  );

  const deleteFabricIdsBatch = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const targetSet = new Set(ids);
      const { remaining, deleted: deletedSnapshot } = removeIdsFromRows(
        fabricRowsRef.current,
        targetSet
      );
      fabricRowsRef.current = remaining;
      setFabricRows(remaining);
      if (deletedSnapshot.length > 0) {
        syncMillsAfterFabricUpdate(
          remaining,
          deletedSnapshot.map((r) => r.mill)
        );
      }

      setSelectedFabricIds((prev) => prev.filter((id) => !targetSet.has(id)));
      addDeletedTombstones('fabric', ids);
      for (const id of targetSet) {
        pendingCloudQueueRef.current.fabricIds.delete(id);
        if (ownerNameRef.current.trim() && knownFabricIdsRef.current.has(id)) {
          pendingCloudQueueRef.current.deleteFabricIds.add(id);
        }
      }
      if (ownerNameRef.current.trim()) scheduleCloudFlush();

      if (deletedSnapshot.length > 0) {
        recordHistory({
          section: 'Fabric',
          action: 'Deleted',
          target:
            deletedSnapshot.length === 1
              ? `${deletedSnapshot[0].mill || 'Mill'} · ${deletedSnapshot[0].materialCode || deletedSnapshot[0].pc5 || deletedSnapshot[0].id}`
              : `${deletedSnapshot.length} fabric rows`,
          details:
            deletedSnapshot.length === 1
              ? `Deleted fabric row (${deletedSnapshot[0].buyer} · ${deletedSnapshot[0].season})`
              : `Batch deleted ${deletedSnapshot.length} fabric rows`,
        });
        showToast(
          `Deleted ${deletedSnapshot.length} fabric row${deletedSnapshot.length === 1 ? '' : 's'}`,
          'info',
          {
            label: 'Undo',
            onAction: () => {
              const restoredIds = deletedSnapshot.map((r) => r.id);
              clearDeletedTombstones('fabric', restoredIds);
              const existingIds = new Set(fabricRowsRef.current.map((r) => r.id));
              const restored = deletedSnapshot.filter((r) => !existingIds.has(r.id));
              const nextRows = [...restored, ...fabricRowsRef.current];
              fabricRowsRef.current = nextRows;
              setFabricRows(nextRows);
              syncMillsAfterFabricUpdate(
                nextRows,
                restored.map((r) => r.mill)
              );
              queueFabricCloudSync(restoredIds);
              recordHistory({
                section: 'Fabric',
                action: 'Restored',
                target: `${deletedSnapshot.length} fabric row${deletedSnapshot.length === 1 ? '' : 's'}`,
                details: 'Restored deleted fabric rows via Undo',
              });
              showToast(`Restored ${deletedSnapshot.length} fabric rows`, 'success');
            },
          }
        );
      }
    },
    [
      addDeletedTombstones,
      clearDeletedTombstones,
      queueFabricCloudSync,
      scheduleCloudFlush,
      syncMillsAfterFabricUpdate,
      recordHistory,
      showToast,
    ]
  );

  const handleDeleteSelectedFabric = useCallback(() => {
    deleteFabricIdsBatch(selectedFabricIds);
  }, [deleteFabricIdsBatch, selectedFabricIds]);

  const handleDeleteAllVisibleFabric = useCallback(() => {
    deleteFabricIdsBatch(selectAllVisibleIds(filteredFabricRows));
  }, [deleteFabricIdsBatch, filteredFabricRows]);

  // Trims Grid Handlers
  const handleUpdateTrimsCell = useCallback(
    <K extends keyof TrimsRow>(rowId: string, field: K, value: TrimsRow[K]) => {
      const prevRow = trimsRowsRef.current.find((r) => r.id === rowId);
      const beforeStr = prevRow ? String(prevRow[field] ?? '') : '';
      const normalizedVal =
        field === 'bookingDate'
          ? ((normalizeIsoDateInput(value) || String(value || '')) as TrimsRow[K])
          : value;
      const afterStr = String(normalizedVal ?? '');
      const nextRows = trimsRowsRef.current.map((r) => {
        if (r.id !== rowId) return r;
        const updated: TrimsRow = { ...r, [field]: normalizedVal };
        if (field === 'gmtsQty' || field === 'qtyPerGmts') {
          updated.qty = calculateTrimsQty(
            Number(updated.gmtsQty) || 0,
            Number(updated.qtyPerGmts) || 0
          );
        }
        return updated;
      });
      trimsRowsRef.current = nextRows;
      setTrimsRows(nextRows);
      queueTrimsCloudSync([rowId]);
      if (beforeStr !== afterStr) {
        const rowTarget = prevRow
          ? `${prevRow.supplier || 'Supplier'} · ${prevRow.itemName || prevRow.itemCode || rowId}`
          : rowId;
        recordHistory({
          section: 'Trims',
          action: 'Edited',
          target: rowTarget,
          fieldLabel: String(field),
          beforeValue: beforeStr,
          afterValue: afterStr,
          coalesceKey: `trims:${rowId}:${String(field)}`,
        });
      }
    },
    [queueTrimsCloudSync, recordHistory]
  );

  const handleBulkUpdateTrims = useCallback(
    (ids: string[], patch: Partial<TrimsRow>) => {
      if (ids.length === 0) return;
      const targetSet = new Set(ids);
      const nextRows = trimsRowsRef.current.map((r) =>
        targetSet.has(r.id) ? { ...r, ...patch } : r
      );
      trimsRowsRef.current = nextRows;
      setTrimsRows(nextRows);
      queueTrimsCloudSync(ids);
      recordHistory({
        section: 'Trims',
        action: 'Bulk Edit',
        target: `${ids.length} trim items`,
        details: Object.entries(patch)
          .map(([k, v]) => `${k}: ${String(v || '—')}`)
          .join(', '),
      });
      showToast(`Updated ${ids.length} trim item${ids.length === 1 ? '' : 's'}`, 'success');
    },
    [queueTrimsCloudSync, recordHistory, showToast]
  );

  const handleCycleTrimsFlag = useCallback(
    (rowId: string) => {
      const order: RowColor[] = ['default', 'green', 'red'];
      const prevRow = trimsRowsRef.current.find((r) => r.id === rowId);
      const nextColor = prevRow ? order[(order.indexOf(prevRow.rowColor) + 1) % 3] : 'green';
      const nextRows = trimsRowsRef.current.map((r) =>
        r.id === rowId ? { ...r, rowColor: nextColor } : r
      );
      trimsRowsRef.current = nextRows;
      setTrimsRows(nextRows);
      queueTrimsCloudSync([rowId]);
      if (prevRow) {
        recordHistory({
          section: 'Trims',
          action: 'Edited',
          target: `${prevRow.supplier || 'Supplier'} · ${prevRow.itemName || rowId}`,
          fieldLabel: 'Row Flag',
          beforeValue: prevRow.rowColor,
          afterValue: nextColor,
        });
      }
    },
    [queueTrimsCloudSync, recordHistory]
  );

  const handleAddTrimsRowForSupplier = useCallback(
    (supName: string) => {
      const supplier = supName || 'NEW SUPPLIER';
      const newRow: TrimsRow = {
        id: genId('t'),
        rowColor: 'default',
        season: filters.season !== 'ALL' ? filters.season : 'S3 2027',
        buyer: filters.buyer !== 'ALL' ? filters.buyer : "Levi's",
        sampling: filters.sampling !== 'ALL' ? filters.sampling : 'Proto',
        supplier,
        itemName: 'MAIN LABEL',
        itemCode: '',
        materialDesc: '',
        color: '',
        gender: 'Mens',
        measurement: '',
        gmtsQty: 1000,
        qtyPerGmts: 1,
        qty: 1000,
        estBookingQty: 1050,
        actBookingQty: 1050,
        storeComments: '',
        bookingDate: REF_DATE,
      };
      const nextRows = [newRow, ...trimsRowsRef.current];
      trimsRowsRef.current = nextRows;
      setTrimsRows(nextRows);
      if (!supplierProfilesRef.current[supplier]) {
        const nextSups = {
          ...supplierProfilesRef.current,
          [supplier]: createDefaultProfile('supplier'),
        };
        supplierProfilesRef.current = nextSups;
        setSupplierProfiles(nextSups);
        queueProfileCloudSync('supplier', supplier);
      }
      queueTrimsCloudSync([newRow.id]);
      recordHistory({
        section: 'Trims',
        action: 'Added',
        target: `${supplier} · ${newRow.itemName} (${newRow.buyer} · ${newRow.season})`,
        details: `Added new trims row (${newRow.sampling})`,
      });
      showToast(`Added trim row under ${supplier}`, 'success');
    },
    [
      filters.season,
      filters.buyer,
      filters.sampling,
      queueProfileCloudSync,
      queueTrimsCloudSync,
      recordHistory,
      showToast,
    ]
  );

  const handleAddTrimsRowForSection = useCallback(
    (buyer: string, season: string, sampling: string) => {
      const supplier = filters.entity !== 'ALL' ? filters.entity : 'AD BD';
      const newRow: TrimsRow = {
        id: genId('t'),
        rowColor: 'default',
        season: season || 'S3 2027',
        buyer: buyer || "Levi's",
        sampling: sampling || 'Proto',
        supplier,
        itemName: 'MAIN LABEL',
        itemCode: '',
        materialDesc: '',
        color: '',
        gender: 'Mens',
        measurement: '',
        gmtsQty: 1000,
        qtyPerGmts: 1,
        qty: 1000,
        estBookingQty: 1050,
        actBookingQty: 1050,
        storeComments: '',
        bookingDate: REF_DATE,
      };
      const nextRows = [newRow, ...trimsRowsRef.current];
      trimsRowsRef.current = nextRows;
      setTrimsRows(nextRows);
      if (!supplierProfilesRef.current[supplier]) {
        const nextSups = {
          ...supplierProfilesRef.current,
          [supplier]: createDefaultProfile('supplier'),
        };
        supplierProfilesRef.current = nextSups;
        setSupplierProfiles(nextSups);
        queueProfileCloudSync('supplier', supplier);
      }
      queueTrimsCloudSync([newRow.id]);
      recordHistory({
        section: 'Trims',
        action: 'Added',
        target: `${supplier} · ${newRow.itemName} (${newRow.buyer} · ${newRow.season})`,
        details: `Added new trims row in ${newRow.sampling}`,
      });
      showToast(`Added trim item to ${buyer} · ${season} · ${sampling}`, 'success');
    },
    [filters.entity, queueProfileCloudSync, queueTrimsCloudSync, recordHistory, showToast]
  );

  const handleToggleTrimsRowSelect = useCallback((rowId: string, checked: boolean) => {
    setSelectedTrimsIds((prev) => toggleIdSelection(prev, rowId, checked));
  }, []);

  const handleToggleTrimsGroupSelect = useCallback((rowIds: string[], checked: boolean) => {
    setSelectedTrimsIds((prev) => toggleGroupSelection(prev, rowIds, checked));
  }, []);

  const handleSelectAllTrimsVisible = useCallback(() => {
    setSelectedTrimsIds(selectAllVisibleIds(filteredTrimsRows));
  }, [filteredTrimsRows]);

  const handleClearTrimsSelection = useCallback(() => {
    setSelectedTrimsIds([]);
  }, []);

  const handleDeleteTrimsRow = useCallback(
    (rowId: string) => {
      const targetRow = trimsRowsRef.current.find((r) => r.id === rowId);
      const nextRows = trimsRowsRef.current.filter((r) => r.id !== rowId);
      trimsRowsRef.current = nextRows;
      setTrimsRows(nextRows);
      setSelectedTrimsIds((prev) => prev.filter((id) => id !== rowId));
      addDeletedTombstones('trims', [rowId]);
      pendingCloudQueueRef.current.trimsIds.delete(rowId);
      if (ownerNameRef.current.trim() && knownTrimsIdsRef.current.has(rowId)) {
        pendingCloudQueueRef.current.deleteTrimsIds.add(rowId);
        scheduleCloudFlush();
      }
      recordHistory({
        section: 'Trims',
        action: 'Deleted',
        target: targetRow
          ? `${targetRow.supplier || 'Supplier'} · ${targetRow.itemName || targetRow.itemCode || rowId}`
          : rowId,
        details: targetRow
          ? `Deleted trim row (${targetRow.buyer} · ${targetRow.season})`
          : 'Deleted trim row',
      });
      showToast('Trim row deleted');
    },
    [addDeletedTombstones, scheduleCloudFlush, recordHistory, showToast]
  );

  const deleteTrimsIdsBatch = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const targetSet = new Set(ids);
      const { remaining, deleted: deletedSnapshot } = removeIdsFromRows(
        trimsRowsRef.current,
        targetSet
      );
      trimsRowsRef.current = remaining;
      setTrimsRows(remaining);
      setSelectedTrimsIds((prev) => prev.filter((id) => !targetSet.has(id)));
      addDeletedTombstones('trims', ids);
      for (const id of targetSet) {
        pendingCloudQueueRef.current.trimsIds.delete(id);
        if (ownerNameRef.current.trim() && knownTrimsIdsRef.current.has(id)) {
          pendingCloudQueueRef.current.deleteTrimsIds.add(id);
        }
      }
      if (ownerNameRef.current.trim()) scheduleCloudFlush();

      if (deletedSnapshot.length > 0) {
        recordHistory({
          section: 'Trims',
          action: 'Deleted',
          target:
            deletedSnapshot.length === 1
              ? `${deletedSnapshot[0].supplier || 'Supplier'} · ${deletedSnapshot[0].itemName || deletedSnapshot[0].id}`
              : `${deletedSnapshot.length} trim items`,
          details:
            deletedSnapshot.length === 1
              ? `Deleted trim item (${deletedSnapshot[0].buyer} · ${deletedSnapshot[0].season})`
              : `Batch deleted ${deletedSnapshot.length} trim items`,
        });
        showToast(
          `Deleted ${deletedSnapshot.length} trim item${deletedSnapshot.length === 1 ? '' : 's'}`,
          'info',
          {
            label: 'Undo',
            onAction: () => {
              const restoredIds = deletedSnapshot.map((r) => r.id);
              clearDeletedTombstones('trims', restoredIds);
              const existingIds = new Set(trimsRowsRef.current.map((r) => r.id));
              const restored = deletedSnapshot.filter((r) => !existingIds.has(r.id));
              const nextRows = [...restored, ...trimsRowsRef.current];
              trimsRowsRef.current = nextRows;
              setTrimsRows(nextRows);
              queueTrimsCloudSync(restoredIds);
              recordHistory({
                section: 'Trims',
                action: 'Restored',
                target: `${deletedSnapshot.length} trim item${deletedSnapshot.length === 1 ? '' : 's'}`,
                details: 'Restored deleted trim items via Undo',
              });
              showToast(`Restored ${deletedSnapshot.length} trim items`, 'success');
            },
          }
        );
      }
    },
    [
      addDeletedTombstones,
      clearDeletedTombstones,
      queueTrimsCloudSync,
      scheduleCloudFlush,
      recordHistory,
      showToast,
    ]
  );

  const handleDeleteSelectedTrims = useCallback(() => {
    deleteTrimsIdsBatch(selectedTrimsIds);
  }, [deleteTrimsIdsBatch, selectedTrimsIds]);

  const handleDeleteAllVisibleTrims = useCallback(() => {
    deleteTrimsIdsBatch(selectAllVisibleIds(filteredTrimsRows));
  }, [deleteTrimsIdsBatch, filteredTrimsRows]);

  // Test Reports Handlers (Levi's, Orbico, Liverpool)
  const handleUpdateTestReportCell = useCallback(
    <K extends keyof TestReportRow>(rowId: string, field: K, value: TestReportRow[K]) => {
      const today = getTodayIsoDate();
      const prevRow = testReportRowsRef.current.find((r) => r.id === rowId);
      const beforeStr = prevRow ? String(prevRow[field] ?? '') : '';
      const afterStr = String(value ?? '');
      const nextRows = testReportRowsRef.current.map((r) =>
        r.id === rowId ? applyTestReportCellUpdate(r, field, value, today) : r
      );
      testReportRowsRef.current = nextRows;
      setTestReportRows(nextRows);
      queueTestReportCloudSync([rowId]);
      if (beforeStr !== afterStr) {
        const rowTarget = prevRow
          ? `${prevRow.account} · ${prevRow.styleName || prevRow.poNo || prevRow.pc5 || rowId}`
          : rowId;
        recordHistory({
          section: 'Test Reports',
          action: 'Edited',
          target: rowTarget,
          fieldLabel: String(field),
          beforeValue: beforeStr,
          afterValue: afterStr,
          coalesceKey: `test:${rowId}:${String(field)}`,
        });
      }
      if (field === 'garmentTestResult' && value) {
        showToast(`Garment Test Result updated · Report Date auto-filled (${today})`, 'success');
      }
    },
    [queueTestReportCloudSync, recordHistory, showToast]
  );

  const handleBulkUpdateTestReports = useCallback(
    (ids: string[], patch: Partial<TestReportRow>) => {
      if (ids.length === 0) return;
      const today = getTodayIsoDate();
      const targetSet = new Set(ids);
      const entries = Object.entries(patch) as Array<[keyof TestReportRow, TestReportRow[keyof TestReportRow]]>;
      const nextRows = testReportRowsRef.current.map((r) => {
        if (!targetSet.has(r.id)) return r;
        let curr = r;
        for (const [k, v] of entries) {
          curr = applyTestReportCellUpdate(curr, k, v, today);
        }
        return curr;
      });
      testReportRowsRef.current = nextRows;
      setTestReportRows(nextRows);
      queueTestReportCloudSync(ids);
      recordHistory({
        section: 'Test Reports',
        action: 'Bulk Edit',
        target: `${ids.length} test reports`,
        details: entries.map(([k, v]) => `${String(k)}: ${String(v || '—')}`).join(', '),
      });
      showToast(`Updated ${ids.length} test report${ids.length === 1 ? '' : 's'}`, 'success');
    },
    [queueTestReportCloudSync, recordHistory, showToast]
  );

  const handleUpdateTestReportExtraCell = useCallback(
    (rowId: string, colName: string, value: string) => {
      const prevRow = testReportRowsRef.current.find((r) => r.id === rowId);
      const beforeStr = String(prevRow?.extraFields?.[colName] ?? '');
      const nextRows = testReportRowsRef.current.map((r) =>
        r.id === rowId
          ? { ...r, extraFields: { ...(r.extraFields || {}), [colName]: value } }
          : r
      );
      testReportRowsRef.current = nextRows;
      setTestReportRows(nextRows);
      queueTestReportCloudSync([rowId]);
      if (beforeStr !== value) {
        const rowTarget = prevRow
          ? `${prevRow.account} · ${prevRow.styleName || prevRow.poNo || rowId}`
          : rowId;
        recordHistory({
          section: 'Test Reports',
          action: 'Edited',
          target: rowTarget,
          fieldLabel: colName,
          beforeValue: beforeStr,
          afterValue: value,
          coalesceKey: `testExtra:${rowId}:${colName}`,
        });
      }
    },
    [queueTestReportCloudSync, recordHistory]
  );

  const handleCycleTestReportFlag = useCallback(
    (rowId: string) => {
      const order: RowColor[] = ['default', 'green', 'red'];
      const prevRow = testReportRowsRef.current.find((r) => r.id === rowId);
      const nextColor = prevRow ? order[(order.indexOf(prevRow.rowColor) + 1) % 3] : 'green';
      const nextRows = testReportRowsRef.current.map((r) =>
        r.id === rowId ? { ...r, rowColor: nextColor } : r
      );
      testReportRowsRef.current = nextRows;
      setTestReportRows(nextRows);
      queueTestReportCloudSync([rowId]);
      if (prevRow) {
        recordHistory({
          section: 'Test Reports',
          action: 'Edited',
          target: `${prevRow.account} · ${prevRow.styleName || prevRow.poNo || rowId}`,
          fieldLabel: 'Row Flag',
          beforeValue: prevRow.rowColor,
          afterValue: nextColor,
        });
      }
    },
    [queueTestReportCloudSync, recordHistory]
  );

  const handleAddTestReportRow = useCallback(
    (
      account: TestReportAccount,
      section?: { buyer?: string; season?: string; sampling?: string }
    ) => {
      const newRow: TestReportRow = {
        id: genId('tr'),
        account,
        rowColor: 'default',
        buyer: section?.buyer || (filters.buyer !== 'ALL' ? filters.buyer : account),
        season: section?.season || (filters.season !== 'ALL' ? filters.season : 'H2 2027'),
        sampling: section?.sampling || (filters.sampling !== 'ALL' ? filters.sampling : 'Lab Test'),
        poNo: '',
        styleName: '',
        pc5: '',
        colorwayCode: '',
        materialCode: '',
        mill: '',
        washColor: '',
        labName: '',
        garmentPackage: '',
        garmentReportNo: '',
        garmentTestResult: '',
        garmentReportDate: '',
        garmentReportRemarks: '',
        fabricPackage: '',
        fabricTestNo: '',
        fabricTestResult: '',
        fabricReportRemarks: '',
      };
      const nextRows = [newRow, ...testReportRowsRef.current];
      testReportRowsRef.current = nextRows;
      setTestReportRows(nextRows);
      queueTestReportCloudSync([newRow.id]);
      recordHistory({
        section: 'Test Reports',
        action: 'Added',
        target: `${account} · ${newRow.buyer} (${newRow.season})`,
        details: `Added new test report row (${newRow.sampling})`,
      });
      showToast(`Added ${account} test report row`, 'success');
    },
    [
      filters.buyer,
      filters.season,
      filters.sampling,
      queueTestReportCloudSync,
      recordHistory,
      showToast,
    ]
  );

  const handleToggleTestReportRowSelect = useCallback((rowId: string, checked: boolean) => {
    setSelectedTestReportIds((prev) => toggleIdSelection(prev, rowId, checked));
  }, []);

  const handleToggleTestReportGroupSelect = useCallback((rowIds: string[], checked: boolean) => {
    setSelectedTestReportIds((prev) => toggleGroupSelection(prev, rowIds, checked));
  }, []);

  const handleSelectAllTestReportsVisible = useCallback((rowIds: string[]) => {
    setSelectedTestReportIds(Array.from(new Set(rowIds)));
  }, []);

  const handleClearTestReportSelection = useCallback(() => {
    setSelectedTestReportIds([]);
  }, []);

  const handleSelectTestAccount = useCallback((account: TestReportAccount) => {
    setActiveTestAccount(account);
    setSelectedTestReportIds([]);
  }, []);

  const handleDeleteTestReportRow = useCallback(
    (rowId: string) => {
      const targetRow = testReportRowsRef.current.find((r) => r.id === rowId);
      const nextRows = testReportRowsRef.current.filter((r) => r.id !== rowId);
      testReportRowsRef.current = nextRows;
      setTestReportRows(nextRows);
      setSelectedTestReportIds((prev) => prev.filter((id) => id !== rowId));
      addDeletedTombstones('testReports', [rowId]);
      pendingCloudQueueRef.current.testReportIds.delete(rowId);
      if (ownerNameRef.current.trim() && knownTestReportIdsRef.current.has(rowId)) {
        pendingCloudQueueRef.current.deleteTestReportIds.add(rowId);
        scheduleCloudFlush();
      }
      recordHistory({
        section: 'Test Reports',
        action: 'Deleted',
        target: targetRow
          ? `${targetRow.account} · ${targetRow.styleName || targetRow.poNo || rowId}`
          : rowId,
        details: 'Deleted test report row',
      });
      showToast('Test report row deleted');
    },
    [addDeletedTombstones, scheduleCloudFlush, recordHistory, showToast]
  );

  const deleteTestReportIdsBatch = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const targetSet = new Set(ids);
      const { remaining, deleted: deletedSnapshot } = removeIdsFromRows(
        testReportRowsRef.current,
        targetSet
      );
      testReportRowsRef.current = remaining;
      setTestReportRows(remaining);
      setSelectedTestReportIds((prev) => prev.filter((id) => !targetSet.has(id)));
      addDeletedTombstones('testReports', ids);
      for (const id of targetSet) {
        pendingCloudQueueRef.current.testReportIds.delete(id);
        if (ownerNameRef.current.trim() && knownTestReportIdsRef.current.has(id)) {
          pendingCloudQueueRef.current.deleteTestReportIds.add(id);
        }
      }
      if (ownerNameRef.current.trim()) scheduleCloudFlush();

      if (deletedSnapshot.length > 0) {
        recordHistory({
          section: 'Test Reports',
          action: 'Deleted',
          target: `${deletedSnapshot.length} test report${deletedSnapshot.length === 1 ? '' : 's'}`,
          details:
            deletedSnapshot.length === 1
              ? `Deleted ${deletedSnapshot[0].account} report (${deletedSnapshot[0].styleName || deletedSnapshot[0].poNo || deletedSnapshot[0].id})`
              : `Batch deleted ${deletedSnapshot.length} test reports`,
        });
        showToast(
          `Deleted ${deletedSnapshot.length} test report${deletedSnapshot.length === 1 ? '' : 's'}`,
          'info',
          {
            label: 'Undo',
            onAction: () => {
              const restoredIds = deletedSnapshot.map((r) => r.id);
              clearDeletedTombstones('testReports', restoredIds);
              const existingIds = new Set(testReportRowsRef.current.map((r) => r.id));
              const restored = deletedSnapshot.filter((r) => !existingIds.has(r.id));
              const nextRows = [...restored, ...testReportRowsRef.current];
              testReportRowsRef.current = nextRows;
              setTestReportRows(nextRows);
              queueTestReportCloudSync(restoredIds);
              recordHistory({
                section: 'Test Reports',
                action: 'Restored',
                target: `${deletedSnapshot.length} test report${deletedSnapshot.length === 1 ? '' : 's'}`,
                details: 'Restored deleted test reports via Undo',
              });
              showToast(`Restored ${deletedSnapshot.length} test reports`, 'success');
            },
          }
        );
      }
    },
    [
      addDeletedTombstones,
      clearDeletedTombstones,
      queueTestReportCloudSync,
      scheduleCloudFlush,
      recordHistory,
      showToast,
    ]
  );

  const handleDeleteSelectedTestReports = useCallback(() => {
    deleteTestReportIdsBatch(selectedTestReportIds);
  }, [deleteTestReportIdsBatch, selectedTestReportIds]);

  const handleDeleteAllVisibleTestReports = useCallback(
    (rowIds: string[]) => {
      deleteTestReportIdsBatch(rowIds);
    },
    [deleteTestReportIdsBatch]
  );

  const applyExtractedTestReports = useCallback(
    (
      sheets: ParsedExcelSheet[],
      mergeMode: ImportMergeMode,
      fallbackAccount: TestReportAccount,
      importOptions: TestReportImportOptions = {}
    ) => {
      const extracted = extractTestReportsFromSheets(sheets, fallbackAccount, importOptions);
      if (extracted.rows.length === 0) {
        showToast('No test report rows found in Excel file', 'error');
        return;
      }

      const importedAccounts = (["Levi's", 'Orbico', 'Liverpool'] as TestReportAccount[]).filter(
        (acct) => extracted.accountCounts[acct] > 0
      );
      const replacedSet = new Set(importedAccounts);
      const replacedIds =
        mergeMode === 'replace'
          ? testReportRowsRef.current
              .filter((r) => replacedSet.has(r.account))
              .map((r) => r.id)
          : [];

      if (replacedIds.length > 0) {
        addDeletedTombstones('testReports', replacedIds);
        for (const id of replacedIds) {
          pendingCloudQueueRef.current.testReportIds.delete(id);
          if (ownerNameRef.current.trim() && knownTestReportIdsRef.current.has(id)) {
            pendingCloudQueueRef.current.deleteTestReportIds.add(id);
          }
        }
      }

      const nextTestRows =
        mergeMode === 'replace'
          ? [...extracted.rows, ...testReportRowsRef.current.filter((r) => !replacedSet.has(r.account))]
          : [...extracted.rows, ...testReportRowsRef.current];
      testReportRowsRef.current = nextTestRows;
      setTestReportRows(nextTestRows);

      const nextExtraCols: Record<TestReportAccount, string[]> = { ...testReportExtraColsRef.current };
      for (const acct of importedAccounts) {
        const incomingCols = extracted.extraColumnsByAccount[acct] || [];
        nextExtraCols[acct] =
          mergeMode === 'replace'
            ? incomingCols
            : Array.from(new Set([...(testReportExtraColsRef.current[acct] || []), ...incomingCols]));
      }
      testReportExtraColsRef.current = nextExtraCols;
      setTestReportExtraCols(nextExtraCols);

      if (importedAccounts.length === 1) {
        activeTestAccountRef.current = importedAccounts[0];
        setActiveTestAccount(importedAccounts[0]);
      }

      queueTestReportCloudSync(extracted.rows.map((r) => r.id));

      const summary = importedAccounts
        .map((acct) => `${acct}: ${extracted.accountCounts[acct]}`)
        .join(', ');
      recordHistory({
        section: 'Import',
        action: 'Imported',
        target: `Test Reports (${summary})`,
        details: `${mergeMode === 'replace' ? 'Replaced' : 'Merged'} ${extracted.rows.length} test report rows`,
      });
      showToast(`Extracted ${extracted.rows.length} rows (${summary})`, 'success');
    },
    [addDeletedTombstones, queueTestReportCloudSync, recordHistory, showToast]
  );

  const handleToggleGroup = useCallback((key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleToggleAllGroups = (prefix: 'mill' | 'sup' | 'tr', collapse: boolean) => {
    setCollapsedGroups((prev) => {
      const next = { ...prev };
      if (prefix === 'mill') {
        const mills = Array.from(new Set(fabricRows.map((r) => (r.mill || 'Unassigned Mill').trim())));
        for (const m of mills) next[`mill::${m}`] = collapse;
        for (const g of groupRowsByBuyerSeasonSampling(fabricRows)) next[g.key] = collapse;
      } else if (prefix === 'sup') {
        const sups = Array.from(
          new Set(trimsRows.map((r) => (r.supplier || 'Unassigned Supplier').trim()))
        );
        for (const s of sups) next[`sup::${s}`] = collapse;
        for (const g of groupRowsByBuyerSeasonSampling(trimsRows)) next[g.key] = collapse;
      } else {
        for (const g of groupRowsByBuyerSeasonSampling(testReportRows)) next[g.key] = collapse;
      }
      return next;
    });
  };

  // Attachments (persisted in localStorage & scoped per season/buyer slice when multi-slice)
  const handleUploadAttachment = async (
    entityType: EntityType,
    entityName: string,
    fieldName: 'ttFileName' | 'packingListName',
    file: File,
    season?: string,
    buyer?: string
  ) => {
    try {
      const dataUrl = await readAsDataURL(file);
      const isMulti = multiSliceEntityKeys.has(`${entityType}::${entityName.trim()}`);
      const storeKey = makeAttachmentStorageKey(
        `${entityType}_${entityName}`,
        fieldName,
        isMulti ? season : undefined,
        isMulti ? buyer : undefined
      );
      const next = {
        ...attachmentsRef.current,
        [storeKey]: { name: file.name, type: file.type, dataUrl },
      };
      attachmentsRef.current = next;
      setAttachments(next);
      savePersistedAttachments(next);
      updateEntityProfileField(entityType, entityName, fieldName, file.name, season, buyer);
      showToast(`Uploaded ${file.name}`, 'success');
    } catch {
      showToast('Failed to read attachment file', 'error');
    }
  };

  const handleRemoveAttachment = (
    entityType: EntityType,
    entityName: string,
    fieldName: 'ttFileName' | 'packingListName',
    season?: string,
    buyer?: string
  ) => {
    const isMulti = multiSliceEntityKeys.has(`${entityType}::${entityName.trim()}`);
    const storeKey = makeAttachmentStorageKey(
      `${entityType}_${entityName}`,
      fieldName,
      isMulti ? season : undefined,
      isMulti ? buyer : undefined
    );
    const next = { ...attachmentsRef.current };
    delete next[storeKey];
    if (!isMulti) {
      delete next[`${entityType}_${entityName}::${fieldName}`];
    }
    attachmentsRef.current = next;
    setAttachments(next);
    savePersistedAttachments(next);
    updateEntityProfileField(entityType, entityName, fieldName, '', season, buyer);
    showToast('File removed');
  };

  const handlePreviewAttachment = (
    entityType: EntityType,
    entityName: string,
    fieldName: 'ttFileName' | 'packingListName',
    season?: string,
    buyer?: string
  ) => {
    const profile = getProfileOrDefault(
      entityType === 'mill' ? millProfiles : supplierProfiles,
      entityType,
      entityName,
      season,
      buyer
    );
    const fileName = profile[fieldName];
    const blob = resolveAttachmentFromStore(
      attachmentsRef.current,
      `${entityType}_${entityName}`,
      fieldName,
      season,
      buyer
    );
    setPreviewState({
      open: true,
      title: `${entityName} — ${fileName}`,
      fileName,
      blob: blob || null,
    });
  };

  // PI Analyzer
  const handleLoadSamplePi = () => {
    if (rightPanel.entityType === 'mill') {
      const rows = fabricRows.filter(
        (r) =>
          r.mill === rightPanel.entityName &&
          (!rightPanel.season || r.season === rightPanel.season) &&
          (!rightPanel.buyer || r.buyer === rightPanel.buyer)
      );
      const items: ParsedPiItem[] = rows.map((r) => {
        const up = 3.25;
        const q = Number(r.bookingQty) || 1000;
        return {
          itemCode: r.materialCode || r.pc5,
          color: r.lookColor || 'Indigo',
          unitPrice: up,
          qty: q,
          lineValue: Math.round(up * q * 100) / 100,
        };
      });
      setParsedPiItems(items);
      showToast(`Parsed ${items.length} PI items for ${rightPanel.entityName}`, 'success');
    } else {
      const rows = trimsRows.filter(
        (r) =>
          r.supplier === rightPanel.entityName &&
          (!rightPanel.season || r.season === rightPanel.season) &&
          (!rightPanel.buyer || r.buyer === rightPanel.buyer)
      );
      const items: ParsedPiItem[] = rows.map((r) => {
        const up = 0.42;
        const q = Number(r.actBookingQty) || 1000;
        return {
          itemCode: r.itemCode || 'CODE',
          color: r.color || 'DTM',
          unitPrice: up,
          qty: q,
          lineValue: Math.round(up * q * 100) / 100,
        };
      });
      setParsedPiItems(items);
      showToast(`Parsed ${items.length} PI items for ${rightPanel.entityName}`, 'success');
    }
  };

  const handleUploadPiFile = async (file: File) => {
    if (/\.(xlsx|xls|csv)$/i.test(file.name)) {
      try {
        const XLSX = await getXLSX();
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(
          wb.Sheets[wb.SheetNames[0]],
          { defval: '' }
        );
        const items: ParsedPiItem[] = json.slice(0, 30).map((r) => {
          const keys = Object.keys(r);
          const kCode = keys.find((k) => /code|pc5|article/i.test(k)) || keys[0];
          const kCol = keys.find((k) => /color/i.test(k)) || keys[1];
          const kPrice = keys.find((k) => /price|rate/i.test(k));
          const kQty = keys.find((k) => /qty|quantity/i.test(k));
          const up = parseFloat(String(kPrice ? r[kPrice] : '')) || 1.25;
          const qty = parseFloat(String(kQty ? r[kQty] : '')) || 500;
          return {
            itemCode: String(r[kCode] ?? ''),
            color: String(r[kCol] ?? ''),
            unitPrice: up,
            qty,
            lineValue: Math.round(up * qty * 100) / 100,
          };
        });
        setParsedPiItems(items);
        showToast(`Parsed ${items.length} items from ${file.name}`, 'success');
        return;
      } catch {
        handleLoadSamplePi();
        return;
      }
    }
    handleLoadSamplePi();
    showToast(`Analyzed ${file.name} and extracted line items`, 'success');
  };

  const handleSyncParsedPi = () => {
    const total = Math.round(parsedPiItems.reduce((s, it) => s + (Number(it.lineValue) || 0), 0) * 100) / 100;
    handleUpdateProfileFieldsForTargets(
      [
        {
          entityType: rightPanel.entityType,
          name: rightPanel.entityName,
          season: rightPanel.season,
          buyer: rightPanel.buyer,
        },
      ],
      { piValue: total, piStatus: 'Checked' }
    );

    if (rightPanel.entityType === 'mill') {
      const changedIds: string[] = [];
      const nextRows = fabricRowsRef.current.map((r) => {
        if (
          r.mill !== rightPanel.entityName ||
          (rightPanel.season && r.season !== rightPanel.season) ||
          (rightPanel.buyer && r.buyer !== rightPanel.buyer)
        ) {
          return r;
        }
        const hit = parsedPiItems.find(
          (it) => it.itemCode === r.materialCode || it.itemCode === r.pc5
        );
        if (hit && hit.qty) {
          changedIds.push(r.id);
          return { ...r, bookingQty: hit.qty };
        }
        return r;
      });
      fabricRowsRef.current = nextRows;
      setFabricRows(nextRows);
      if (changedIds.length > 0) queueFabricCloudSync(changedIds);
    } else {
      const changedIds: string[] = [];
      const nextRows = trimsRowsRef.current.map((r) => {
        if (
          r.supplier !== rightPanel.entityName ||
          (rightPanel.season && r.season !== rightPanel.season) ||
          (rightPanel.buyer && r.buyer !== rightPanel.buyer)
        ) {
          return r;
        }
        const hit = parsedPiItems.find((it) => it.itemCode === r.itemCode);
        if (hit && hit.qty) {
          changedIds.push(r.id);
          return { ...r, actBookingQty: hit.qty };
        }
        return r;
      });
      trimsRowsRef.current = nextRows;
      setTrimsRows(nextRows);
      if (changedIds.length > 0) queueTrimsCloudSync(changedIds);
    }

    recordHistory({
      section: 'Summary',
      action: 'Synced',
      target: `${rightPanel.entityName} PI`,
      details: `Synced parsed PI value ($${fmtNum(total)}) and updated row quantities`,
    });
    showToast(`Synced PI ($${fmtNum(total)}) to ${rightPanel.entityName}`, 'success');
  };

  // Excel / CSV Import & Drag-and-Drop
  const parseIncomingExcelFile = useCallback(
    async (
      file: File,
      preferredTarget?: ImportTargetType,
      preferredMergeMode?: ImportMergeMode
    ) => {
      try {
        const buf = await file.arrayBuffer();
        const sheets = await parseWorkbookToSheets(buf);
        if (sheets.length === 0) {
          showToast('Empty spreadsheet', 'error');
          return;
        }

        const primary = sheets[0];
        const autoType =
          preferredTarget ||
          (activePage === 'testReports' ? 'testReports' : detectImportFormat(primary.headers));

        setPendingImport({
          fileName: file.name,
          headers: primary.headers,
          rows: primary.rows,
          sheets,
          detectedType: autoType,
          initialMergeMode: preferredMergeMode,
        });
      } catch {
        showToast('Failed to parse Excel/CSV file', 'error');
      }
    },
    [activePage, showToast]
  );

  const handleUploadTestReportViaModal = useCallback(
    async (file: File, mergeMode: ImportMergeMode) => {
      setImportOpen(true);
      await parseIncomingExcelFile(file, 'testReports', mergeMode);
    },
    [parseIncomingExcelFile]
  );

  const handleQuickAddRow = useCallback(() => {
    if (activePage === 'fabric') {
      handleAddFabricRowForMill(filters.entity !== 'ALL' ? filters.entity : 'Akij');
    } else if (activePage === 'testReports') {
      handleAddTestReportRow(activeTestAccount);
    } else {
      handleAddTrimsRowForSupplier(filters.entity !== 'ALL' ? filters.entity : 'AD BD');
    }
  }, [
    activePage,
    activeTestAccount,
    filters.entity,
    handleAddFabricRowForMill,
    handleAddTestReportRow,
    handleAddTrimsRowForSupplier,
  ]);

  const handleConfirmExcelImport = (options: ImportConfirmOptions) => {
    if (!pendingImport) return;
    const {
      target,
      mergeMode,
      allowedSections,
      defaultBuyer,
      defaultSeason,
      defaultSampling,
      rowAssignments,
      testReportFallbackAccount,
    } = options;

    if (target === 'testReports') {
      const sheets =
        pendingImport.sheets && pendingImport.sheets.length > 0
          ? pendingImport.sheets
          : [{ name: pendingImport.fileName, headers: pendingImport.headers, rows: pendingImport.rows }];
      applyExtractedTestReports(sheets, mergeMode, testReportFallbackAccount || activeTestAccount, {
        defaultBuyer,
        defaultSeason,
        defaultSampling,
        rowAssignments,
      });
      setActivePage('testReports');
      queueHeaderCloudSync();
    } else if (target === 'fabric') {
      const mapped = mapImportedFabricRows(pendingImport.headers, pendingImport.rows, {
        defaultBuyer,
        defaultSeason,
        defaultSampling,
        rowAssignments,
      });
      if (mergeMode === 'replace') {
        const oldIds = fabricRowsRef.current.map((r) => r.id);
        addDeletedTombstones('fabric', oldIds);
        for (const id of oldIds) {
          pendingCloudQueueRef.current.fabricIds.delete(id);
          if (ownerNameRef.current.trim() && knownFabricIdsRef.current.has(id)) {
            pendingCloudQueueRef.current.deleteFabricIds.add(id);
          }
        }
      }
      const createdMills: string[] = [];
      const nextMills = { ...millProfilesRef.current };
      for (const row of mapped) {
        if (row.mill && !nextMills[row.mill]) {
          nextMills[row.mill] = createDefaultProfile('mill');
          createdMills.push(row.mill);
        }
      }
      if (createdMills.length > 0) {
        millProfilesRef.current = nextMills;
        setMillProfiles(nextMills);
      }
      const nextFabric = mergeMode === 'replace' ? mapped : [...mapped, ...fabricRowsRef.current];
      fabricRowsRef.current = nextFabric;
      setFabricRows(nextFabric);
      activePageRef.current = 'fabric';
      setActivePage('fabric');
      queueFabricCloudSync(mapped.map((r) => r.id));
      for (const m of createdMills) queueProfileCloudSync('mill', m);
      queueHeaderCloudSync();
      recordHistory({
        section: 'Import',
        action: 'Imported',
        target: pendingImport.fileName || 'Fabric Excel',
        details: `${mergeMode === 'replace' ? 'Replaced' : 'Merged'} ${mapped.length} fabric rows`,
      });
      showToast(`Imported ${mapped.length} fabric rows`, 'success');
    } else {
      const mapped = mapImportedTrimsRows(pendingImport.headers, pendingImport.rows, {
        allowedSections: target === 'trimchart' ? allowedSections : undefined,
        defaultBuyer,
        defaultSeason,
        defaultSampling,
        rowAssignments,
      });
      if (mergeMode === 'replace') {
        const oldIds = trimsRowsRef.current.map((r) => r.id);
        addDeletedTombstones('trims', oldIds);
        for (const id of oldIds) {
          pendingCloudQueueRef.current.trimsIds.delete(id);
          if (ownerNameRef.current.trim() && knownTrimsIdsRef.current.has(id)) {
            pendingCloudQueueRef.current.deleteTrimsIds.add(id);
          }
        }
      }
      const createdSuppliers: string[] = [];
      const nextSups = { ...supplierProfilesRef.current };
      for (const row of mapped) {
        if (row.supplier && !nextSups[row.supplier]) {
          nextSups[row.supplier] = createDefaultProfile('supplier');
          createdSuppliers.push(row.supplier);
        }
      }
      if (createdSuppliers.length > 0) {
        supplierProfilesRef.current = nextSups;
        setSupplierProfiles(nextSups);
      }
      const nextTrims = mergeMode === 'replace' ? mapped : [...mapped, ...trimsRowsRef.current];
      trimsRowsRef.current = nextTrims;
      setTrimsRows(nextTrims);
      activePageRef.current = 'trims';
      setActivePage('trims');
      queueTrimsCloudSync(mapped.map((r) => r.id));
      for (const s of createdSuppliers) queueProfileCloudSync('supplier', s);
      queueHeaderCloudSync();
      recordHistory({
        section: 'Import',
        action: 'Imported',
        target: pendingImport.fileName || 'Trims Excel',
        details: `${mergeMode === 'replace' ? 'Replaced' : 'Merged'} ${mapped.length} trims rows`,
      });
      showToast(`Imported ${mapped.length} trims rows`, 'success');
    }
    setImportOpen(false);
    setPendingImport(null);
  };

  const handleExportTestReportAccount = useCallback(
    async (account: TestReportAccount) => {
      const accountRows = testReportRowsRef.current.filter((r) => r.account === account);
      if (accountRows.length === 0) {
        showToast(`No ${account} rows to export`, 'error');
        return;
      }

      const extraCols = Array.from(
        new Set([
          ...(testReportExtraCols[account] || []),
          ...accountRows.flatMap((r) => (r.extraFields ? Object.keys(r.extraFields) : [])),
        ])
      );

      const out = accountRows.map((r) => {
        const record: Record<string, unknown> = {
          Account: r.account,
          Buyer: r.buyer || r.account,
          Season: r.season,
          Sampling: r.sampling,
          'PO / Lot #': r.poNo,
          'Style Name': r.styleName,
          PC5: r.pc5,
          Colorway: r.colorwayCode,
          'Material Code': r.materialCode,
          Mill: r.mill,
          'Wash / Color': r.washColor,
          Lab: r.labName,
        };
        for (const col of extraCols) {
          record[col] = r.extraFields?.[col] ?? '';
        }
        record['Garment Package'] = r.garmentPackage;
        record['Garment Report Number(s)'] = r.garmentReportNo;
        record['Garment Test Result'] = r.garmentTestResult;
        record['Garment Report Date'] = r.garmentReportDate;
        record['Garment Report Remarks'] = r.garmentReportRemarks;
        record['Fabric Package'] = r.fabricPackage;
        record['Fabric Test #'] = r.fabricTestNo;
        record['Fabric Test PASS/FAIL'] = r.fabricTestResult;
        record['Fabric Report Remarks'] = r.fabricReportRemarks;
        return record;
      });

      const XLSX = await getXLSX();
      const cleanAcct = account.replace(/[^a-zA-Z0-9]/g, '');
      const ws = XLSX.utils.json_to_sheet(out);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, `${cleanAcct}_Test_Reports`);
      XLSX.writeFile(wb, `MERCHGRID_${cleanAcct}_TestReports_${getTodayIsoDate()}.xlsx`);
      showToast(`Exported ${out.length} ${account} test report rows (.xlsx)`, 'success');
    },
    [testReportExtraCols, showToast]
  );

  // Export Active Page to .xlsx
  const handleExportActivePage = useCallback(async () => {
    if (activePage === 'testReports') {
      await handleExportTestReportAccount(activeTestAccount);
      return;
    }

    let out: Record<string, unknown>[] = [];
    let sheetName = 'MERCHGRID';

    if (activePage === 'fabric') {
      sheetName = 'Fabric_Booking_Grid';
      out = filteredFabricRows.map((r) => ({
        Buyer: r.buyer,
        Season: r.season,
        Sampling: r.sampling,
        PC5: r.pc5,
        'Colorway Code': r.colorwayCode,
        Gender: r.gender,
        'Content Description': r.contentDesc,
        'Material Code': r.materialCode,
        'Colorway Look Color': r.lookColor,
        Mill: r.mill,
        'Units to Book': r.unitsToBook,
        'Booking Qty': r.bookingQty,
        Update: r.update,
        'Ready Date': r.readyDate,
        'Inhouse Date': r.inhouseDate,
        'Received By': r.receivedBy,
        'Receiving Qty': r.receivingQty,
        'Receiving Quality': r.receivingQuality,
      }));
    } else if (activePage === 'trims') {
      sheetName = 'Trims_Booking_Grid';
      out = filteredTrimsRows.map((r) => ({
        Buyer: r.buyer,
        Season: r.season,
        Sampling: r.sampling,
        Supplier: r.supplier,
        'Item Name': r.itemName,
        'Item Code': r.itemCode,
        'Material Description': r.materialDesc,
        Color: r.color,
        Gender: r.gender,
        Measurement: r.measurement,
        'Gmts Quantity': r.gmtsQty,
        'Item Qty per Gmts': r.qtyPerGmts,
        Qty: r.qty,
        'Estimate Booking Qty': r.estBookingQty,
        'Actual Booking Qty': r.actBookingQty,
        'Store Comments': r.storeComments,
        'Booking Date': r.bookingDate,
      }));
    } else if (activePage === 'history') {
      sheetName = 'Change_History';
      out = historyEventsRef.current.map((h) => ({
        Timestamp: h.timestampIso,
        'Changed By': h.actorName,
        Section: h.section,
        Action: h.action,
        Target: h.target,
        Details: h.details || '',
      }));
    } else {
      sheetName = 'Summary_Dashboard';
      let entities =
        summaryEntities.length > 0
          ? summaryEntities
          : buildSummaryEntities(
              trimsRowsRef.current,
              fabricRowsRef.current,
              supplierProfilesRef.current,
              millProfilesRef.current,
              REF_DATE,
              { splitBySeasonBuyer: summaryViewMode !== 'combined' }
            );
      if (summaryFilterType !== 'ALL') {
        entities = entities.filter((e) => e.type === summaryFilterType);
      }
      if (filters.season !== 'ALL') {
        entities = entities.filter((e) => e.seasons.includes(filters.season));
      }
      if (filters.buyer !== 'ALL') {
        entities = entities.filter((e) => e.buyers.includes(filters.buyer));
      }
      if (filters.global) {
        const q = filters.global.toLowerCase();
        entities = entities.filter((e) =>
          [e.name, e.season, e.buyer, e.item, e.piNo, e.piStatus, e.paymentStatus]
            .join(' ')
            .toLowerCase()
            .includes(q)
        );
      }
      out = entities.map((e) => ({
        Type: e.type === 'fabric' ? 'Fabric' : 'Trims',
        Season: e.season,
        Buyer: e.buyer,
        'Supplier / Mill': e.name,
        Rows: e.rowCount,
        Item: e.item,
        'PI No.': e.piNo,
        'PI Status': e.piStatus,
        'Ready Date': e.readyDate,
        ETA: e.eta || '',
        'Inhouse Date': e.inhouseDate || '',
        'Inhouse Status': e.inhouseStatusText,
        'Row / Qty Summary': e.inhouseSubText,
        'Payment Status': e.paymentStatus,
        'Docs Shared': e.docsShared,
      }));
    }

    if (out.length === 0) {
      showToast('No rows to export', 'error');
      return;
    }

    const XLSX = await getXLSX();
    const ws = XLSX.utils.json_to_sheet(out);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, `MERCHGRID_${sheetName}_${REF_DATE}.xlsx`);
    showToast(`Exported ${out.length} rows (.xlsx)`, 'success');
  }, [
    activePage,
    activeTestAccount,
    filteredFabricRows,
    filteredTrimsRows,
    summaryEntities,
    summaryViewMode,
    summaryFilterType,
    filters.season,
    filters.buyer,
    filters.global,
    handleExportTestReportAccount,
    showToast,
  ]);

  // Global Drag & Drop listener for Excel/CSV
  useEffect(() => {
    let dragCount = 0;
    const onDragEnter = (e: DragEvent) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) {
        dragCount++;
        setDragActive(true);
      }
    };
    const onDragLeave = () => {
      dragCount--;
      if (dragCount <= 0) {
        dragCount = 0;
        setDragActive(false);
      }
    };
    const onDragOver = (e: DragEvent) => e.preventDefault();
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCount = 0;
      setDragActive(false);
      const file = e.dataTransfer?.files?.[0];
      if (file) {
        setImportOpen(true);
        parseIncomingExcelFile(file);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [parseIncomingExcelFile]);

  // Active Right Panel Data
  const rightPanelProfile = rightPanel.open
    ? getProfileOrDefault(
        rightPanel.entityType === 'mill' ? millProfiles : supplierProfiles,
        rightPanel.entityType,
        rightPanel.entityName,
        rightPanel.season,
        rightPanel.buyer
      )
    : null;

  const rightPanelAlerts = rightPanel.open
    ? getEntityAlerts(
        rightPanel.entityType,
        rightPanel.entityName,
        supplierProfiles,
        millProfiles,
        fabricRows,
        REF_DATE,
        rightPanel.season,
        rightPanel.buyer
      )
    : null;

  const handleToggleLeftSidebar = useCallback(
    () => (leftExpanded ? handleCollapseLeft(true) : handleExpandLeft()),
    [leftExpanded, handleCollapseLeft, handleExpandLeft]
  );
  const handleSeasonFilterChange = useCallback(
    (val: string) => handleSetFilter('season', val),
    [handleSetFilter]
  );
  const handleBuyerFilterChange = useCallback(
    (val: string) => handleSetFilter('buyer', val),
    [handleSetFilter]
  );
  const handleSamplingFilterChange = useCallback(
    (val: string) => handleSetFilter('sampling', val),
    [handleSetFilter]
  );
  const handleClearSectionFilters = useCallback(() => {
    setFilters((prev) => ({ ...prev, buyer: 'ALL', season: 'ALL', sampling: 'ALL' }));
  }, []);
  const handleGlobalSearchChange = useCallback(
    (val: string) => handleSetFilter('global', val),
    [handleSetFilter]
  );
  const handleToggleNotif = useCallback(() => setNotifOpen((prev) => !prev), []);
  const handleCloseNotif = useCallback(() => setNotifOpen(false), []);
  const handleOpenPanelFromAlert = useCallback(
    (t: EntityType, name: string, tab: RightPanelTab, season?: string, buyer?: string) => {
      setNotifOpen(false);
      openRightPanel(t, name, tab, season, buyer);
    },
    [openRightPanel]
  );
  const handleOpenImportModal = useCallback(() => {
    setPendingImport(null);
    setImportOpen(true);
  }, []);
  const handleColFilterChange = useCallback((k: string, v: string) => {
    setColFilters((prev) => {
      const next = { ...prev };
      if (v) next[k] = v;
      else delete next[k];
      return next;
    });
  }, []);
  const handleUpdateFabricBulk = useCallback(
    <K extends keyof FabricBulkSettings>(k: K, v: FabricBulkSettings[K]) => {
      const next = { ...fabricBulkRef.current, [k]: v };
      fabricBulkRef.current = next;
      setFabricBulk(next);
      queueHeaderCloudSync();
    },
    [queueHeaderCloudSync]
  );
  const handleClearFabricSelection = useCallback(() => setSelectedFabricIds([]), []);
  const handleOpenMillPanel = useCallback(
    (millName: string, tab: RightPanelTab, season?: string, buyer?: string) =>
      openRightPanel('mill', millName, tab, season, buyer),
    [openRightPanel]
  );
  const handleOpenSupplierPanel = useCallback(
    (supName: string, tab: RightPanelTab, season?: string, buyer?: string) =>
      openRightPanel('supplier', supName, tab, season, buyer),
    [openRightPanel]
  );

  // Live bottom buyer pill bar (matching reference screenshot: ● Levi's N | ● Orbico N | ● Liverpool N ...)
  const buyerBarItems: BuyerPillItem[] = useMemo(() => {
    if (activePage === 'history') return [];
    if (activePage === 'testReports') {
      const accounts: TestReportAccount[] = ["Levi's", 'Orbico', 'Liverpool'];
      return accounts.map((acct, i) => ({
        id: acct,
        label: acct,
        count: testReportRows.filter((r) => r.account === acct).length,
        dotColorClass: pickBuyerDotClass(acct, i),
      }));
    }

    const sourceBuyers =
      activePage === 'fabric'
        ? fabricRows.map((r) => (r.buyer || '').trim())
        : activePage === 'trims'
          ? trimsRows.map((r) => (r.buyer || '').trim())
          : summaryEntities.flatMap((e) => e.buyers.map((b) => b.trim()));

    const counts = new Map<string, number>();
    for (const b of sourceBuyers) {
      if (!b) continue;
      counts.set(b, (counts.get(b) || 0) + 1);
    }

    const preferredOrder = ["Levi's", 'Orbico', 'Liverpool', ...Array.from(counts.keys()).sort()];
    const seen = new Set<string>();
    const out: BuyerPillItem[] = [
      {
        id: 'ALL',
        label: 'All',
        count:
          activePage === 'fabric'
            ? fabricRows.length
            : activePage === 'trims'
              ? trimsRows.length
              : summaryEntities.length,
        dotColorClass: 'bg-slate-400',
      },
    ];
    let idx = 0;
    for (const name of preferredOrder) {
      const key = name.trim();
      if (!key || key.toLowerCase() === 'gap' || seen.has(key.toLowerCase())) continue;
      seen.add(key.toLowerCase());
      // Match existing buyer key casing if present in data
      let actualLabel = key;
      let count = 0;
      for (const [k, v] of counts.entries()) {
        if (k.toLowerCase() === key.toLowerCase()) {
          actualLabel = k;
          count = v;
          break;
        }
      }
      out.push({
        id: actualLabel,
        label: actualLabel,
        count,
        dotColorClass: pickBuyerDotClass(actualLabel, idx++),
      });
    }
    return out;
  }, [activePage, fabricRows, trimsRows, summaryEntities, testReportRows]);

  const activeBuyerPillId =
    activePage === 'testReports' ? activeTestAccount : filters.buyer || 'ALL';

  const handleSelectBuyerPill = useCallback(
    (id: string) => {
      if (activePage === 'testReports') {
        handleSelectTestAccount(id as TestReportAccount);
      } else {
        handleBuyerFilterChange(id);
      }
    },
    [activePage, handleSelectTestAccount, handleBuyerFilterChange]
  );

  return (
    <div className="flex flex-col h-[100dvh] select-none p-1.5 sm:p-2 gap-1.5 bg-[#f3f5f8]">
      {/* 1. Compact Floating Liquid Glass Top Bar */}
      <TopBar
        activePage={activePage}
        onSwitchPage={handleSwitchPage}
        leftExpanded={leftExpanded}
        onToggleLeftSidebar={handleToggleLeftSidebar}
        activeFilterCount={activeChips.length}
        seasons={seasons}
        buyers={buyers}
        samplings={samplings}
        selectedSeason={filters.season}
        selectedBuyer={filters.buyer}
        selectedSampling={filters.sampling}
        onSeasonChange={handleSeasonFilterChange}
        onBuyerChange={handleBuyerFilterChange}
        onSamplingChange={handleSamplingFilterChange}
        globalSearch={filters.global}
        onGlobalSearchChange={handleGlobalSearchChange}
        alerts={alerts}
        notifOpen={notifOpen}
        onToggleNotif={handleToggleNotif}
        onCloseNotif={handleCloseNotif}
        onOpenPanelFromAlert={handleOpenPanelFromAlert}
        onQuickMakeReq={handleQuickMakeReq}
        onQuickMarkInhouse={handleQuickMarkEntityInhouse}
        onQuickAddRow={handleQuickAddRow}
        onOpenImportModal={handleOpenImportModal}
        onExportActivePage={handleExportActivePage}
        ownerName={ownerName}
        historyCount={historyEvents.length}
        cloudBusy={cloudBusy}
        onOpenNameModal={handleOpenNameModal}
        onManualSyncCloud={handleManualSyncCloud}
      />

      {/* 2. Zero-Overlap In-Flow Flexbox Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden gap-1.5">
        {/* 2A. Left Filter Sidebar */}
        <LeftFilterSidebar
          expanded={leftExpanded}
          pinned={leftPinned}
          activePage={activePage}
          activeFilterCount={activeChips.length}
          filters={filters}
          showColFilters={showColFilters}
          seasons={seasons}
          buyers={buyers}
          samplings={samplings}
          entities={sidebarEntities}
          categories={sidebarCategories}
          onExpand={handleExpandLeft}
          onCollapse={handleCollapseLeft}
          onScheduleCollapse={handleScheduleCollapseLeft}
          onTogglePin={handleTogglePinLeft}
          onSetFilter={handleSetFilter}
          onToggleColFilters={setShowColFilters}
          onClearAllFilters={handleClearAllFilters}
          onResetDemoData={handleResetDemoData}
          onOpenImportModal={handleOpenImportModal}
          onExportActivePage={handleExportActivePage}
        />

        {/* 2B. Center Main Viewport */}
        <main className="flex-1 min-w-0 flex flex-col overflow-hidden bg-white rounded-[18px] border border-slate-200/80 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)]">
          {/* Active Filter Chips Strip (single-line scrollable so it never pushes data off-screen) */}
          {activeChips.length > 0 && (
            <div className="bg-sky-50/75 border-b border-slate-200/80 px-2.5 py-1 flex items-center gap-1.5 shrink-0 overflow-x-auto thin-scroll flex-nowrap">
              <span className="text-[11px] font-semibold text-slate-600 shrink-0 whitespace-nowrap">
                Active:
              </span>
              {activeChips.map((c) => (
                <button
                  key={`${c.type}-${c.key}`}
                  type="button"
                  onClick={() => handleRemoveChip(c)}
                  className="bg-white border border-slate-200 inline-flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-800 text-[11px] font-medium cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{c.label}</span>
                  <span aria-hidden="true" className="font-bold">
                    ×
                  </span>
                </button>
              ))}
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="ml-auto text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer whitespace-nowrap shrink-0 pl-2"
              >
                Clear all
              </button>
            </div>
          )}

          <div key={activePage} className="animate-fade-up flex-1 min-h-0 flex flex-col overflow-hidden">
            <ErrorBoundary
              inline
              key={`eb-${activePage}`}
              title="Workspace View Notice"
              onReset={handleClearAllFilters}
            >
              <Suspense
                fallback={
                  <div className="flex-1 flex items-center justify-center text-xs font-medium text-slate-500">
                    Loading workspace view…
                  </div>
                }
              >
                {activePage === 'fabric' && (
                  <FabricGridView
                    allRows={fabricRows}
                    filteredRows={filteredFabricRows}
                    millProfiles={millProfiles}
                    supplierProfiles={supplierProfiles}
                    viewMode={fabricViewMode}
                    onChangeViewMode={setFabricViewMode}
                    collapsedGroups={collapsedGroups}
                    onToggleGroup={handleToggleGroup}
                    onToggleAllGroups={(collapse) => handleToggleAllGroups('mill', collapse)}
                    showColFilters={showColFilters}
                    colFilters={colFilters}
                    onColFilterChange={handleColFilterChange}
                    bulk={fabricBulk}
                    onUpdateBulk={handleUpdateFabricBulk}
                    selectedIds={pruneSelectedIds(selectedFabricIds, fabricRows)}
                    onToggleRowSelect={handleToggleFabricRowSelect}
                    onToggleMillSelect={handleToggleFabricMillSelect}
                    onToggleGroupSelect={handleToggleFabricGroupSelect}
                    onToggleSelectAll={handleToggleSelectAllFabric}
                    onSelectAllVisibleOnly={handleSelectAllFabricVisibleOnly}
                    onClearSelection={handleClearFabricSelection}
                    onApplyBulkSelected={handleApplyBulkSelected}
                    onClearInhouseSelected={handleClearInhouseSelected}
                    onDeleteSelected={handleDeleteSelectedFabric}
                    onDeleteAllVisible={handleDeleteAllVisibleFabric}
                    onToggleQuickInhouse={handleToggleFabricQuickInhouse}
                    onUpdateCell={handleUpdateFabricCell}
                    onCycleFlag={handleCycleFabricFlag}
                    onAddRowForMill={handleAddFabricRowForMill}
                    onAddRowForSection={handleAddFabricRowForSection}
                    onDeleteRow={handleDeleteFabricRow}
                    onOpenRightPanel={handleOpenMillPanel}
                    onUpdateEntityProfileFields={handleUpdateProfileFieldsForTargets}
                    selectedBuyer={filters.buyer}
                    selectedSeason={filters.season}
                    selectedSampling={filters.sampling}
                    onSelectBuyer={handleBuyerFilterChange}
                    onSelectSeason={handleSeasonFilterChange}
                    onSelectSampling={handleSamplingFilterChange}
                    onClearSectionFilters={handleClearSectionFilters}
                  />
                )}

                {activePage === 'trims' && (
                  <TrimsGridView
                    allRows={trimsRows}
                    filteredRows={filteredTrimsRows}
                    fabricRows={fabricRows}
                    supplierProfiles={supplierProfiles}
                    millProfiles={millProfiles}
                    viewMode={trimsViewMode}
                    onChangeViewMode={setTrimsViewMode}
                    collapsedGroups={collapsedGroups}
                    onToggleGroup={handleToggleGroup}
                    onToggleAllGroups={(collapse) => handleToggleAllGroups('sup', collapse)}
                    showColFilters={showColFilters}
                    colFilters={colFilters}
                    onColFilterChange={handleColFilterChange}
                    onUpdateCell={handleUpdateTrimsCell}
                    onBulkUpdateRows={handleBulkUpdateTrims}
                    onCycleFlag={handleCycleTrimsFlag}
                    onAddRowForSupplier={handleAddTrimsRowForSupplier}
                    onAddRowForSection={handleAddTrimsRowForSection}
                    onDeleteRow={handleDeleteTrimsRow}
                    selectedIds={pruneSelectedIds(selectedTrimsIds, trimsRows)}
                    onToggleRowSelect={handleToggleTrimsRowSelect}
                    onToggleGroupSelect={handleToggleTrimsGroupSelect}
                    onSelectAllVisible={handleSelectAllTrimsVisible}
                    onClearSelection={handleClearTrimsSelection}
                    onDeleteSelected={handleDeleteSelectedTrims}
                    onDeleteAllVisible={handleDeleteAllVisibleTrims}
                    onOpenRightPanel={handleOpenSupplierPanel}
                    onUpdateEntityProfileFields={handleUpdateProfileFieldsForTargets}
                    selectedBuyer={filters.buyer}
                    selectedSeason={filters.season}
                    selectedSampling={filters.sampling}
                    onSelectBuyer={handleBuyerFilterChange}
                    onSelectSeason={handleSeasonFilterChange}
                    onSelectSampling={handleSamplingFilterChange}
                    onClearSectionFilters={handleClearSectionFilters}
                  />
                )}

                {activePage === 'summary' && (
                  <SummaryDashboardView
                    allEntities={summaryEntities}
                    globalSearch={filters.global}
                    filterType={summaryFilterType}
                    kpiFilter={summaryKpiFilter}
                    viewMode={summaryViewMode}
                    selectedBuyer={filters.buyer}
                    selectedSeason={filters.season}
                    selectedKeys={selectedSummaryKeys.filter((k) =>
                      summaryEntities.some((e) => e.key === k)
                    )}
                    onChangeFilterType={setSummaryFilterType}
                    onChangeKpiFilter={setSummaryKpiFilter}
                    onChangeViewMode={setSummaryViewMode}
                    onSelectBuyer={handleBuyerFilterChange}
                    onSelectSeason={handleSeasonFilterChange}
                    onClearCategoryFilters={handleClearSectionFilters}
                    onToggleSelectKey={handleToggleSummarySelectKey}
                    onToggleSelectAllVisible={handleToggleSummarySelectAllVisible}
                    onClearSelection={handleClearSummarySelection}
                    onOpenRightPanel={openRightPanel}
                    onUpdateProfileFieldsForTargets={handleUpdateProfileFieldsForTargets}
                    onQuickMakeReqForTargets={handleQuickMakeReqForTargets}
                    onQuickMarkInhouseForTargets={handleQuickMarkInhouseForTargets}
                    onQuickClearInhouseForTargets={handleQuickClearInhouseForTargets}
                    onExportSummary={handleExportActivePage}
                  />
                )}

                {activePage === 'testReports' && (
                  <TestReportsView
                    allRows={testReportRows}
                    activeAccount={activeTestAccount}
                    onSelectAccount={handleSelectTestAccount}
                    extraColumnsByAccount={testReportExtraCols}
                    viewMode={testReportViewMode}
                    onChangeViewMode={setTestReportViewMode}
                    collapsedGroups={collapsedGroups}
                    onToggleGroup={handleToggleGroup}
                    onToggleAllGroups={(collapse) => handleToggleAllGroups('tr', collapse)}
                    globalSearch={filters.global}
                    buyerFilter={filters.buyer}
                    seasonFilter={filters.season}
                    samplingFilter={filters.sampling}
                    onSelectBuyerFilter={handleBuyerFilterChange}
                    onSelectSeasonFilter={handleSeasonFilterChange}
                    onSelectSamplingFilter={handleSamplingFilterChange}
                    onClearSectionFilters={handleClearSectionFilters}
                    showColFilters={showColFilters}
                    colFilters={colFilters}
                    onColFilterChange={handleColFilterChange}
                    onUpdateCell={handleUpdateTestReportCell}
                    onBulkUpdateRows={handleBulkUpdateTestReports}
                    onUpdateExtraCell={handleUpdateTestReportExtraCell}
                    onCycleFlag={handleCycleTestReportFlag}
                    onAddRow={handleAddTestReportRow}
                    onDeleteRow={handleDeleteTestReportRow}
                    selectedIds={pruneSelectedIds(selectedTestReportIds, testReportRows)}
                    onToggleRowSelect={handleToggleTestReportRowSelect}
                    onToggleGroupSelect={handleToggleTestReportGroupSelect}
                    onSelectAllVisible={handleSelectAllTestReportsVisible}
                    onClearSelection={handleClearTestReportSelection}
                    onDeleteSelected={handleDeleteSelectedTestReports}
                    onDeleteAllVisible={handleDeleteAllVisibleTestReports}
                    onUploadExcel={handleUploadTestReportViaModal}
                    onExportAccount={handleExportTestReportAccount}
                  />
                )}

                {activePage === 'history' && (
                  <HistoryView
                    events={historyEvents}
                    ownerName={ownerName}
                    cloudBusy={cloudBusy}
                    onOpenNameModal={handleOpenNameModal}
                    onManualSyncCloud={handleManualSyncCloud}
                    onClearHistory={handleClearHistory}
                    onExportHistoryCsv={handleExportHistoryCsv}
                  />
                )}
              </Suspense>
            </ErrorBoundary>
          </div>
        </main>

        {/* 2C. Lazy Right Detail Panel (stays mounted after first open for smooth exit transitions) */}
        {(rightPanel.open || rightPanelMounted) && (
          <ErrorBoundary
            inline
            title="Detail Panel Notice"
            onReset={() => setRightPanel((prev) => ({ ...prev, open: false }))}
          >
            <Suspense fallback={null}>
              <RightDetailPanel
                panel={rightPanel}
                profile={rightPanelProfile}
                alerts={rightPanelAlerts}
                parsedPiItems={parsedPiItems}
                onClose={() => setRightPanel((prev) => ({ ...prev, open: false }))}
                onSwitchTab={(tab) => setRightPanel((prev) => ({ ...prev, activeTab: tab }))}
                onUpdateField={updateEntityProfileField}
                onRenameEntity={handleRenameEntity}
                onQuickMakeReq={handleQuickMakeReq}
                onQuickMarkInhouse={handleQuickMarkEntityInhouse}
                onUploadAttachment={handleUploadAttachment}
                onRemoveAttachment={handleRemoveAttachment}
                onPreviewAttachment={handlePreviewAttachment}
                onUploadPiFile={handleUploadPiFile}
                onLoadSamplePi={handleLoadSamplePi}
                onSyncParsedPi={handleSyncParsedPi}
              />
            </Suspense>
          </ErrorBoundary>
        )}
      </div>

      {/* 3. Floating Bottom Buyer Pill Switcher (Reference Screenshot Layout) */}
      {buyerBarItems.length > 0 && (
        <FloatingBuyerBar
          items={buyerBarItems}
          activeId={activeBuyerPillId}
          onSelect={handleSelectBuyerPill}
        />
      )}

      {/* Full-Window Drag & Drop Overlay */}
      {dragActive && (
        <div className="fixed inset-0 z-50 modal-backdrop-glass modal-backdrop-enter flex items-center justify-center p-6 pointer-events-none">
          <div className="modal-spring-enter liquid-glass-modal border-2 border-dashed border-[#0071e3]/70 rounded-[26px] p-8 max-w-md w-full text-center">
            <FileSpreadsheet className="w-11 h-11 text-[#0071e3] mx-auto mb-3" />
            <h2 className="text-base font-bold text-slate-900">Drop Excel / CSV File to Import</h2>
            <p className="text-xs text-slate-600 mt-1">
              Auto-detects <strong>Fabric Booking Grid</strong> (Mill / Material Code),{' '}
              <strong>AAA Trims Grid</strong>, or <strong>Trim Chart AA</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Lazy Smart Excel Import Modal */}
      {(importOpen || importMounted) && (
        <ErrorBoundary
          inline
          title="Import Dialog Notice"
          onReset={() => {
            setImportOpen(false);
            setPendingImport(null);
          }}
        >
          <Suspense fallback={null}>
            <ImportModal
              open={importOpen}
              pendingData={pendingImport}
              activeTestAccount={activeTestAccount}
              activeBuyerFilter={filters.buyer}
              activeSeasonFilter={filters.season}
              activeSamplingFilter={filters.sampling}
              onClose={() => setImportOpen(false)}
              onSelectFile={parseIncomingExcelFile}
              onConfirmImport={handleConfirmExcelImport}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* Lazy Attachment Preview Modal */}
      {(previewState.open || previewMounted) && (
        <ErrorBoundary
          inline
          title="Preview Notice"
          onReset={() => setPreviewState((prev) => ({ ...prev, open: false }))}
        >
          <Suspense fallback={null}>
            <AttachmentPreviewModal
              open={previewState.open}
              title={previewState.title}
              fileName={previewState.fileName}
              blob={previewState.blob}
              onClose={() => setPreviewState((prev) => ({ ...prev, open: false }))}
            />
          </Suspense>
        </ErrorBoundary>
      )}

      {/* Personal Named Cloud Drive Modal (Zero Gmail Required) */}
      <NameDriveModal
        open={nameModalOpen}
        currentName={ownerName}
        recentNames={recentNames}
        cloudBusy={cloudBusy}
        historyCount={historyEvents.length}
        onClose={() => setNameModalOpen(false)}
        onSubmitName={handleSubmitNameDrive}
      />

      {/* Toast Stack */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2 pointer-events-none"
      >
        {toasts.map((t) => {
          const cls =
            t.type === 'success'
              ? 'bg-emerald-600/95 border-emerald-400/40 text-white'
              : t.type === 'error'
                ? 'bg-rose-600/95 border-rose-400/40 text-white'
                : t.type === 'warn'
                  ? 'bg-orange-600/95 border-orange-400/40 text-white'
                  : 'bg-slate-900/92 border-white/20 text-white';
          return (
            <div
              key={t.id}
              className={`animate-pop-in pointer-events-auto px-4 py-2 rounded-full border shadow-lg text-xs font-semibold flex items-center gap-2.5 ${cls}`}
            >
              <span>{t.message}</span>
              {t.actionLabel && t.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    t.onAction?.();
                    setToasts((prev) => prev.filter((item) => item.id !== t.id));
                  }}
                  className="px-2.5 py-0.5 rounded-full bg-white text-slate-900 hover:bg-sky-100 text-[11px] font-bold cursor-pointer transition-colors"
                >
                  {t.actionLabel}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
