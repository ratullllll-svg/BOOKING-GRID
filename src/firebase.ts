import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  EntityProfile,
  EntityType,
  FabricBulkSettings,
  FabricRow,
  HistoryAction,
  HistoryEvent,
  HistorySection,
  PageId,
  TestReportRow,
  TrimsRow,
} from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestoreInstance();
export const auth = getAuth(app);

import { getFirestore } from 'firebase/firestore';
function getFirestoreInstance() {
  return getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

// 1. Validate Connection to Firestore on Startup
async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

// 2. Structured Firestore Error Handling (Required by firebase-integration-rpc)
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// 3. Blueprint-Synced Validation & Defensive Payload Sanitization
export const BLUEPRINT_CONSTRAINTS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX_LEN: 128,
  WORKSPACE: {
    activePageMax: 16,
    bulkDateMax: 20,
    bulkPersonNameMax: 80,
    bulkCustomQtyMax: 24,
    bulkQualityMax: 32,
  },
  FABRIC: {
    pc5Max: 64,
    colorwayCodeMax: 64,
    genderMax: 32,
    contentDescMax: 300,
    materialCodeMax: 80,
    lookColorMax: 120,
    millMax: 120,
    unitsToBookMax: 24,
    updateMax: 240,
    readyDateMax: 24,
    inhouseDateMax: 24,
    receivedByMax: 80,
    receivingQualityMax: 32,
    rowColorMax: 16,
    seasonMax: 40,
    buyerMax: 80,
    samplingMax: 40,
  },
  TRIMS: {
    supplierMax: 120,
    itemNameMax: 120,
    itemCodeMax: 80,
    materialDescMax: 300,
    colorMax: 120,
    genderMax: 32,
    measurementMax: 80,
    storeCommentsMax: 240,
    bookingDateMax: 24,
    rowColorMax: 16,
    seasonMax: 40,
    buyerMax: 80,
    samplingMax: 40,
  },
  PROFILE: {
    entityTypeMax: 16,
    entityNameMax: 120,
    itemLabelMax: 120,
    dateMax: 24,
    piNoMax: 80,
    piStatusMax: 32,
    piEbsStatusMax: 24,
    piEbsRefMax: 80,
    paymentStatusMax: 32,
    docNameMax: 160,
    docsSharedMax: 24,
  },
  TEST_REPORT: {
    accountMax: 32,
    rowColorMax: 16,
    buyerMax: 80,
    seasonMax: 40,
    samplingMax: 40,
    poNoMax: 80,
    styleNameMax: 160,
    pc5Max: 64,
    colorwayCodeMax: 64,
    materialCodeMax: 80,
    millMax: 120,
    washColorMax: 120,
    labNameMax: 120,
    packageMax: 24,
    reportNoMax: 160,
    resultMax: 40,
    dateMax: 24,
    remarksMax: 300,
  },
  DRIVE_HISTORY: {
    actorNameMax: 80,
    targetMax: 160,
    detailsMax: 400,
    timestampIsoMax: 40,
  },
} as const;

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').slice(0, maxLen);
}

function finiteNum(val: unknown): number {
  const n = typeof val === 'number' ? val : parseFloat(String(val ?? ''));
  return Number.isFinite(n) ? n : 0;
}

function isNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  const msg = (error as { message?: unknown }).message;
  return (
    code === 'not-found' ||
    (typeof msg === 'string' && /no document to update|not-found/i.test(msg))
  );
}

async function fetchAllMatchingDocs(
  uid: string,
  subcollection: 'fabricRows' | 'trimsRows' | 'entityProfiles' | 'testReports'
): Promise<QueryDocumentSnapshot[]> {
  const colRef = collection(db, 'workspaces', uid, subcollection);
  const PAGE_SIZE = 250;
  const allDocs: QueryDocumentSnapshot[] = [];
  let cursor: QueryDocumentSnapshot | null = null;

  while (true) {
    const constraints: QueryConstraint[] = [
      where('ownerId', '==', uid),
      where('workspaceId', '==', uid),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(PAGE_SIZE),
    ];
    const snap = await getDocs(query(colRef, ...constraints));
    allDocs.push(...snap.docs);
    if (snap.docs.length < PAGE_SIZE) break;
    cursor = snap.docs[snap.docs.length - 1];
  }

  return allDocs;
}

export function sanitizeDocId(rawId: string): string {
  const cleaned = String(rawId || 'doc')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, BLUEPRINT_CONSTRAINTS.ID_MAX_LEN);
  return cleaned || 'doc_1';
}

export function makeProfileDocId(entityType: EntityType, entityName: string): string {
  return sanitizeDocId(`${entityType}__${entityName}`);
}

// 4. Named Cloud Drive Sync (No Gmail Auth Required)

// 5. Cloud Workspace Reading & Targeted Sync Operations
export interface CloudWorkspaceSnapshot {
  hasWorkspaceDoc: boolean;
  activePage?: PageId;
  fabricBulk?: FabricBulkSettings;
  fabricRows: FabricRow[];
  trimsRows: TrimsRow[];
  testReportRows: TestReportRow[];
  supplierProfiles: Record<string, EntityProfile>;
  millProfiles: Record<string, EntityProfile>;
  knownFabricIds: string[];
  knownTrimsIds: string[];
  knownProfileIds: string[];
  knownTestReportIds: string[];
}

export async function fetchUserCloudWorkspace(uid: string): Promise<CloudWorkspaceSnapshot> {
  const wsPath = `workspaces/${uid}`;
  let hasWorkspaceDoc = false;
  let activePage: PageId | undefined;
  let fabricBulk: FabricBulkSettings | undefined;

  try {
    const wsSnap = await getDoc(doc(db, 'workspaces', uid));
    if (wsSnap.exists()) {
      hasWorkspaceDoc = true;
      const d = wsSnap.data();
      activePage = (d.activePage as PageId) || 'fabric';
      fabricBulk = {
        date: String(d.bulkDate ?? '2026-12-06'),
        personName: String(d.bulkPersonName ?? 'Rahat'),
        autoQty: Boolean(d.bulkAutoQty ?? true),
        customQty: String(d.bulkCustomQty ?? ''),
        quality: (d.bulkQuality as FabricBulkSettings['quality']) || 'Pass / OK',
        autoFillOnCheck: Boolean(d.bulkAutoFillOnCheck ?? true),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, wsPath);
  }

  if (!hasWorkspaceDoc) {
    return {
      hasWorkspaceDoc: false,
      fabricRows: [],
      trimsRows: [],
      testReportRows: [],
      supplierProfiles: {},
      millProfiles: {},
      knownFabricIds: [],
      knownTrimsIds: [],
      knownProfileIds: [],
      knownTestReportIds: [],
    };
  }

  const fabricRows: FabricRow[] = [];
  const trimsRows: TrimsRow[] = [];
  const testReportRows: TestReportRow[] = [];
  const supplierProfiles: Record<string, EntityProfile> = {};
  const millProfiles: Record<string, EntityProfile> = {};
  const knownFabricIds: string[] = [];
  const knownTrimsIds: string[] = [];
  const knownProfileIds: string[] = [];
  const knownTestReportIds: string[] = [];

  const fabricPath = `workspaces/${uid}/fabricRows`;
  try {
    const fDocs = await fetchAllMatchingDocs(uid, 'fabricRows');
    fDocs.forEach((docSnap) => {
      knownFabricIds.push(docSnap.id);
      const d = docSnap.data();
      fabricRows.push({
        id: docSnap.id,
        pc5: String(d.pc5 ?? ''),
        colorwayCode: String(d.colorwayCode ?? ''),
        gender: String(d.gender ?? ''),
        contentDesc: String(d.contentDesc ?? ''),
        materialCode: String(d.materialCode ?? ''),
        lookColor: String(d.lookColor ?? ''),
        mill: String(d.mill ?? ''),
        unitsToBook: String(d.unitsToBook ?? 'YDS'),
        bookingQty: finiteNum(d.bookingQty),
        update: String(d.update ?? ''),
        readyDate: String(d.readyDate ?? ''),
        inhouseDate: String(d.inhouseDate ?? ''),
        receivedBy: String(d.receivedBy ?? ''),
        receivingQty: d.hasReceivingQty ? finiteNum(d.receivingQty) : '',
        receivingQuality: (d.receivingQuality as FabricRow['receivingQuality']) || 'Pending QC',
        rowColor: (d.rowColor as FabricRow['rowColor']) || 'default',
        season: String(d.season ?? 'H2 2027'),
        buyer: String(d.buyer ?? "Levi's"),
        sampling: String(d.sampling ?? 'Proto'),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, fabricPath);
  }

  const trimsPath = `workspaces/${uid}/trimsRows`;
  try {
    const tDocs = await fetchAllMatchingDocs(uid, 'trimsRows');
    tDocs.forEach((docSnap) => {
      knownTrimsIds.push(docSnap.id);
      const d = docSnap.data();
      trimsRows.push({
        id: docSnap.id,
        supplier: String(d.supplier ?? ''),
        itemName: String(d.itemName ?? ''),
        itemCode: String(d.itemCode ?? ''),
        materialDesc: String(d.materialDesc ?? ''),
        color: String(d.color ?? ''),
        gender: String(d.gender ?? ''),
        measurement: String(d.measurement ?? ''),
        gmtsQty: finiteNum(d.gmtsQty),
        qtyPerGmts: finiteNum(d.qtyPerGmts),
        qty: finiteNum(d.qty),
        estBookingQty: finiteNum(d.estBookingQty),
        actBookingQty: finiteNum(d.actBookingQty),
        storeComments: String(d.storeComments ?? ''),
        bookingDate: String(d.bookingDate ?? ''),
        rowColor: (d.rowColor as TrimsRow['rowColor']) || 'default',
        season: String(d.season ?? 'H2 2027'),
        buyer: String(d.buyer ?? "Levi's"),
        sampling: String(d.sampling ?? 'Proto'),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, trimsPath);
  }

  const profilesPath = `workspaces/${uid}/entityProfiles`;
  try {
    const pDocs = await fetchAllMatchingDocs(uid, 'entityProfiles');
    pDocs.forEach((docSnap) => {
      knownProfileIds.push(docSnap.id);
      const d = docSnap.data();
      const prof: EntityProfile = {
        itemLabel: String(d.itemLabel ?? ''),
        bookingDate: String(d.bookingDate ?? ''),
        estReadyDate: String(d.estReadyDate ?? ''),
        actReadyDate: String(d.actReadyDate ?? ''),
        pickupDate: String(d.pickupDate ?? ''),
        eta: String(d.eta ?? ''),
        inhouseDate: String(d.inhouseDate ?? ''),
        piNo: String(d.piNo ?? ''),
        piValue: finiteNum(d.piValue),
        piStatus: (d.piStatus as EntityProfile['piStatus']) || 'Pending',
        piEbsStatus: (d.piEbsStatus as EntityProfile['piEbsStatus']) || 'Pending',
        piEbsRef: String(d.piEbsRef ?? ''),
        paymentStatus: (d.paymentStatus as EntityProfile['paymentStatus']) || 'Pending',
        ttFileName: String(d.ttFileName ?? ''),
        docsShared: (d.docsShared as EntityProfile['docsShared']) || 'No',
        packingListName: String(d.packingListName ?? ''),
        reqMade: Boolean(d.reqMade),
      };
      const name = String(d.entityName ?? '');
      if (d.entityType === 'mill' && name) {
        millProfiles[name] = prof;
      } else if (name) {
        supplierProfiles[name] = prof;
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, profilesPath);
  }

  const testReportsPath = `workspaces/${uid}/testReports`;
  try {
    const rDocs = await fetchAllMatchingDocs(uid, 'testReports');
    rDocs.forEach((docSnap) => {
      knownTestReportIds.push(docSnap.id);
      const d = docSnap.data();
      testReportRows.push({
        id: docSnap.id,
        account: (d.account as TestReportRow['account']) || "Levi's",
        rowColor: (d.rowColor as TestReportRow['rowColor']) || 'default',
        buyer: String(d.buyer ?? d.account ?? "Levi's"),
        season: String(d.season ?? 'H2 2027'),
        sampling: String(d.sampling ?? 'Lab Test'),
        poNo: String(d.poNo ?? ''),
        styleName: String(d.styleName ?? ''),
        pc5: String(d.pc5 ?? ''),
        colorwayCode: String(d.colorwayCode ?? ''),
        materialCode: String(d.materialCode ?? ''),
        mill: String(d.mill ?? ''),
        washColor: String(d.washColor ?? ''),
        labName: String(d.labName ?? ''),
        garmentPackage: (d.garmentPackage as TestReportRow['garmentPackage']) || '',
        garmentReportNo: String(d.garmentReportNo ?? ''),
        garmentTestResult: (d.garmentTestResult as TestReportRow['garmentTestResult']) || '',
        garmentReportDate: String(d.garmentReportDate ?? ''),
        garmentReportRemarks: String(d.garmentReportRemarks ?? ''),
        fabricPackage: (d.fabricPackage as TestReportRow['fabricPackage']) || '',
        fabricTestNo: String(d.fabricTestNo ?? ''),
        fabricTestResult: (d.fabricTestResult as TestReportRow['fabricTestResult']) || '',
        fabricReportRemarks: String(d.fabricReportRemarks ?? ''),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, testReportsPath);
  }

  return {
    hasWorkspaceDoc: true,
    activePage,
    fabricBulk,
    fabricRows,
    trimsRows,
    testReportRows,
    supplierProfiles,
    millProfiles,
    knownFabricIds,
    knownTrimsIds,
    knownProfileIds,
    knownTestReportIds,
  };
}

export async function ensureAndSyncWorkspaceHeader(
  uid: string,
  activePage: PageId,
  bulk: FabricBulkSettings,
  alreadyExists: boolean
): Promise<void> {
  const wsPath = `workspaces/${uid}`;
  const wsRef = doc(db, 'workspaces', uid);
  const safePage: PageId = ['fabric', 'trims', 'summary', 'testReports', 'history'].includes(
    activePage
  )
    ? activePage
    : 'fabric';
  const safeQuality = ['Pass / OK', 'Pending QC', 'Minor Issue', 'Hold', 'Reject'].includes(
    bulk.quality
  )
    ? bulk.quality
    : 'Pass / OK';

  const createPayload = {
    ownerId: uid,
    activePage: safePage,
    bulkDate: clampStr(bulk.date, BLUEPRINT_CONSTRAINTS.WORKSPACE.bulkDateMax),
    bulkPersonName: clampStr(
      bulk.personName,
      BLUEPRINT_CONSTRAINTS.WORKSPACE.bulkPersonNameMax
    ),
    bulkAutoQty: Boolean(bulk.autoQty),
    bulkCustomQty: clampStr(bulk.customQty, BLUEPRINT_CONSTRAINTS.WORKSPACE.bulkCustomQtyMax),
    bulkQuality: safeQuality,
    bulkAutoFillOnCheck: Boolean(bulk.autoFillOnCheck),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const updatePayload = {
    activePage: safePage,
    bulkDate: clampStr(bulk.date, BLUEPRINT_CONSTRAINTS.WORKSPACE.bulkDateMax),
    bulkPersonName: clampStr(
      bulk.personName,
      BLUEPRINT_CONSTRAINTS.WORKSPACE.bulkPersonNameMax
    ),
    bulkAutoQty: Boolean(bulk.autoQty),
    bulkCustomQty: clampStr(bulk.customQty, BLUEPRINT_CONSTRAINTS.WORKSPACE.bulkCustomQtyMax),
    bulkQuality: safeQuality,
    bulkAutoFillOnCheck: Boolean(bulk.autoFillOnCheck),
    updatedAt: serverTimestamp(),
  };

  try {
    if (!alreadyExists) {
      await setDoc(wsRef, createPayload);
    } else {
      try {
        await updateDoc(wsRef, updatePayload);
      } catch (err) {
        if (isNotFoundError(err)) {
          await setDoc(wsRef, createPayload);
        } else {
          throw err;
        }
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      alreadyExists ? OperationType.UPDATE : OperationType.CREATE,
      wsPath
    );
  }
}

export function buildFabricRowPayload(uid: string, r: FabricRow, isCreate: boolean) {
  const hasRec = r.receivingQty !== '' && r.receivingQty !== null && r.receivingQty !== undefined;
  const safeQuality = ['Pass / OK', 'Pending QC', 'Minor Issue', 'Hold', 'Reject'].includes(
    r.receivingQuality
  )
    ? r.receivingQuality
    : 'Pending QC';
  const safeColor = ['default', 'green', 'red'].includes(r.rowColor) ? r.rowColor : 'default';

  const base = {
    pc5: clampStr(r.pc5, BLUEPRINT_CONSTRAINTS.FABRIC.pc5Max),
    colorwayCode: clampStr(r.colorwayCode, BLUEPRINT_CONSTRAINTS.FABRIC.colorwayCodeMax),
    gender: clampStr(r.gender, BLUEPRINT_CONSTRAINTS.FABRIC.genderMax),
    contentDesc: clampStr(r.contentDesc, BLUEPRINT_CONSTRAINTS.FABRIC.contentDescMax),
    materialCode: clampStr(r.materialCode, BLUEPRINT_CONSTRAINTS.FABRIC.materialCodeMax),
    lookColor: clampStr(r.lookColor, BLUEPRINT_CONSTRAINTS.FABRIC.lookColorMax),
    mill: clampStr(r.mill, BLUEPRINT_CONSTRAINTS.FABRIC.millMax),
    unitsToBook: clampStr(r.unitsToBook || 'YDS', BLUEPRINT_CONSTRAINTS.FABRIC.unitsToBookMax),
    bookingQty: finiteNum(r.bookingQty),
    update: clampStr(r.update, BLUEPRINT_CONSTRAINTS.FABRIC.updateMax),
    readyDate: clampStr(r.readyDate, BLUEPRINT_CONSTRAINTS.FABRIC.readyDateMax),
    inhouseDate: clampStr(r.inhouseDate, BLUEPRINT_CONSTRAINTS.FABRIC.inhouseDateMax),
    receivedBy: clampStr(r.receivedBy, BLUEPRINT_CONSTRAINTS.FABRIC.receivedByMax),
    receivingQty: hasRec ? finiteNum(r.receivingQty) : 0,
    hasReceivingQty: Boolean(hasRec),
    receivingQuality: safeQuality,
    rowColor: safeColor,
    season: clampStr(r.season || 'H2 2027', BLUEPRINT_CONSTRAINTS.FABRIC.seasonMax),
    buyer: clampStr(r.buyer || "Levi's", BLUEPRINT_CONSTRAINTS.FABRIC.buyerMax),
    sampling: clampStr(r.sampling || 'Proto', BLUEPRINT_CONSTRAINTS.FABRIC.samplingMax),
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    return {
      ownerId: uid,
      workspaceId: uid,
      ...base,
      createdAt: serverTimestamp(),
    };
  }
  return base;
}

export function buildTrimsRowPayload(uid: string, r: TrimsRow, isCreate: boolean) {
  const safeColor = ['default', 'green', 'red'].includes(r.rowColor) ? r.rowColor : 'default';
  const base = {
    supplier: clampStr(r.supplier, BLUEPRINT_CONSTRAINTS.TRIMS.supplierMax),
    itemName: clampStr(r.itemName, BLUEPRINT_CONSTRAINTS.TRIMS.itemNameMax),
    itemCode: clampStr(r.itemCode, BLUEPRINT_CONSTRAINTS.TRIMS.itemCodeMax),
    materialDesc: clampStr(r.materialDesc, BLUEPRINT_CONSTRAINTS.TRIMS.materialDescMax),
    color: clampStr(r.color, BLUEPRINT_CONSTRAINTS.TRIMS.colorMax),
    gender: clampStr(r.gender, BLUEPRINT_CONSTRAINTS.TRIMS.genderMax),
    measurement: clampStr(r.measurement, BLUEPRINT_CONSTRAINTS.TRIMS.measurementMax),
    gmtsQty: finiteNum(r.gmtsQty),
    qtyPerGmts: finiteNum(r.qtyPerGmts),
    qty: finiteNum(r.qty),
    estBookingQty: finiteNum(r.estBookingQty),
    actBookingQty: finiteNum(r.actBookingQty),
    storeComments: clampStr(r.storeComments, BLUEPRINT_CONSTRAINTS.TRIMS.storeCommentsMax),
    bookingDate: clampStr(r.bookingDate, BLUEPRINT_CONSTRAINTS.TRIMS.bookingDateMax),
    rowColor: safeColor,
    season: clampStr(r.season || 'H2 2027', BLUEPRINT_CONSTRAINTS.TRIMS.seasonMax),
    buyer: clampStr(r.buyer || "Levi's", BLUEPRINT_CONSTRAINTS.TRIMS.buyerMax),
    sampling: clampStr(r.sampling || 'Proto', BLUEPRINT_CONSTRAINTS.TRIMS.samplingMax),
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    return {
      ownerId: uid,
      workspaceId: uid,
      ...base,
      createdAt: serverTimestamp(),
    };
  }
  return base;
}

export function buildEntityProfilePayload(
  uid: string,
  entityType: EntityType,
  entityName: string,
  p: EntityProfile,
  isCreate: boolean
) {
  const safePiStatus = ['Pending', 'Received', 'Checked', 'Revised', 'Approved'].includes(
    p.piStatus
  )
    ? p.piStatus
    : 'Pending';
  const safePayStatus = ['LC Shared', 'RTGS Shared', 'TT Shared', 'Pending'].includes(
    p.paymentStatus
  )
    ? p.paymentStatus
    : 'Pending';
  const safeEbs = ['Pending', 'Done', 'N/A'].includes(p.piEbsStatus) ? p.piEbsStatus : 'Pending';
  const safeDocs = ['Yes', 'No', 'Partial'].includes(p.docsShared) ? p.docsShared : 'No';

  const base = {
    itemLabel: clampStr(p.itemLabel, BLUEPRINT_CONSTRAINTS.PROFILE.itemLabelMax),
    bookingDate: clampStr(p.bookingDate, BLUEPRINT_CONSTRAINTS.PROFILE.dateMax),
    estReadyDate: clampStr(p.estReadyDate, BLUEPRINT_CONSTRAINTS.PROFILE.dateMax),
    actReadyDate: clampStr(p.actReadyDate, BLUEPRINT_CONSTRAINTS.PROFILE.dateMax),
    pickupDate: clampStr(p.pickupDate, BLUEPRINT_CONSTRAINTS.PROFILE.dateMax),
    eta: clampStr(p.eta, BLUEPRINT_CONSTRAINTS.PROFILE.dateMax),
    inhouseDate: clampStr(p.inhouseDate, BLUEPRINT_CONSTRAINTS.PROFILE.dateMax),
    piNo: clampStr(p.piNo, BLUEPRINT_CONSTRAINTS.PROFILE.piNoMax),
    piValue: finiteNum(p.piValue),
    piStatus: safePiStatus,
    piEbsStatus: safeEbs,
    piEbsRef: clampStr(p.piEbsRef, BLUEPRINT_CONSTRAINTS.PROFILE.piEbsRefMax),
    paymentStatus: safePayStatus,
    ttFileName: clampStr(p.ttFileName, BLUEPRINT_CONSTRAINTS.PROFILE.docNameMax),
    docsShared: safeDocs,
    packingListName: clampStr(p.packingListName, BLUEPRINT_CONSTRAINTS.PROFILE.docNameMax),
    reqMade: Boolean(p.reqMade),
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    return {
      ownerId: uid,
      workspaceId: uid,
      entityType: entityType === 'mill' ? 'mill' : 'supplier',
      entityName: clampStr(entityName || 'Unknown', BLUEPRINT_CONSTRAINTS.PROFILE.entityNameMax),
      ...base,
      createdAt: serverTimestamp(),
    };
  }
  return base;
}

export async function syncFabricRowToCloud(
  uid: string,
  row: FabricRow,
  knownCloudIds: Set<string>
): Promise<void> {
  const safeId = sanitizeDocId(row.id);
  const path = `workspaces/${uid}/fabricRows/${safeId}`;
  const ref = doc(db, 'workspaces', uid, 'fabricRows', safeId);
  const existsInCloud = knownCloudIds.has(safeId);
  try {
    if (existsInCloud) {
      try {
        await updateDoc(ref, buildFabricRowPayload(uid, row, false));
      } catch (err) {
        if (isNotFoundError(err)) {
          await setDoc(ref, buildFabricRowPayload(uid, row, true));
          knownCloudIds.add(safeId);
        } else {
          throw err;
        }
      }
    } else {
      await setDoc(ref, buildFabricRowPayload(uid, row, true));
      knownCloudIds.add(safeId);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteFabricRowFromCloud(
  uid: string,
  rowId: string,
  knownCloudIds: Set<string>
): Promise<void> {
  const safeId = sanitizeDocId(rowId);
  if (!knownCloudIds.has(safeId)) return;
  const path = `workspaces/${uid}/fabricRows/${safeId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', uid, 'fabricRows', safeId));
    knownCloudIds.delete(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncTrimsRowToCloud(
  uid: string,
  row: TrimsRow,
  knownCloudIds: Set<string>
): Promise<void> {
  const safeId = sanitizeDocId(row.id);
  const path = `workspaces/${uid}/trimsRows/${safeId}`;
  const ref = doc(db, 'workspaces', uid, 'trimsRows', safeId);
  const existsInCloud = knownCloudIds.has(safeId);
  try {
    if (existsInCloud) {
      try {
        await updateDoc(ref, buildTrimsRowPayload(uid, row, false));
      } catch (err) {
        if (isNotFoundError(err)) {
          await setDoc(ref, buildTrimsRowPayload(uid, row, true));
          knownCloudIds.add(safeId);
        } else {
          throw err;
        }
      }
    } else {
      await setDoc(ref, buildTrimsRowPayload(uid, row, true));
      knownCloudIds.add(safeId);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteTrimsRowFromCloud(
  uid: string,
  rowId: string,
  knownCloudIds: Set<string>
): Promise<void> {
  const safeId = sanitizeDocId(rowId);
  if (!knownCloudIds.has(safeId)) return;
  const path = `workspaces/${uid}/trimsRows/${safeId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', uid, 'trimsRows', safeId));
    knownCloudIds.delete(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncEntityProfileToCloud(
  uid: string,
  entityType: EntityType,
  entityName: string,
  profile: EntityProfile,
  knownCloudIds: Set<string>
): Promise<void> {
  const safeId = makeProfileDocId(entityType, entityName);
  const path = `workspaces/${uid}/entityProfiles/${safeId}`;
  const ref = doc(db, 'workspaces', uid, 'entityProfiles', safeId);
  const existsInCloud = knownCloudIds.has(safeId);
  try {
    if (existsInCloud) {
      try {
        await updateDoc(ref, buildEntityProfilePayload(uid, entityType, entityName, profile, false));
      } catch (err) {
        if (isNotFoundError(err)) {
          await setDoc(ref, buildEntityProfilePayload(uid, entityType, entityName, profile, true));
          knownCloudIds.add(safeId);
        } else {
          throw err;
        }
      }
    } else {
      await setDoc(ref, buildEntityProfilePayload(uid, entityType, entityName, profile, true));
      knownCloudIds.add(safeId);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export function buildTestReportPayload(uid: string, r: TestReportRow, isCreate: boolean) {
  const safeAccount = ["Levi's", 'Orbico', 'Liverpool'].includes(r.account) ? r.account : "Levi's";
  const safeColor = ['default', 'green', 'red'].includes(r.rowColor) ? r.rowColor : 'default';
  const safeGmtPkg = ['', 'FULL TEST', 'PARTIAL TEST'].includes(r.garmentPackage)
    ? r.garmentPackage
    : '';
  const safeFabPkg = ['', 'FULL TEST', 'PARTIAL TEST'].includes(r.fabricPackage)
    ? r.fabricPackage
    : '';
  const validResults = ['', 'ACCEPTED', 'REJECTED', 'PENDING', 'FAIL BUT REPORT NOT PUBLISHED'];
  const safeGmtRes = validResults.includes(r.garmentTestResult) ? r.garmentTestResult : '';
  const safeFabRes = validResults.includes(r.fabricTestResult) ? r.fabricTestResult : '';

  const base = {
    account: safeAccount,
    rowColor: safeColor,
    buyer: clampStr(r.buyer || safeAccount, BLUEPRINT_CONSTRAINTS.TEST_REPORT.buyerMax),
    season: clampStr(r.season, BLUEPRINT_CONSTRAINTS.TEST_REPORT.seasonMax),
    sampling: clampStr(r.sampling || 'Lab Test', BLUEPRINT_CONSTRAINTS.TEST_REPORT.samplingMax),
    poNo: clampStr(r.poNo, BLUEPRINT_CONSTRAINTS.TEST_REPORT.poNoMax),
    styleName: clampStr(r.styleName, BLUEPRINT_CONSTRAINTS.TEST_REPORT.styleNameMax),
    pc5: clampStr(r.pc5, BLUEPRINT_CONSTRAINTS.TEST_REPORT.pc5Max),
    colorwayCode: clampStr(r.colorwayCode, BLUEPRINT_CONSTRAINTS.TEST_REPORT.colorwayCodeMax),
    materialCode: clampStr(r.materialCode, BLUEPRINT_CONSTRAINTS.TEST_REPORT.materialCodeMax),
    mill: clampStr(r.mill, BLUEPRINT_CONSTRAINTS.TEST_REPORT.millMax),
    washColor: clampStr(r.washColor, BLUEPRINT_CONSTRAINTS.TEST_REPORT.washColorMax),
    labName: clampStr(r.labName, BLUEPRINT_CONSTRAINTS.TEST_REPORT.labNameMax),
    garmentPackage: safeGmtPkg,
    garmentReportNo: clampStr(r.garmentReportNo, BLUEPRINT_CONSTRAINTS.TEST_REPORT.reportNoMax),
    garmentTestResult: safeGmtRes,
    garmentReportDate: clampStr(r.garmentReportDate, BLUEPRINT_CONSTRAINTS.TEST_REPORT.dateMax),
    garmentReportRemarks: clampStr(
      r.garmentReportRemarks,
      BLUEPRINT_CONSTRAINTS.TEST_REPORT.remarksMax
    ),
    fabricPackage: safeFabPkg,
    fabricTestNo: clampStr(r.fabricTestNo, BLUEPRINT_CONSTRAINTS.TEST_REPORT.reportNoMax),
    fabricTestResult: safeFabRes,
    fabricReportRemarks: clampStr(
      r.fabricReportRemarks,
      BLUEPRINT_CONSTRAINTS.TEST_REPORT.remarksMax
    ),
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    return {
      ownerId: uid,
      workspaceId: uid,
      ...base,
      createdAt: serverTimestamp(),
    };
  }
  return base;
}

export async function syncTestReportToCloud(
  uid: string,
  row: TestReportRow,
  knownCloudIds: Set<string>
): Promise<void> {
  const safeId = sanitizeDocId(row.id);
  const path = `workspaces/${uid}/testReports/${safeId}`;
  const ref = doc(db, 'workspaces', uid, 'testReports', safeId);
  const existsInCloud = knownCloudIds.has(safeId);
  try {
    if (existsInCloud) {
      try {
        await updateDoc(ref, buildTestReportPayload(uid, row, false));
      } catch (err) {
        if (isNotFoundError(err)) {
          await setDoc(ref, buildTestReportPayload(uid, row, true));
          knownCloudIds.add(safeId);
        } else {
          throw err;
        }
      }
    } else {
      await setDoc(ref, buildTestReportPayload(uid, row, true));
      knownCloudIds.add(safeId);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteTestReportFromCloud(
  uid: string,
  rowId: string,
  knownCloudIds: Set<string>
): Promise<void> {
  const safeId = sanitizeDocId(rowId);
  if (!knownCloudIds.has(safeId)) return;
  const path = `workspaces/${uid}/testReports/${safeId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', uid, 'testReports', safeId));
    knownCloudIds.delete(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

async function deleteManyDocsFromSubcollection(
  uid: string,
  subcollection: 'fabricRows' | 'trimsRows' | 'testReports',
  rowIds: string[],
  knownCloudIds: Set<string>
): Promise<void> {
  const targets = Array.from(new Set(rowIds.map(sanitizeDocId))).filter((id) =>
    knownCloudIds.has(id)
  );
  if (targets.length === 0) return;

  const CHUNK_SIZE = 400;
  for (let i = 0; i < targets.length; i += CHUNK_SIZE) {
    const chunk = targets.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const safeId of chunk) {
      batch.delete(doc(db, 'workspaces', uid, subcollection, safeId));
    }
    try {
      await batch.commit();
      for (const safeId of chunk) knownCloudIds.delete(safeId);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `workspaces/${uid}/${subcollection}`);
    }
  }
}

export async function deleteManyFabricRowsFromCloud(
  uid: string,
  rowIds: string[],
  knownCloudIds: Set<string>
): Promise<void> {
  return deleteManyDocsFromSubcollection(uid, 'fabricRows', rowIds, knownCloudIds);
}

export async function deleteManyTrimsRowsFromCloud(
  uid: string,
  rowIds: string[],
  knownCloudIds: Set<string>
): Promise<void> {
  return deleteManyDocsFromSubcollection(uid, 'trimsRows', rowIds, knownCloudIds);
}

export async function deleteManyTestReportsFromCloud(
  uid: string,
  rowIds: string[],
  knownCloudIds: Set<string>
): Promise<void> {
  return deleteManyDocsFromSubcollection(uid, 'testReports', rowIds, knownCloudIds);
}

export interface FullCloudSyncParams {
  uid: string;
  activePage: PageId;
  bulk: FabricBulkSettings;
  hasWorkspaceDoc: boolean;
  syncHeader?: boolean;
  fabricRows: FabricRow[];
  trimsRows: TrimsRow[];
  testReportRows: TestReportRow[];
  supplierProfiles: Record<string, EntityProfile>;
  millProfiles: Record<string, EntityProfile>;
  knownFabricIds: Set<string>;
  knownTrimsIds: Set<string>;
  knownProfileIds: Set<string>;
  knownTestReportIds: Set<string>;
  fabricIdsToDelete?: string[];
  trimsIdsToDelete?: string[];
  testReportIdsToDelete?: string[];
}

/**
 * Full, non-truncating Cloud Sync: writes all provided rows/profiles in <=400-doc batches
 * and removes explicitly deleted tombstones, preserving 100% of user data.
 */
export async function syncFullWorkspaceToCloud({
  uid,
  activePage,
  bulk,
  hasWorkspaceDoc,
  syncHeader = true,
  fabricRows,
  trimsRows,
  testReportRows,
  supplierProfiles,
  millProfiles,
  knownFabricIds,
  knownTrimsIds,
  knownProfileIds,
  knownTestReportIds,
  fabricIdsToDelete = [],
  trimsIdsToDelete = [],
  testReportIdsToDelete = [],
}: FullCloudSyncParams): Promise<number> {
  let totalSynced = 0;

  // 1. Ensure parent workspace doc exists first so Master Gate passes on subcollection writes
  if (!hasWorkspaceDoc || syncHeader) {
    await ensureAndSyncWorkspaceHeader(uid, activePage, bulk, hasWorkspaceDoc);
    totalSynced += 1;
  }

  // 2. Delete manually deleted records from cloud if they still exist in Firestore
  if (fabricIdsToDelete.length > 0) {
    await deleteManyFabricRowsFromCloud(uid, fabricIdsToDelete, knownFabricIds);
  }
  if (trimsIdsToDelete.length > 0) {
    await deleteManyTrimsRowsFromCloud(uid, trimsIdsToDelete, knownTrimsIds);
  }
  if (testReportIdsToDelete.length > 0) {
    await deleteManyTestReportsFromCloud(uid, testReportIdsToDelete, knownTestReportIds);
  }

  // 3. Collect all upsert operations across every subcollection
  type WriteOp = {
    applyToBatch: (batch: ReturnType<typeof writeBatch>) => void;
    markKnown: () => void;
    fallbackSingle: () => Promise<void>;
  };

  const ops: WriteOp[] = [];

  for (const r of fabricRows) {
    const safeId = sanitizeDocId(r.id);
    const ref = doc(db, 'workspaces', uid, 'fabricRows', safeId);
    const isCreate = !knownFabricIds.has(safeId);
    ops.push({
      applyToBatch: (b) => {
        if (isCreate) b.set(ref, buildFabricRowPayload(uid, r, true));
        else b.update(ref, buildFabricRowPayload(uid, r, false));
      },
      markKnown: () => knownFabricIds.add(safeId),
      fallbackSingle: () => syncFabricRowToCloud(uid, r, knownFabricIds),
    });
  }

  for (const r of trimsRows) {
    const safeId = sanitizeDocId(r.id);
    const ref = doc(db, 'workspaces', uid, 'trimsRows', safeId);
    const isCreate = !knownTrimsIds.has(safeId);
    ops.push({
      applyToBatch: (b) => {
        if (isCreate) b.set(ref, buildTrimsRowPayload(uid, r, true));
        else b.update(ref, buildTrimsRowPayload(uid, r, false));
      },
      markKnown: () => knownTrimsIds.add(safeId),
      fallbackSingle: () => syncTrimsRowToCloud(uid, r, knownTrimsIds),
    });
  }

  for (const r of testReportRows) {
    const safeId = sanitizeDocId(r.id);
    const ref = doc(db, 'workspaces', uid, 'testReports', safeId);
    const isCreate = !knownTestReportIds.has(safeId);
    ops.push({
      applyToBatch: (b) => {
        if (isCreate) b.set(ref, buildTestReportPayload(uid, r, true));
        else b.update(ref, buildTestReportPayload(uid, r, false));
      },
      markKnown: () => knownTestReportIds.add(safeId),
      fallbackSingle: () => syncTestReportToCloud(uid, r, knownTestReportIds),
    });
  }

  for (const [supName, prof] of Object.entries(supplierProfiles)) {
    const trimmed = supName.trim();
    if (!trimmed) continue;
    const safeId = makeProfileDocId('supplier', trimmed);
    const ref = doc(db, 'workspaces', uid, 'entityProfiles', safeId);
    const isCreate = !knownProfileIds.has(safeId);
    ops.push({
      applyToBatch: (b) => {
        if (isCreate) b.set(ref, buildEntityProfilePayload(uid, 'supplier', trimmed, prof, true));
        else b.update(ref, buildEntityProfilePayload(uid, 'supplier', trimmed, prof, false));
      },
      markKnown: () => knownProfileIds.add(safeId),
      fallbackSingle: () =>
        syncEntityProfileToCloud(uid, 'supplier', trimmed, prof, knownProfileIds),
    });
  }

  for (const [millName, prof] of Object.entries(millProfiles)) {
    const trimmed = millName.trim();
    if (!trimmed) continue;
    const safeId = makeProfileDocId('mill', trimmed);
    const ref = doc(db, 'workspaces', uid, 'entityProfiles', safeId);
    const isCreate = !knownProfileIds.has(safeId);
    ops.push({
      applyToBatch: (b) => {
        if (isCreate) b.set(ref, buildEntityProfilePayload(uid, 'mill', trimmed, prof, true));
        else b.update(ref, buildEntityProfilePayload(uid, 'mill', trimmed, prof, false));
      },
      markKnown: () => knownProfileIds.add(safeId),
      fallbackSingle: () =>
        syncEntityProfileToCloud(uid, 'mill', trimmed, prof, knownProfileIds),
    });
  }

  // 4. Commit in <= 400-doc batches (auto-recovering per doc if a stale updateDoc hits not-found)
  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) {
      op.applyToBatch(batch);
    }
    try {
      await batch.commit();
      for (const op of chunk) op.markKnown();
      totalSynced += chunk.length;
    } catch (error) {
      if (isNotFoundError(error)) {
        for (const op of chunk) {
          await op.fallbackSingle();
          totalSynced += 1;
        }
      } else {
        handleFirestoreError(error, OperationType.WRITE, `workspaces/${uid}`);
      }
    }
  }

  return totalSynced;
}

// 6. Name-Keyed Cloud Drive Storage & Append-Only History Sync (Works Without Gmail Login)
export interface NamedDriveSnapshot extends CloudWorkspaceSnapshot {
  ownerName?: string;
  historyEvents: HistoryEvent[];
  knownHistoryIds: string[];
}

async function fetchAllDriveMatchingDocs(
  driveId: string,
  subcollection: 'fabricRows' | 'trimsRows' | 'entityProfiles' | 'testReports' | 'history'
): Promise<QueryDocumentSnapshot[]> {
  const colRef = collection(db, 'drives', driveId, subcollection);
  const PAGE_SIZE = 250;
  const allDocs: QueryDocumentSnapshot[] = [];
  let cursor: QueryDocumentSnapshot | null = null;

  while (true) {
    const scopeConstraints: QueryConstraint[] =
      subcollection === 'history'
        ? [where('driveId', '==', driveId)]
        : [where('ownerId', '==', driveId), where('workspaceId', '==', driveId)];

    const constraints: QueryConstraint[] = [
      ...scopeConstraints,
      ...(cursor ? [startAfter(cursor)] : []),
      limit(PAGE_SIZE),
    ];
    const snap = await getDocs(query(colRef, ...constraints));
    allDocs.push(...snap.docs);
    if (snap.docs.length < PAGE_SIZE) break;
    cursor = snap.docs[snap.docs.length - 1];
  }

  return allDocs;
}

export async function fetchNamedDriveCloudWorkspace(driveId: string): Promise<NamedDriveSnapshot> {
  const safeDriveId = sanitizeDocId(driveId);
  const drivePath = `drives/${safeDriveId}`;
  let hasWorkspaceDoc = false;
  let ownerName: string | undefined;
  let activePage: PageId | undefined;
  let fabricBulk: FabricBulkSettings | undefined;

  try {
    const driveSnap = await getDoc(doc(db, 'drives', safeDriveId));
    if (driveSnap.exists()) {
      hasWorkspaceDoc = true;
      const d = driveSnap.data();
      ownerName = typeof d.ownerName === 'string' && d.ownerName.trim() ? d.ownerName.trim() : undefined;
      activePage = (d.activePage as PageId) || 'fabric';
      fabricBulk = {
        date: String(d.bulkDate ?? '2026-12-06'),
        personName: String(d.bulkPersonName ?? ownerName ?? 'Rahat'),
        autoQty: Boolean(d.bulkAutoQty ?? true),
        customQty: String(d.bulkCustomQty ?? ''),
        quality: (d.bulkQuality as FabricBulkSettings['quality']) || 'Pass / OK',
        autoFillOnCheck: Boolean(d.bulkAutoFillOnCheck ?? true),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, drivePath);
  }

  if (!hasWorkspaceDoc) {
    return {
      hasWorkspaceDoc: false,
      ownerName: undefined,
      fabricRows: [],
      trimsRows: [],
      testReportRows: [],
      supplierProfiles: {},
      millProfiles: {},
      historyEvents: [],
      knownFabricIds: [],
      knownTrimsIds: [],
      knownProfileIds: [],
      knownTestReportIds: [],
      knownHistoryIds: [],
    };
  }

  const fabricRows: FabricRow[] = [];
  const trimsRows: TrimsRow[] = [];
  const testReportRows: TestReportRow[] = [];
  const supplierProfiles: Record<string, EntityProfile> = {};
  const millProfiles: Record<string, EntityProfile> = {};
  const historyEvents: HistoryEvent[] = [];
  const knownFabricIds: string[] = [];
  const knownTrimsIds: string[] = [];
  const knownProfileIds: string[] = [];
  const knownTestReportIds: string[] = [];
  const knownHistoryIds: string[] = [];

  try {
    const fDocs = await fetchAllDriveMatchingDocs(safeDriveId, 'fabricRows');
    fDocs.forEach((docSnap) => {
      knownFabricIds.push(docSnap.id);
      const d = docSnap.data();
      fabricRows.push({
        id: docSnap.id,
        pc5: String(d.pc5 ?? ''),
        colorwayCode: String(d.colorwayCode ?? ''),
        gender: String(d.gender ?? ''),
        contentDesc: String(d.contentDesc ?? ''),
        materialCode: String(d.materialCode ?? ''),
        lookColor: String(d.lookColor ?? ''),
        mill: String(d.mill ?? ''),
        unitsToBook: String(d.unitsToBook ?? 'YDS'),
        bookingQty: finiteNum(d.bookingQty),
        update: String(d.update ?? ''),
        readyDate: String(d.readyDate ?? ''),
        inhouseDate: String(d.inhouseDate ?? ''),
        receivedBy: String(d.receivedBy ?? ''),
        receivingQty: d.hasReceivingQty ? finiteNum(d.receivingQty) : '',
        receivingQuality: (d.receivingQuality as FabricRow['receivingQuality']) || 'Pending QC',
        rowColor: (d.rowColor as FabricRow['rowColor']) || 'default',
        season: String(d.season ?? 'H2 2027'),
        buyer: String(d.buyer ?? "Levi's"),
        sampling: String(d.sampling ?? 'Proto'),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `${drivePath}/fabricRows`);
  }

  try {
    const tDocs = await fetchAllDriveMatchingDocs(safeDriveId, 'trimsRows');
    tDocs.forEach((docSnap) => {
      knownTrimsIds.push(docSnap.id);
      const d = docSnap.data();
      trimsRows.push({
        id: docSnap.id,
        supplier: String(d.supplier ?? ''),
        itemName: String(d.itemName ?? ''),
        itemCode: String(d.itemCode ?? ''),
        materialDesc: String(d.materialDesc ?? ''),
        color: String(d.color ?? ''),
        gender: String(d.gender ?? ''),
        measurement: String(d.measurement ?? ''),
        gmtsQty: finiteNum(d.gmtsQty),
        qtyPerGmts: finiteNum(d.qtyPerGmts),
        qty: finiteNum(d.qty),
        estBookingQty: finiteNum(d.estBookingQty),
        actBookingQty: finiteNum(d.actBookingQty),
        storeComments: String(d.storeComments ?? ''),
        bookingDate: String(d.bookingDate ?? ''),
        rowColor: (d.rowColor as TrimsRow['rowColor']) || 'default',
        season: String(d.season ?? 'H2 2027'),
        buyer: String(d.buyer ?? "Levi's"),
        sampling: String(d.sampling ?? 'Proto'),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `${drivePath}/trimsRows`);
  }

  try {
    const pDocs = await fetchAllDriveMatchingDocs(safeDriveId, 'entityProfiles');
    pDocs.forEach((docSnap) => {
      knownProfileIds.push(docSnap.id);
      const d = docSnap.data();
      const prof: EntityProfile = {
        itemLabel: String(d.itemLabel ?? ''),
        bookingDate: String(d.bookingDate ?? ''),
        estReadyDate: String(d.estReadyDate ?? ''),
        actReadyDate: String(d.actReadyDate ?? ''),
        pickupDate: String(d.pickupDate ?? ''),
        eta: String(d.eta ?? ''),
        inhouseDate: String(d.inhouseDate ?? ''),
        piNo: String(d.piNo ?? ''),
        piValue: finiteNum(d.piValue),
        piStatus: (d.piStatus as EntityProfile['piStatus']) || 'Pending',
        piEbsStatus: (d.piEbsStatus as EntityProfile['piEbsStatus']) || 'Pending',
        piEbsRef: String(d.piEbsRef ?? ''),
        paymentStatus: (d.paymentStatus as EntityProfile['paymentStatus']) || 'Pending',
        ttFileName: String(d.ttFileName ?? ''),
        docsShared: (d.docsShared as EntityProfile['docsShared']) || 'No',
        packingListName: String(d.packingListName ?? ''),
        reqMade: Boolean(d.reqMade),
      };
      const name = String(d.entityName ?? '');
      if (d.entityType === 'mill' && name) {
        millProfiles[name] = prof;
      } else if (name) {
        supplierProfiles[name] = prof;
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `${drivePath}/entityProfiles`);
  }

  try {
    const rDocs = await fetchAllDriveMatchingDocs(safeDriveId, 'testReports');
    rDocs.forEach((docSnap) => {
      knownTestReportIds.push(docSnap.id);
      const d = docSnap.data();
      testReportRows.push({
        id: docSnap.id,
        account: (d.account as TestReportRow['account']) || "Levi's",
        rowColor: (d.rowColor as TestReportRow['rowColor']) || 'default',
        buyer: String(d.buyer ?? d.account ?? "Levi's"),
        season: String(d.season ?? 'H2 2027'),
        sampling: String(d.sampling ?? 'Lab Test'),
        poNo: String(d.poNo ?? ''),
        styleName: String(d.styleName ?? ''),
        pc5: String(d.pc5 ?? ''),
        colorwayCode: String(d.colorwayCode ?? ''),
        materialCode: String(d.materialCode ?? ''),
        mill: String(d.mill ?? ''),
        washColor: String(d.washColor ?? ''),
        labName: String(d.labName ?? ''),
        garmentPackage: (d.garmentPackage as TestReportRow['garmentPackage']) || '',
        garmentReportNo: String(d.garmentReportNo ?? ''),
        garmentTestResult: (d.garmentTestResult as TestReportRow['garmentTestResult']) || '',
        garmentReportDate: String(d.garmentReportDate ?? ''),
        garmentReportRemarks: String(d.garmentReportRemarks ?? ''),
        fabricPackage: (d.fabricPackage as TestReportRow['fabricPackage']) || '',
        fabricTestNo: String(d.fabricTestNo ?? ''),
        fabricTestResult: (d.fabricTestResult as TestReportRow['fabricTestResult']) || '',
        fabricReportRemarks: String(d.fabricReportRemarks ?? ''),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `${drivePath}/testReports`);
  }

  try {
    const hDocs = await fetchAllDriveMatchingDocs(safeDriveId, 'history');
    hDocs.forEach((docSnap) => {
      knownHistoryIds.push(docSnap.id);
      const d = docSnap.data();
      historyEvents.push({
        id: docSnap.id,
        timestampIso: String(d.timestampIso ?? new Date().toISOString()),
        actorName: String(d.actorName ?? ownerName ?? 'User'),
        section: (d.section as HistorySection) || 'Workspace',
        action: (d.action as HistoryAction) || 'Edited',
        target: String(d.target ?? ''),
        details: String(d.details ?? ''),
      });
    });
    historyEvents.sort((a, b) => b.timestampIso.localeCompare(a.timestampIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `${drivePath}/history`);
  }

  return {
    hasWorkspaceDoc: true,
    ownerName,
    activePage,
    fabricBulk,
    fabricRows,
    trimsRows,
    testReportRows,
    supplierProfiles,
    millProfiles,
    historyEvents,
    knownFabricIds,
    knownTrimsIds,
    knownProfileIds,
    knownTestReportIds,
    knownHistoryIds,
  };
}

export async function ensureAndSyncNamedDriveHeader(
  driveId: string,
  ownerName: string,
  activePage: PageId,
  bulk: FabricBulkSettings,
  alreadyExists: boolean
): Promise<void> {
  const safeDriveId = sanitizeDocId(driveId);
  const safeOwnerName = clampStr(ownerName.trim() || 'User', 80);
  const drivePath = `drives/${safeDriveId}`;
  const driveRef = doc(db, 'drives', safeDriveId);
  const safePage: PageId = ['fabric', 'trims', 'summary', 'testReports', 'history'].includes(
    activePage
  )
    ? activePage
    : 'fabric';
  const safeQuality = ['Pass / OK', 'Pending QC', 'Minor Issue', 'Hold', 'Reject'].includes(
    bulk.quality
  )
    ? bulk.quality
    : 'Pass / OK';

  const createPayload = {
    driveId: safeDriveId,
    ownerName: safeOwnerName,
    activePage: safePage,
    bulkDate: clampStr(bulk.date, BLUEPRINT_CONSTRAINTS.WORKSPACE.bulkDateMax),
    bulkPersonName: clampStr(
      bulk.personName,
      BLUEPRINT_CONSTRAINTS.WORKSPACE.bulkPersonNameMax
    ),
    bulkAutoQty: Boolean(bulk.autoQty),
    bulkCustomQty: clampStr(bulk.customQty, BLUEPRINT_CONSTRAINTS.WORKSPACE.bulkCustomQtyMax),
    bulkQuality: safeQuality,
    bulkAutoFillOnCheck: Boolean(bulk.autoFillOnCheck),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const updatePayload = {
    ownerName: safeOwnerName,
    activePage: safePage,
    bulkDate: clampStr(bulk.date, BLUEPRINT_CONSTRAINTS.WORKSPACE.bulkDateMax),
    bulkPersonName: clampStr(
      bulk.personName,
      BLUEPRINT_CONSTRAINTS.WORKSPACE.bulkPersonNameMax
    ),
    bulkAutoQty: Boolean(bulk.autoQty),
    bulkCustomQty: clampStr(bulk.customQty, BLUEPRINT_CONSTRAINTS.WORKSPACE.bulkCustomQtyMax),
    bulkQuality: safeQuality,
    bulkAutoFillOnCheck: Boolean(bulk.autoFillOnCheck),
    updatedAt: serverTimestamp(),
  };

  try {
    if (!alreadyExists) {
      await setDoc(driveRef, createPayload);
    } else {
      try {
        await updateDoc(driveRef, updatePayload);
      } catch (err) {
        if (isNotFoundError(err)) {
          await setDoc(driveRef, createPayload);
        } else {
          throw err;
        }
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      alreadyExists ? OperationType.UPDATE : OperationType.CREATE,
      drivePath
    );
  }
}

export function buildDriveHistoryEventPayload(driveId: string, ev: HistoryEvent) {
  const safeDriveId = sanitizeDocId(driveId);
  const validSections: HistorySection[] = [
    'Fabric',
    'Trims',
    'Summary',
    'Test Reports',
    'Import',
    'Cloud Sync',
    'Workspace',
  ];
  const validActions: HistoryAction[] = [
    'Added',
    'Edited',
    'Deleted',
    'Inhouse',
    'Imported',
    'Synced',
    'Bulk Edit',
    'Restored',
  ];
  const safeSection: HistorySection = validSections.includes(ev.section) ? ev.section : 'Workspace';
  const safeAction: HistoryAction = validActions.includes(ev.action) ? ev.action : 'Edited';

  return {
    driveId: safeDriveId,
    actorName: clampStr(
      ev.actorName.trim() || 'User',
      BLUEPRINT_CONSTRAINTS.DRIVE_HISTORY.actorNameMax
    ),
    section: safeSection,
    action: safeAction,
    target: clampStr(ev.target, BLUEPRINT_CONSTRAINTS.DRIVE_HISTORY.targetMax),
    details: clampStr(ev.details, BLUEPRINT_CONSTRAINTS.DRIVE_HISTORY.detailsMax),
    timestampIso: clampStr(
      ev.timestampIso || new Date().toISOString(),
      BLUEPRINT_CONSTRAINTS.DRIVE_HISTORY.timestampIsoMax
    ),
    createdAt: serverTimestamp(),
  };
}

export async function deleteManyNamedDriveDocs(
  driveId: string,
  subcollection: 'fabricRows' | 'trimsRows' | 'testReports' | 'history',
  rowIds: string[],
  knownCloudIds: Set<string>
): Promise<void> {
  const safeDriveId = sanitizeDocId(driveId);
  const targets = Array.from(new Set(rowIds.map(sanitizeDocId))).filter((id) =>
    knownCloudIds.has(id)
  );
  if (targets.length === 0) return;

  const CHUNK_SIZE = 400;
  for (let i = 0; i < targets.length; i += CHUNK_SIZE) {
    const chunk = targets.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const safeId of chunk) {
      batch.delete(doc(db, 'drives', safeDriveId, subcollection, safeId));
    }
    try {
      await batch.commit();
      for (const safeId of chunk) knownCloudIds.delete(safeId);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `drives/${safeDriveId}/${subcollection}`);
    }
  }
}

export async function clearNamedDriveHistoryFromCloud(
  driveId: string,
  eventIds: string[],
  knownHistoryIds: Set<string>
): Promise<void> {
  return deleteManyNamedDriveDocs(driveId, 'history', eventIds, knownHistoryIds);
}

export interface NamedDriveSyncParams {
  driveId: string;
  ownerName: string;
  activePage: PageId;
  bulk: FabricBulkSettings;
  hasWorkspaceDoc: boolean;
  syncHeader?: boolean;
  fabricRows: FabricRow[];
  trimsRows: TrimsRow[];
  testReportRows: TestReportRow[];
  supplierProfiles: Record<string, EntityProfile>;
  millProfiles: Record<string, EntityProfile>;
  historyEvents?: HistoryEvent[];
  knownFabricIds: Set<string>;
  knownTrimsIds: Set<string>;
  knownProfileIds: Set<string>;
  knownTestReportIds: Set<string>;
  knownHistoryIds: Set<string>;
  fabricIdsToDelete?: string[];
  trimsIdsToDelete?: string[];
  testReportIdsToDelete?: string[];
}

export async function syncNamedDriveWorkspaceToCloud({
  driveId,
  ownerName,
  activePage,
  bulk,
  hasWorkspaceDoc,
  syncHeader = true,
  fabricRows,
  trimsRows,
  testReportRows,
  supplierProfiles,
  millProfiles,
  historyEvents = [],
  knownFabricIds,
  knownTrimsIds,
  knownProfileIds,
  knownTestReportIds,
  knownHistoryIds,
  fabricIdsToDelete = [],
  trimsIdsToDelete = [],
  testReportIdsToDelete = [],
}: NamedDriveSyncParams): Promise<number> {
  const safeDriveId = sanitizeDocId(driveId);
  let totalSynced = 0;

  if (!hasWorkspaceDoc || syncHeader) {
    await ensureAndSyncNamedDriveHeader(safeDriveId, ownerName, activePage, bulk, hasWorkspaceDoc);
    totalSynced += 1;
  }

  if (fabricIdsToDelete.length > 0) {
    await deleteManyNamedDriveDocs(safeDriveId, 'fabricRows', fabricIdsToDelete, knownFabricIds);
  }
  if (trimsIdsToDelete.length > 0) {
    await deleteManyNamedDriveDocs(safeDriveId, 'trimsRows', trimsIdsToDelete, knownTrimsIds);
  }
  if (testReportIdsToDelete.length > 0) {
    await deleteManyNamedDriveDocs(
      safeDriveId,
      'testReports',
      testReportIdsToDelete,
      knownTestReportIds
    );
  }

  type WriteOp = {
    applyToBatch: (batch: ReturnType<typeof writeBatch>) => void;
    markKnown: () => void;
    fallbackSingle: () => Promise<void>;
  };

  const ops: WriteOp[] = [];

  for (const r of fabricRows) {
    const safeId = sanitizeDocId(r.id);
    const ref = doc(db, 'drives', safeDriveId, 'fabricRows', safeId);
    const isCreate = !knownFabricIds.has(safeId);
    ops.push({
      applyToBatch: (b) => {
        if (isCreate) b.set(ref, buildFabricRowPayload(safeDriveId, r, true));
        else b.update(ref, buildFabricRowPayload(safeDriveId, r, false));
      },
      markKnown: () => knownFabricIds.add(safeId),
      fallbackSingle: async () => {
        try {
          if (knownFabricIds.has(safeId)) {
            try {
              await updateDoc(ref, buildFabricRowPayload(safeDriveId, r, false));
            } catch (err) {
              if (isNotFoundError(err)) {
                await setDoc(ref, buildFabricRowPayload(safeDriveId, r, true));
              } else {
                throw err;
              }
            }
          } else {
            await setDoc(ref, buildFabricRowPayload(safeDriveId, r, true));
          }
          knownFabricIds.add(safeId);
        } catch (error) {
          handleFirestoreError(
            error,
            knownFabricIds.has(safeId) ? OperationType.UPDATE : OperationType.CREATE,
            `drives/${safeDriveId}/fabricRows/${safeId}`
          );
        }
      },
    });
  }

  for (const r of trimsRows) {
    const safeId = sanitizeDocId(r.id);
    const ref = doc(db, 'drives', safeDriveId, 'trimsRows', safeId);
    const isCreate = !knownTrimsIds.has(safeId);
    ops.push({
      applyToBatch: (b) => {
        if (isCreate) b.set(ref, buildTrimsRowPayload(safeDriveId, r, true));
        else b.update(ref, buildTrimsRowPayload(safeDriveId, r, false));
      },
      markKnown: () => knownTrimsIds.add(safeId),
      fallbackSingle: async () => {
        try {
          if (knownTrimsIds.has(safeId)) {
            try {
              await updateDoc(ref, buildTrimsRowPayload(safeDriveId, r, false));
            } catch (err) {
              if (isNotFoundError(err)) {
                await setDoc(ref, buildTrimsRowPayload(safeDriveId, r, true));
              } else {
                throw err;
              }
            }
          } else {
            await setDoc(ref, buildTrimsRowPayload(safeDriveId, r, true));
          }
          knownTrimsIds.add(safeId);
        } catch (error) {
          handleFirestoreError(
            error,
            knownTrimsIds.has(safeId) ? OperationType.UPDATE : OperationType.CREATE,
            `drives/${safeDriveId}/trimsRows/${safeId}`
          );
        }
      },
    });
  }

  for (const r of testReportRows) {
    const safeId = sanitizeDocId(r.id);
    const ref = doc(db, 'drives', safeDriveId, 'testReports', safeId);
    const isCreate = !knownTestReportIds.has(safeId);
    ops.push({
      applyToBatch: (b) => {
        if (isCreate) b.set(ref, buildTestReportPayload(safeDriveId, r, true));
        else b.update(ref, buildTestReportPayload(safeDriveId, r, false));
      },
      markKnown: () => knownTestReportIds.add(safeId),
      fallbackSingle: async () => {
        try {
          if (knownTestReportIds.has(safeId)) {
            try {
              await updateDoc(ref, buildTestReportPayload(safeDriveId, r, false));
            } catch (err) {
              if (isNotFoundError(err)) {
                await setDoc(ref, buildTestReportPayload(safeDriveId, r, true));
              } else {
                throw err;
              }
            }
          } else {
            await setDoc(ref, buildTestReportPayload(safeDriveId, r, true));
          }
          knownTestReportIds.add(safeId);
        } catch (error) {
          handleFirestoreError(
            error,
            knownTestReportIds.has(safeId) ? OperationType.UPDATE : OperationType.CREATE,
            `drives/${safeDriveId}/testReports/${safeId}`
          );
        }
      },
    });
  }

  for (const [supName, prof] of Object.entries(supplierProfiles)) {
    const trimmed = supName.trim();
    if (!trimmed) continue;
    const safeId = makeProfileDocId('supplier', trimmed);
    const ref = doc(db, 'drives', safeDriveId, 'entityProfiles', safeId);
    const isCreate = !knownProfileIds.has(safeId);
    ops.push({
      applyToBatch: (b) => {
        if (isCreate) b.set(ref, buildEntityProfilePayload(safeDriveId, 'supplier', trimmed, prof, true));
        else b.update(ref, buildEntityProfilePayload(safeDriveId, 'supplier', trimmed, prof, false));
      },
      markKnown: () => knownProfileIds.add(safeId),
      fallbackSingle: async () => {
        try {
          if (knownProfileIds.has(safeId)) {
            try {
              await updateDoc(
                ref,
                buildEntityProfilePayload(safeDriveId, 'supplier', trimmed, prof, false)
              );
            } catch (err) {
              if (isNotFoundError(err)) {
                await setDoc(
                  ref,
                  buildEntityProfilePayload(safeDriveId, 'supplier', trimmed, prof, true)
                );
              } else {
                throw err;
              }
            }
          } else {
            await setDoc(
              ref,
              buildEntityProfilePayload(safeDriveId, 'supplier', trimmed, prof, true)
            );
          }
          knownProfileIds.add(safeId);
        } catch (error) {
          handleFirestoreError(
            error,
            knownProfileIds.has(safeId) ? OperationType.UPDATE : OperationType.CREATE,
            `drives/${safeDriveId}/entityProfiles/${safeId}`
          );
        }
      },
    });
  }

  for (const [millName, prof] of Object.entries(millProfiles)) {
    const trimmed = millName.trim();
    if (!trimmed) continue;
    const safeId = makeProfileDocId('mill', trimmed);
    const ref = doc(db, 'drives', safeDriveId, 'entityProfiles', safeId);
    const isCreate = !knownProfileIds.has(safeId);
    ops.push({
      applyToBatch: (b) => {
        if (isCreate) b.set(ref, buildEntityProfilePayload(safeDriveId, 'mill', trimmed, prof, true));
        else b.update(ref, buildEntityProfilePayload(safeDriveId, 'mill', trimmed, prof, false));
      },
      markKnown: () => knownProfileIds.add(safeId),
      fallbackSingle: async () => {
        try {
          if (knownProfileIds.has(safeId)) {
            try {
              await updateDoc(
                ref,
                buildEntityProfilePayload(safeDriveId, 'mill', trimmed, prof, false)
              );
            } catch (err) {
              if (isNotFoundError(err)) {
                await setDoc(
                  ref,
                  buildEntityProfilePayload(safeDriveId, 'mill', trimmed, prof, true)
                );
              } else {
                throw err;
              }
            }
          } else {
            await setDoc(ref, buildEntityProfilePayload(safeDriveId, 'mill', trimmed, prof, true));
          }
          knownProfileIds.add(safeId);
        } catch (error) {
          handleFirestoreError(
            error,
            knownProfileIds.has(safeId) ? OperationType.UPDATE : OperationType.CREATE,
            `drives/${safeDriveId}/entityProfiles/${safeId}`
          );
        }
      },
    });
  }

  // Append-only History events (allow create only; never update)
  for (const ev of historyEvents) {
    const safeId = sanitizeDocId(ev.id);
    if (knownHistoryIds.has(safeId)) continue;
    const ref = doc(db, 'drives', safeDriveId, 'history', safeId);
    ops.push({
      applyToBatch: (b) => {
        b.set(ref, buildDriveHistoryEventPayload(safeDriveId, ev));
      },
      markKnown: () => knownHistoryIds.add(safeId),
      fallbackSingle: async () => {
        if (knownHistoryIds.has(safeId)) return;
        try {
          await setDoc(ref, buildDriveHistoryEventPayload(safeDriveId, ev));
          knownHistoryIds.add(safeId);
        } catch (error) {
          handleFirestoreError(
            error,
            OperationType.CREATE,
            `drives/${safeDriveId}/history/${safeId}`
          );
        }
      },
    });
  }

  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) {
      op.applyToBatch(batch);
    }
    try {
      await batch.commit();
      for (const op of chunk) op.markKnown();
      totalSynced += chunk.length;
    } catch (error) {
      if (isNotFoundError(error)) {
        for (const op of chunk) {
          await op.fallbackSingle();
          totalSynced += 1;
        }
      } else {
        handleFirestoreError(error, OperationType.WRITE, `drives/${safeDriveId}`);
      }
    }
  }

  return totalSynced;
}
