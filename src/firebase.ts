import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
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
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  EntityProfile,
  EntityType,
  FabricBulkSettings,
  FabricRow,
  PageId,
  TrimsRow,
} from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestoreInstance();
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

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
} as const;

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').slice(0, maxLen);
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

// 4. Authentication Helpers (Google Popup Sign-In)
export { onAuthStateChanged, type User };

export async function signInWithGooglePopup(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutFromFirebase(): Promise<void> {
  await signOut(auth);
}

// 5. Cloud Workspace Reading & Targeted Sync Operations
export interface CloudWorkspaceSnapshot {
  hasWorkspaceDoc: boolean;
  activePage?: PageId;
  fabricBulk?: FabricBulkSettings;
  fabricRows: FabricRow[];
  trimsRows: TrimsRow[];
  supplierProfiles: Record<string, EntityProfile>;
  millProfiles: Record<string, EntityProfile>;
  knownFabricIds: string[];
  knownTrimsIds: string[];
  knownProfileIds: string[];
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
      supplierProfiles: {},
      millProfiles: {},
      knownFabricIds: [],
      knownTrimsIds: [],
      knownProfileIds: [],
    };
  }

  const fabricRows: FabricRow[] = [];
  const trimsRows: TrimsRow[] = [];
  const supplierProfiles: Record<string, EntityProfile> = {};
  const millProfiles: Record<string, EntityProfile> = {};
  const knownFabricIds: string[] = [];
  const knownTrimsIds: string[] = [];
  const knownProfileIds: string[] = [];

  const fabricPath = `workspaces/${uid}/fabricRows`;
  try {
    const fq = query(
      collection(db, 'workspaces', uid, 'fabricRows'),
      where('ownerId', '==', uid),
      where('workspaceId', '==', uid),
      limit(100)
    );
    const fSnap = await getDocs(fq);
    fSnap.forEach((docSnap) => {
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
        bookingQty: Number(d.bookingQty) || 0,
        update: String(d.update ?? ''),
        readyDate: String(d.readyDate ?? ''),
        inhouseDate: String(d.inhouseDate ?? ''),
        receivedBy: String(d.receivedBy ?? ''),
        receivingQty: d.hasReceivingQty ? Number(d.receivingQty) || 0 : '',
        receivingQuality: (d.receivingQuality as FabricRow['receivingQuality']) || 'Pending QC',
        rowColor: (d.rowColor as FabricRow['rowColor']) || 'default',
        season: String(d.season ?? 'H2 2027'),
        buyer: String(d.buyer ?? "Levi's"),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, fabricPath);
  }

  const trimsPath = `workspaces/${uid}/trimsRows`;
  try {
    const tq = query(
      collection(db, 'workspaces', uid, 'trimsRows'),
      where('ownerId', '==', uid),
      where('workspaceId', '==', uid),
      limit(100)
    );
    const tSnap = await getDocs(tq);
    tSnap.forEach((docSnap) => {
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
        gmtsQty: Number(d.gmtsQty) || 0,
        qtyPerGmts: Number(d.qtyPerGmts) || 0,
        qty: Number(d.qty) || 0,
        estBookingQty: Number(d.estBookingQty) || 0,
        actBookingQty: Number(d.actBookingQty) || 0,
        storeComments: String(d.storeComments ?? ''),
        bookingDate: String(d.bookingDate ?? ''),
        rowColor: (d.rowColor as TrimsRow['rowColor']) || 'default',
        season: String(d.season ?? 'H2 2027'),
        buyer: String(d.buyer ?? "Levi's"),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, trimsPath);
  }

  const profilesPath = `workspaces/${uid}/entityProfiles`;
  try {
    const pq = query(
      collection(db, 'workspaces', uid, 'entityProfiles'),
      where('ownerId', '==', uid),
      where('workspaceId', '==', uid),
      limit(100)
    );
    const pSnap = await getDocs(pq);
    pSnap.forEach((docSnap) => {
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
        piValue: Number(d.piValue) || 0,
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

  return {
    hasWorkspaceDoc: true,
    activePage,
    fabricBulk,
    fabricRows,
    trimsRows,
    supplierProfiles,
    millProfiles,
    knownFabricIds,
    knownTrimsIds,
    knownProfileIds,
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
  const safePage: PageId = ['fabric', 'trims', 'summary'].includes(activePage)
    ? activePage
    : 'fabric';
  const safeQuality = ['Pass / OK', 'Pending QC', 'Minor Issue', 'Hold', 'Reject'].includes(
    bulk.quality
  )
    ? bulk.quality
    : 'Pass / OK';

  try {
    if (!alreadyExists) {
      await setDoc(wsRef, {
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
      });
    } else {
      await updateDoc(wsRef, {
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
      });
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
    bookingQty: Number(r.bookingQty) || 0,
    update: clampStr(r.update, BLUEPRINT_CONSTRAINTS.FABRIC.updateMax),
    readyDate: clampStr(r.readyDate, BLUEPRINT_CONSTRAINTS.FABRIC.readyDateMax),
    inhouseDate: clampStr(r.inhouseDate, BLUEPRINT_CONSTRAINTS.FABRIC.inhouseDateMax),
    receivedBy: clampStr(r.receivedBy, BLUEPRINT_CONSTRAINTS.FABRIC.receivedByMax),
    receivingQty: hasRec ? Number(r.receivingQty) || 0 : 0,
    hasReceivingQty: Boolean(hasRec),
    receivingQuality: safeQuality,
    rowColor: safeColor,
    season: clampStr(r.season || 'H2 2027', BLUEPRINT_CONSTRAINTS.FABRIC.seasonMax),
    buyer: clampStr(r.buyer || "Levi's", BLUEPRINT_CONSTRAINTS.FABRIC.buyerMax),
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
    gmtsQty: Number(r.gmtsQty) || 0,
    qtyPerGmts: Number(r.qtyPerGmts) || 0,
    qty: Number(r.qty) || 0,
    estBookingQty: Number(r.estBookingQty) || 0,
    actBookingQty: Number(r.actBookingQty) || 0,
    storeComments: clampStr(r.storeComments, BLUEPRINT_CONSTRAINTS.TRIMS.storeCommentsMax),
    bookingDate: clampStr(r.bookingDate, BLUEPRINT_CONSTRAINTS.TRIMS.bookingDateMax),
    rowColor: safeColor,
    season: clampStr(r.season || 'H2 2027', BLUEPRINT_CONSTRAINTS.TRIMS.seasonMax),
    buyer: clampStr(r.buyer || "Levi's", BLUEPRINT_CONSTRAINTS.TRIMS.buyerMax),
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
    piValue: Number(p.piValue) || 0,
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
      await updateDoc(ref, buildFabricRowPayload(uid, row, false));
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
      await updateDoc(ref, buildTrimsRowPayload(uid, row, false));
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
      await updateDoc(ref, buildEntityProfilePayload(uid, entityType, entityName, profile, false));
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

/**
 * Explicit user-triggered Cloud Snapshot Sync (bounded <= 10 docs per batch in compliance with Quota Efficiency).
 */
export async function syncStarterBatchToCloud(
  uid: string,
  activePage: PageId,
  bulk: FabricBulkSettings,
  hasWorkspaceDoc: boolean,
  fabricRows: FabricRow[],
  trimsRows: TrimsRow[],
  millProfiles: Record<string, EntityProfile>,
  knownFabricIds: Set<string>,
  knownTrimsIds: Set<string>,
  knownProfileIds: Set<string>
): Promise<number> {
  // 1. Ensure parent workspace doc exists first so Master Gate passes on subcollection writes
  await ensureAndSyncWorkspaceHeader(uid, activePage, bulk, hasWorkspaceDoc);

  // 2. Write a bounded batch of up to 9 core records (total <= 10 docs with workspace header)
  const batch = writeBatch(db);
  let count = 1;

  for (const r of fabricRows.slice(0, 4)) {
    const safeId = sanitizeDocId(r.id);
    const ref = doc(db, 'workspaces', uid, 'fabricRows', safeId);
    const isCreate = !knownFabricIds.has(safeId);
    if (isCreate) {
      batch.set(ref, buildFabricRowPayload(uid, r, true));
    } else {
      batch.update(ref, buildFabricRowPayload(uid, r, false));
    }
    knownFabricIds.add(safeId);
    count++;
  }

  for (const r of trimsRows.slice(0, 3)) {
    const safeId = sanitizeDocId(r.id);
    const ref = doc(db, 'workspaces', uid, 'trimsRows', safeId);
    const isCreate = !knownTrimsIds.has(safeId);
    if (isCreate) {
      batch.set(ref, buildTrimsRowPayload(uid, r, true));
    } else {
      batch.update(ref, buildTrimsRowPayload(uid, r, false));
    }
    knownTrimsIds.add(safeId);
    count++;
  }

  for (const [millName, prof] of Object.entries(millProfiles).slice(0, 2)) {
    const safeId = makeProfileDocId('mill', millName);
    const ref = doc(db, 'workspaces', uid, 'entityProfiles', safeId);
    const isCreate = !knownProfileIds.has(safeId);
    if (isCreate) {
      batch.set(ref, buildEntityProfilePayload(uid, 'mill', millName, prof, true));
    } else {
      batch.update(ref, buildEntityProfilePayload(uid, 'mill', millName, prof, false));
    }
    knownProfileIds.add(safeId);
    count++;
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${uid}`);
  }

  return count;
}
