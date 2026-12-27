import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDemoData } from '../data/demoData';
import type { FabricRow, TestReportRow, TrimsRow } from '../types';
import {
  makeNamedDriveId,
  mergeHistoryEvents,
  mergeWorkspaceState,
  sanitizePersistedWorkspace,
  upsertCoalescedHistoryEvent,
} from './workspaceSync';

function makeFabric(id: string, overrides: Partial<FabricRow> = {}): FabricRow {
  return {
    id,
    rowColor: 'default',
    season: 'H2 2027',
    buyer: "Levi's",
    sampling: 'Proto',
    pc5: '00501-0001',
    colorwayCode: '0001',
    gender: 'Mens',
    contentDesc: '100% Cotton',
    materialCode: `MAT-${id}`,
    lookColor: 'Indigo',
    mill: 'Akij',
    unitsToBook: 'YDS',
    bookingQty: 1500,
    update: 'Open',
    readyDate: '',
    inhouseDate: '',
    receivedBy: '',
    receivingQty: '',
    receivingQuality: 'Pending QC',
    ...overrides,
  };
}

function makeTrims(id: string, overrides: Partial<TrimsRow> = {}): TrimsRow {
  return {
    id,
    rowColor: 'default',
    season: 'S3 2027',
    buyer: "Levi's",
    sampling: 'PP',
    supplier: 'YKK',
    itemName: 'ZIPPER',
    itemCode: `IC-${id}`,
    materialDesc: 'Brass Zip',
    color: 'Black',
    gender: 'Mens',
    measurement: '14cm',
    gmtsQty: 1000,
    qtyPerGmts: 1,
    qty: 1000,
    estBookingQty: 1050,
    actBookingQty: 1050,
    storeComments: '',
    bookingDate: '2026-11-02',
    ...overrides,
  };
}

function makeReport(id: string, overrides: Partial<TestReportRow> = {}): TestReportRow {
  return {
    id,
    account: "Levi's",
    rowColor: 'default',
    buyer: "Levi's",
    season: 'H2 2027',
    sampling: 'Lab Test',
    poNo: 'PO-1',
    styleName: '501',
    pc5: '00501-0001',
    colorwayCode: '0001',
    materialCode: 'MAT-1',
    mill: 'Akij',
    washColor: 'Indigo',
    labName: 'BV',
    garmentPackage: 'FULL TEST',
    garmentReportNo: 'R-1',
    garmentTestResult: 'ACCEPTED',
    garmentReportDate: '2026-12-01',
    garmentReportRemarks: '',
    fabricPackage: 'FULL TEST',
    fabricTestNo: 'F-1',
    fabricTestResult: 'ACCEPTED',
    fabricReportRemarks: '',
    ...overrides,
  };
}

test('sanitizePersistedWorkspace recovers valid rows even when localStorage has null entries and bad enums', () => {
  const corruptedRaw = {
    activePage: 'INVALID_PAGE',
    activeTestAccount: 'UnknownBuyer',
    fabricRows: [
      null,
      'corrupt-string',
      {
        id: 'custom id with spaces!',
        mill: 'Custom Mill',
        bookingQty: 'not-a-number',
        unitsToBook: '2400',
        rowColor: 'purple',
        receivingQuality: 'WeirdStatus',
        season: null,
        buyer: undefined,
      },
    ],
    trimsRows: [undefined, makeTrims('t-keep', { gmtsQty: Number.NaN, supplier: 'AD BD' })],
    testReportRows: [null, { id: 'tr-1', account: 'Orbico', extraFields: { CustomCol: 42 } }],
    supplierProfiles: {
      'AD BD': { piValue: 'invalid', piStatus: 'BadStatus' },
      BadEntry: null,
    },
    millProfiles: null,
    testReportExtraCols: {
      "Levi's": ['ColA', null, 123],
      Orbico: 'not-an-array',
    },
    deletedIds: {
      fabric: ['deleted-f-1', null],
      trims: ['t-deleted'],
    },
    historyEvents: [
      null,
      {
        id: 'hist-1',
        actorName: 'Rahat',
        section: 'Fabric',
        action: 'Edited',
        target: 'AKJ-DM-1250',
        details: 'Update changed',
        timestampIso: '2026-12-26T10:00:00.000Z',
      },
    ],
  };

  const result = sanitizePersistedWorkspace(corruptedRaw, buildDemoData, 'Rahat');
  assert.equal(result.activePage, 'fabric');
  assert.equal(result.activeTestAccount, "Levi's");
  assert.equal(result.fabricRows.length, 1);
  assert.equal(result.fabricRows[0].id, 'custom_id_with_spaces_');
  assert.equal(result.fabricRows[0].bookingQty, 2400);
  assert.equal(result.fabricRows[0].unitsToBook, 'YDS');
  assert.equal(result.fabricRows[0].rowColor, 'default');
  assert.equal(result.fabricRows[0].receivingQuality, 'Pending QC');
  assert.equal(result.fabricRows[0].season, 'H2 2027');

  assert.equal(result.trimsRows.length, 1);
  assert.equal(result.trimsRows[0].id, 't-keep');
  assert.equal(result.trimsRows[0].gmtsQty, 0);

  assert.equal(result.testReportRows.length, 1);
  assert.deepEqual(result.testReportRows[0].extraFields, { CustomCol: '42' });
  assert.deepEqual(result.testReportExtraCols["Levi's"], ['ColA', '123']);
  assert.deepEqual(result.testReportExtraCols.Orbico, []);
  assert.deepEqual(result.deletedIds.fabric, ['deleted-f-1']);
  assert.deepEqual(result.deletedIds.trims, ['t-deleted']);
  assert.equal(result.historyEvents.length, 1);
  assert.equal(result.historyEvents[0].actorName, 'Rahat');
  assert.equal(result.hasUserChanges, true);
});

test('mergeWorkspaceState NEVER drops imported/local rows when cloud only has partial starter batch', () => {
  const localFabric = Array.from({ length: 15 }, (_, i) => makeFabric(`f-${i + 1}`));
  const localTrims = Array.from({ length: 10 }, (_, i) => makeTrims(`t-${i + 1}`));
  const localReports = [makeReport('tr-1', { extraFields: { CustomLab: 'SGS-99' } }), makeReport('tr-2')];

  // Simulate cloud previously having only 4 fabric rows and 3 trims rows (and 0 test reports)
  const cloudFabric = localFabric.slice(0, 4).map((r) => ({ ...r }));
  const cloudTrims = localTrims.slice(0, 3).map((r) => ({ ...r }));

  // Also test local edit on f-1 wasn't lost by cloud snapshot
  localFabric[0] = { ...localFabric[0], lookColor: 'Edited Indigo Local' };

  const merged = mergeWorkspaceState(
    {
      activePage: 'fabric',
      fabricBulk: {
        date: '2026-12-06',
        personName: 'Rahat',
        autoQty: true,
        customQty: '',
        quality: 'Pass / OK',
        autoFillOnCheck: true,
      },
      fabricRows: localFabric,
      trimsRows: localTrims,
      testReportRows: localReports,
      supplierProfiles: {},
      millProfiles: {},
      deletedIds: { fabric: [], trims: [], testReports: [] },
      hasUserChanges: true,
    },
    {
      hasWorkspaceDoc: true,
      activePage: 'trims',
      fabricRows: cloudFabric,
      trimsRows: cloudTrims,
      testReportRows: [],
      supplierProfiles: {},
      millProfiles: {},
    }
  );

  assert.equal(merged.fabricRows.length, 15);
  assert.equal(merged.fabricRows[0].lookColor, 'Edited Indigo Local');
  assert.equal(merged.trimsRows.length, 10);
  assert.equal(merged.testReportRows.length, 2);
  assert.deepEqual(merged.testReportRows[0].extraFields, { CustomLab: 'SGS-99' });

  // f-1 (edited) + f-5..f-15 (new) = 12 rows queued to upload to cloud
  assert.equal(merged.fabricIdsToUpload.length, 12);
  assert.equal(merged.trimsIdsToUpload.length, 7);
  assert.equal(merged.testReportIdsToUpload.length, 2);
});

test('mergeWorkspaceState keeps manually deleted rows deleted and queues them for cloud removal', () => {
  const fKeep = makeFabric('f-keep');
  const fDel = makeFabric('f-deleted');
  const fCloudOnly = makeFabric('f-cloud-only');

  const merged = mergeWorkspaceState(
    {
      activePage: 'fabric',
      fabricBulk: {
        date: '2026-12-06',
        personName: 'Rahat',
        autoQty: true,
        customQty: '',
        quality: 'Pass / OK',
        autoFillOnCheck: true,
      },
      fabricRows: [fKeep],
      trimsRows: [],
      testReportRows: [],
      supplierProfiles: {},
      millProfiles: {},
      deletedIds: { fabric: ['f-deleted'], trims: [], testReports: [] },
      hasUserChanges: true,
    },
    {
      hasWorkspaceDoc: true,
      fabricRows: [fKeep, fDel, fCloudOnly],
      trimsRows: [],
      testReportRows: [],
      supplierProfiles: {},
      millProfiles: {},
    }
  );

  assert.deepEqual(
    merged.fabricRows.map((r) => r.id),
    ['f-keep', 'f-cloud-only']
  );
  assert.deepEqual(merged.fabricIdsToDelete, ['f-deleted']);
});

test('mergeWorkspaceState adopts cloud snapshot cleanly on a brand-new device without local user edits', () => {
  const demo = buildDemoData();
  const cloudOnlyFabric = [makeFabric('f-real-1'), makeFabric('f-real-2')];

  const merged = mergeWorkspaceState(
    {
      activePage: 'fabric',
      fabricBulk: {
        date: '2026-12-06',
        personName: 'Rahat',
        autoQty: true,
        customQty: '',
        quality: 'Pass / OK',
        autoFillOnCheck: true,
      },
      fabricRows: demo.fabricRows,
      trimsRows: demo.trimsRows,
      testReportRows: demo.testReportRows,
      supplierProfiles: demo.supplierProfiles,
      millProfiles: demo.millProfiles,
      deletedIds: { fabric: [], trims: [], testReports: [] },
      hasUserChanges: false,
    },
    {
      hasWorkspaceDoc: true,
      activePage: 'summary',
      fabricRows: cloudOnlyFabric,
      trimsRows: [],
      testReportRows: [],
      supplierProfiles: {},
      millProfiles: {},
    }
  );

  assert.equal(merged.activePage, 'summary');
  assert.deepEqual(
    merged.fabricRows.map((r) => r.id),
    ['f-real-1', 'f-real-2']
  );
  assert.deepEqual(merged.fabricIdsToUpload, []);
});

test('makeNamedDriveId creates deterministic safe Firestore drive IDs from user names', () => {
  assert.equal(makeNamedDriveId('Rahat'), 'drive_rahat');
  assert.equal(makeNamedDriveId('  Md. Rahat Hasan! '), 'drive_md_rahat_hasan');
  assert.equal(makeNamedDriveId('   '), 'drive_default');
});

test('upsertCoalescedHistoryEvent collapses rapid edits on the same cell within 4s while preserving original beforeValue', () => {
  const r1 = upsertCoalescedHistoryEvent(
    [],
    {
      id: 'h-1',
      timestampIso: '2026-12-26T10:00:00.000Z',
      nowMs: 1000,
      actorName: 'Rahat',
      section: 'Fabric',
      action: 'Edited',
      target: 'AKJ-DM-1250',
      fieldLabel: 'Update',
      beforeValue: 'Bulk Looming',
      afterValue: 'Ready',
      coalesceKey: 'fabric:f-1:update',
    },
    null
  );

  assert.equal(r1.events.length, 1);
  assert.equal(r1.writtenEvent.details, 'Update: "Bulk Looming" → "Ready"');

  const r2 = upsertCoalescedHistoryEvent(
    r1.events,
    {
      id: 'h-2',
      timestampIso: '2026-12-26T10:00:02.000Z',
      nowMs: 3000,
      actorName: 'Rahat',
      section: 'Fabric',
      action: 'Edited',
      target: 'AKJ-DM-1250',
      fieldLabel: 'Update',
      beforeValue: 'Ready',
      afterValue: 'Ready Now',
      coalesceKey: 'fabric:f-1:update',
    },
    r1.nextCoalesce
  );

  assert.equal(r2.events.length, 1);
  assert.equal(r2.writtenEvent.id, 'h-1');
  assert.equal(r2.writtenEvent.details, 'Update: "Bulk Looming" → "Ready Now"');

  // After 4s window passes, a distinct entry is created
  const r3 = upsertCoalescedHistoryEvent(
    r2.events,
    {
      id: 'h-3',
      timestampIso: '2026-12-26T10:00:10.000Z',
      nowMs: 10000,
      actorName: 'Rahat',
      section: 'Fabric',
      action: 'Edited',
      target: 'AKJ-DM-1250',
      fieldLabel: 'Update',
      beforeValue: 'Ready Now',
      afterValue: 'Shipped',
      coalesceKey: 'fabric:f-1:update',
    },
    r2.nextCoalesce
  );

  assert.equal(r3.events.length, 2);
  assert.equal(r3.events[0].id, 'h-3');
});

test('mergeHistoryEvents unions local and cloud audit logs sorted newest-first without duplicates', () => {
  const localOnly = {
    id: 'h-local',
    timestampIso: '2026-12-26T10:05:00.000Z',
    actorName: 'Rahat',
    section: 'Fabric' as const,
    action: 'Added' as const,
    target: 'AKJ-NEW',
    details: 'Added row under Akij',
  };
  const shared = {
    id: 'h-shared',
    timestampIso: '2026-12-26T10:01:00.000Z',
    actorName: 'Rahat',
    section: 'Trims' as const,
    action: 'Edited' as const,
    target: 'AD BD',
    details: 'PI checked',
  };
  const cloudOnly = {
    id: 'h-cloud',
    timestampIso: '2026-12-26T10:03:00.000Z',
    actorName: 'Rahat',
    section: 'Summary' as const,
    action: 'Inhouse' as const,
    target: 'Anhui',
    details: 'Marked Inhouse',
  };

  const res = mergeHistoryEvents([localOnly, shared], [shared, cloudOnly]);
  assert.deepEqual(
    res.merged.map((e) => e.id),
    ['h-local', 'h-cloud', 'h-shared']
  );
  assert.deepEqual(res.idsToUpload, ['h-local']);
});

test('sanitizePersistedWorkspace preserves explicitly cleared bookingDate and normalizes slice profiles', () => {
  const res = sanitizePersistedWorkspace(
    {
      supplierProfiles: {
        YKK: { bookingDate: '', estReadyDate: '06/12/2026', actReadyDate: '7-Dec-26', eta: '' },
        "YKK::S3 2027::Levi's": { bookingDate: '12/11/2026' },
      },
      trimsRows: [makeTrims('t-1', { bookingDate: '' })],
    },
    buildDemoData,
    'Rahat'
  );
  assert.equal(res.supplierProfiles.YKK.bookingDate, '');
  assert.equal(res.supplierProfiles.YKK.estReadyDate, '2026-12-06');
  assert.equal(res.supplierProfiles.YKK.actReadyDate, '2026-12-07');
  assert.equal(res.supplierProfiles["YKK::S3 2027::Levi's"].bookingDate, '2026-11-12');
  assert.equal(res.trimsRows[0].bookingDate, '');
});


