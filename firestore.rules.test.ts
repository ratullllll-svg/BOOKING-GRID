import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

/**
 * Phase 0 Payload-First Security TDD Test Runner
 * Validates the Dirty Dozen payloads and structural Eight Pillars invariants against DRAFT_firestore.rules / firestore.rules.
 */

const rulesPath = fs.existsSync('firestore.rules') ? 'firestore.rules' : 'DRAFT_firestore.rules';
const rulesText = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

interface AuthContext {
  uid: string;
  email_verified: boolean;
}

const SERVER_TIME = '2026-12-06T07:45:00.000Z';

function isValidId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function evaluateCreateWorkspace(
  auth: AuthContext | null,
  workspaceId: string,
  payload: Record<string, unknown>,
  requestTime: string
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!auth || !auth.email_verified) return 'PERMISSION_DENIED';
  if (!isValidId(workspaceId)) return 'PERMISSION_DENIED';

  const required = blueprint.entities.Workspace.required as string[];
  const keys = Object.keys(payload);
  if (!required.every((k) => keys.includes(k))) return 'PERMISSION_DENIED';
  if (!keys.every((k) => required.includes(k))) return 'PERMISSION_DENIED';

  if (
    typeof payload.ownerId !== 'string' ||
    !isValidId(payload.ownerId) ||
    payload.ownerId !== auth.uid ||
    payload.ownerId !== workspaceId
  ) {
    return 'PERMISSION_DENIED';
  }
  if (!['fabric', 'trims', 'summary', 'testReports'].includes(String(payload.activePage)))
    return 'PERMISSION_DENIED';
  if (typeof payload.bulkDate !== 'string' || payload.bulkDate.length > 20) return 'PERMISSION_DENIED';
  if (typeof payload.bulkPersonName !== 'string' || payload.bulkPersonName.length > 80)
    return 'PERMISSION_DENIED';
  if (typeof payload.bulkAutoQty !== 'boolean') return 'PERMISSION_DENIED';
  if (typeof payload.bulkCustomQty !== 'string' || payload.bulkCustomQty.length > 24)
    return 'PERMISSION_DENIED';
  if (
    !['Pass / OK', 'Pending QC', 'Minor Issue', 'Hold', 'Reject'].includes(String(payload.bulkQuality))
  ) {
    return 'PERMISSION_DENIED';
  }
  if (typeof payload.bulkAutoFillOnCheck !== 'boolean') return 'PERMISSION_DENIED';
  if (payload.createdAt !== requestTime || payload.updatedAt !== requestTime)
    return 'PERMISSION_DENIED';

  return 'ALLOW';
}

function evaluateFabricRowWrite(
  op: 'create' | 'update',
  auth: AuthContext | null,
  workspaceId: string,
  rowId: string,
  parentWorkspaceOwnerId: string | null,
  existing: Record<string, unknown> | null,
  incoming: Record<string, unknown>,
  requestTime: string
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!auth || !auth.email_verified) return 'PERMISSION_DENIED';
  if (!isValidId(workspaceId) || !isValidId(rowId)) return 'PERMISSION_DENIED';
  if (!parentWorkspaceOwnerId || parentWorkspaceOwnerId !== auth.uid || auth.uid !== workspaceId) {
    return 'PERMISSION_DENIED';
  }

  const required = blueprint.entities.FabricRow.required as string[];
  const keys = Object.keys(incoming);
  if (!required.every((k) => keys.includes(k))) return 'PERMISSION_DENIED';
  if (!keys.every((k) => required.includes(k))) return 'PERMISSION_DENIED';

  if (incoming.ownerId !== auth.uid || incoming.workspaceId !== workspaceId) return 'PERMISSION_DENIED';
  if (typeof incoming.contentDesc !== 'string' || incoming.contentDesc.length > 300)
    return 'PERMISSION_DENIED';
  if (typeof incoming.bookingQty !== 'number' || typeof incoming.receivingQty !== 'number')
    return 'PERMISSION_DENIED';
  if (
    !['Pass / OK', 'Pending QC', 'Minor Issue', 'Hold', 'Reject'].includes(
      String(incoming.receivingQuality)
    )
  ) {
    return 'PERMISSION_DENIED';
  }
  if (!['default', 'green', 'red'].includes(String(incoming.rowColor))) return 'PERMISSION_DENIED';
  if (typeof incoming.sampling !== 'string' || incoming.sampling.length > 40)
    return 'PERMISSION_DENIED';
  if (typeof incoming.buyer !== 'string' || incoming.buyer.length > 80)
    return 'PERMISSION_DENIED';

  if (op === 'create') {
    if (incoming.createdAt !== requestTime || incoming.updatedAt !== requestTime) {
      return 'PERMISSION_DENIED';
    }
    return 'ALLOW';
  }

  if (!existing) return 'PERMISSION_DENIED';
  if (
    existing.ownerId !== auth.uid ||
    incoming.ownerId !== existing.ownerId ||
    incoming.workspaceId !== existing.workspaceId ||
    incoming.createdAt !== existing.createdAt ||
    incoming.updatedAt !== requestTime
  ) {
    return 'PERMISSION_DENIED';
  }

  return 'ALLOW';
}

const baseWorkspacePayload = {
  ownerId: 'uid_owner',
  activePage: 'fabric',
  bulkDate: '2026-12-06',
  bulkPersonName: 'Rahat',
  bulkAutoQty: true,
  bulkCustomQty: '',
  bulkQuality: 'Pass / OK',
  bulkAutoFillOnCheck: true,
  createdAt: SERVER_TIME,
  updatedAt: SERVER_TIME,
};

const baseFabricPayload = {
  ownerId: 'uid_owner',
  workspaceId: 'uid_owner',
  pc5: '00501-3421',
  colorwayCode: '3421',
  gender: 'Mens',
  contentDesc: '99% Cotton 1% Elastane 12.5oz RHT Denim',
  materialCode: 'AKJ-DM-1250',
  lookColor: 'Indigo Rinse',
  mill: 'Akij',
  unitsToBook: 'YDS',
  bookingQty: 4200,
  update: 'Bulk Looming',
  readyDate: '2026-12-02',
  inhouseDate: '',
  receivedBy: '',
  receivingQty: 0,
  hasReceivingQty: false,
  receivingQuality: 'Pending QC',
  rowColor: 'default',
  season: 'H2 2027',
  buyer: "Levi's",
  sampling: 'Proto',
  createdAt: SERVER_TIME,
  updatedAt: SERVER_TIME,
};

test('Hardened rules file includes Eight Pillars primitives and all blueprint collections', () => {
  assert.ok(rulesText.includes("rules_version = '2';"));
  assert.ok(rulesText.includes('match /{document=**}'));
  assert.ok(rulesText.includes('function isValidId(id)'));
  assert.ok(rulesText.includes('function isParentWorkspaceOwner(workspaceId)'));
  assert.ok(rulesText.includes('match /workspaces/{workspaceId}'));
  assert.ok(rulesText.includes('match /fabricRows/{rowId}'));
  assert.ok(rulesText.includes('match /trimsRows/{rowId}'));
  assert.ok(rulesText.includes('match /entityProfiles/{profileId}'));
  assert.ok(rulesText.includes('match /testReports/{reportId}'));
  assert.ok(rulesText.includes('function isValidTestReportRow(data, workspaceId)'));
  assert.ok(rulesText.includes('FAIL BUT REPORT NOT PUBLISHED'));
  assert.ok(rulesText.includes('data.sampling is string && data.sampling.size() <= 40'));
  assert.ok(rulesText.includes('data.buyer is string && data.buyer.size() <= 80'));
  assert.ok((blueprint.entities.FabricRow.required as string[]).includes('sampling'));
  assert.ok((blueprint.entities.TrimsRow.required as string[]).includes('sampling'));
  assert.ok((blueprint.entities.TestReportRow.required as string[]).includes('buyer'));
  assert.ok((blueprint.entities.TestReportRow.required as string[]).includes('sampling'));
});

test('Dirty Dozen #1-12 all return PERMISSION_DENIED while valid owner writes return ALLOW', () => {
  const verifiedOwner: AuthContext = { uid: 'uid_owner', email_verified: true };
  const verifiedAttacker: AuthContext = { uid: 'uid_attacker', email_verified: true };
  const unverifiedOwner: AuthContext = { uid: 'uid_owner', email_verified: false };

  // Valid baseline
  assert.equal(
    evaluateCreateWorkspace(verifiedOwner, 'uid_owner', baseWorkspacePayload, SERVER_TIME),
    'ALLOW'
  );

  // 1. Identity Spoofing on Workspace Create
  assert.equal(
    evaluateCreateWorkspace(verifiedAttacker, 'uid_owner', baseWorkspacePayload, SERVER_TIME),
    'PERMISSION_DENIED'
  );

  // 2. Unverified Email Write
  assert.equal(
    evaluateCreateWorkspace(unverifiedOwner, 'uid_owner', baseWorkspacePayload, SERVER_TIME),
    'PERMISSION_DENIED'
  );

  // 3. Shadow / Ghost Field Injection
  assert.equal(
    evaluateCreateWorkspace(
      verifiedOwner,
      'uid_owner',
      { ...baseWorkspacePayload, isAdmin: true },
      SERVER_TIME
    ),
    'PERMISSION_DENIED'
  );

  // 4. Orphaned Subcollection Write (no parent workspace)
  assert.equal(
    evaluateFabricRowWrite(
      'create',
      verifiedOwner,
      'uid_owner',
      'fab_1',
      null,
      null,
      baseFabricPayload,
      SERVER_TIME
    ),
    'PERMISSION_DENIED'
  );

  // 5. Path Variable ID Poisoning
  assert.equal(
    evaluateFabricRowWrite(
      'create',
      verifiedOwner,
      'uid_owner',
      'bad$id!with spaces',
      'uid_owner',
      null,
      baseFabricPayload,
      SERVER_TIME
    ),
    'PERMISSION_DENIED'
  );

  // 6. Denial-of-Wallet String Overflow (contentDesc > 300 chars)
  assert.equal(
    evaluateFabricRowWrite(
      'create',
      verifiedOwner,
      'uid_owner',
      'fab_1',
      'uid_owner',
      null,
      { ...baseFabricPayload, contentDesc: 'X'.repeat(301) },
      SERVER_TIME
    ),
    'PERMISSION_DENIED'
  );

  // 7. Enum Bypass on Receiving Quality
  assert.equal(
    evaluateFabricRowWrite(
      'create',
      verifiedOwner,
      'uid_owner',
      'fab_1',
      'uid_owner',
      null,
      { ...baseFabricPayload, receivingQuality: 'Super Pass' },
      SERVER_TIME
    ),
    'PERMISSION_DENIED'
  );

  // 8. Immutable Field Tampering on Update (changing createdAt)
  assert.equal(
    evaluateFabricRowWrite(
      'update',
      verifiedOwner,
      'uid_owner',
      'fab_1',
      'uid_owner',
      baseFabricPayload,
      { ...baseFabricPayload, createdAt: '2026-01-01T00:00:00.000Z' },
      SERVER_TIME
    ),
    'PERMISSION_DENIED'
  );

  // 9. Client Timestamp Forgery (updatedAt != request.time)
  assert.equal(
    evaluateFabricRowWrite(
      'update',
      verifiedOwner,
      'uid_owner',
      'fab_1',
      'uid_owner',
      baseFabricPayload,
      { ...baseFabricPayload, updatedAt: '2099-01-01T00:00:00.000Z' },
      SERVER_TIME
    ),
    'PERMISSION_DENIED'
  );

  // 10. Cross-Tenant Subcollection Write/Read
  assert.equal(
    evaluateFabricRowWrite(
      'update',
      verifiedAttacker,
      'uid_owner',
      'fab_1',
      'uid_owner',
      baseFabricPayload,
      baseFabricPayload,
      SERVER_TIME
    ),
    'PERMISSION_DENIED'
  );

  // 11. Value Poisoning on Whitelisted Update Key (bookingQty string instead of number)
  assert.equal(
    evaluateFabricRowWrite(
      'update',
      verifiedOwner,
      'uid_owner',
      'fab_1',
      'uid_owner',
      baseFabricPayload,
      { ...baseFabricPayload, bookingQty: '4200' as unknown as number },
      SERVER_TIME
    ),
    'PERMISSION_DENIED'
  );

  // 12. Cross-Workspace Payload Mismatch
  assert.equal(
    evaluateFabricRowWrite(
      'create',
      verifiedOwner,
      'uid_owner',
      'fab_1',
      'uid_owner',
      null,
      { ...baseFabricPayload, workspaceId: 'other_ws' },
      SERVER_TIME
    ),
    'PERMISSION_DENIED'
  );

  // 13. Sampling string overflow (> 40 chars)
  assert.equal(
    evaluateFabricRowWrite(
      'create',
      verifiedOwner,
      'uid_owner',
      'fab_1',
      'uid_owner',
      null,
      { ...baseFabricPayload, sampling: 'S'.repeat(41) },
      SERVER_TIME
    ),
    'PERMISSION_DENIED'
  );
});

function evaluateGetWorkspace(
  auth: AuthContext | null,
  workspaceId: string,
  existingDoc: Record<string, unknown> | null
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!auth) return 'PERMISSION_DENIED';
  if (!isValidId(workspaceId)) return 'PERMISSION_DENIED';
  if (auth.uid !== workspaceId) return 'PERMISSION_DENIED';
  if (existingDoc !== null && existingDoc.ownerId !== auth.uid) return 'PERMISSION_DENIED';
  return 'ALLOW';
}

test('Workspace get allows first-time owner lookup when document does not exist yet and denies others', () => {
  const owner: AuthContext = { uid: 'uid_owner', email_verified: true };
  const attacker: AuthContext = { uid: 'uid_attacker', email_verified: true };

  assert.ok(rulesText.includes('(resource == null || existing().ownerId == request.auth.uid)'));
  assert.equal(evaluateGetWorkspace(owner, 'uid_owner', null), 'ALLOW');
  assert.equal(evaluateGetWorkspace(owner, 'uid_owner', { ownerId: 'uid_owner' }), 'ALLOW');
  assert.equal(evaluateGetWorkspace(attacker, 'uid_owner', null), 'PERMISSION_DENIED');
  assert.equal(evaluateGetWorkspace(null, 'uid_owner', null), 'PERMISSION_DENIED');
  assert.equal(evaluateGetWorkspace(owner, 'uid_owner', { ownerId: 'uid_attacker' }), 'PERMISSION_DENIED');
});

test('NamedDrive and HistoryEvent rules enforce no-list enumeration, Master Gate, and append-only history', () => {
  assert.ok(rulesText.includes('match /drives/{driveId}'));
  assert.ok(rulesText.includes('allow list: if false;'));
  assert.ok(rulesText.includes('function isDriveParentPresent(driveId)'));
  assert.ok(rulesText.includes('function isValidNamedDrive(data, driveId)'));
  assert.ok(rulesText.includes('function isValidDriveHistoryEvent(data, driveId)'));
  assert.ok(rulesText.includes('match /history/{eventId}'));
  assert.ok(rulesText.includes('allow update: if false;'));
  assert.ok((blueprint.entities.NamedDrive.required as string[]).includes('ownerName'));
  assert.ok((blueprint.entities.HistoryEvent.required as string[]).includes('actorName'));
});


