import assert from 'node:assert/strict';
import test from 'node:test';
import type { TestReportRow } from '../types';
import {
  applyTestReportCellUpdate,
  extractTestReportsFromSheets,
  filterTestReportRows,
  getTestReportStats,
  normalizePackageOption,
  normalizeResultOption,
  TEST_PACKAGE_OPTIONS,
  TEST_RESULT_OPTIONS,
} from './testReportLogic';

const sampleRow: TestReportRow = {
  id: 'tr-1',
  account: "Levi's",
  rowColor: 'default',
  buyer: "Levi's",
  season: 'H2 2027',
  sampling: 'Lab Test',
  poNo: 'PO-50112',
  styleName: '501 Original Fit',
  pc5: '00501-3421',
  colorwayCode: '3421',
  materialCode: 'AKJ-DM-1250',
  mill: 'Akij',
  washColor: 'Indigo Rinse',
  labName: 'BV Dhaka',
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

test('Dropdown option constants match exact user requirements', () => {
  assert.deepEqual(TEST_PACKAGE_OPTIONS, ['', 'FULL TEST', 'PARTIAL TEST']);
  assert.deepEqual(TEST_RESULT_OPTIONS, [
    '',
    'ACCEPTED',
    'REJECTED',
    'PENDING',
    'FAIL BUT REPORT NOT PUBLISHED',
  ]);
});

test('applyTestReportCellUpdate auto-stamps Garment Report Date whenever Garment Test Result is selected', () => {
  const accepted = applyTestReportCellUpdate(
    sampleRow,
    'garmentTestResult',
    'ACCEPTED',
    '2026-12-07'
  );
  assert.equal(accepted.garmentTestResult, 'ACCEPTED');
  assert.equal(accepted.garmentReportDate, '2026-12-07');
  assert.equal(accepted.rowColor, 'green');

  const failUnpub = applyTestReportCellUpdate(
    accepted,
    'garmentTestResult',
    'FAIL BUT REPORT NOT PUBLISHED',
    '2026-12-08'
  );
  assert.equal(failUnpub.garmentTestResult, 'FAIL BUT REPORT NOT PUBLISHED');
  assert.equal(failUnpub.garmentReportDate, '2026-12-08');
  assert.equal(failUnpub.rowColor, 'red');

  // Updating fabricTestResult does NOT overwrite garmentReportDate
  const fabricUpdated = applyTestReportCellUpdate(
    failUnpub,
    'fabricTestResult',
    'PENDING',
    '2026-12-09'
  );
  assert.equal(fabricUpdated.fabricTestResult, 'PENDING');
  assert.equal(fabricUpdated.garmentReportDate, '2026-12-08');
});

test('extractTestReportsFromSheets routes multi-sheet Excel workbooks to Levi’s, Orbico, Liverpool and keeps all extra columns', () => {
  const result = extractTestReportsFromSheets(
    [
      {
        name: 'Levis Reports',
        headers: [
          'Season',
          'PO #',
          'PC5',
          'Mill',
          'Wash Color',
          'Garment Package',
          'Garment Report Number(s)',
          'Garment Test Result',
          'Fabric Package',
          'Fabric Test #',
          'Fabric Test PASS/FAIL',
          'X-Factory Date',
          'Order Qty',
        ],
        rows: [
          {
            Season: 'H2 2027',
            'PO #': 'PO-8891',
            PC5: '00501-3421',
            Mill: 'Akij',
            'Wash Color': 'Dark Indigo',
            'Garment Package': 'Full Test',
            'Garment Report Number(s)': 'BV-2026-9910',
            'Garment Test Result': 'Accepted',
            'Fabric Package': 'Partial Test',
            'Fabric Test #': 'FAB-7741',
            'Fabric Test PASS/FAIL': 'Fail but report not published',
            'X-Factory Date': '2026-12-28',
            'Order Qty': '4500',
          },
        ],
      },
      {
        name: 'Orbico',
        headers: ['PC5', 'Style Name', 'Mill', 'Destination'],
        rows: [
          {
            PC5: 'ORB-221',
            'Style Name': 'Orbico Slim Chino',
            Mill: 'Paramount',
            Destination: 'Poland',
          },
        ],
      },
      {
        name: 'Liverpool MX',
        headers: ['PC5', 'Style Name', 'Garment Test Result', 'Container Ref'],
        rows: [
          {
            PC5: 'LVP-904',
            'Style Name': 'Liverpool Straight Denim',
            'Garment Test Result': 'Rejected',
            'Container Ref': 'MX-CNT-44',
          },
        ],
      },
    ],
    "Levi's"
  );

  assert.equal(result.rows.length, 3);
  assert.equal(result.accountCounts["Levi's"], 1);
  assert.equal(result.accountCounts.Orbico, 1);
  assert.equal(result.accountCounts.Liverpool, 1);

  const levisRow = result.rows[0];
  assert.equal(levisRow.account, "Levi's");
  assert.equal(levisRow.garmentPackage, 'FULL TEST');
  assert.equal(levisRow.garmentTestResult, 'ACCEPTED');
  assert.equal(levisRow.fabricPackage, 'PARTIAL TEST');
  assert.equal(levisRow.fabricTestResult, 'FAIL BUT REPORT NOT PUBLISHED');
  assert.equal(levisRow.extraFields?.['X-Factory Date'], '2026-12-28');
  assert.equal(levisRow.extraFields?.['Order Qty'], '4500');
  assert.deepEqual(result.extraColumnsByAccount["Levi's"], ['X-Factory Date', 'Order Qty']);

  const orbicoRow = result.rows[1];
  assert.equal(orbicoRow.account, 'Orbico');
  assert.equal(orbicoRow.extraFields?.Destination, 'Poland');

  const liverpoolRow = result.rows[2];
  assert.equal(liverpoolRow.account, 'Liverpool');
  assert.equal(liverpoolRow.garmentTestResult, 'REJECTED');
  assert.equal(liverpoolRow.extraFields?.['Container Ref'], 'MX-CNT-44');
});

test('normalizePackageOption & normalizeResultOption normalize common spreadsheet strings', () => {
  assert.equal(normalizePackageOption('full'), 'FULL TEST');
  assert.equal(normalizePackageOption('partial test'), 'PARTIAL TEST');
  assert.equal(normalizeResultOption('pass'), 'ACCEPTED');
  assert.equal(normalizeResultOption('fail'), 'REJECTED');
  assert.equal(normalizeResultOption('pending'), 'PENDING');
  assert.equal(
    normalizeResultOption('fail - report not published'),
    'FAIL BUT REPORT NOT PUBLISHED'
  );
});

test('filterTestReportRows & getTestReportStats isolate individual accounts and search extraFields', () => {
  const rows: TestReportRow[] = [
    { ...sampleRow, id: '1', account: "Levi's", garmentTestResult: 'ACCEPTED', extraFields: { Factory: 'Unit-A' } },
    { ...sampleRow, id: '2', account: 'Orbico', garmentTestResult: 'PENDING', fabricTestResult: 'ACCEPTED' },
    { ...sampleRow, id: '3', account: 'Liverpool', garmentTestResult: 'FAIL BUT REPORT NOT PUBLISHED' },
  ];

  const levisFiltered = filterTestReportRows(rows, "Levi's", 'unit-a', 'ALL', 'ALL');
  assert.equal(levisFiltered.length, 1);
  assert.equal(levisFiltered[0].id, '1');

  const orbicoFiltered = filterTestReportRows(rows, 'Orbico', '', 'ALL', 'FABRIC_ACCEPTED');
  assert.equal(orbicoFiltered.length, 1);
  assert.equal(orbicoFiltered[0].id, '2');

  const stats = getTestReportStats(rows);
  assert.equal(stats.total, 3);
  assert.equal(stats.garmentAccepted, 1);
  assert.equal(stats.fabricAccepted, 1);
  assert.equal(stats.pending, 1);
  assert.equal(stats.rejectedOrFail, 1);
});

test('extractTestReportsFromSheets applies per-row manual Buyer, Season, Sampling entries and filterTestReportRows isolates them', () => {
  const extracted = extractTestReportsFromSheets(
    [
      {
        name: 'Sheet1',
        headers: ['PC5', 'Style Name', 'Mill'],
        rows: [
          { PC5: 'P-1', 'Style Name': 'Style One', Mill: 'Akij' },
          { PC5: 'P-2', 'Style Name': 'Style Two', Mill: 'Paramount' },
        ],
      },
    ],
    "Levi's",
    {
      defaultBuyer: "Levi's",
      defaultSeason: 'H2 2027',
      defaultSampling: 'Lab Test',
      rowAssignments: [
        { buyer: 'Orbico', season: 'AW27', sampling: 'PP' },
        { buyer: 'GAP', season: 'SS28', sampling: 'SMS' },
      ],
    }
  );

  assert.equal(extracted.rows.length, 2);
  assert.equal(extracted.rows[0].account, 'Orbico');
  assert.equal(extracted.rows[0].buyer, 'Orbico');
  assert.equal(extracted.rows[0].season, 'AW27');
  assert.equal(extracted.rows[0].sampling, 'PP');

  // Unrecognized custom buyer retains fallback tab account while preserving exact manual buyer text
  assert.equal(extracted.rows[1].account, "Levi's");
  assert.equal(extracted.rows[1].buyer, 'GAP');
  assert.equal(extracted.rows[1].season, 'SS28');
  assert.equal(extracted.rows[1].sampling, 'SMS');

  const orbicoFiltered = filterTestReportRows(
    extracted.rows,
    'Orbico',
    '',
    'AW27',
    'ALL',
    {},
    'Orbico',
    'PP'
  );
  assert.equal(orbicoFiltered.length, 1);
  assert.equal(orbicoFiltered[0].pc5, 'P-1');

  const gapFiltered = filterTestReportRows(
    extracted.rows,
    "Levi's",
    '',
    'ALL',
    'ALL',
    {},
    'GAP',
    'SMS'
  );
  assert.equal(gapFiltered.length, 1);
  assert.equal(gapFiltered[0].pc5, 'P-2');
});
