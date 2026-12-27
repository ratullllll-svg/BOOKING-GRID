import { createDefaultProfile, REF_DATE } from '../data/demoData';
import type {
  EntityProfile,
  EntityType,
  FabricBulkSettings,
  FabricRow,
  HistoryAction,
  HistoryEvent,
  HistorySection,
  PageId,
  ReceivingQuality,
  RowColor,
  TestPackageOption,
  TestReportAccount,
  TestReportRow,
  TestResultOption,
  TrimsRow,
} from '../types';
import { normalizeIsoDateInput } from './merchLogic';

export interface DeletedRecordTombstones {
  fabric: string[];
  trims: string[];
  testReports: string[];
}

export interface PersistedWorkspace {
  activePage: PageId;
  activeTestAccount: TestReportAccount;
  trimsRows: TrimsRow[];
  supplierProfiles: Record<string, EntityProfile>;
  fabricRows: FabricRow[];
  millProfiles: Record<string, EntityProfile>;
  testReportRows: TestReportRow[];
  testReportExtraCols: Record<TestReportAccount, string[]>;
  fabricBulk: FabricBulkSettings;
  deletedIds: DeletedRecordTombstones;
  historyEvents: HistoryEvent[];
  hasUserChanges: boolean;
  savedAt?: number;
}

export interface DemoDataBundle {
  trimsRows: TrimsRow[];
  supplierProfiles: Record<string, EntityProfile>;
  fabricRows: FabricRow[];
  millProfiles: Record<string, EntityProfile>;
  testReportRows: TestReportRow[];
}

export const EMPTY_EXTRA_COLS: Record<TestReportAccount, string[]> = {
  "Levi's": [],
  Orbico: [],
  Liverpool: [],
};

export const EMPTY_TOMBSTONES: DeletedRecordTombstones = {
  fabric: [],
  trims: [],
  testReports: [],
};

const VALID_PAGES: PageId[] = ['trims', 'fabric', 'summary', 'testReports', 'history'];
const VALID_HISTORY_SECTIONS: HistorySection[] = [
  'Fabric',
  'Trims',
  'Summary',
  'Test Reports',
  'Import',
  'Cloud Sync',
  'Workspace',
];
const VALID_HISTORY_ACTIONS: HistoryAction[] = [
  'Added',
  'Edited',
  'Deleted',
  'Inhouse',
  'Imported',
  'Synced',
  'Bulk Edit',
  'Restored',
];
const VALID_ACCOUNTS: TestReportAccount[] = ["Levi's", 'Orbico', 'Liverpool'];
const VALID_COLORS: RowColor[] = ['default', 'green', 'red'];
const VALID_QUALITIES: ReceivingQuality[] = [
  'Pass / OK',
  'Pending QC',
  'Minor Issue',
  'Hold',
  'Reject',
];
const VALID_PI_STATUSES = ['Pending', 'Received', 'Checked', 'Revised', 'Approved'] as const;
const VALID_EBS_STATUSES = ['Pending', 'Done', 'N/A'] as const;
const VALID_PAY_STATUSES = ['LC Shared', 'RTGS Shared', 'TT Shared', 'Pending'] as const;
const VALID_DOCS_STATUSES = ['Yes', 'No', 'Partial'] as const;
const VALID_TEST_PACKAGES: TestPackageOption[] = ['', 'FULL TEST', 'PARTIAL TEST'];
const VALID_TEST_RESULTS: TestResultOption[] = [
  '',
  'ACCEPTED',
  'REJECTED',
  'PENDING',
  'FAIL BUT REPORT NOT PUBLISHED',
];

export const MAX_HISTORY_EVENTS = 500;

export function makeNamedDriveId(rawName: string): string {
  const slug = String(rawName ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 100);
  return slug ? `drive_${slug}` : 'drive_default';
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function cleanStr(val: unknown, fallback = ''): string {
  if (val === null || val === undefined) return fallback;
  return String(val);
}

function cleanTrimmedStr(val: unknown, fallback = ''): string {
  if (val === null || val === undefined) return fallback;
  const s = String(val).trim();
  return s || fallback;
}

function cleanFiniteNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : parseFloat(String(val ?? ''));
  return Number.isFinite(n) ? n : fallback;
}

export function sanitizeRowDocId(rawId: unknown, prefix: string, index: number): string {
  const cleaned = String(rawId ?? '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned || `${prefix}-${Date.now()}-${index}`;
}

export function normalizeFabricRow(
  raw: unknown,
  index = 0,
  usedIds?: Set<string>
): FabricRow | null {
  if (!isRecord(raw)) return null;
  let id = sanitizeRowDocId(raw.id, 'f', index);
  if (usedIds) {
    while (usedIds.has(id)) {
      id = `${id.slice(0, 118)}_${index}`;
      index++;
    }
    usedIds.add(id);
  }

  const rawUnit = cleanTrimmedStr(raw.unitsToBook);
  const unitIsNum =
    rawUnit !== '' &&
    !/[a-zA-Z]/.test(rawUnit) &&
    !Number.isNaN(parseFloat(rawUnit.replace(/[^0-9.-]/g, '')));
  const rawBookingQty = cleanFiniteNum(raw.bookingQty, 0);
  const recoveredQty =
    rawBookingQty === 0 && unitIsNum
      ? cleanFiniteNum(rawUnit.replace(/[^0-9.-]/g, ''), 0)
      : rawBookingQty;

  const rawColor = cleanStr(raw.rowColor, 'default') as RowColor;
  const rowColor: RowColor = VALID_COLORS.includes(rawColor) ? rawColor : 'default';
  const rawQual = cleanStr(raw.receivingQuality, 'Pending QC') as ReceivingQuality;
  const receivingQuality: ReceivingQuality = VALID_QUALITIES.includes(rawQual)
    ? rawQual
    : 'Pending QC';

  const recRaw = raw.receivingQty;
  const receivingQty: number | '' =
    recRaw === '' || recRaw === null || recRaw === undefined
      ? ''
      : cleanFiniteNum(recRaw, 0);

  return {
    id,
    rowColor,
    season: cleanTrimmedStr(raw.season, 'H2 2027'),
    buyer: cleanTrimmedStr(raw.buyer, "Levi's"),
    sampling: cleanTrimmedStr(raw.sampling, 'Proto'),
    pc5: cleanTrimmedStr(raw.pc5),
    colorwayCode: cleanTrimmedStr(raw.colorwayCode),
    gender: cleanTrimmedStr(raw.gender),
    contentDesc: cleanTrimmedStr(raw.contentDesc),
    materialCode: cleanTrimmedStr(raw.materialCode),
    lookColor: cleanTrimmedStr(raw.lookColor),
    mill: cleanTrimmedStr(raw.mill),
    unitsToBook: unitIsNum ? 'YDS' : rawUnit || 'YDS',
    bookingQty: recoveredQty,
    update: cleanStr(raw.update),
    readyDate: normalizeIsoDateInput(raw.readyDate),
    inhouseDate: normalizeIsoDateInput(raw.inhouseDate),
    receivedBy: cleanStr(raw.receivedBy),
    receivingQty,
    receivingQuality,
  };
}

export function normalizeTrimsRow(
  raw: unknown,
  index = 0,
  usedIds?: Set<string>
): TrimsRow | null {
  if (!isRecord(raw)) return null;
  let id = sanitizeRowDocId(raw.id, 't', index);
  if (usedIds) {
    while (usedIds.has(id)) {
      id = `${id.slice(0, 118)}_${index}`;
      index++;
    }
    usedIds.add(id);
  }

  const rawColor = cleanStr(raw.rowColor, 'default') as RowColor;
  const rowColor: RowColor = VALID_COLORS.includes(rawColor) ? rawColor : 'default';
  const gmtsQty = cleanFiniteNum(raw.gmtsQty, 0);
  const qtyPerGmts = cleanFiniteNum(raw.qtyPerGmts, 0);
  const fallbackQty = Math.round(gmtsQty * qtyPerGmts * 100) / 100;

  return {
    id,
    rowColor,
    season: cleanTrimmedStr(raw.season, 'S3 2027'),
    buyer: cleanTrimmedStr(raw.buyer, "Levi's"),
    sampling: cleanTrimmedStr(raw.sampling, 'Proto'),
    supplier: cleanStr(raw.supplier),
    itemName: cleanStr(raw.itemName),
    itemCode: cleanStr(raw.itemCode),
    materialDesc: cleanStr(raw.materialDesc),
    color: cleanStr(raw.color),
    gender: cleanStr(raw.gender),
    measurement: cleanStr(raw.measurement),
    gmtsQty,
    qtyPerGmts,
    qty: cleanFiniteNum(raw.qty, fallbackQty),
    estBookingQty: cleanFiniteNum(raw.estBookingQty, 0),
    actBookingQty: cleanFiniteNum(raw.actBookingQty, 0),
    storeComments: cleanStr(raw.storeComments),
    bookingDate: normalizeIsoDateInput(raw.bookingDate),
  };
}

export function normalizeTestReportRow(
  raw: unknown,
  index = 0,
  usedIds?: Set<string>
): TestReportRow | null {
  if (!isRecord(raw)) return null;
  let id = sanitizeRowDocId(raw.id, 'tr', index);
  if (usedIds) {
    while (usedIds.has(id)) {
      id = `${id.slice(0, 118)}_${index}`;
      index++;
    }
    usedIds.add(id);
  }

  const rawAccount = cleanStr(raw.account, "Levi's") as TestReportAccount;
  const account: TestReportAccount = VALID_ACCOUNTS.includes(rawAccount) ? rawAccount : "Levi's";
  const rawColor = cleanStr(raw.rowColor, 'default') as RowColor;
  const rowColor: RowColor = VALID_COLORS.includes(rawColor) ? rawColor : 'default';

  const gPkg = cleanStr(raw.garmentPackage) as TestPackageOption;
  const fPkg = cleanStr(raw.fabricPackage) as TestPackageOption;
  const gRes = cleanStr(raw.garmentTestResult) as TestResultOption;
  const fRes = cleanStr(raw.fabricTestResult) as TestResultOption;

  let extraFields: Record<string, string> | undefined;
  if (isRecord(raw.extraFields)) {
    extraFields = {};
    for (const [k, v] of Object.entries(raw.extraFields)) {
      extraFields[k] = cleanStr(v);
    }
  }

  return {
    id,
    account,
    rowColor,
    buyer: cleanTrimmedStr(raw.buyer, account),
    season: cleanTrimmedStr(raw.season, 'H2 2027'),
    sampling: cleanTrimmedStr(raw.sampling, 'Lab Test'),
    poNo: cleanStr(raw.poNo),
    styleName: cleanStr(raw.styleName),
    pc5: cleanStr(raw.pc5),
    colorwayCode: cleanStr(raw.colorwayCode),
    materialCode: cleanStr(raw.materialCode),
    mill: cleanStr(raw.mill),
    washColor: cleanStr(raw.washColor),
    labName: cleanStr(raw.labName),
    garmentPackage: VALID_TEST_PACKAGES.includes(gPkg) ? gPkg : '',
    garmentReportNo: cleanStr(raw.garmentReportNo),
    garmentTestResult: VALID_TEST_RESULTS.includes(gRes) ? gRes : '',
    garmentReportDate: normalizeIsoDateInput(raw.garmentReportDate),
    garmentReportRemarks: cleanStr(raw.garmentReportRemarks),
    fabricPackage: VALID_TEST_PACKAGES.includes(fPkg) ? fPkg : '',
    fabricTestNo: cleanStr(raw.fabricTestNo),
    fabricTestResult: VALID_TEST_RESULTS.includes(fRes) ? fRes : '',
    fabricReportRemarks: cleanStr(raw.fabricReportRemarks),
    ...(extraFields ? { extraFields } : {}),
  };
}

export function normalizeEntityProfile(raw: unknown, entityType: EntityType): EntityProfile {
  const def = createDefaultProfile(entityType);
  if (!isRecord(raw)) return def;

  const piStatus = cleanStr(raw.piStatus, def.piStatus) as EntityProfile['piStatus'];
  const piEbsStatus = cleanStr(raw.piEbsStatus, def.piEbsStatus) as EntityProfile['piEbsStatus'];
  const paymentStatus = cleanStr(
    raw.paymentStatus,
    def.paymentStatus
  ) as EntityProfile['paymentStatus'];
  const docsShared = cleanStr(raw.docsShared, def.docsShared) as EntityProfile['docsShared'];

  return {
    itemLabel: cleanStr(raw.itemLabel, def.itemLabel),
    bookingDate:
      typeof raw.bookingDate === 'string'
        ? normalizeIsoDateInput(raw.bookingDate)
        : normalizeIsoDateInput(def.bookingDate),
    estReadyDate: normalizeIsoDateInput(raw.estReadyDate),
    actReadyDate: normalizeIsoDateInput(raw.actReadyDate),
    pickupDate: normalizeIsoDateInput(raw.pickupDate),
    eta: normalizeIsoDateInput(raw.eta),
    inhouseDate: normalizeIsoDateInput(raw.inhouseDate),
    piNo: cleanStr(raw.piNo, def.piNo),
    piValue: cleanFiniteNum(raw.piValue, 0),
    piStatus: VALID_PI_STATUSES.includes(piStatus) ? piStatus : def.piStatus,
    piEbsStatus: VALID_EBS_STATUSES.includes(piEbsStatus) ? piEbsStatus : def.piEbsStatus,
    piEbsRef: cleanStr(raw.piEbsRef),
    paymentStatus: VALID_PAY_STATUSES.includes(paymentStatus) ? paymentStatus : def.paymentStatus,
    ttFileName: cleanStr(raw.ttFileName),
    docsShared: VALID_DOCS_STATUSES.includes(docsShared) ? docsShared : def.docsShared,
    packingListName: cleanStr(raw.packingListName),
    reqMade: Boolean(raw.reqMade),
  };
}

export function normalizeProfileDictionary(
  raw: unknown,
  entityType: EntityType
): Record<string, EntityProfile> {
  if (!isRecord(raw)) return {};
  const out: Record<string, EntityProfile> = {};
  for (const [k, v] of Object.entries(raw)) {
    const cleanKey = k.trim();
    if (!cleanKey || !isRecord(v)) continue;
    out[cleanKey] = normalizeEntityProfile(v, entityType);
  }
  return out;
}

function normalizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' || typeof item === 'number') {
      const s = String(item).trim();
      if (s && !seen.has(s)) {
        seen.add(s);
        out.push(s);
      }
    }
  }
  return out;
}

export function normalizeFabricBulk(
  raw: unknown,
  savedReceiverName?: string | null
): FabricBulkSettings {
  const defaultPerson = cleanTrimmedStr(savedReceiverName, 'Rahat');
  const def: FabricBulkSettings = {
    date: REF_DATE,
    personName: defaultPerson,
    autoQty: true,
    customQty: '',
    quality: 'Pass / OK',
    autoFillOnCheck: true,
  };
  if (!isRecord(raw)) return def;
  const q = cleanStr(raw.quality, def.quality) as ReceivingQuality;
  return {
    date: normalizeIsoDateInput(raw.date) || def.date || REF_DATE,
    personName: cleanStr(raw.personName, def.personName),
    autoQty: typeof raw.autoQty === 'boolean' ? raw.autoQty : def.autoQty,
    customQty: cleanStr(raw.customQty),
    quality: VALID_QUALITIES.includes(q) ? q : def.quality,
    autoFillOnCheck:
      typeof raw.autoFillOnCheck === 'boolean' ? raw.autoFillOnCheck : def.autoFillOnCheck,
  };
}

export function normalizeHistoryEvent(
  raw: unknown,
  index = 0,
  usedIds?: Set<string>
): HistoryEvent | null {
  if (!isRecord(raw)) return null;
  let id = sanitizeRowDocId(raw.id, 'hist', index);
  if (usedIds) {
    while (usedIds.has(id)) {
      id = `${id.slice(0, 118)}_${index}`;
      index++;
    }
    usedIds.add(id);
  }
  const rawSection = cleanStr(raw.section, 'Workspace') as HistorySection;
  const section: HistorySection = VALID_HISTORY_SECTIONS.includes(rawSection)
    ? rawSection
    : 'Workspace';
  const rawAction = cleanStr(raw.action, 'Edited') as HistoryAction;
  const action: HistoryAction = VALID_HISTORY_ACTIONS.includes(rawAction) ? rawAction : 'Edited';

  return {
    id,
    timestampIso: cleanTrimmedStr(raw.timestampIso, new Date().toISOString()),
    actorName: cleanTrimmedStr(raw.actorName, 'User').slice(0, 80),
    section,
    action,
    target: cleanStr(raw.target).slice(0, 160),
    details: cleanStr(raw.details).slice(0, 400),
  };
}

export function mergeHistoryEvents(
  localEvents: HistoryEvent[],
  cloudEvents: HistoryEvent[],
  maxCount = MAX_HISTORY_EVENTS
): {
  merged: HistoryEvent[];
  idsToUpload: string[];
} {
  const byId = new Map<string, HistoryEvent>();
  const cloudIdSet = new Set<string>();
  for (const ev of cloudEvents) {
    byId.set(ev.id, ev);
    cloudIdSet.add(ev.id);
  }
  const idsToUpload: string[] = [];
  for (const ev of localEvents) {
    if (!byId.has(ev.id)) {
      byId.set(ev.id, ev);
      idsToUpload.push(ev.id);
    } else {
      byId.set(ev.id, ev);
    }
  }
  const merged = Array.from(byId.values())
    .sort((a, b) => b.timestampIso.localeCompare(a.timestampIso))
    .slice(0, maxCount);
  const keptIds = new Set(merged.map((e) => e.id));
  return {
    merged,
    idsToUpload: idsToUpload.filter((id) => keptIds.has(id)),
  };
}

export interface HistoryCoalesceState {
  key: string;
  eventId: string;
  beforeValue: string;
  updatedAtMs: number;
}

export function upsertCoalescedHistoryEvent(
  events: HistoryEvent[],
  params: {
    id: string;
    timestampIso: string;
    nowMs: number;
    actorName: string;
    section: HistorySection;
    action: HistoryAction;
    target: string;
    fieldLabel?: string;
    beforeValue?: string;
    afterValue?: string;
    details?: string;
    coalesceKey?: string;
    coalesceWindowMs?: number;
  },
  prevCoalesce: HistoryCoalesceState | null
): {
  events: HistoryEvent[];
  writtenEvent: HistoryEvent;
  nextCoalesce: HistoryCoalesceState | null;
} {
  const windowMs = params.coalesceWindowMs ?? 4000;
  const actor = cleanTrimmedStr(params.actorName, 'User').slice(0, 80);
  const target = cleanStr(params.target).slice(0, 160);

  if (
    params.coalesceKey &&
    prevCoalesce &&
    prevCoalesce.key === params.coalesceKey &&
    params.nowMs - prevCoalesce.updatedAtMs <= windowMs
  ) {
    const existingIdx = events.findIndex((e) => e.id === prevCoalesce.eventId);
    if (existingIdx !== -1) {
      const updatedDetails = params.fieldLabel
        ? `${params.fieldLabel}: "${prevCoalesce.beforeValue || '—'}" → "${params.afterValue || '—'}"`
        : cleanStr(params.details).slice(0, 400);
      const updatedEvent: HistoryEvent = {
        ...events[existingIdx],
        timestampIso: params.timestampIso,
        actorName: actor,
        target,
        details: updatedDetails.slice(0, 400),
      };
      const nextList = [updatedEvent, ...events.filter((_, i) => i !== existingIdx)].slice(
        0,
        MAX_HISTORY_EVENTS
      );
      return {
        events: nextList,
        writtenEvent: updatedEvent,
        nextCoalesce: {
          key: params.coalesceKey,
          eventId: updatedEvent.id,
          beforeValue: prevCoalesce.beforeValue,
          updatedAtMs: params.nowMs,
        },
      };
    }
  }

  const computedDetails = params.details
    ? params.details
    : params.fieldLabel
      ? `${params.fieldLabel}: "${params.beforeValue || '—'}" → "${params.afterValue || '—'}"`
      : `${params.action} ${target}`;

  const writtenEvent: HistoryEvent = {
    id: sanitizeRowDocId(params.id, 'hist', 0),
    timestampIso: params.timestampIso,
    actorName: actor,
    section: params.section,
    action: params.action,
    target,
    details: cleanStr(computedDetails).slice(0, 400),
  };

  const nextCoalesce: HistoryCoalesceState | null = params.coalesceKey
    ? {
        key: params.coalesceKey,
        eventId: writtenEvent.id,
        beforeValue: params.beforeValue ?? '',
        updatedAtMs: params.nowMs,
      }
    : null;

  return {
    events: [writtenEvent, ...events].slice(0, MAX_HISTORY_EVENTS),
    writtenEvent,
    nextCoalesce,
  };
}

export function sanitizePersistedWorkspace(
  raw: unknown,
  demoFactory: () => DemoDataBundle,
  savedReceiverName?: string | null
): PersistedWorkspace {
  const defaultBulk = normalizeFabricBulk(null, savedReceiverName);

  if (!isRecord(raw)) {
    const demo = demoFactory();
    return {
      activePage: 'fabric',
      activeTestAccount: "Levi's",
      trimsRows: demo.trimsRows,
      supplierProfiles: demo.supplierProfiles,
      fabricRows: demo.fabricRows,
      millProfiles: demo.millProfiles,
      testReportRows: demo.testReportRows,
      testReportExtraCols: { "Levi's": [], Orbico: [], Liverpool: [] },
      fabricBulk: defaultBulk,
      deletedIds: { fabric: [], trims: [], testReports: [] },
      historyEvents: [],
      hasUserChanges: false,
    };
  }

  const demo =
    !Array.isArray(raw.trimsRows) ||
    !Array.isArray(raw.fabricRows) ||
    !Array.isArray(raw.testReportRows)
      ? demoFactory()
      : null;

  const usedTrimsIds = new Set<string>();
  const trimsRows = Array.isArray(raw.trimsRows)
    ? raw.trimsRows
        .map((r, i) => normalizeTrimsRow(r, i, usedTrimsIds))
        .filter((r): r is TrimsRow => r !== null)
    : demo!.trimsRows;

  const usedFabricIds = new Set<string>();
  const fabricRows = Array.isArray(raw.fabricRows)
    ? raw.fabricRows
        .map((r, i) => normalizeFabricRow(r, i, usedFabricIds))
        .filter((r): r is FabricRow => r !== null)
    : demo!.fabricRows;

  const usedTestIds = new Set<string>();
  const testReportRows = Array.isArray(raw.testReportRows)
    ? raw.testReportRows
        .map((r, i) => normalizeTestReportRow(r, i, usedTestIds))
        .filter((r): r is TestReportRow => r !== null)
    : demo!.testReportRows;

  const rawDeleted = isRecord(raw.deletedIds) ? raw.deletedIds : {};
  const deletedIds: DeletedRecordTombstones = {
    fabric: normalizeStringArray(rawDeleted.fabric),
    trims: normalizeStringArray(rawDeleted.trims),
    testReports: normalizeStringArray(rawDeleted.testReports),
  };

  const deletedFabricSet = new Set(deletedIds.fabric);
  const deletedTrimsSet = new Set(deletedIds.trims);
  const deletedTestSet = new Set(deletedIds.testReports);

  const rawExtra = isRecord(raw.testReportExtraCols) ? raw.testReportExtraCols : {};
  const testReportExtraCols: Record<TestReportAccount, string[]> = {
    "Levi's": normalizeStringArray(rawExtra["Levi's"]),
    Orbico: normalizeStringArray(rawExtra.Orbico),
    Liverpool: normalizeStringArray(rawExtra.Liverpool),
  };

  const rawPage = cleanStr(raw.activePage, 'fabric') as PageId;
  const activePage: PageId = VALID_PAGES.includes(rawPage) ? rawPage : 'fabric';
  const rawAcct = cleanStr(raw.activeTestAccount, "Levi's") as TestReportAccount;
  const activeTestAccount: TestReportAccount = VALID_ACCOUNTS.includes(rawAcct)
    ? rawAcct
    : "Levi's";

  const usedHistoryIds = new Set<string>();
  const historyEvents = Array.isArray(raw.historyEvents)
    ? raw.historyEvents
        .map((h, i) => normalizeHistoryEvent(h, i, usedHistoryIds))
        .filter((h): h is HistoryEvent => h !== null)
        .sort((a, b) => b.timestampIso.localeCompare(a.timestampIso))
        .slice(0, MAX_HISTORY_EVENTS)
    : [];

  return {
    activePage,
    activeTestAccount,
    trimsRows: trimsRows.filter((r) => !deletedTrimsSet.has(r.id)),
    supplierProfiles: isRecord(raw.supplierProfiles)
      ? normalizeProfileDictionary(raw.supplierProfiles, 'supplier')
      : demo?.supplierProfiles || {},
    fabricRows: fabricRows.filter((r) => !deletedFabricSet.has(r.id)),
    millProfiles: isRecord(raw.millProfiles)
      ? normalizeProfileDictionary(raw.millProfiles, 'mill')
      : demo?.millProfiles || {},
    testReportRows: testReportRows.filter((r) => !deletedTestSet.has(r.id)),
    testReportExtraCols,
    fabricBulk: normalizeFabricBulk(raw.fabricBulk, savedReceiverName),
    deletedIds,
    historyEvents,
    hasUserChanges: typeof raw.hasUserChanges === 'boolean' ? raw.hasUserChanges : true,
    savedAt: typeof raw.savedAt === 'number' ? raw.savedAt : undefined,
  };
}

export interface CloudWorkspaceInput {
  hasWorkspaceDoc: boolean;
  activePage?: PageId;
  fabricBulk?: FabricBulkSettings;
  fabricRows: FabricRow[];
  trimsRows: TrimsRow[];
  testReportRows: TestReportRow[];
  supplierProfiles: Record<string, EntityProfile>;
  millProfiles: Record<string, EntityProfile>;
  historyEvents?: HistoryEvent[];
}

export interface LocalWorkspaceForMerge {
  activePage: PageId;
  fabricBulk: FabricBulkSettings;
  fabricRows: FabricRow[];
  trimsRows: TrimsRow[];
  testReportRows: TestReportRow[];
  supplierProfiles: Record<string, EntityProfile>;
  millProfiles: Record<string, EntityProfile>;
  deletedIds: DeletedRecordTombstones;
  historyEvents?: HistoryEvent[];
  hasUserChanges: boolean;
}

export interface MergedWorkspaceResult {
  activePage: PageId;
  fabricBulk: FabricBulkSettings;
  fabricRows: FabricRow[];
  trimsRows: TrimsRow[];
  testReportRows: TestReportRow[];
  supplierProfiles: Record<string, EntityProfile>;
  millProfiles: Record<string, EntityProfile>;
  historyEvents: HistoryEvent[];
  fabricIdsToUpload: string[];
  trimsIdsToUpload: string[];
  testReportIdsToUpload: string[];
  supplierProfileKeysToUpload: string[];
  millProfileKeysToUpload: string[];
  historyIdsToUpload: string[];
  fabricIdsToDelete: string[];
  trimsIdsToDelete: string[];
  testReportIdsToDelete: string[];
  shouldSyncHeader: boolean;
}

function mergeRowsNonDestructive<T extends { id: string }>(
  localRows: T[],
  cloudRows: T[],
  deletedIds: Set<string>,
  preferCloudOnFreshDevice: boolean,
  mergeMatchingPair?: (localRow: T, cloudRow: T) => T
): {
  mergedRows: T[];
  idsToUpload: string[];
  idsToDelete: string[];
} {
  const cloudById = new Map<string, T>();
  for (const r of cloudRows) {
    cloudById.set(r.id, r);
  }

  const localById = new Map<string, T>();
  for (const r of localRows) {
    localById.set(r.id, r);
  }

  const idsToDelete: string[] = [];
  for (const delId of deletedIds) {
    if (cloudById.has(delId)) {
      idsToDelete.push(delId);
    }
  }

  // Fresh device with untouched demo data and an existing cloud workspace:
  // adopt cloud rows so rows intentionally deleted on another device do not resurrect.
  if (preferCloudOnFreshDevice && cloudRows.length > 0) {
    return {
      mergedRows: cloudRows.filter((r) => !deletedIds.has(r.id)),
      idsToUpload: [],
      idsToDelete,
    };
  }

  const mergedRows: T[] = [];
  const seen = new Set<string>();
  const idsToUpload: string[] = [];

  for (const localRow of localRows) {
    if (deletedIds.has(localRow.id) || seen.has(localRow.id)) continue;
    seen.add(localRow.id);
    const cloudRow = cloudById.get(localRow.id);
    if (!cloudRow) {
      mergedRows.push(localRow);
      idsToUpload.push(localRow.id);
    } else {
      const merged = mergeMatchingPair ? mergeMatchingPair(localRow, cloudRow) : localRow;
      mergedRows.push(merged);
      if (JSON.stringify(merged) !== JSON.stringify(cloudRow)) {
        idsToUpload.push(localRow.id);
      }
    }
  }

  // Append any cloud-only rows that weren't manually deleted locally
  for (const cloudRow of cloudRows) {
    if (deletedIds.has(cloudRow.id) || seen.has(cloudRow.id)) continue;
    seen.add(cloudRow.id);
    mergedRows.push(cloudRow);
  }

  return { mergedRows, idsToUpload, idsToDelete };
}

function mergeProfileDictionaries(
  localDict: Record<string, EntityProfile>,
  cloudDict: Record<string, EntityProfile>,
  preferCloudOnFreshDevice: boolean
): {
  merged: Record<string, EntityProfile>;
  keysToUpload: string[];
} {
  if (preferCloudOnFreshDevice && Object.keys(cloudDict).length > 0) {
    return {
      merged: { ...cloudDict },
      keysToUpload: [],
    };
  }

  const merged: Record<string, EntityProfile> = { ...cloudDict };
  const keysToUpload: string[] = [];

  for (const [k, localProf] of Object.entries(localDict)) {
    const cloudProf = cloudDict[k];
    if (!cloudProf) {
      merged[k] = localProf;
      keysToUpload.push(k);
    } else {
      // Keep local profile values so unsynced local edits aren't lost; preserve attachments/docs from cloud if local empty
      const combined: EntityProfile = {
        ...cloudProf,
        ...localProf,
        ttFileName: localProf.ttFileName || cloudProf.ttFileName,
        packingListName: localProf.packingListName || cloudProf.packingListName,
        piEbsRef: localProf.piEbsRef || cloudProf.piEbsRef,
      };
      merged[k] = combined;
      if (JSON.stringify(combined) !== JSON.stringify(cloudProf)) {
        keysToUpload.push(k);
      }
    }
  }

  return { merged, keysToUpload };
}

/**
 * Non-destructive merge between local workspace state and Firestore cloud snapshot.
 * Guarantee: NO user rows are dropped unless explicitly listed in deletedIds tombstones.
 */
export function mergeWorkspaceState(
  local: LocalWorkspaceForMerge,
  cloud: CloudWorkspaceInput
): MergedWorkspaceResult {
  const deletedFabricSet = new Set(local.deletedIds.fabric);
  const deletedTrimsSet = new Set(local.deletedIds.trims);
  const deletedTestSet = new Set(local.deletedIds.testReports);

  const cloudHasData =
    cloud.hasWorkspaceDoc &&
    (cloud.fabricRows.length > 0 ||
      cloud.trimsRows.length > 0 ||
      cloud.testReportRows.length > 0);
  const preferCloudOnFreshDevice = !local.hasUserChanges && cloudHasData;

  const fabricMerge = mergeRowsNonDestructive(
    local.fabricRows,
    cloud.fabricRows,
    deletedFabricSet,
    preferCloudOnFreshDevice
  );

  const trimsMerge = mergeRowsNonDestructive(
    local.trimsRows,
    cloud.trimsRows,
    deletedTrimsSet,
    preferCloudOnFreshDevice
  );

  const testMerge = mergeRowsNonDestructive(
    local.testReportRows,
    cloud.testReportRows,
    deletedTestSet,
    preferCloudOnFreshDevice,
    (localRow, cloudRow) =>
      localRow.extraFields
        ? { ...localRow, extraFields: { ...localRow.extraFields } }
        : cloudRow.extraFields
          ? { ...localRow, extraFields: { ...cloudRow.extraFields } }
          : localRow
  );

  const supMerge = mergeProfileDictionaries(
    local.supplierProfiles,
    cloud.supplierProfiles,
    preferCloudOnFreshDevice
  );
  const millMerge = mergeProfileDictionaries(
    local.millProfiles,
    cloud.millProfiles,
    preferCloudOnFreshDevice
  );

  const activePage = preferCloudOnFreshDevice && cloud.activePage ? cloud.activePage : local.activePage;
  const fabricBulk = preferCloudOnFreshDevice && cloud.fabricBulk ? cloud.fabricBulk : local.fabricBulk;

  const historyMerge = mergeHistoryEvents(
    local.historyEvents ?? [],
    cloud.historyEvents ?? []
  );

  return {
    activePage,
    fabricBulk,
    fabricRows: fabricMerge.mergedRows,
    trimsRows: trimsMerge.mergedRows,
    testReportRows: testMerge.mergedRows,
    supplierProfiles: supMerge.merged,
    millProfiles: millMerge.merged,
    historyEvents: historyMerge.merged,
    fabricIdsToUpload: fabricMerge.idsToUpload,
    trimsIdsToUpload: trimsMerge.idsToUpload,
    testReportIdsToUpload: testMerge.idsToUpload,
    supplierProfileKeysToUpload: supMerge.keysToUpload,
    millProfileKeysToUpload: millMerge.keysToUpload,
    historyIdsToUpload: historyMerge.idsToUpload,
    fabricIdsToDelete: fabricMerge.idsToDelete,
    trimsIdsToDelete: trimsMerge.idsToDelete,
    testReportIdsToDelete: testMerge.idsToDelete,
    shouldSyncHeader: !cloud.hasWorkspaceDoc || !preferCloudOnFreshDevice,
  };
}
