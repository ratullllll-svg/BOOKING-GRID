import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDemoData, createDefaultFilters, REF_DATE } from '../data/demoData';
import {
  applyBulkProfilePatch,
  autoFillFabricRow,
  buildSeasonBuyerSummaryEntities,
  buildSummaryEntities,
  calculateTrimsQty,
  clearFabricRowInhouse,
  collectAllAlerts,
  detectImportFormat,
  filterFabricRows,
  filterTrimsRows,
  fmtShortDate,
  getEntityAlerts,
  getMillInhouseStats,
  groupRowsByBuyerSeasonSampling,
  makeEntityKey,
  mapImportedFabricRows,
  mapImportedTrimsRows,
  normalizeIsoDateInput,
  parseEntityKey,
  pruneSelectedIds,
  removeIdsFromRows,
  renameEntityAcrossRows,
  selectAllVisibleIds,
  syncFabricRowsFromMillInhouseDate,
  syncFabricRowsFromMillReadyDate,
  toggleGroupSelection,
  toggleIdSelection,
} from './merchLogic';

test('fmtShortDate formats ISO dates into D-Mon labels', () => {
  assert.equal(fmtShortDate('2026-12-06'), '6-Dec');
  assert.equal(fmtShortDate('2026-11-05'), '5-Nov');
  assert.equal(fmtShortDate(''), '—');
});

test('calculateTrimsQty multiplies garments qty by consumption cleanly', () => {
  assert.equal(calculateTrimsQty(1400, 0.85), 1190);
  assert.equal(calculateTrimsQty(1200, 6), 7200);
  assert.equal(calculateTrimsQty(0, 1.5), 0);
});

test('getMillInhouseStats aggregates row counts, quantities, and allInhouse accurately', () => {
  const { fabricRows } = buildDemoData();
  const anhui = getMillInhouseStats(fabricRows, 'Anhui');
  assert.equal(anhui.totalRows, 3);
  assert.equal(anhui.inhouseRows, 3);
  assert.equal(anhui.allInhouse, true);
  assert.equal(anhui.totalBookQty, 7950);
  assert.equal(anhui.totalRecQty, 7965);
  assert.equal(anhui.latestInhouse, '2026-11-28');

  const akij = getMillInhouseStats(fabricRows, 'Akij');
  assert.equal(akij.totalRows, 4);
  assert.equal(akij.inhouseRows, 0);
  assert.equal(akij.allInhouse, false);
});

test('alert engine detects missing pickup and arrived ETA accurately and clears on update', () => {
  const { trimsRows, fabricRows, supplierProfiles, millProfiles } = buildDemoData();
  const alerts = collectAllAlerts(trimsRows, fabricRows, supplierProfiles, millProfiles, REF_DATE);

  // Expected alerts in demo data:
  // Suppliers: CHARMING HK (pickup), EMSIG (eta), NEXGEN (pickup + eta) = 4
  // Mills: Akij (pickup), Laitak (eta), Paramount (pickup), Shantex (eta) = 4
  assert.equal(alerts.length, 8);

  const akijBefore = getEntityAlerts('mill', 'Akij', supplierProfiles, millProfiles, fabricRows, REF_DATE);
  assert.equal(akijBefore.missingPickup, true);
  assert.equal(akijBefore.etaArrived, false);

  // Entering a pickup date clears the missingPickup warning
  const updatedMillProfiles = {
    ...millProfiles,
    Akij: { ...millProfiles.Akij, pickupDate: '2026-12-06' },
  };
  const akijAfter = getEntityAlerts('mill', 'Akij', supplierProfiles, updatedMillProfiles, fabricRows, REF_DATE);
  assert.equal(akijAfter.missingPickup, false);

  // Marking reqMade clears the ETA arrived warning for EMSIG
  const updatedSupProfiles = {
    ...supplierProfiles,
    EMSIG: { ...supplierProfiles.EMSIG, reqMade: true },
  };
  const emsigAfter = getEntityAlerts('supplier', 'EMSIG', updatedSupProfiles, millProfiles, fabricRows, REF_DATE);
  assert.equal(emsigAfter.etaArrived, false);
});

test('autoFillFabricRow and clearFabricRowInhouse update receiving fields properly', () => {
  const { fabricRows } = buildDemoData();
  const akijRow = fabricRows[0];

  const filled = autoFillFabricRow(
    akijRow,
    {
      date: '2026-12-06',
      personName: 'Rahat',
      autoQty: true,
      customQty: '',
      quality: 'Pass / OK',
      autoFillOnCheck: true,
    },
    REF_DATE
  );
  assert.equal(filled.inhouseDate, '2026-12-06');
  assert.equal(filled.receivedBy, 'Rahat');
  assert.equal(filled.receivingQty, 4200);
  assert.equal(filled.receivingQuality, 'Pass / OK');
  assert.equal(filled.rowColor, 'green');

  const cleared = clearFabricRowInhouse(filled);
  assert.equal(cleared.inhouseDate, '');
  assert.equal(cleared.receivedBy, '');
  assert.equal(cleared.receivingQty, '');
  assert.equal(cleared.receivingQuality, 'Pending QC');
  assert.equal(cleared.rowColor, 'default');
});

test('filterFabricRows and filterTrimsRows apply multi-facet and column filters', () => {
  const { trimsRows, fabricRows, supplierProfiles, millProfiles } = buildDemoData();

  const fabricInhouse = filterFabricRows(
    fabricRows,
    millProfiles,
    { ...createDefaultFilters(), inhouseState: 'inhouse' },
    {}
  );
  assert.equal(fabricInhouse.length, 4); // 3 Anhui + 1 Silverline

  const akijSearch = filterFabricRows(
    fabricRows,
    millProfiles,
    { ...createDefaultFilters(), global: 'Selvedge' },
    {}
  );
  assert.equal(akijSearch.length, 1);
  assert.equal(akijSearch[0].materialCode, 'AKJ-DM-1350');

  const trimsYkk = filterTrimsRows(
    trimsRows,
    supplierProfiles,
    { ...createDefaultFilters(), entity: 'YKK' },
    { color: 'Black' }
  );
  assert.equal(trimsYkk.length, 1);
  assert.equal(trimsYkk[0].itemCode, '5130399');
});

test('buildSummaryEntities lists all suppliers and mills with partial progress text', () => {
  const { trimsRows, fabricRows, supplierProfiles, millProfiles } = buildDemoData();
  const entities = buildSummaryEntities(trimsRows, fabricRows, supplierProfiles, millProfiles, REF_DATE);
  assert.equal(entities.length, 17); // 8 suppliers + 9 mills
  const anhui = entities.find((e) => e.name === 'Anhui');
  assert.ok(anhui);
  assert.equal(anhui.isInhouse, true);
  assert.equal(anhui.inhouseStatusText, 'Inhouse');
});

test('detectImportFormat and Excel row mappers detect and transform Fabric, Trims, and Trim Chart formats', () => {
  assert.equal(detectImportFormat(['PC5', 'Mill', 'Material Code', 'Booking Qty']), 'fabric');
  assert.equal(detectImportFormat(['Section', 'Material Supplier', 'Item Code']), 'trimchart');
  assert.equal(detectImportFormat(['Supplier', 'Item Name', 'Item Code', 'Gmts Quantity']), 'trims');

  const importedFabric = mapImportedFabricRows(
    ['PC5', 'Mill', 'Material Code', 'Booking Qty', 'Inhouse Date'],
    [{ PC5: '00501-9999', Mill: 'Akij', 'Material Code': 'AKJ-99', 'Booking Qty': '1,500', 'Inhouse Date': '2026-12-06' }]
  );
  assert.equal(importedFabric.length, 1);
  assert.equal(importedFabric[0].bookingQty, 1500);
  assert.equal(importedFabric[0].rowColor, 'green');

  const importedTrims = mapImportedTrimsRows(
    ['Section', 'Material Supplier', 'Item Name', 'Gmts Quantity', 'Qty per Gmts'],
    [
      { Section: 'Labels', 'Material Supplier': 'AD BD', 'Item Name': 'MAIN LABEL', 'Gmts Quantity': '500', 'Qty per Gmts': '2' },
      { Section: 'Packaging', 'Material Supplier': 'NEXGEN', 'Item Name': 'POLYBAG', 'Gmts Quantity': '500', 'Qty per Gmts': '1' },
    ],
    {
      allowedSections: ['Labels'],
      defaultBuyer: "Levi's",
      defaultSeason: 'S3 2027',
      defaultSampling: 'Proto',
      rowAssignments: [
        { buyer: 'Orbico', season: 'AW27', sampling: 'PP' },
        { buyer: 'Liverpool', season: 'SS28', sampling: 'SMS' },
      ],
    }
  );
  assert.equal(importedTrims.length, 1);
  assert.equal(importedTrims[0].qty, 1000);
  assert.equal(importedTrims[0].buyer, 'Orbico');
  assert.equal(importedTrims[0].season, 'AW27');
  assert.equal(importedTrims[0].sampling, 'PP');

  // Verify Trim Chart section skip keeps origIdx aligned for per-row assignments
  const filteredOnlySecond = mapImportedTrimsRows(
    ['Section', 'Material Supplier', 'Item Name', 'Gmts Quantity', 'Qty per Gmts'],
    [
      { Section: 'Labels', 'Material Supplier': 'AD BD', 'Item Name': 'MAIN LABEL', 'Gmts Quantity': '500', 'Qty per Gmts': '2' },
      { Section: 'Packaging', 'Material Supplier': 'NEXGEN', 'Item Name': 'POLYBAG', 'Gmts Quantity': '500', 'Qty per Gmts': '1' },
    ],
    {
      allowedSections: ['Packaging'],
      rowAssignments: [
        { buyer: 'Orbico', season: 'AW27', sampling: 'PP' },
        { buyer: 'Liverpool', season: 'SS28', sampling: 'SMS' },
      ],
    }
  );
  assert.equal(filteredOnlySecond.length, 1);
  assert.equal(filteredOnlySecond[0].buyer, 'Liverpool');
  assert.equal(filteredOnlySecond[0].season, 'SS28');
  assert.equal(filteredOnlySecond[0].sampling, 'SMS');
});

test('filterFabricRows filters by sampling and groupRowsByBuyerSeasonSampling sorts stages cleanly', () => {
  const { fabricRows } = buildDemoData();
  const smsRows = filterFabricRows(
    fabricRows,
    {},
    { ...createDefaultFilters(), sampling: 'SMS' },
    {}
  );
  assert.ok(smsRows.length > 0);
  assert.ok(smsRows.every((r) => r.sampling === 'SMS'));

  const importedPerRow = mapImportedFabricRows(
    ['PC5', 'Mill', 'Material Code', 'Booking Qty'],
    [
      { PC5: '00501-1', Mill: 'Akij', 'Material Code': 'M1', 'Booking Qty': '100' },
      { PC5: '00501-2', Mill: 'Akij', 'Material Code': 'M2', 'Booking Qty': '200' },
    ],
    {
      defaultBuyer: "Levi's",
      defaultSeason: 'H2 2027',
      defaultSampling: 'Proto',
      rowAssignments: [
        { buyer: 'Orbico', season: 'AW27', sampling: 'PP' },
        { buyer: 'Orbico', season: 'AW27', sampling: 'Proto' },
      ],
    }
  );
  const groups = groupRowsByBuyerSeasonSampling(importedPerRow);
  assert.equal(groups.length, 2);
  // Proto sorts before PP in lifecycle order
  assert.equal(groups[0].sampling, 'Proto');
  assert.equal(groups[1].sampling, 'PP');
});

test('selection and bulk delete helpers select all visible rows and delete cleanly', () => {
  const { fabricRows } = buildDemoData();
  const visible = fabricRows.slice(0, 4);

  const allSelected = selectAllVisibleIds(visible);
  assert.equal(allSelected.length, 4);

  const afterRemoveOne = toggleIdSelection(allSelected, visible[1].id, false);
  assert.equal(afterRemoveOne.length, 3);
  assert.equal(afterRemoveOne.includes(visible[1].id), false);

  const afterReAddGroup = toggleGroupSelection(afterRemoveOne, [visible[1].id, visible[2].id], true);
  assert.equal(afterReAddGroup.length, 4);

  const { remaining, deleted } = removeIdsFromRows(fabricRows, allSelected);
  assert.equal(deleted.length, 4);
  assert.equal(remaining.length, fabricRows.length - 4);
  assert.deepEqual(pruneSelectedIds(allSelected, remaining), []);
});

test('buildSummaryEntities and collectAllAlerts automatically drop suppliers and mills removed from Trims and Fabric', () => {
  const { trimsRows, fabricRows, supplierProfiles, millProfiles } = buildDemoData();

  // Remove all rows for NEXGEN (Trims supplier with active alerts) and Akij (Fabric mill with active alert)
  const trimmedTrims = trimsRows.filter((r) => r.supplier !== 'NEXGEN');
  const trimmedFabric = fabricRows.filter((r) => r.mill !== 'Akij');

  // Even though supplierProfiles['NEXGEN'] and millProfiles['Akij'] still exist, they must not appear
  const entitiesAfterDelete = buildSummaryEntities(
    trimmedTrims,
    trimmedFabric,
    supplierProfiles,
    millProfiles,
    REF_DATE
  );
  assert.equal(entitiesAfterDelete.some((e) => e.name === 'NEXGEN'), false);
  assert.equal(entitiesAfterDelete.some((e) => e.name === 'Akij'), false);
  assert.equal(entitiesAfterDelete.length, 15); // 7 suppliers + 8 mills

  const alertsAfterDelete = collectAllAlerts(
    trimmedTrims,
    trimmedFabric,
    supplierProfiles,
    millProfiles,
    REF_DATE
  );
  assert.equal(alertsAfterDelete.some((a) => a.entityName === 'NEXGEN'), false);
  assert.equal(alertsAfterDelete.some((a) => a.entityName === 'Akij'), false);

  // Clearing a supplier/mill cell to blank or whitespace also removes it from Summary
  const clearedNamesTrims = trimmedTrims.map((r) =>
    r.supplier === 'YKK' ? { ...r, supplier: '   ' } : r
  );
  const entitiesAfterRenameClear = buildSummaryEntities(
    clearedNamesTrims,
    trimmedFabric,
    supplierProfiles,
    millProfiles,
    REF_DATE
  );
  assert.equal(entitiesAfterRenameClear.some((e) => e.name === 'YKK'), false);
  assert.equal(entitiesAfterRenameClear.length, 14);

  // Deleting all Trims & Fabric rows empties Summary and Alerts completely
  assert.deepEqual(buildSummaryEntities([], [], supplierProfiles, millProfiles, REF_DATE), []);
  assert.deepEqual(collectAllAlerts([], [], supplierProfiles, millProfiles, REF_DATE), []);
});

test('applyBulkProfilePatch updates multiple selected suppliers and mills simultaneously', () => {
  const { supplierProfiles, millProfiles, trimsRows, fabricRows } = buildDemoData();
  const targets = [
    { entityType: 'supplier' as const, name: 'CHARMING HK' },
    { entityType: 'supplier' as const, name: 'EMSIG' },
    { entityType: 'mill' as const, name: 'Akij' },
  ];

  const res = applyBulkProfilePatch(supplierProfiles, millProfiles, targets, {
    paymentStatus: 'LC Shared',
    piStatus: 'Approved',
    docsShared: 'Yes',
  });

  assert.equal(res.supplierProfiles['CHARMING HK'].paymentStatus, 'LC Shared');
  assert.equal(res.supplierProfiles['EMSIG'].paymentStatus, 'LC Shared');
  assert.equal(res.millProfiles['Akij'].piStatus, 'Approved');
  assert.equal(res.millProfiles['Akij'].docsShared, 'Yes');
  // Unselected entity remains untouched
  assert.equal(res.millProfiles['Eminent'].paymentStatus, 'Pending');

  const entities = buildSummaryEntities(
    trimsRows,
    fabricRows,
    res.supplierProfiles,
    res.millProfiles,
    REF_DATE
  );
  const charming = entities.find((e) => e.name === 'CHARMING HK');
  const emsig = entities.find((e) => e.name === 'EMSIG');
  assert.equal(charming?.paymentStatus, 'LC Shared');
  assert.equal(emsig?.paymentStatus, 'LC Shared');
  assert.equal(makeEntityKey('mill', 'Akij'), 'mill::Akij');
  assert.deepEqual(parseEntityKey('supplier::EMSIG'), { entityType: 'supplier', name: 'EMSIG' });
});

test('Summary inhouseDate, readyDate, and rename sync directly into Fabric and Trims rows', () => {
  const { trimsRows, fabricRows, supplierProfiles, millProfiles } = buildDemoData();
  const bulk = {
    date: '2026-12-26',
    personName: 'Rahat',
    autoQty: true,
    customQty: '',
    quality: 'Pass / OK' as const,
    autoFillOnCheck: true,
  };

  // 1. Setting mill readyDate updates matching Fabric rows
  const readySync = syncFabricRowsFromMillReadyDate(fabricRows, ['Akij'], '2026-12-18');
  assert.equal(readySync.changedIds.length, 4);
  assert.ok(readySync.nextRows.filter((r) => r.mill === 'Akij').every((r) => r.readyDate === '2026-12-18'));

  // 2. Setting mill inhouseDate auto-fills matching Fabric rows and clears when emptied
  const inhouseSync = syncFabricRowsFromMillInhouseDate(readySync.nextRows, ['Akij'], '2026-12-20', bulk);
  assert.equal(inhouseSync.changedIds.length, 4);
  assert.equal(getMillInhouseStats(inhouseSync.nextRows, 'Akij').allInhouse, true);

  const clearedSync = syncFabricRowsFromMillInhouseDate(inhouseSync.nextRows, ['Akij'], '', bulk);
  assert.equal(getMillInhouseStats(clearedSync.nextRows, 'Akij').inhouseRows, 0);

  // 3. Renaming a supplier or mill updates all Trims/Fabric rows and migrates the profile
  const renamedSup = renameEntityAcrossRows(
    'supplier',
    'YKK',
    'YKK GLOBAL',
    trimsRows,
    fabricRows,
    supplierProfiles,
    millProfiles
  );
  assert.equal(renamedSup.changedRowIds.length, 2);
  assert.equal(renamedSup.trimsRows.some((r) => r.supplier === 'YKK'), false);
  assert.equal(renamedSup.trimsRows.filter((r) => r.supplier === 'YKK GLOBAL').length, 2);
  assert.equal(renamedSup.supplierProfiles['YKK'], undefined);
  assert.equal(renamedSup.supplierProfiles['YKK GLOBAL']?.piNo, 'YKK-BD-26891');
});

test('buildSeasonBuyerSummaryEntities separates multi-season and multi-buyer suppliers/mills cleanly', () => {
  const { trimsRows, fabricRows, supplierProfiles, millProfiles } = buildDemoData();
  const separated = buildSeasonBuyerSummaryEntities(
    trimsRows,
    fabricRows,
    supplierProfiles,
    millProfiles,
    REF_DATE
  );

  // YKK serves both (S3 2027, Levi's) and (H2 2027, Gap) -> 2 separate entries
  const ykkEntries = separated.filter((e) => e.name === 'YKK');
  assert.equal(ykkEntries.length, 2);
  assert.deepEqual(
    ykkEntries.map((e) => `${e.season}::${e.buyer}`).sort(),
    ['H2 2027::Gap', "S3 2027::Levi's"]
  );

  // Akij serves both (H2 2027, Levi's) [3 rows] and (H2 2027, Dockers) [1 row]
  const akijEntries = separated.filter((e) => e.name === 'Akij');
  assert.equal(akijEntries.length, 2);
  const akijLevis = akijEntries.find((e) => e.buyer === "Levi's");
  const akijDockers = akijEntries.find((e) => e.buyer === 'Dockers');
  assert.equal(akijLevis?.rowCount, 3);
  assert.equal(akijDockers?.rowCount, 1);

  // Same supplier serving 3 Seasons/Buyers produces 3 separated entries
  const extraTrims = [
    ...trimsRows,
    {
      ...trimsRows[0],
      id: 't-ykk-3',
      supplier: 'YKK',
      season: 'FW 2027',
      buyer: 'Orbico',
    },
  ];
  const threeWay = buildSeasonBuyerSummaryEntities(
    extraTrims,
    fabricRows,
    supplierProfiles,
    millProfiles,
    REF_DATE
  );
  assert.equal(threeWay.filter((e) => e.name === 'YKK').length, 3);

  // Removing only YKK's Gap H2 2027 row drops only that slice while keeping Levi's & Orbico
  const afterDropGap = extraTrims.filter(
    (r) => !(r.supplier === 'YKK' && r.season === 'H2 2027' && r.buyer === 'Gap')
  );
  const afterDropSummary = buildSeasonBuyerSummaryEntities(
    afterDropGap,
    fabricRows,
    supplierProfiles,
    millProfiles,
    REF_DATE
  );
  const ykkRemaining = afterDropSummary.filter((e) => e.name === 'YKK');
  assert.equal(ykkRemaining.length, 2);
  assert.equal(ykkRemaining.some((e) => e.buyer === 'Gap'), false);
});

test('Separated Summary edits and Fabric sync stay scoped per Season & Buyer slice', () => {
  const { trimsRows, fabricRows, supplierProfiles, millProfiles } = buildDemoData();
  const bulk = {
    date: '2026-12-26',
    personName: 'Rahat',
    autoQty: true,
    customQty: '',
    quality: 'Pass / OK' as const,
    autoFillOnCheck: true,
  };

  // Patch only YKK (S3 2027, Levi's) PI No. without overwriting YKK (H2 2027, Gap)
  const patched = applyBulkProfilePatch(
    supplierProfiles,
    millProfiles,
    [{ entityType: 'supplier', name: 'YKK', season: 'S3 2027', buyer: "Levi's" }],
    { piNo: 'YKK-LEVIS-S3-99' }
  );
  const afterPatch = buildSeasonBuyerSummaryEntities(
    trimsRows,
    fabricRows,
    patched.supplierProfiles,
    patched.millProfiles,
    REF_DATE
  );
  const ykkLevis = afterPatch.find((e) => e.name === 'YKK' && e.buyer === "Levi's");
  const ykkGap = afterPatch.find((e) => e.name === 'YKK' && e.buyer === 'Gap');
  assert.equal(ykkLevis?.piNo, 'YKK-LEVIS-S3-99');
  assert.equal(ykkGap?.piNo, 'YKK-BD-26891');

  // Marking Akij (H2 2027, Levi's) Inhouse updates only Levi's Fabric rows, keeping Dockers Pending
  const fabricSync = syncFabricRowsFromMillInhouseDate(
    fabricRows,
    [{ name: 'Akij', season: 'H2 2027', buyer: "Levi's" }],
    '2026-12-22',
    bulk
  );
  assert.equal(fabricSync.changedIds.length, 3);
  const summaryAfterFabric = buildSeasonBuyerSummaryEntities(
    trimsRows,
    fabricSync.nextRows,
    patched.supplierProfiles,
    patched.millProfiles,
    REF_DATE
  );
  const akijLevis = summaryAfterFabric.find((e) => e.name === 'Akij' && e.buyer === "Levi's");
  const akijDockers = summaryAfterFabric.find((e) => e.name === 'Akij' && e.buyer === 'Dockers');
  assert.equal(akijLevis?.isInhouse, true);
  assert.equal(akijLevis?.inhouseStatusText, 'Inhouse');
  assert.equal(akijDockers?.isInhouse, false);
  assert.equal(akijDockers?.inhouseStatusText, 'Will be inhouse 9-Dec');

  // Renaming YKK migrates slice keys as well as base key
  const renamed = renameEntityAcrossRows(
    'supplier',
    'YKK',
    'YKK ASIA',
    trimsRows,
    fabricRows,
    patched.supplierProfiles,
    patched.millProfiles
  );
  assert.equal(renamed.supplierProfiles["YKK::S3 2027::Levi's"], undefined);
  assert.equal(renamed.supplierProfiles["YKK ASIA::S3 2027::Levi's"]?.piNo, 'YKK-LEVIS-S3-99');
});

test('normalizeIsoDateInput parses ISO, slashes, DD/MM/YYYY, DD-Mon-YY, Excel serials, and rejects empties', () => {
  assert.equal(normalizeIsoDateInput('2026-12-06'), '2026-12-06');
  assert.equal(normalizeIsoDateInput('2026/12/6'), '2026-12-06');
  assert.equal(normalizeIsoDateInput('06/12/2026'), '2026-12-06');
  assert.equal(normalizeIsoDateInput('6-Dec-26'), '2026-12-06');
  assert.equal(normalizeIsoDateInput(46362), '2026-12-06');
  assert.equal(normalizeIsoDateInput('46362'), '2026-12-06');
  assert.equal(normalizeIsoDateInput(''), '');
  assert.equal(normalizeIsoDateInput('—'), '');
  assert.equal(normalizeIsoDateInput('N/A'), '');
});

test('collectAllAlerts detects slice-scoped alerts with explicit season and buyer', () => {
  const { trimsRows, fabricRows, supplierProfiles, millProfiles } = buildDemoData();
  const scopedSuppliers = {
    ...supplierProfiles,
    "YKK::S3 2027::Levi's": {
      ...supplierProfiles.YKK,
      estReadyDate: '2026-12-01',
      pickupDate: '',
      inhouseDate: '',
    },
  };
  const alerts = collectAllAlerts(trimsRows, fabricRows, scopedSuppliers, millProfiles, REF_DATE);
  const ykkLevisAlert = alerts.find(
    (a) => a.entityName === 'YKK' && a.season === 'S3 2027' && a.buyer === "Levi's"
  );
  assert.ok(ykkLevisAlert);
  assert.equal(ykkLevisAlert.type, 'pickup');
});





