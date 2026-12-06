import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDemoData, createDefaultFilters, REF_DATE } from '../data/demoData';
import {
  autoFillFabricRow,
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
  mapImportedFabricRows,
  mapImportedTrimsRows,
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
    ['Labels']
  );
  assert.equal(importedTrims.length, 1);
  assert.equal(importedTrims[0].qty, 1000);
});
