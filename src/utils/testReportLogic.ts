import type {
  ImportRowAssignment,
  ParsedExcelSheet,
  TestPackageOption,
  TestReportAccount,
  TestReportRow,
  TestResultOption,
} from '../types';
import { genId, normalizeIsoDateInput } from './merchLogic';

export const TEST_REPORT_ACCOUNTS: TestReportAccount[] = ["Levi's", 'Orbico', 'Liverpool'];

export const TEST_PACKAGE_OPTIONS: TestPackageOption[] = ['', 'FULL TEST', 'PARTIAL TEST'];

export const TEST_RESULT_OPTIONS: TestResultOption[] = [
  '',
  'ACCEPTED',
  'REJECTED',
  'PENDING',
  'FAIL BUT REPORT NOT PUBLISHED',
];

export type TestReportStatusFilter =
  | 'ALL'
  | 'ACCEPTED'
  | 'PENDING'
  | 'REJECTED_OR_FAIL'
  | 'FABRIC_ACCEPTED';

export function getTodayIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeAccountName(
  raw: unknown,
  fallback: TestReportAccount = "Levi's"
): TestReportAccount {
  const clean = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/['’`]/g, '');
  if (!clean) return fallback;
  if (clean.includes('orbico')) return 'Orbico';
  if (clean.includes('liverpool')) return 'Liverpool';
  if (clean.includes('levi')) return "Levi's";
  return fallback;
}

export function detectAccountFromSheetName(sheetName: string): TestReportAccount | null {
  const clean = String(sheetName || '')
    .trim()
    .toLowerCase()
    .replace(/['’`]/g, '');
  if (clean.includes('orbico')) return 'Orbico';
  if (clean.includes('liverpool')) return 'Liverpool';
  if (clean.includes('levi')) return "Levi's";
  return null;
}

export function normalizePackageOption(raw: unknown): TestPackageOption {
  const clean = String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
  if (!clean) return '';
  if (clean.includes('FULL')) return 'FULL TEST';
  if (clean.includes('PARTIAL')) return 'PARTIAL TEST';
  return '';
}

export function normalizeResultOption(raw: unknown): TestResultOption {
  const clean = String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
  if (!clean) return '';
  if (clean.includes('NOT PUBLISHED') || clean.includes('UNPUBLISHED')) {
    return 'FAIL BUT REPORT NOT PUBLISHED';
  }
  if (clean.includes('ACCEPT') || clean === 'PASS' || clean === 'PASSED' || clean === 'OK') {
    return 'ACCEPTED';
  }
  if (clean.includes('REJECT') || clean === 'FAIL' || clean === 'FAILED') {
    return 'REJECTED';
  }
  if (clean.includes('PEND') || clean.includes('PROGRESS') || clean.includes('WAIT')) {
    return 'PENDING';
  }
  return '';
}

export function applyTestReportCellUpdate<K extends keyof TestReportRow>(
  row: TestReportRow,
  field: K,
  value: TestReportRow[K],
  todayIso: string = getTodayIsoDate()
): TestReportRow {
  const normalizedValue =
    field === 'garmentReportDate' ? (normalizeIsoDateInput(value) as TestReportRow[K]) : value;
  const updated: TestReportRow = { ...row, [field]: normalizedValue };

  // Required behavior: whenever Garment Test Result is input/selected,
  // auto-populate Garment Report Date with the same day's date.
  if (field === 'garmentTestResult') {
    const res = value as TestResultOption;
    if (res !== '') {
      updated.garmentReportDate = todayIso;
    }
    if (res === 'ACCEPTED') {
      updated.rowColor = 'green';
    } else if (res === 'REJECTED' || res === 'FAIL BUT REPORT NOT PUBLISHED') {
      updated.rowColor = 'red';
    } else if (res === 'PENDING' || res === '') {
      updated.rowColor = 'default';
    }
  }

  return updated;
}

export function getTestResultBadgeClass(result: TestResultOption | string): string {
  if (result === 'ACCEPTED') return 'tr-accepted';
  if (result === 'REJECTED') return 'tr-rejected';
  if (result === 'PENDING') return 'tr-pending';
  if (result === 'FAIL BUT REPORT NOT PUBLISHED') return 'tr-fail-unpub';
  return 'tr-empty';
}

export interface TestReportStats {
  total: number;
  garmentAccepted: number;
  fabricAccepted: number;
  pending: number;
  rejectedOrFail: number;
}

export function getTestReportStats(rows: TestReportRow[]): TestReportStats {
  let garmentAccepted = 0;
  let fabricAccepted = 0;
  let pending = 0;
  let rejectedOrFail = 0;

  for (const r of rows) {
    if (r.garmentTestResult === 'ACCEPTED') garmentAccepted++;
    if (r.fabricTestResult === 'ACCEPTED') fabricAccepted++;
    if (
      r.garmentTestResult === 'PENDING' ||
      r.fabricTestResult === 'PENDING' ||
      (!r.garmentTestResult && !r.fabricTestResult)
    ) {
      pending++;
    }
    if (
      r.garmentTestResult === 'REJECTED' ||
      r.garmentTestResult === 'FAIL BUT REPORT NOT PUBLISHED' ||
      r.fabricTestResult === 'REJECTED' ||
      r.fabricTestResult === 'FAIL BUT REPORT NOT PUBLISHED'
    ) {
      rejectedOrFail++;
    }
  }

  return {
    total: rows.length,
    garmentAccepted,
    fabricAccepted,
    pending,
    rejectedOrFail,
  };
}

export function filterTestReportRows(
  rows: TestReportRow[],
  account: TestReportAccount,
  globalSearch: string,
  seasonFilter: string,
  statusFilter: TestReportStatusFilter,
  colFilters: Record<string, string> = {},
  buyerFilter: string = 'ALL',
  samplingFilter: string = 'ALL'
): TestReportRow[] {
  const q = (globalSearch || '').trim().toLowerCase();

  return rows.filter((r) => {
    if (r.account !== account) return false;
    if (buyerFilter && buyerFilter !== 'ALL' && (r.buyer || r.account || '').trim() !== buyerFilter) {
      return false;
    }
    if (seasonFilter && seasonFilter !== 'ALL' && (r.season || '').trim() !== seasonFilter) return false;
    if (samplingFilter && samplingFilter !== 'ALL' && (r.sampling || '').trim() !== samplingFilter) {
      return false;
    }

    if (statusFilter === 'ACCEPTED' && r.garmentTestResult !== 'ACCEPTED') return false;
    if (statusFilter === 'FABRIC_ACCEPTED' && r.fabricTestResult !== 'ACCEPTED') return false;
    if (
      statusFilter === 'PENDING' &&
      !(
        r.garmentTestResult === 'PENDING' ||
        r.fabricTestResult === 'PENDING' ||
        (!r.garmentTestResult && !r.fabricTestResult)
      )
    ) {
      return false;
    }
    if (
      statusFilter === 'REJECTED_OR_FAIL' &&
      !(
        r.garmentTestResult === 'REJECTED' ||
        r.garmentTestResult === 'FAIL BUT REPORT NOT PUBLISHED' ||
        r.fabricTestResult === 'REJECTED' ||
        r.fabricTestResult === 'FAIL BUT REPORT NOT PUBLISHED'
      )
    ) {
      return false;
    }

    if (q) {
      const extraVals = r.extraFields ? Object.values(r.extraFields) : [];
      const blob = [
        r.account,
        r.buyer,
        r.season,
        r.sampling,
        r.poNo,
        r.styleName,
        r.pc5,
        r.colorwayCode,
        r.materialCode,
        r.mill,
        r.washColor,
        r.labName,
        r.garmentPackage,
        r.garmentReportNo,
        r.garmentTestResult,
        r.garmentReportDate,
        r.garmentReportRemarks,
        r.fabricPackage,
        r.fabricTestNo,
        r.fabricTestResult,
        r.fabricReportRemarks,
        ...extraVals,
      ]
        .join(' ')
        .toLowerCase();
      if (!blob.includes(q)) return false;
    }

    for (const [k, v] of Object.entries(colFilters)) {
      if (!v) continue;
      const needle = v.toLowerCase();
      if (k.startsWith('extra::')) {
        const extraKey = k.slice('extra::'.length);
        const val = r.extraFields?.[extraKey] ?? '';
        if (!val.toLowerCase().includes(needle)) return false;
      } else {
        const val = (r as unknown as Record<string, unknown>)[k];
        if (!String(val ?? '').toLowerCase().includes(needle)) return false;
      }
    }

    return true;
  });
}

function pickHeader(
  headers: string[],
  used: Set<string>,
  matchers: RegExp[]
): string | null {
  for (const rx of matchers) {
    const hit = headers.find((h) => !used.has(h) && rx.test(h.toLowerCase().trim()));
    if (hit) {
      used.add(hit);
      return hit;
    }
  }
  return null;
}

export interface ExtractedTestReportResult {
  rows: TestReportRow[];
  extraColumnsByAccount: Record<TestReportAccount, string[]>;
  accountCounts: Record<TestReportAccount, number>;
}

export interface TestReportImportOptions {
  defaultBuyer?: string;
  defaultSeason?: string;
  defaultSampling?: string;
  rowAssignments?: ImportRowAssignment[];
}

/**
 * Extracts ALL columns and rows from one or more uploaded Excel sheets into TestReportRows.
 * - Maps standard merchandising and the 9 lab test columns cleanly.
 * - Preserves EVERY additional unrecognized Excel column inside `row.extraFields`
 *   and lists them in `extraColumnsByAccount` so zero spreadsheet data is lost.
 */
export function extractTestReportsFromSheets(
  sheets: ParsedExcelSheet[],
  fallbackAccount: TestReportAccount = "Levi's",
  options: TestReportImportOptions = {}
): ExtractedTestReportResult {
  const rows: TestReportRow[] = [];
  const extraSets: Record<TestReportAccount, Set<string>> = {
    "Levi's": new Set<string>(),
    Orbico: new Set<string>(),
    Liverpool: new Set<string>(),
  };
  const accountCounts: Record<TestReportAccount, number> = {
    "Levi's": 0,
    Orbico: 0,
    Liverpool: 0,
  };

  let globalRowIdx = 0;

  for (const sheet of sheets) {
    if (!sheet.headers.length || !sheet.rows.length) continue;

    const sheetAccount = detectAccountFromSheetName(sheet.name);
    const used = new Set<string>();

    const cAccount = pickHeader(sheet.headers, used, [
      /^(buyer|account|brand|customer|client)$/,
      /buyer|account|brand|customer/,
    ]);
    const cSeason = pickHeader(sheet.headers, used, [/^season$/, /season|collection/]);
    const cSampling = pickHeader(sheet.headers, used, [
      /^(sampling|sample\s*stage|sample\s*type|stage)$/,
      /sampling|sample\s*stage|sample\s*type|dev\s*stage/,
    ]);
    const cPo = pickHeader(sheet.headers, used, [
      /^(po|po\s*#|po\s*no\.?|order\s*no\.?|lot\s*#?)$/,
      /\bpo\b|purchase\s*order|lot\s*no|order\s*#/,
    ]);
    const cPc5 = pickHeader(sheet.headers, used, [/^pc5$/, /\bpc5\b|style\s*code|style\s*#/]);
    const cStyle = pickHeader(sheet.headers, used, [
      /^(style|style\s*name|fit|garment\s*desc)/,
      /style\s*name|product\s*name|description|garment\s*style/,
    ]);
    const cColorway = pickHeader(sheet.headers, used, [
      /^(pc9|colorway|colorway\s*code)$/,
      /pc9|colorway/,
    ]);
    const cMatCode = pickHeader(sheet.headers, used, [
      /^(material\s*code|fabric\s*code|article)$/,
      /material\s*code|fabric\s*code|mill\s*art|article/,
    ]);
    const cMill = pickHeader(sheet.headers, used, [
      /^(mill|fabric\s*mill|fabric\s*supplier)$/,
      /\bmill\b|fabric\s*supplier|vendor/,
    ]);
    const cWash = pickHeader(sheet.headers, used, [
      /^(wash|color|wash\s*\/?\s*color|shade)$/,
      /wash|color|shade|finish/,
    ]);
    const cLab = pickHeader(sheet.headers, used, [
      /^(lab|lab\s*name|testing\s*lab)$/,
      /\blab\b|bureau|intertek|sgs|tuv/,
    ]);

    // 9 exact lab test fields
    const cGarmentPkg = pickHeader(sheet.headers, used, [
      /garment.*package|gmt.*package|garm.*pkg/,
    ]);
    const cGarmentReportNo = pickHeader(sheet.headers, used, [
      /garment.*report.*(no|num|#)|gmt.*report.*(no|num|#)|garment.*test\s*#/,
    ]);
    const cGarmentResult = pickHeader(sheet.headers, used, [
      /garment.*(test\s*)?(result|status|pass|fail)|gmt.*(result|status)/,
    ]);
    const cGarmentDate = pickHeader(sheet.headers, used, [
      /garment.*report.*date|garment.*date|gmt.*report.*date/,
    ]);
    const cGarmentRemarks = pickHeader(sheet.headers, used, [
      /garment.*remark|garment.*comment|gmt.*remark/,
    ]);
    const cFabricPkg = pickHeader(sheet.headers, used, [/fabric.*package|fab.*package|fab.*pkg/]);
    const cFabricTestNo = pickHeader(sheet.headers, used, [
      /fabric.*(test|report).*(#|no|num)|fab.*test.*#/,
    ]);
    const cFabricResult = pickHeader(sheet.headers, used, [
      /fabric.*(test\s*)?(pass|fail|result|status)|fab.*(pass|fail|result|status)/,
    ]);
    const cFabricRemarks = pickHeader(sheet.headers, used, [
      /fabric.*remark|fabric.*comment|fab.*remark/,
    ]);

    // Remaining headers become dynamic extra columns so ALL Excel data is preserved and visible
    const extraHeaders = sheet.headers.filter((h) => !used.has(h) && h.trim() !== '');

    const clean = (val: unknown) => String(val ?? '').trim();

    for (const rawRow of sheet.rows) {
      const assignment = options.rowAssignments?.[globalRowIdx];
      globalRowIdx++;

      const manualBuyer = clean(assignment?.buyer || options.defaultBuyer);
      const manualBuyerAsAccount = manualBuyer ? detectAccountFromSheetName(manualBuyer) : null;
      const accountFromCol = cAccount
        ? normalizeAccountName(rawRow[cAccount], sheetAccount || fallbackAccount)
        : null;
      const account: TestReportAccount =
        manualBuyerAsAccount || accountFromCol || sheetAccount || fallbackAccount;

      const buyer = manualBuyer || (cAccount ? clean(rawRow[cAccount]) : '') || account;
      const season =
        clean(assignment?.season || options.defaultSeason) ||
        (cSeason ? clean(rawRow[cSeason]) : '') ||
        'H2 2027';
      const sampling =
        clean(assignment?.sampling || options.defaultSampling) ||
        (cSampling ? clean(rawRow[cSampling]) : '') ||
        'Lab Test';

      const garmentTestResult = cGarmentResult ? normalizeResultOption(rawRow[cGarmentResult]) : '';
      const fabricTestResult = cFabricResult ? normalizeResultOption(rawRow[cFabricResult]) : '';

      let rowColor: TestReportRow['rowColor'] = 'default';
      if (garmentTestResult === 'ACCEPTED') rowColor = 'green';
      else if (
        garmentTestResult === 'REJECTED' ||
        garmentTestResult === 'FAIL BUT REPORT NOT PUBLISHED'
      ) {
        rowColor = 'red';
      }

      const extraFields: Record<string, string> = {};
      for (const h of extraHeaders) {
        const val = clean(rawRow[h]);
        extraFields[h] = val;
        extraSets[account].add(h);
      }

      const row: TestReportRow = {
        id: genId('tr'),
        account,
        rowColor,
        buyer,
        season,
        sampling,
        poNo: cPo ? clean(rawRow[cPo]) : '',
        styleName: cStyle ? clean(rawRow[cStyle]) : '',
        pc5: cPc5 ? clean(rawRow[cPc5]) : '',
        colorwayCode: cColorway ? clean(rawRow[cColorway]) : '',
        materialCode: cMatCode ? clean(rawRow[cMatCode]) : '',
        mill: cMill ? clean(rawRow[cMill]) : '',
        washColor: cWash ? clean(rawRow[cWash]) : '',
        labName: cLab ? clean(rawRow[cLab]) : '',
        garmentPackage: cGarmentPkg ? normalizePackageOption(rawRow[cGarmentPkg]) : '',
        garmentReportNo: cGarmentReportNo ? clean(rawRow[cGarmentReportNo]) : '',
        garmentTestResult,
        garmentReportDate: cGarmentDate ? normalizeIsoDateInput(rawRow[cGarmentDate]) : '',
        garmentReportRemarks: cGarmentRemarks ? clean(rawRow[cGarmentRemarks]) : '',
        fabricPackage: cFabricPkg ? normalizePackageOption(rawRow[cFabricPkg]) : '',
        fabricTestNo: cFabricTestNo ? clean(rawRow[cFabricTestNo]) : '',
        fabricTestResult,
        fabricReportRemarks: cFabricRemarks ? clean(rawRow[cFabricRemarks]) : '',
        extraFields: extraHeaders.length > 0 ? extraFields : undefined,
      };

      rows.push(row);
      accountCounts[account]++;
    }
  }

  return {
    rows,
    extraColumnsByAccount: {
      "Levi's": Array.from(extraSets["Levi's"]),
      Orbico: Array.from(extraSets.Orbico),
      Liverpool: Array.from(extraSets.Liverpool),
    },
    accountCounts,
  };
}
