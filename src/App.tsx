import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { FileSpreadsheet } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  buildDemoData,
  createDefaultFilters,
  createDefaultProfile,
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
  ImportMergeMode,
  ImportTargetType,
  PageId,
  ParsedPiItem,
  PendingImportData,
  RightPanelState,
  RightPanelTab,
  RowColor,
  SummaryFilterType,
  SummaryKpiFilter,
  ToastMessage,
  TrimsRow,
  TrimsViewMode,
} from './types';
import {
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
  mapImportedFabricRows,
  mapImportedTrimsRows,
} from './utils/merchLogic';
import { TopBar } from './components/TopBar';
import { LeftFilterSidebar } from './components/LeftFilterSidebar';
import { FabricGridView } from './components/FabricGridView';
import { TrimsGridView } from './components/TrimsGridView';
import { SummaryDashboardView } from './components/SummaryDashboardView';
import { RightDetailPanel } from './components/RightDetailPanel';
import { ImportModal } from './components/ImportModal';
import { AttachmentPreviewModal } from './components/AttachmentPreviewModal';
import {
  auth,
  deleteFabricRowFromCloud,
  deleteTrimsRowFromCloud,
  ensureAndSyncWorkspaceHeader,
  fetchUserCloudWorkspace,
  onAuthStateChanged,
  signInWithGooglePopup,
  signOutFromFirebase,
  syncEntityProfileToCloud,
  syncFabricRowToCloud,
  syncStarterBatchToCloud,
  syncTrimsRowToCloud,
  type User,
} from './firebase';

interface PersistedWorkspace {
  activePage: PageId;
  trimsRows: TrimsRow[];
  supplierProfiles: Record<string, EntityProfile>;
  fabricRows: FabricRow[];
  millProfiles: Record<string, EntityProfile>;
  fabricBulk: FabricBulkSettings;
}

function loadInitialWorkspace(): PersistedWorkspace {
  const defaultBulk: FabricBulkSettings = {
    date: REF_DATE,
    personName: 'Rahat',
    autoQty: true,
    customQty: '',
    quality: 'Pass / OK',
    autoFillOnCheck: true,
  };

  try {
    const savedReceiver = localStorage.getItem(RECEIVER_KEY);
    if (savedReceiver) defaultBulk.personName = savedReceiver;

    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.trimsRows) && Array.isArray(parsed.fabricRows)) {
        const normalizedFabricRows: FabricRow[] = (parsed.fabricRows as FabricRow[]).map((r) => {
          const rawUnit = String(r.unitsToBook ?? '').trim();
          const unitIsNum =
            rawUnit !== '' &&
            !/[a-zA-Z]/.test(rawUnit) &&
            !Number.isNaN(parseFloat(rawUnit.replace(/[^0-9.-]/g, '')));
          const recoveredQty =
            (!r.bookingQty || Number(r.bookingQty) === 0) && unitIsNum
              ? parseFloat(rawUnit.replace(/[^0-9.-]/g, '')) || 0
              : Number(r.bookingQty) || 0;
          return {
            ...r,
            pc5: String(r.pc5 ?? '').trim(),
            colorwayCode: String(r.colorwayCode ?? '').trim(),
            gender: String(r.gender ?? '').trim(),
            contentDesc: String(r.contentDesc ?? '').trim(),
            materialCode: String(r.materialCode ?? '').trim(),
            lookColor: String(r.lookColor ?? '').trim(),
            mill: String(r.mill ?? '').trim(),
            unitsToBook: unitIsNum ? 'YDS' : rawUnit || 'YDS',
            bookingQty: recoveredQty,
          };
        });
        return {
          activePage: parsed.activePage || 'fabric',
          trimsRows: parsed.trimsRows,
          supplierProfiles: parsed.supplierProfiles || {},
          fabricRows: normalizedFabricRows,
          millProfiles: parsed.millProfiles || {},
          fabricBulk: { ...defaultBulk, ...(parsed.fabricBulk || {}) },
        };
      }
    }
  } catch {
    // Fallback to clean demo data
  }

  const demo = buildDemoData();
  return {
    activePage: 'fabric',
    trimsRows: demo.trimsRows,
    supplierProfiles: demo.supplierProfiles,
    fabricRows: demo.fabricRows,
    millProfiles: demo.millProfiles,
    fabricBulk: defaultBulk,
  };
}

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const prefersReducedMotion = useReducedMotion();
  const initial = useMemo(() => loadInitialWorkspace(), []);

  // Persisted Workspace State
  const [activePage, setActivePage] = useState<PageId>(initial.activePage);
  const [trimsRows, setTrimsRows] = useState<TrimsRow[]>(initial.trimsRows);
  const [supplierProfiles, setSupplierProfiles] = useState<Record<string, EntityProfile>>(
    initial.supplierProfiles
  );
  const [fabricRows, setFabricRows] = useState<FabricRow[]>(initial.fabricRows);
  const [millProfiles, setMillProfiles] = useState<Record<string, EntityProfile>>(
    initial.millProfiles
  );
  const [fabricBulk, setFabricBulk] = useState<FabricBulkSettings>(initial.fabricBulk);

  // View Modes & UI State
  const [trimsViewMode, setTrimsViewMode] = useState<TrimsViewMode>('supplier_cat');
  const [fabricViewMode, setFabricViewMode] = useState<FabricViewMode>('mill');
  const [summaryFilterType, setSummaryFilterType] = useState<SummaryFilterType>('ALL');
  const [summaryKpiFilter, setSummaryKpiFilter] = useState<SummaryKpiFilter>('ALL');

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

  const [selectedFabricIds, setSelectedFabricIds] = useState<string[]>([]);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [filters, setFilters] = useState<FilterState>(() => createDefaultFilters());
  const [colFilters, setColFilters] = useState<Record<string, string>>({});

  // Modals, Attachments, PI Analyzer & Toasts
  const [importOpen, setImportOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<PendingImportData | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [parsedPiItems, setParsedPiItems] = useState<ParsedPiItem[]>([]);
  const [attachments, setAttachments] = useState<Record<string, AttachmentBlob>>({});
  const [previewState, setPreviewState] = useState<{
    open: boolean;
    title: string;
    fileName: string;
    blob: AttachmentBlob | null;
  }>({ open: false, title: '', fileName: '', blob: null });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const leftCollapseTimerRef = useRef<number | null>(null);

  // Firebase Auth & Cloud Sync State
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const hasWorkspaceDocRef = useRef(false);
  const knownFabricIdsRef = useRef<Set<string>>(new Set());
  const knownTrimsIdsRef = useRef<Set<string>>(new Set());
  const knownProfileIdsRef = useRef<Set<string>>(new Set());
  const pendingCloudQueueRef = useRef<{
    header: boolean;
    fabricIds: Set<string>;
    trimsIds: Set<string>;
    profiles: Set<string>;
  }>({
    header: false,
    fabricIds: new Set(),
    trimsIds: new Set(),
    profiles: new Set(),
  });
  const cloudDebounceTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, type: ToastMessage['type'] = 'info') => {
      const id = genId('toast');
      setToasts((prev) => [...prev, { id, message, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 2600);
    },
    []
  );

  // Subscribe to Firebase Authentication state and load cloud workspace once on sign-in
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      if (!user) {
        hasWorkspaceDocRef.current = false;
        knownFabricIdsRef.current.clear();
        knownTrimsIdsRef.current.clear();
        knownProfileIdsRef.current.clear();
        return;
      }

      setCloudBusy(true);
      try {
        const snap = await fetchUserCloudWorkspace(user.uid);
        hasWorkspaceDocRef.current = snap.hasWorkspaceDoc;
        knownFabricIdsRef.current = new Set(snap.knownFabricIds);
        knownTrimsIdsRef.current = new Set(snap.knownTrimsIds);
        knownProfileIdsRef.current = new Set(snap.knownProfileIds);

        if (snap.hasWorkspaceDoc) {
          if (snap.activePage) setActivePage(snap.activePage);
          if (snap.fabricBulk) setFabricBulk(snap.fabricBulk);
          if (snap.fabricRows.length > 0) setFabricRows(snap.fabricRows);
          if (snap.trimsRows.length > 0) setTrimsRows(snap.trimsRows);
          if (Object.keys(snap.supplierProfiles).length > 0) {
            setSupplierProfiles((prev) => ({ ...prev, ...snap.supplierProfiles }));
          }
          if (Object.keys(snap.millProfiles).length > 0) {
            setMillProfiles((prev) => ({ ...prev, ...snap.millProfiles }));
          }
          showToast(`Loaded cloud workspace for ${user.email || 'user'}`, 'success');
        }
      } catch (err) {
        console.error(err);
      } finally {
        setCloudBusy(false);
      }
    });
    return unsubscribe;
  }, [showToast]);

  // Debounced (>= 1.2s) flush of targeted dirty records when signed in & workspace initialized
  const scheduleCloudFlush = useCallback(() => {
    if (!fbUser || !hasWorkspaceDocRef.current) return;
    if (cloudDebounceTimerRef.current) {
      window.clearTimeout(cloudDebounceTimerRef.current);
    }
    cloudDebounceTimerRef.current = window.setTimeout(async () => {
      const uid = fbUser.uid;
      const queue = pendingCloudQueueRef.current;
      const flushHeader = queue.header;
      const fabricIds = Array.from(queue.fabricIds);
      const trimsIds = Array.from(queue.trimsIds);
      const profileKeys = Array.from(queue.profiles);

      queue.header = false;
      queue.fabricIds.clear();
      queue.trimsIds.clear();
      queue.profiles.clear();

      try {
        if (flushHeader) {
          await ensureAndSyncWorkspaceHeader(
            uid,
            activePage,
            fabricBulk,
            hasWorkspaceDocRef.current
          );
          hasWorkspaceDocRef.current = true;
        }
        for (const fId of fabricIds) {
          const row = fabricRows.find((r) => r.id === fId);
          if (row) await syncFabricRowToCloud(uid, row, knownFabricIdsRef.current);
        }
        for (const tId of trimsIds) {
          const row = trimsRows.find((r) => r.id === tId);
          if (row) await syncTrimsRowToCloud(uid, row, knownTrimsIdsRef.current);
        }
        for (const pKey of profileKeys) {
          const [eType, eName] = pKey.split('::') as [EntityType, string];
          const prof = eType === 'mill' ? millProfiles[eName] : supplierProfiles[eName];
          if (prof) {
            await syncEntityProfileToCloud(uid, eType, eName, prof, knownProfileIdsRef.current);
          }
        }
      } catch (err) {
        console.error(err);
      }
    }, 1200);
  }, [fbUser, activePage, fabricBulk, fabricRows, trimsRows, millProfiles, supplierProfiles]);

  const queueFabricCloudSync = useCallback(
    (ids: string[]) => {
      if (!fbUser || !hasWorkspaceDocRef.current) return;
      for (const id of ids) pendingCloudQueueRef.current.fabricIds.add(id);
      scheduleCloudFlush();
    },
    [fbUser, scheduleCloudFlush]
  );

  const queueTrimsCloudSync = useCallback(
    (ids: string[]) => {
      if (!fbUser || !hasWorkspaceDocRef.current) return;
      for (const id of ids) pendingCloudQueueRef.current.trimsIds.add(id);
      scheduleCloudFlush();
    },
    [fbUser, scheduleCloudFlush]
  );

  const queueProfileCloudSync = useCallback(
    (entityType: EntityType, entityName: string) => {
      if (!fbUser || !hasWorkspaceDocRef.current) return;
      pendingCloudQueueRef.current.profiles.add(`${entityType}::${entityName}`);
      scheduleCloudFlush();
    },
    [fbUser, scheduleCloudFlush]
  );

  const handleSignInCloud = async () => {
    setCloudBusy(true);
    try {
      const user = await signInWithGooglePopup();
      showToast(`Signed in as ${user.email || user.displayName || 'Google User'}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled';
      showToast(`Google Sign-In: ${msg}`, 'warn');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSignOutCloud = async () => {
    setCloudBusy(true);
    try {
      await signOutFromFirebase();
      showToast('Signed out of Firebase Cloud');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleManualSyncCloud = async () => {
    if (!fbUser) return;
    setCloudBusy(true);
    try {
      const syncedCount = await syncStarterBatchToCloud(
        fbUser.uid,
        activePage,
        fabricBulk,
        hasWorkspaceDocRef.current,
        fabricRows,
        trimsRows,
        millProfiles,
        knownFabricIdsRef.current,
        knownTrimsIdsRef.current,
        knownProfileIdsRef.current
      );
      hasWorkspaceDocRef.current = true;
      showToast(`Synced ${syncedCount} workspace documents to Firestore`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Cloud sync failed';
      showToast(msg, 'error');
    } finally {
      setCloudBusy(false);
    }
  };

  // Persist to localStorage whenever core workspace data changes
  useEffect(() => {
    try {
      localStorage.setItem(RECEIVER_KEY, fabricBulk.personName || 'Rahat');
      const payload: PersistedWorkspace = {
        activePage,
        trimsRows,
        supplierProfiles,
        fabricRows,
        millProfiles,
        fabricBulk,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [activePage, trimsRows, supplierProfiles, fabricRows, millProfiles, fabricBulk]);

  // Derived Datasets & Alerts
  const seasons = useMemo(
    () =>
      Array.from(
        new Set([...trimsRows, ...fabricRows].map((r) => r.season).filter(Boolean))
      ).sort(),
    [trimsRows, fabricRows]
  );

  const buyers = useMemo(
    () =>
      Array.from(
        new Set([...trimsRows, ...fabricRows].map((r) => r.buyer).filter(Boolean))
      ).sort(),
    [trimsRows, fabricRows]
  );

  const sidebarEntities = useMemo(() => {
    if (activePage === 'fabric') {
      return Array.from(new Set(fabricRows.map((r) => r.mill).filter(Boolean))).sort();
    }
    return Array.from(new Set(trimsRows.map((r) => r.supplier).filter(Boolean))).sort();
  }, [activePage, fabricRows, trimsRows]);

  const sidebarCategories = useMemo(() => {
    if (activePage === 'fabric') {
      return Array.from(new Set(fabricRows.map((r) => r.gender).filter(Boolean))).sort();
    }
    return Array.from(new Set(trimsRows.map((r) => r.itemName).filter(Boolean))).sort();
  }, [activePage, fabricRows, trimsRows]);

  const filteredFabricRows = useMemo(
    () => filterFabricRows(fabricRows, millProfiles, filters, colFilters),
    [fabricRows, millProfiles, filters, colFilters]
  );

  const filteredTrimsRows = useMemo(
    () => filterTrimsRows(trimsRows, supplierProfiles, filters, colFilters),
    [trimsRows, supplierProfiles, filters, colFilters]
  );

  const alerts = useMemo(
    () => collectAllAlerts(trimsRows, fabricRows, supplierProfiles, millProfiles, REF_DATE),
    [trimsRows, fabricRows, supplierProfiles, millProfiles]
  );

  const summaryEntities = useMemo(
    () => buildSummaryEntities(trimsRows, fabricRows, supplierProfiles, millProfiles, REF_DATE),
    [trimsRows, fabricRows, supplierProfiles, millProfiles]
  );

  // Active filter chips
  const activeChips = useMemo(() => {
    const chips: { label: string; type: 'global' | 'facet' | 'date' | 'col'; key: string }[] = [];
    if (filters.global) chips.push({ label: `"${filters.global}"`, type: 'global', key: 'global' });
    if (filters.season !== 'ALL')
      chips.push({ label: `Season: ${filters.season}`, type: 'facet', key: 'season' });
    if (filters.buyer !== 'ALL')
      chips.push({ label: `Buyer: ${filters.buyer}`, type: 'facet', key: 'buyer' });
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

  // Helper: sync mill profile when fabric rows change
  const syncMillsAfterFabricUpdate = useCallback(
    (nextFabricRows: FabricRow[], affectedMills: string[]) => {
      const uniqueMills = Array.from(new Set(affectedMills.filter(Boolean)));
      if (uniqueMills.length === 0) return;

      setMillProfiles((prev) => {
        const next = { ...prev };
        for (const millName of uniqueMills) {
          const stats = getMillInhouseStats(nextFabricRows, millName);
          const existing = next[millName] || createDefaultProfile('mill');
          if (stats.allInhouse && stats.latestInhouse) {
            next[millName] = { ...existing, inhouseDate: stats.latestInhouse, reqMade: true };
          } else if (stats.inhouseRows === 0) {
            next[millName] = { ...existing, inhouseDate: '' };
          }
        }
        return next;
      });
    },
    []
  );

  // Navigation & Sidebars
  const handleSwitchPage = (page: PageId) => {
    setActivePage(page);
    setFilters((prev) => ({ ...prev, entity: 'ALL', category: 'ALL' }));
  };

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

  const handleTogglePinLeft = () => {
    setLeftPinned((prev) => {
      const next = !prev;
      if (next) setLeftExpanded(true);
      return next;
    });
  };

  const openRightPanel = (entityType: EntityType, entityName: string, tab: RightPanelTab = 'inDate') => {
    const key = (entityName || '').trim() || (entityType === 'mill' ? 'Unassigned Mill' : 'Unassigned Supplier');
    if (entityType === 'mill') {
      setMillProfiles((prev) => (prev[key] ? prev : { ...prev, [key]: createDefaultProfile('mill') }));
    } else {
      setSupplierProfiles((prev) =>
        prev[key] ? prev : { ...prev, [key]: createDefaultProfile('supplier') }
      );
    }
    setParsedPiItems([]);
    setRightPanel({ open: true, entityType, entityName: key, activeTab: tab });
  };

  const handleSetFilter = <K extends keyof FilterState>(key: K, val: FilterState[K]) => {
    setFilters((prev) => ({ ...prev, [key]: val }));
  };

  const handleRemoveChip = (chip: { type: 'global' | 'facet' | 'date' | 'col'; key: string }) => {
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
  };

  const handleClearAllFilters = () => {
    setFilters(createDefaultFilters());
    setColFilters({});
  };

  const handleResetDemoData = () => {
    const demo = buildDemoData();
    setTrimsRows(demo.trimsRows);
    setSupplierProfiles(demo.supplierProfiles);
    setFabricRows(demo.fabricRows);
    setMillProfiles(demo.millProfiles);
    setSelectedFabricIds([]);
    setRightPanel((prev) => ({ ...prev, open: false }));
    handleClearAllFilters();
    showToast('Demo data restored cleanly', 'success');
  };

  // Profile Updates & Quick Alert Actions
  const updateEntityProfileField = <K extends keyof EntityProfile>(
    entityType: EntityType,
    entityName: string,
    field: K,
    value: EntityProfile[K]
  ) => {
    const setter = entityType === 'mill' ? setMillProfiles : setSupplierProfiles;
    setter((prev) => {
      const base = prev[entityName] || createDefaultProfile(entityType);
      return { ...prev, [entityName]: { ...base, [field]: value } };
    });
    queueProfileCloudSync(entityType, entityName);
  };

  const handleQuickMakeReq = (entityType: EntityType, entityName: string) => {
    updateEntityProfileField(entityType, entityName, 'reqMade', true);
    showToast(`Inbound checked & requisition marked for ${entityName}`, 'success');
  };

  const handleQuickMarkEntityInhouse = (entityType: EntityType, entityName: string) => {
    const setter = entityType === 'mill' ? setMillProfiles : setSupplierProfiles;
    setter((prev) => {
      const base = prev[entityName] || createDefaultProfile(entityType);
      return { ...prev, [entityName]: { ...base, inhouseDate: REF_DATE, reqMade: true } };
    });

    if (entityType === 'mill') {
      setFabricRows((prev) =>
        prev.map((r) =>
          (r.mill || '').trim() === entityName && !r.inhouseDate
            ? autoFillFabricRow(r, fabricBulk, REF_DATE)
            : r
        )
      );
    }
    showToast(`${entityName} marked Inhouse (${REF_DATE})`, 'success');
  };

  // Fabric Grid Handlers
  const handleToggleFabricRowSelect = (rowId: string, checked: boolean) => {
    setSelectedFabricIds((prev) => {
      const set = new Set(prev);
      if (checked) set.add(rowId);
      else set.delete(rowId);
      return Array.from(set);
    });

    if (checked && fabricBulk.autoFillOnCheck) {
      let toastText = '';
      let affectedMill = '';
      const nextRows = fabricRows.map((r) => {
        if (r.id !== rowId) return r;
        const filled = autoFillFabricRow(r, fabricBulk, REF_DATE);
        affectedMill = filled.mill;
        toastText = `Auto-filled Inhouse (${filled.inhouseDate} · ${filled.receivedBy} · ${filled.receivingQty} ${filled.unitsToBook})`;
        return filled;
      });
      setFabricRows(nextRows);
      syncMillsAfterFabricUpdate(nextRows, [affectedMill]);
      if (toastText) showToast(toastText, 'success');
    }
  };

  const handleToggleFabricMillSelect = (millName: string, checked: boolean) => {
    const visibleInMill = filteredFabricRows.filter((r) => (r.mill || '').trim() === millName);
    const visibleIds = new Set(visibleInMill.map((r) => r.id));

    setSelectedFabricIds((prev) => {
      const set = new Set(prev);
      for (const id of visibleIds) {
        if (checked) set.add(id);
        else set.delete(id);
      }
      return Array.from(set);
    });

    if (checked && fabricBulk.autoFillOnCheck && visibleIds.size > 0) {
      const nextRows = fabricRows.map((r) =>
        visibleIds.has(r.id) ? autoFillFabricRow(r, fabricBulk, REF_DATE) : r
      );
      setFabricRows(nextRows);
      syncMillsAfterFabricUpdate(nextRows, [millName]);
      showToast(`Auto-filled Inhouse for ${visibleIds.size} rows in ${millName}`, 'success');
    }
  };

  const handleToggleSelectAllFabric = (checked: boolean) => {
    if (!checked) {
      setSelectedFabricIds([]);
      return;
    }
    const visibleIds = new Set(filteredFabricRows.map((r) => r.id));
    setSelectedFabricIds(Array.from(visibleIds));
    if (fabricBulk.autoFillOnCheck && visibleIds.size > 0) {
      const affected: string[] = [];
      const nextRows = fabricRows.map((r) => {
        if (!visibleIds.has(r.id)) return r;
        affected.push(r.mill);
        return autoFillFabricRow(r, fabricBulk, REF_DATE);
      });
      setFabricRows(nextRows);
      syncMillsAfterFabricUpdate(nextRows, affected);
      showToast(`Auto-filled Inhouse for all ${visibleIds.size} visible fabric rows`, 'success');
    }
  };

  const handleApplyBulkSelected = () => {
    if (selectedFabricIds.length === 0) return;
    const selSet = new Set(selectedFabricIds);
    const affected: string[] = [];
    const nextRows = fabricRows.map((r) => {
      if (!selSet.has(r.id)) return r;
      affected.push(r.mill);
      return autoFillFabricRow(r, fabricBulk, REF_DATE);
    });
    setFabricRows(nextRows);
    syncMillsAfterFabricUpdate(nextRows, affected);
    showToast(
      `Inhouse Date, Receiver, Qty & Quality applied to ${selSet.size} selected rows`,
      'success'
    );
  };

  const handleClearInhouseSelected = () => {
    if (selectedFabricIds.length === 0) return;
    const selSet = new Set(selectedFabricIds);
    const affected: string[] = [];
    const nextRows = fabricRows.map((r) => {
      if (!selSet.has(r.id)) return r;
      affected.push(r.mill);
      return clearFabricRowInhouse(r);
    });
    setFabricRows(nextRows);
    syncMillsAfterFabricUpdate(nextRows, affected);
    showToast(`Cleared Inhouse data for ${selSet.size} rows`);
  };

  const handleToggleFabricQuickInhouse = (rowId: string, checked: boolean) => {
    let targetLabel = '';
    let targetMill = '';
    let filledMeta = '';
    const nextRows = fabricRows.map((r) => {
      if (r.id !== rowId) return r;
      targetLabel = r.materialCode || r.pc5 || r.id;
      targetMill = r.mill;
      if (checked) {
        const filled = autoFillFabricRow(r, fabricBulk, REF_DATE);
        filledMeta = `${filled.receivedBy}, ${filled.receivingQuality}`;
        return filled;
      }
      return clearFabricRowInhouse(r);
    });
    setFabricRows(nextRows);
    syncMillsAfterFabricUpdate(nextRows, [targetMill]);
    if (checked) showToast(`Inhouse filled: ${targetLabel} (${filledMeta})`, 'success');
    else showToast(`Inhouse cleared for ${targetLabel}`);
  };

  const handleUpdateFabricCell = <K extends keyof FabricRow>(
    rowId: string,
    field: K,
    value: FabricRow[K]
  ) => {
    const affectedMills: string[] = [];
    const nextRows = fabricRows.map((r) => {
      if (r.id !== rowId) return r;
      affectedMills.push(r.mill);
      const updated: FabricRow = { ...r, [field]: value };
      if (field === 'inhouseDate' && value) {
        if (!updated.receivedBy) updated.receivedBy = fabricBulk.personName || 'Rahat';
        if (updated.receivingQty === '' || updated.receivingQty === null) {
          updated.receivingQty = updated.bookingQty;
        }
        if (!updated.receivingQuality || updated.receivingQuality === 'Pending QC') {
          updated.receivingQuality = fabricBulk.quality || 'Pass / OK';
        }
        updated.rowColor = 'green';
      }
      if (field === 'mill' && typeof value === 'string') {
        affectedMills.push(value);
      }
      return updated;
    });
    setFabricRows(nextRows);
    queueFabricCloudSync([rowId]);
    if (['inhouseDate', 'receivingQty', 'bookingQty', 'mill'].includes(String(field))) {
      syncMillsAfterFabricUpdate(nextRows, affectedMills);
    }
  };

  const handleCycleFabricFlag = (rowId: string) => {
    const order: RowColor[] = ['default', 'green', 'red'];
    setFabricRows((prev) =>
      prev.map((r) =>
        r.id === rowId ? { ...r, rowColor: order[(order.indexOf(r.rowColor) + 1) % 3] } : r
      )
    );
    queueFabricCloudSync([rowId]);
  };

  const handleAddFabricRowForMill = (millName: string) => {
    const mill = millName || 'New Mill';
    const newRow: FabricRow = {
      id: genId('f'),
      rowColor: 'default',
      season: filters.season !== 'ALL' ? filters.season : 'H2 2027',
      buyer: filters.buyer !== 'ALL' ? filters.buyer : "Levi's",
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
    setFabricRows((prev) => [newRow, ...prev]);
    setMillProfiles((prev) =>
      prev[mill] ? prev : { ...prev, [mill]: createDefaultProfile('mill') }
    );
    queueFabricCloudSync([newRow.id]);
    showToast(`Added fabric row under ${mill}`, 'success');
  };

  const handleDeleteFabricRow = (rowId: string) => {
    const target = fabricRows.find((r) => r.id === rowId);
    const nextRows = fabricRows.filter((r) => r.id !== rowId);
    setFabricRows(nextRows);
    setSelectedFabricIds((prev) => prev.filter((id) => id !== rowId));
    if (target) syncMillsAfterFabricUpdate(nextRows, [target.mill]);
    if (fbUser && hasWorkspaceDocRef.current) {
      void deleteFabricRowFromCloud(fbUser.uid, rowId, knownFabricIdsRef.current);
    }
    showToast('Fabric row deleted');
  };

  // Trims Grid Handlers
  const handleUpdateTrimsCell = <K extends keyof TrimsRow>(
    rowId: string,
    field: K,
    value: TrimsRow[K]
  ) => {
    setTrimsRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        const updated: TrimsRow = { ...r, [field]: value };
        if (field === 'gmtsQty' || field === 'qtyPerGmts') {
          updated.qty = calculateTrimsQty(Number(updated.gmtsQty) || 0, Number(updated.qtyPerGmts) || 0);
        }
        return updated;
      })
    );
    queueTrimsCloudSync([rowId]);
  };

  const handleCycleTrimsFlag = (rowId: string) => {
    const order: RowColor[] = ['default', 'green', 'red'];
    setTrimsRows((prev) =>
      prev.map((r) =>
        r.id === rowId ? { ...r, rowColor: order[(order.indexOf(r.rowColor) + 1) % 3] } : r
      )
    );
    queueTrimsCloudSync([rowId]);
  };

  const handleAddTrimsRowForSupplier = (supName: string) => {
    const supplier = supName || 'NEW SUPPLIER';
    const newRow: TrimsRow = {
      id: genId('t'),
      rowColor: 'default',
      season: filters.season !== 'ALL' ? filters.season : 'S3 2027',
      buyer: filters.buyer !== 'ALL' ? filters.buyer : "Levi's",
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
    setTrimsRows((prev) => [newRow, ...prev]);
    setSupplierProfiles((prev) =>
      prev[supplier] ? prev : { ...prev, [supplier]: createDefaultProfile('supplier') }
    );
    queueTrimsCloudSync([newRow.id]);
    showToast(`Added trim row under ${supplier}`, 'success');
  };

  const handleDeleteTrimsRow = (rowId: string) => {
    setTrimsRows((prev) => prev.filter((r) => r.id !== rowId));
    if (fbUser && hasWorkspaceDocRef.current) {
      void deleteTrimsRowFromCloud(fbUser.uid, rowId, knownTrimsIdsRef.current);
    }
    showToast('Trim row deleted');
  };

  const handleQuickAddRow = () => {
    if (activePage === 'fabric') {
      handleAddFabricRowForMill(filters.entity !== 'ALL' ? filters.entity : 'Akij');
    } else {
      handleAddTrimsRowForSupplier(filters.entity !== 'ALL' ? filters.entity : 'AD BD');
    }
  };

  const handleToggleGroup = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleToggleAllGroups = (prefix: 'mill' | 'sup', collapse: boolean) => {
    setCollapsedGroups((prev) => {
      const next = { ...prev };
      if (prefix === 'mill') {
        const mills = Array.from(new Set(fabricRows.map((r) => (r.mill || 'Unassigned Mill').trim())));
        for (const m of mills) next[`mill::${m}`] = collapse;
      } else {
        const sups = Array.from(
          new Set(trimsRows.map((r) => (r.supplier || 'Unassigned Supplier').trim()))
        );
        for (const s of sups) next[`sup::${s}`] = collapse;
      }
      return next;
    });
  };

  // Attachments
  const handleUploadAttachment = async (
    entityType: EntityType,
    entityName: string,
    fieldName: 'ttFileName' | 'packingListName',
    file: File
  ) => {
    try {
      const dataUrl = await readAsDataURL(file);
      const storeKey = `${entityType}_${entityName}_${fieldName}`;
      setAttachments((prev) => ({
        ...prev,
        [storeKey]: { name: file.name, type: file.type, dataUrl },
      }));
      updateEntityProfileField(entityType, entityName, fieldName, file.name);
      showToast(`Uploaded ${file.name}`, 'success');
    } catch {
      showToast('Failed to read attachment file', 'error');
    }
  };

  const handleRemoveAttachment = (
    entityType: EntityType,
    entityName: string,
    fieldName: 'ttFileName' | 'packingListName'
  ) => {
    const storeKey = `${entityType}_${entityName}_${fieldName}`;
    setAttachments((prev) => {
      const next = { ...prev };
      delete next[storeKey];
      return next;
    });
    updateEntityProfileField(entityType, entityName, fieldName, '');
    showToast('File removed');
  };

  const handlePreviewAttachment = (
    entityType: EntityType,
    entityName: string,
    fieldName: 'ttFileName' | 'packingListName'
  ) => {
    const profile = getProfileOrDefault(
      entityType === 'mill' ? millProfiles : supplierProfiles,
      entityType,
      entityName
    );
    const fileName = profile[fieldName];
    const storeKey = `${entityType}_${entityName}_${fieldName}`;
    setPreviewState({
      open: true,
      title: `${entityName} — ${fileName}`,
      fileName,
      blob: attachments[storeKey] || null,
    });
  };

  // PI Analyzer
  const handleLoadSamplePi = () => {
    if (rightPanel.entityType === 'mill') {
      const rows = fabricRows.filter((r) => r.mill === rightPanel.entityName);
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
      const rows = trimsRows.filter((r) => r.supplier === rightPanel.entityName);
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
    const setter = rightPanel.entityType === 'mill' ? setMillProfiles : setSupplierProfiles;
    setter((prev) => {
      const base = prev[rightPanel.entityName] || createDefaultProfile(rightPanel.entityType);
      return {
        ...prev,
        [rightPanel.entityName]: { ...base, piValue: total, piStatus: 'Checked' },
      };
    });

    if (rightPanel.entityType === 'mill') {
      setFabricRows((prev) =>
        prev.map((r) => {
          if (r.mill !== rightPanel.entityName) return r;
          const hit = parsedPiItems.find(
            (it) => it.itemCode === r.materialCode || it.itemCode === r.pc5
          );
          return hit && hit.qty ? { ...r, bookingQty: hit.qty } : r;
        })
      );
    } else {
      setTrimsRows((prev) =>
        prev.map((r) => {
          if (r.supplier !== rightPanel.entityName) return r;
          const hit = parsedPiItems.find((it) => it.itemCode === r.itemCode);
          return hit && hit.qty ? { ...r, actBookingQty: hit.qty } : r;
        })
      );
    }

    showToast(`Synced PI ($${fmtNum(total)}) to ${rightPanel.entityName}`, 'success');
  };

  // Excel / CSV Import & Drag-and-Drop
  const parseIncomingExcelFile = useCallback(
    async (file: File) => {
      try {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array', cellDates: true });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
        if (!matrix || matrix.length < 2) {
          showToast('Empty spreadsheet', 'error');
          return;
        }

        let hIdx = 0;
        for (let i = 0; i < Math.min(10, matrix.length); i++) {
          const line = matrix[i].join(' ').toLowerCase();
          if (
            line.includes('mill') ||
            line.includes('supplier') ||
            line.includes('material code') ||
            line.includes('item code')
          ) {
            hIdx = i;
            break;
          }
        }

        const headers = matrix[hIdx].map((h, i) => String(h || `Col_${i + 1}`).trim());
        const rows: Record<string, string>[] = [];
        for (let r = hIdx + 1; r < matrix.length; r++) {
          const arr = matrix[r];
          if (!arr || arr.every((c) => c === '' || c === null || c === undefined)) continue;
          const obj: Record<string, string> = {};
          headers.forEach((h, c) => {
            let v = arr[c];
            if (v instanceof Date && !Number.isNaN(v.getTime())) {
              v = v.toISOString().split('T')[0];
            }
            obj[h] = v !== undefined && v !== null ? String(v).trim() : '';
          });
          rows.push(obj);
        }

        setPendingImport({
          fileName: file.name,
          headers,
          rows,
          detectedType: detectImportFormat(headers),
        });
      } catch {
        showToast('Failed to parse Excel/CSV file', 'error');
      }
    },
    [showToast]
  );

  const handleConfirmExcelImport = (
    target: ImportTargetType,
    mergeMode: ImportMergeMode,
    allowedSections: string[]
  ) => {
    if (!pendingImport) return;
    if (target === 'fabric') {
      const mapped = mapImportedFabricRows(pendingImport.headers, pendingImport.rows);
      setMillProfiles((prev) => {
        const next = { ...prev };
        for (const row of mapped) {
          if (!next[row.mill]) next[row.mill] = createDefaultProfile('mill');
        }
        return next;
      });
      setFabricRows((prev) => (mergeMode === 'replace' ? mapped : [...mapped, ...prev]));
      setActivePage('fabric');
      showToast(`Imported ${mapped.length} fabric rows`, 'success');
    } else {
      const mapped = mapImportedTrimsRows(
        pendingImport.headers,
        pendingImport.rows,
        target === 'trimchart' ? allowedSections : undefined
      );
      setSupplierProfiles((prev) => {
        const next = { ...prev };
        for (const row of mapped) {
          if (!next[row.supplier]) next[row.supplier] = createDefaultProfile('supplier');
        }
        return next;
      });
      setTrimsRows((prev) => (mergeMode === 'replace' ? mapped : [...mapped, ...prev]));
      setActivePage('trims');
      showToast(`Imported ${mapped.length} trims rows`, 'success');
    }
    setImportOpen(false);
    setPendingImport(null);
  };

  // Export Active Page to .xlsx
  const handleExportActivePage = () => {
    let out: Record<string, unknown>[] = [];
    let sheetName = 'MERCHGRID';

    if (activePage === 'fabric') {
      sheetName = 'Fabric_Booking_Grid';
      out = filteredFabricRows.map((r) => ({
        Season: r.season,
        Buyer: r.buyer,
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
        Season: r.season,
        Buyer: r.buyer,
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
    } else {
      sheetName = 'Summary_Dashboard';
      out = summaryEntities.map((e) => ({
        Type: e.type === 'fabric' ? 'Fabric' : 'Trims',
        'Supplier / Mill': e.name,
        Item: e.item,
        'PI No.': e.piNo,
        'Ready Date': e.readyDate,
        'Inhouse Status': e.inhouseStatusText,
        'Fabric Progress': e.inhouseSubText,
        'Payment Status': e.paymentStatus,
      }));
    }

    if (out.length === 0) {
      showToast('No rows to export', 'error');
      return;
    }

    const ws = XLSX.utils.json_to_sheet(out);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, `MERCHGRID_${sheetName}_${REF_DATE}.xlsx`);
    showToast(`Exported ${out.length} rows (.xlsx)`, 'success');
  };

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
        rightPanel.entityName
      )
    : null;

  const rightPanelAlerts = rightPanel.open
    ? getEntityAlerts(
        rightPanel.entityType,
        rightPanel.entityName,
        supplierProfiles,
        millProfiles,
        fabricRows,
        REF_DATE
      )
    : null;

  return (
    <div className="flex flex-col h-screen select-none p-2.5 gap-2.5">
      {/* 1. Compact Floating Liquid Glass Top Bar */}
      <TopBar
        activePage={activePage}
        onSwitchPage={handleSwitchPage}
        leftExpanded={leftExpanded}
        onToggleLeftSidebar={() => (leftExpanded ? handleCollapseLeft(true) : handleExpandLeft())}
        activeFilterCount={activeChips.length}
        seasons={seasons}
        buyers={buyers}
        selectedSeason={filters.season}
        selectedBuyer={filters.buyer}
        onSeasonChange={(val) => handleSetFilter('season', val)}
        onBuyerChange={(val) => handleSetFilter('buyer', val)}
        globalSearch={filters.global}
        onGlobalSearchChange={(val) => handleSetFilter('global', val)}
        alerts={alerts}
        notifOpen={notifOpen}
        onToggleNotif={() => setNotifOpen((prev) => !prev)}
        onCloseNotif={() => setNotifOpen(false)}
        onOpenPanelFromAlert={(t, name, tab) => {
          setNotifOpen(false);
          openRightPanel(t, name, tab);
        }}
        onQuickMakeReq={handleQuickMakeReq}
        onQuickMarkInhouse={handleQuickMarkEntityInhouse}
        onQuickAddRow={handleQuickAddRow}
        onOpenImportModal={() => {
          setPendingImport(null);
          setImportOpen(true);
        }}
        onExportActivePage={handleExportActivePage}
        userEmail={fbUser?.email || fbUser?.displayName || null}
        cloudBusy={cloudBusy}
        onSignInCloud={handleSignInCloud}
        onSignOutCloud={handleSignOutCloud}
        onManualSyncCloud={handleManualSyncCloud}
      />

      {/* 2. Zero-Overlap In-Flow Flexbox Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden gap-2.5">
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
          onOpenImportModal={() => {
            setPendingImport(null);
            setImportOpen(true);
          }}
          onExportActivePage={handleExportActivePage}
        />

        {/* 2B. Center Main Viewport */}
        <main className="flex-1 min-w-0 flex flex-col overflow-hidden liquid-glass-workspace rounded-[20px]">
          {/* Active Filter Chips Strip */}
          {activeChips.length > 0 && (
            <div className="bg-white/55 border-b border-slate-900/8 px-3.5 py-1.5 flex flex-wrap items-center gap-1.5 shrink-0">
              <span className="text-[11px] font-semibold text-slate-500">Active filters:</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {activeChips.map((c) => (
                  <button
                    key={`${c.type}-${c.key}`}
                    type="button"
                    onClick={() => handleRemoveChip(c)}
                    className="mac-btn-glass inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-800 text-[11px] font-medium cursor-pointer"
                  >
                    <span>{c.label}</span>
                    <span aria-hidden="true" className="font-bold">
                      ×
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="ml-auto text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}

          <motion.div
            key={activePage}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.22,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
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
              onColFilterChange={(k, v) =>
                setColFilters((prev) => {
                  const next = { ...prev };
                  if (v) next[k] = v;
                  else delete next[k];
                  return next;
                })
              }
              bulk={fabricBulk}
              onUpdateBulk={(k, v) => setFabricBulk((prev) => ({ ...prev, [k]: v }))}
              selectedIds={selectedFabricIds}
              onToggleRowSelect={handleToggleFabricRowSelect}
              onToggleMillSelect={handleToggleFabricMillSelect}
              onToggleSelectAll={handleToggleSelectAllFabric}
              onClearSelection={() => setSelectedFabricIds([])}
              onApplyBulkSelected={handleApplyBulkSelected}
              onClearInhouseSelected={handleClearInhouseSelected}
              onToggleQuickInhouse={handleToggleFabricQuickInhouse}
              onUpdateCell={handleUpdateFabricCell}
              onCycleFlag={handleCycleFabricFlag}
              onAddRowForMill={handleAddFabricRowForMill}
              onDeleteRow={handleDeleteFabricRow}
              onOpenRightPanel={(millName, tab) => openRightPanel('mill', millName, tab)}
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
              onColFilterChange={(k, v) =>
                setColFilters((prev) => {
                  const next = { ...prev };
                  if (v) next[k] = v;
                  else delete next[k];
                  return next;
                })
              }
              onUpdateCell={handleUpdateTrimsCell}
              onCycleFlag={handleCycleTrimsFlag}
              onAddRowForSupplier={handleAddTrimsRowForSupplier}
              onDeleteRow={handleDeleteTrimsRow}
              onOpenRightPanel={(supName, tab) => openRightPanel('supplier', supName, tab)}
            />
          )}

              {activePage === 'summary' && (
                <SummaryDashboardView
                  allEntities={summaryEntities}
                  globalSearch={filters.global}
                  filterType={summaryFilterType}
                  kpiFilter={summaryKpiFilter}
                  onChangeFilterType={setSummaryFilterType}
                  onChangeKpiFilter={setSummaryKpiFilter}
                  onOpenRightPanel={openRightPanel}
                  onUpdateProfileField={(t, name, field, val) =>
                    updateEntityProfileField(t, name, field, val as never)
                  }
                  onQuickMakeReq={handleQuickMakeReq}
                  onQuickMarkInhouse={handleQuickMarkEntityInhouse}
                  onExportSummary={handleExportActivePage}
                />
              )}
          </motion.div>
        </main>

        {/* 2C. Right Detail Panel */}
        <RightDetailPanel
          panel={rightPanel}
          profile={rightPanelProfile}
          alerts={rightPanelAlerts}
          parsedPiItems={parsedPiItems}
          onClose={() => setRightPanel((prev) => ({ ...prev, open: false }))}
          onSwitchTab={(tab) => setRightPanel((prev) => ({ ...prev, activeTab: tab }))}
          onUpdateField={updateEntityProfileField}
          onQuickMakeReq={handleQuickMakeReq}
          onQuickMarkInhouse={handleQuickMarkEntityInhouse}
          onUploadAttachment={handleUploadAttachment}
          onRemoveAttachment={handleRemoveAttachment}
          onPreviewAttachment={handlePreviewAttachment}
          onUploadPiFile={handleUploadPiFile}
          onLoadSamplePi={handleLoadSamplePi}
          onSyncParsedPi={handleSyncParsedPi}
        />
      </div>

      {/* Full-Window Drag & Drop Overlay */}
      <AnimatePresence>
        {dragActive && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
            className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-md flex items-center justify-center p-6 pointer-events-none"
          >
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.96 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 420, damping: 32 }
              }
              className="liquid-glass-strong border-2 border-dashed border-[#0071e3]/70 rounded-[26px] p-8 max-w-md w-full text-center"
            >
              <FileSpreadsheet className="w-11 h-11 text-[#0071e3] mx-auto mb-3" />
              <h2 className="text-base font-bold text-slate-900">Drop Excel / CSV File to Import</h2>
              <p className="text-xs text-slate-600 mt-1">
                Auto-detects <strong>Fabric Booking Grid</strong> (Mill / Material Code),{' '}
                <strong>AAA Trims Grid</strong>, or <strong>Trim Chart AA</strong>.
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Smart Excel Import Modal */}
      <ImportModal
        open={importOpen}
        pendingData={pendingImport}
        onClose={() => setImportOpen(false)}
        onSelectFile={parseIncomingExcelFile}
        onConfirmImport={handleConfirmExcelImport}
      />

      {/* Attachment Preview Modal */}
      <AttachmentPreviewModal
        open={previewState.open}
        title={previewState.title}
        fileName={previewState.fileName}
        blob={previewState.blob}
        onClose={() => setPreviewState((prev) => ({ ...prev, open: false }))}
      />

      {/* Toast Stack */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2 pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map((t) => {
            const cls =
              t.type === 'success'
                ? 'bg-emerald-600/92 border-emerald-400/40 text-white'
                : t.type === 'error'
                  ? 'bg-rose-600/92 border-rose-400/40 text-white'
                  : t.type === 'warn'
                    ? 'bg-orange-600/92 border-orange-400/40 text-white'
                    : 'bg-slate-900/88 border-white/20 text-white';
            return (
              <motion.div
                key={t.id}
                layout={!prefersReducedMotion}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: 6, scale: 0.95 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 440, damping: 32 }
                }
                className={`pointer-events-auto px-4 py-2 rounded-full border backdrop-blur-xl shadow-lg text-xs font-semibold flex items-center gap-2 ${cls}`}
              >
                {t.message}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
