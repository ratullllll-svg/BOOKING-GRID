import { createDefaultProfile, REF_DATE } from '../data/demoData';
import type {
  AlertItem,
  EntityAlertStatus,
  EntityProfile,
  EntityType,
  FabricBulkSettings,
  FabricRow,
  FilterState,
  ImportRowAssignment,
  ImportTargetType,
  MillInhouseStats,
  ReceivingQuality,
  SummaryEntity,
  TrimsRow,
} from '../types';

export function genId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

function toTwoDigitYear(yy: number): number {
  return yy < 70 ? 2000 + yy : 1900 + yy;
}

function buildValidIso(y: number, m: number, d: number): string {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return '';
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return '';
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function normalizeIsoDateInput(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return buildValidIso(raw.getFullYear(), raw.getMonth() + 1, raw.getDate());
  }
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 20000 && raw <= 80000) {
    const excelEpochMs = Date.UTC(1899, 11, 30);
    const dt = new Date(excelEpochMs + Math.round(raw) * 86400000);
    return buildValidIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }
  const s = String(raw).trim();
  if (!s || s === '-' || s === '—' || /^n\/?a$/i.test(s)) return '';

  // Excel serial stored as numeric string (e.g. "46362")
  if (/^\d{5}$/.test(s)) {
    const num = Number(s);
    if (num >= 20000 && num <= 80000) {
      const excelEpochMs = Date.UTC(1899, 11, 30);
      const dt = new Date(excelEpochMs + num * 86400000);
      return buildValidIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    }
  }

  // ISO YYYY-MM-DD or YYYY/MM/DD or full ISO timestamp
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    return buildValidIso(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  // DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY (or MM/DD/YYYY when second group > 12)
  const dmyMatch = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (dmyMatch) {
    const p1 = Number(dmyMatch[1]);
    const p2 = Number(dmyMatch[2]);
    const rawYear = Number(dmyMatch[3]);
    const year = dmyMatch[3].length === 2 ? toTwoDigitYear(rawYear) : rawYear;
    if (p2 > 12 && p1 <= 12) {
      return buildValidIso(year, p1, p2);
    }
    return buildValidIso(year, p2, p1);
  }

  // D-Mon-YY / DD-Mon-YYYY / D Mon YYYY
  const textMatch = s.match(/^(\d{1,2})[\s-]+([A-Za-z]+)[\s,-]+(\d{2,4})$/);
  if (textMatch) {
    const monthStr = MONTH_MAP[textMatch[2].toLowerCase()];
    if (monthStr) {
      const rawYear = Number(textMatch[3]);
      const year = textMatch[3].length === 2 ? toTwoDigitYear(rawYear) : rawYear;
      return buildValidIso(year, Number(monthStr), Number(textMatch[1]));
    }
  }

  // Fallback for valid JS date strings like "Dec 6, 2026"
  if (/[A-Za-z]{3}/.test(s)) {
    const parsed = new Date(s);
    if (!Number.isNaN(parsed.getTime())) {
      return buildValidIso(parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate());
    }
  }

  return '';
}

export function fmtShortDate(iso: string): string {
  if (!iso) return '—';
  const normalized = normalizeIsoDateInput(iso) || iso;
  const parts = String(normalized).split('-');
  if (parts.length !== 3) return iso;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabel = months[parseInt(parts[1], 10) - 1] || parts[1];
  return `${parseInt(parts[2], 10)}-${monthLabel}`;
}

export function fmtNum(n: number | string | '' | null | undefined): string {
  const val = typeof n === 'number' ? n : parseFloat(String(n ?? ''));
  if (Number.isNaN(val)) return '0';
  return val.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function calculateTrimsQty(gmtsQty: number, qtyPerGmts: number): number {
  const g = Number.isFinite(gmtsQty) ? gmtsQty : 0;
  const p = Number.isFinite(qtyPerGmts) ? qtyPerGmts : 0;
  return Math.round(g * p * 100) / 100;
}

export function makeSliceProfileKey(
  entityName: string,
  season?: string,
  buyer?: string
): string {
  const cleanName = (entityName || '').trim();
  const cleanSeason = (season || '').trim();
  const cleanBuyer = (buyer || '').trim();
  if (cleanName && cleanSeason && cleanBuyer) {
    return `${cleanName}::${cleanSeason}::${cleanBuyer}`;
  }
  return cleanName;
}

export function getProfileOrDefault(
  profiles: Record<string, EntityProfile>,
  entityType: EntityType,
  entityName: string,
  season?: string,
  buyer?: string
): EntityProfile {
  const key = (entityName || '').trim();
  if (key && season && buyer) {
    const sliceKey = makeSliceProfileKey(key, season, buyer);
    if (profiles[sliceKey]) return profiles[sliceKey];
  }
  if (key && profiles[key]) return profiles[key];
  return createDefaultProfile(entityType);
}

export function getMillInhouseStats(
  fabricRows: FabricRow[],
  millName: string,
  season?: string,
  buyer?: string
): MillInhouseStats {
  const targetSeason = season ? season.trim() : '';
  const targetBuyer = buyer ? buyer.trim() : '';
  const mRows = fabricRows.filter((r) => {
    if ((r.mill || '').trim() !== millName) return false;
    if (targetSeason && ((r.season || '').trim() || 'Unassigned Season') !== targetSeason) {
      return false;
    }
    if (targetBuyer && ((r.buyer || '').trim() || 'Unassigned Buyer') !== targetBuyer) {
      return false;
    }
    return true;
  });
  const totalRows = mRows.length;
  const inhouseRows = mRows.filter((r) => Boolean(r.inhouseDate)).length;
  const totalBookQty = mRows.reduce((s, r) => s + (Number(r.bookingQty) || 0), 0);
  const totalRecQty = mRows.reduce((s, r) => s + (Number(r.receivingQty) || 0), 0);
  const latestInhouse = mRows
    .map((r) => r.inhouseDate)
    .filter(Boolean)
    .sort()
    .pop() || '';
  const allInhouse = totalRows > 0 && inhouseRows === totalRows;
  return { totalRows, inhouseRows, totalBookQty, totalRecQty, latestInhouse, allInhouse };
}

export function getEntityAlerts(
  entityType: EntityType,
  entityName: string,
  supplierProfiles: Record<string, EntityProfile>,
  millProfiles: Record<string, EntityProfile>,
  fabricRows: FabricRow[],
  refDate: string = REF_DATE,
  season?: string,
  buyer?: string
): EntityAlertStatus {
  const profiles = entityType === 'mill' ? millProfiles : supplierProfiles;
  const profile = getProfileOrDefault(profiles, entityType, entityName, season, buyer);
  const isMill = entityType === 'mill';
  const millStats = isMill ? getMillInhouseStats(fabricRows, entityName, season, buyer) : null;
  const hasSliceScope = Boolean(season && buyer);
  const sliceProfile = hasSliceScope
    ? profiles[makeSliceProfileKey(entityName, season, buyer)]
    : undefined;
  const isInhouse = isMill
    ? Boolean(
        millStats?.allInhouse ||
          (hasSliceScope ? sliceProfile?.inhouseDate : profile.inhouseDate)
      )
    : Boolean(profile.inhouseDate);

  const missingPickup =
    !isInhouse &&
    Boolean(profile.estReadyDate) &&
    profile.estReadyDate <= refDate &&
    !profile.pickupDate;
  const etaArrived =
    !isInhouse && Boolean(profile.eta) && profile.eta <= refDate && !profile.reqMade;

  return { missingPickup, etaArrived, isInhouse, profile, millStats };
}

export function collectAllAlerts(
  trimsRows: TrimsRow[],
  fabricRows: FabricRow[],
  supplierProfiles: Record<string, EntityProfile>,
  millProfiles: Record<string, EntityProfile>,
  refDate: string = REF_DATE
): AlertItem[] {
  const alerts: AlertItem[] = [];

  const pushEntityAlerts = (
    entityType: EntityType,
    name: string,
    status: EntityAlertStatus,
    season?: string,
    buyer?: string
  ) => {
    const scopeId = season && buyer ? `${entityType}-${name}-${season}-${buyer}` : `${entityType}-${name}`;
    if (status.missingPickup) {
      alerts.push({
        id: `pickup-${scopeId}`,
        type: 'pickup',
        entityType,
        entityName: name,
        ...(season && buyer ? { season, buyer } : {}),
        date: status.profile.estReadyDate,
        label: `Est. Ready (${fmtShortDate(status.profile.estReadyDate)}) passed — Pick Up Date missing`,
      });
    }
    if (status.etaArrived) {
      alerts.push({
        id: `eta-${scopeId}`,
        type: 'eta',
        entityType,
        entityName: name,
        ...(season && buyer ? { season, buyer } : {}),
        date: status.profile.eta,
        label: `ETA (${fmtShortDate(status.profile.eta)}) arrived — Check Inbound & Make Req`,
      });
    }
  };

  const supplierSlices = new Map<string, Set<string>>();
  for (const r of trimsRows) {
    const s = (r.supplier || '').trim();
    if (!s) continue;
    const season = (r.season || '').trim() || 'Unassigned Season';
    const buyer = (r.buyer || '').trim() || 'Unassigned Buyer';
    let set = supplierSlices.get(s);
    if (!set) {
      set = new Set<string>();
      supplierSlices.set(s, set);
    }
    set.add(`${season}::${buyer}`);
  }

  for (const s of Array.from(supplierSlices.keys()).sort()) {
    const slices = Array.from(supplierSlices.get(s) || []);
    const sliceOverrides = slices.filter((sb) => Boolean(supplierProfiles[`${s}::${sb}`]));
    if (sliceOverrides.length === 0) {
      const a = getEntityAlerts('supplier', s, supplierProfiles, millProfiles, fabricRows, refDate);
      pushEntityAlerts('supplier', s, a);
    } else {
      for (const sb of slices) {
        const [season, buyer] = sb.split('::');
        const a = getEntityAlerts(
          'supplier',
          s,
          supplierProfiles,
          millProfiles,
          fabricRows,
          refDate,
          season,
          buyer
        );
        pushEntityAlerts('supplier', s, a, season, buyer);
      }
    }
  }

  const millSlices = new Map<string, Set<string>>();
  for (const r of fabricRows) {
    const m = (r.mill || '').trim();
    if (!m) continue;
    const season = (r.season || '').trim() || 'Unassigned Season';
    const buyer = (r.buyer || '').trim() || 'Unassigned Buyer';
    let set = millSlices.get(m);
    if (!set) {
      set = new Set<string>();
      millSlices.set(m, set);
    }
    set.add(`${season}::${buyer}`);
  }

  for (const m of Array.from(millSlices.keys()).sort()) {
    const slices = Array.from(millSlices.get(m) || []);
    const sliceOverrides = slices.filter((sb) => Boolean(millProfiles[`${m}::${sb}`]));
    if (sliceOverrides.length === 0) {
      const a = getEntityAlerts('mill', m, supplierProfiles, millProfiles, fabricRows, refDate);
      pushEntityAlerts('mill', m, a);
    } else {
      for (const sb of slices) {
        const [season, buyer] = sb.split('::');
        const a = getEntityAlerts(
          'mill',
          m,
          supplierProfiles,
          millProfiles,
          fabricRows,
          refDate,
          season,
          buyer
        );
        pushEntityAlerts('mill', m, a, season, buyer);
      }
    }
  }

  return alerts;
}

export function autoFillFabricRow(
  row: FabricRow,
  bulk: FabricBulkSettings,
  refDate: string = REF_DATE
): FabricRow {
  const customParsed = parseFloat(bulk.customQty);
  const receivingQty = bulk.autoQty
    ? Number(row.bookingQty) || 0
    : !Number.isNaN(customParsed)
      ? customParsed
      : Number(row.bookingQty) || 0;

  return {
    ...row,
    inhouseDate: bulk.date || refDate,
    receivedBy: (bulk.personName || 'Rahat').trim(),
    receivingQty,
    receivingQuality: bulk.quality || 'Pass / OK',
    rowColor: 'green',
    update: 'Inhouse Received',
  };
}

export function clearFabricRowInhouse(row: FabricRow): FabricRow {
  return {
    ...row,
    inhouseDate: '',
    receivedBy: '',
    receivingQty: '',
    receivingQuality: 'Pending QC',
    rowColor: row.rowColor === 'green' ? 'default' : row.rowColor,
  };
}

export function filterTrimsRows(
  rows: TrimsRow[],
  supplierProfiles: Record<string, EntityProfile>,
  filters: FilterState,
  colFilters: Record<string, string>
): TrimsRow[] {
  return rows.filter((r) => {
    const p = getProfileOrDefault(supplierProfiles, 'supplier', r.supplier, r.season, r.buyer);
    if (filters.global) {
      const q = filters.global.toLowerCase();
      const blob = [
        r.season,
        r.buyer,
        r.sampling,
        r.supplier,
        r.itemName,
        r.itemCode,
        r.materialDesc,
        r.color,
        r.gender,
        r.measurement,
        r.storeComments,
        r.bookingDate,
        p.piNo,
        p.piStatus,
        p.paymentStatus,
      ]
        .join(' ')
        .toLowerCase();
      if (!blob.includes(q)) return false;
    }
    if (filters.season !== 'ALL' && (r.season || '').trim() !== filters.season) return false;
    if (filters.buyer !== 'ALL' && (r.buyer || '').trim() !== filters.buyer) return false;
    if (filters.sampling !== 'ALL' && (r.sampling || '').trim() !== filters.sampling) return false;
    if (filters.entity !== 'ALL' && (r.supplier || '').trim() !== filters.entity) return false;
    if (filters.category !== 'ALL' && (r.itemName || '').trim() !== filters.category) return false;
    if (filters.rowColor !== 'ALL' && (r.rowColor || 'default') !== filters.rowColor) return false;
    if (filters.piStatus !== 'ALL' && p.piStatus !== filters.piStatus) return false;
    if (filters.piEbsStatus !== 'ALL' && p.piEbsStatus !== filters.piEbsStatus) return false;
    if (filters.docsShared !== 'ALL' && p.docsShared !== filters.docsShared) return false;
    if (filters.dateFrom || filters.dateTo) {
      const d = filters.dateField === 'inhouseDate' ? p.inhouseDate || '' : r.bookingDate || '';
      if (!d) return false;
      if (filters.dateFrom && d < filters.dateFrom) return false;
      if (filters.dateTo && d > filters.dateTo) return false;
    }
    for (const [k, v] of Object.entries(colFilters)) {
      if (v) {
        const val = (r as unknown as Record<string, unknown>)[k];
        if (!String(val ?? '').toLowerCase().includes(v.toLowerCase())) return false;
      }
    }
    return true;
  });
}

export function filterFabricRows(
  rows: FabricRow[],
  millProfiles: Record<string, EntityProfile>,
  filters: FilterState,
  colFilters: Record<string, string>
): FabricRow[] {
  return rows.filter((r) => {
    const p = getProfileOrDefault(millProfiles, 'mill', r.mill, r.season, r.buyer);
    if (filters.global) {
      const q = filters.global.toLowerCase();
      const blob = [
        r.season,
        r.buyer,
        r.sampling,
        r.pc5,
        r.colorwayCode,
        r.gender,
        r.contentDesc,
        r.materialCode,
        r.lookColor,
        r.mill,
        r.update,
        r.readyDate,
        r.inhouseDate,
        r.receivedBy,
        r.receivingQty,
        r.receivingQuality,
        p.piNo,
        p.paymentStatus,
      ]
        .join(' ')
        .toLowerCase();
      if (!blob.includes(q)) return false;
    }
    if (filters.season !== 'ALL' && (r.season || '').trim() !== filters.season) return false;
    if (filters.buyer !== 'ALL' && (r.buyer || '').trim() !== filters.buyer) return false;
    if (filters.sampling !== 'ALL' && (r.sampling || '').trim() !== filters.sampling) return false;
    if (filters.entity !== 'ALL' && (r.mill || '').trim() !== filters.entity) return false;
    if (filters.category !== 'ALL' && (r.gender || '').trim() !== filters.category) return false;
    if (filters.rowColor !== 'ALL' && (r.rowColor || 'default') !== filters.rowColor) return false;
    if (filters.piStatus !== 'ALL' && p.piStatus !== filters.piStatus) return false;
    if (filters.piEbsStatus !== 'ALL' && p.piEbsStatus !== filters.piEbsStatus) return false;
    if (filters.docsShared !== 'ALL' && p.docsShared !== filters.docsShared) return false;
    if (filters.inhouseState === 'inhouse' && !r.inhouseDate) return false;
    if (filters.inhouseState === 'pending' && Boolean(r.inhouseDate)) return false;
    if (
      filters.recQuality !== 'ALL' &&
      (r.receivingQuality || 'Pending QC') !== filters.recQuality
    ) {
      return false;
    }
    if (filters.dateFrom || filters.dateTo) {
      const d = filters.dateField === 'inhouseDate' ? r.inhouseDate || '' : r.readyDate || '';
      if (!d) return false;
      if (filters.dateFrom && d < filters.dateFrom) return false;
      if (filters.dateTo && d > filters.dateTo) return false;
    }
    for (const [k, v] of Object.entries(colFilters)) {
      if (v) {
        const val = (r as unknown as Record<string, unknown>)[k];
        if (!String(val ?? '').toLowerCase().includes(v.toLowerCase())) return false;
      }
    }
    return true;
  });
}

const SAMPLING_ORDER = ['proto', 'fit', 'sms', 'pp', 'top', 'production', 'lab test'];

function compareSampling(a: string, b: string): number {
  const ia = SAMPLING_ORDER.indexOf(a.toLowerCase());
  const ib = SAMPLING_ORDER.indexOf(b.toLowerCase());
  if (ia !== -1 && ib !== -1) return ia - ib;
  if (ia !== -1) return -1;
  if (ib !== -1) return 1;
  return a.localeCompare(b);
}

export interface BuyerSeasonSamplingGroup<T> {
  key: string;
  buyer: string;
  season: string;
  sampling: string;
  rows: T[];
}

export function groupRowsByBuyerSeasonSampling<
  T extends { buyer?: string; season?: string; sampling?: string },
>(rows: T[]): BuyerSeasonSamplingGroup<T>[] {
  const map = new Map<string, BuyerSeasonSamplingGroup<T>>();
  for (const r of rows) {
    const buyer = (r.buyer || '').trim() || 'Unassigned Buyer';
    const season = (r.season || '').trim() || 'Unassigned Season';
    const sampling = (r.sampling || '').trim() || 'Unassigned Sampling';
    const key = `bss::${buyer}::${season}::${sampling}`;
    let group = map.get(key);
    if (!group) {
      group = { key, buyer, season, sampling, rows: [] };
      map.set(key, group);
    }
    group.rows.push(r);
  }
  return Array.from(map.values()).sort((a, b) => {
    const buyerCmp = a.buyer.localeCompare(b.buyer);
    if (buyerCmp !== 0) return buyerCmp;
    const seasonCmp = a.season.localeCompare(b.season);
    if (seasonCmp !== 0) return seasonCmp;
    return compareSampling(a.sampling, b.sampling);
  });
}

export function makeEntityKey(entityType: EntityType, name: string): string {
  return `${entityType}::${name}`;
}

export function makeSummarySliceKey(
  entityType: EntityType,
  name: string,
  season: string,
  buyer: string
): string {
  return `${entityType}::${name}::${season}::${buyer}`;
}

export function parseEntityKey(
  key: string
): { entityType: EntityType; name: string; season?: string; buyer?: string } | null {
  const parts = key.split('::');
  if (parts.length < 2) return null;
  const entityType = parts[0];
  const name = parts[1];
  if ((entityType !== 'supplier' && entityType !== 'mill') || !name) return null;
  if (parts.length >= 4 && parts[2] && parts[3]) {
    return { entityType, name, season: parts[2], buyer: parts[3] };
  }
  return { entityType, name };
}

export interface BuildSummaryOptions {
  splitBySeasonBuyer?: boolean;
}

function uniqueSorted(values: string[]): string[] {
  return Array.from(new Set(values.map((v) => v.trim()).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b)
  );
}

export function buildSummaryEntities(
  trimsRows: TrimsRow[],
  fabricRows: FabricRow[],
  supplierProfiles: Record<string, EntityProfile>,
  millProfiles: Record<string, EntityProfile>,
  refDate: string = REF_DATE,
  options: BuildSummaryOptions = {}
): SummaryEntity[] {
  const splitBySeasonBuyer = Boolean(options.splitBySeasonBuyer);
  const list: SummaryEntity[] = [];

  if (!splitBySeasonBuyer) {
    const suppliers = Array.from(
      new Set(trimsRows.map((r) => (r.supplier || '').trim()).filter(Boolean))
    ).sort();

    for (const name of suppliers) {
      const a = getEntityAlerts('supplier', name, supplierProfiles, millProfiles, fabricRows, refDate);
      const rows = trimsRows.filter((r) => (r.supplier || '').trim() === name);
      const seasons = uniqueSorted(rows.map((r) => r.season || ''));
      const buyers = uniqueSorted(rows.map((r) => r.buyer || ''));
      const samplings = uniqueSorted(rows.map((r) => r.sampling || '')).sort(compareSampling);
      const totalBookQty = rows.reduce(
        (s, r) => s + (Number(r.actBookingQty || r.estBookingQty || r.qty) || 0),
        0
      );
      list.push({
        key: makeEntityKey('supplier', name),
        baseKey: makeEntityKey('supplier', name),
        type: 'trims',
        entityType: 'supplier',
        name,
        season: seasons.join(' · ') || 'Unassigned Season',
        buyer: buyers.join(' · ') || 'Unassigned Buyer',
        seasons,
        buyers,
        samplings,
        rowCount: rows.length,
        totalBookQty,
        totalRecQty: 0,
        qtyUnit: 'PCS',
        item: a.profile.itemLabel || rows[0]?.itemName || 'Trims',
        piNo: a.profile.piNo || 'not shared',
        piValue: Number(a.profile.piValue) || 0,
        piStatus: a.profile.piStatus || 'Pending',
        piEbsStatus: a.profile.piEbsStatus || 'Pending',
        docsShared: a.profile.docsShared || 'No',
        bookingDate: a.profile.bookingDate || '',
        estReadyDate: a.profile.estReadyDate || '',
        actReadyDate: a.profile.actReadyDate || '',
        readyDate: a.profile.actReadyDate || a.profile.estReadyDate || 'N/A',
        pickupDate: a.profile.pickupDate || '',
        eta: a.profile.eta || '',
        inhouseDate: a.profile.inhouseDate || '',
        reqMade: Boolean(a.profile.reqMade),
        inhouseStatusText: a.isInhouse
          ? 'Inhouse'
          : a.profile.eta
            ? `Will be inhouse ${fmtShortDate(a.profile.eta)}`
            : 'Pending',
        inhouseSubText: `${rows.length} item${rows.length === 1 ? '' : 's'} · Book ${fmtNum(totalBookQty)}`,
        isInhouse: a.isInhouse,
        paymentStatus: a.profile.paymentStatus || 'Pending',
        missingPickup: a.missingPickup,
        etaArrived: a.etaArrived,
      });
    }

    const mills = Array.from(
      new Set(fabricRows.map((r) => (r.mill || '').trim()).filter(Boolean))
    ).sort();

    for (const name of mills) {
      const a = getEntityAlerts('mill', name, supplierProfiles, millProfiles, fabricRows, refDate);
      const rows = fabricRows.filter((r) => (r.mill || '').trim() === name);
      const seasons = uniqueSorted(rows.map((r) => r.season || ''));
      const buyers = uniqueSorted(rows.map((r) => r.buyer || ''));
      const samplings = uniqueSorted(rows.map((r) => r.sampling || '')).sort(compareSampling);
      const st = a.millStats!;
      let statusText = a.isInhouse
        ? 'Inhouse'
        : a.profile.eta
          ? `Will be inhouse ${fmtShortDate(a.profile.eta)}`
          : 'Pending';
      if (!a.isInhouse && st.inhouseRows > 0) {
        statusText = `Partial (${st.inhouseRows}/${st.totalRows} Inhouse)`;
      }
      const effectiveInhouseDate = a.profile.inhouseDate || (st.allInhouse ? st.latestInhouse : '');
      list.push({
        key: makeEntityKey('mill', name),
        baseKey: makeEntityKey('mill', name),
        type: 'fabric',
        entityType: 'mill',
        name,
        season: seasons.join(' · ') || 'Unassigned Season',
        buyer: buyers.join(' · ') || 'Unassigned Buyer',
        seasons,
        buyers,
        samplings,
        rowCount: st.totalRows,
        totalBookQty: st.totalBookQty,
        totalRecQty: st.totalRecQty,
        qtyUnit: rows[0]?.unitsToBook || 'YDS',
        item: a.profile.itemLabel || 'Fabric',
        piNo: a.profile.piNo || 'not shared',
        piValue: Number(a.profile.piValue) || 0,
        piStatus: a.profile.piStatus || 'Pending',
        piEbsStatus: a.profile.piEbsStatus || 'Pending',
        docsShared: a.profile.docsShared || 'No',
        bookingDate: a.profile.bookingDate || '',
        estReadyDate: a.profile.estReadyDate || '',
        actReadyDate: a.profile.actReadyDate || '',
        readyDate: a.profile.actReadyDate || a.profile.estReadyDate || 'N/A',
        pickupDate: a.profile.pickupDate || '',
        eta: a.profile.eta || '',
        inhouseDate: effectiveInhouseDate,
        reqMade: Boolean(a.profile.reqMade),
        inhouseStatusText: statusText,
        inhouseSubText: `${st.inhouseRows}/${st.totalRows} rows · Rec ${fmtNum(st.totalRecQty)} yds`,
        isInhouse: a.isInhouse,
        paymentStatus: a.profile.paymentStatus || 'Pending',
        missingPickup: a.missingPickup,
        etaArrived: a.etaArrived,
      });
    }

    return list;
  }

  // Separated mode: split each supplier & mill by unique (Season, Buyer)
  const trimsSliceMap = new Map<
    string,
    { name: string; season: string; buyer: string; rows: TrimsRow[] }
  >();
  for (const r of trimsRows) {
    const name = (r.supplier || '').trim();
    if (!name) continue;
    const season = (r.season || '').trim() || 'Unassigned Season';
    const buyer = (r.buyer || '').trim() || 'Unassigned Buyer';
    const mapKey = `${name}::${season}::${buyer}`;
    let slice = trimsSliceMap.get(mapKey);
    if (!slice) {
      slice = { name, season, buyer, rows: [] };
      trimsSliceMap.set(mapKey, slice);
    }
    slice.rows.push(r);
  }

  for (const slice of trimsSliceMap.values()) {
    const { name, season, buyer, rows } = slice;
    const a = getEntityAlerts(
      'supplier',
      name,
      supplierProfiles,
      millProfiles,
      fabricRows,
      refDate,
      season,
      buyer
    );
    const samplings = uniqueSorted(rows.map((r) => r.sampling || '')).sort(compareSampling);
    const totalBookQty = rows.reduce(
      (s, r) => s + (Number(r.actBookingQty || r.estBookingQty || r.qty) || 0),
      0
    );
    const sliceItemNames = uniqueSorted(rows.map((r) => r.itemName || ''));
    const hasCustomSliceItem = Boolean(
      supplierProfiles[makeSliceProfileKey(name, season, buyer)]?.itemLabel
    );
    const itemDisplay = hasCustomSliceItem
      ? a.profile.itemLabel
      : a.profile.itemLabel || sliceItemNames.join(', ') || 'Trims';

    list.push({
      key: makeSummarySliceKey('supplier', name, season, buyer),
      baseKey: makeEntityKey('supplier', name),
      type: 'trims',
      entityType: 'supplier',
      name,
      season,
      buyer,
      seasons: [season],
      buyers: [buyer],
      samplings,
      rowCount: rows.length,
      totalBookQty,
      totalRecQty: 0,
      qtyUnit: 'PCS',
      item: itemDisplay,
      piNo: a.profile.piNo || 'not shared',
      piValue: Number(a.profile.piValue) || 0,
      piStatus: a.profile.piStatus || 'Pending',
      piEbsStatus: a.profile.piEbsStatus || 'Pending',
      docsShared: a.profile.docsShared || 'No',
      bookingDate: a.profile.bookingDate || '',
      estReadyDate: a.profile.estReadyDate || '',
      actReadyDate: a.profile.actReadyDate || '',
      readyDate: a.profile.actReadyDate || a.profile.estReadyDate || 'N/A',
      pickupDate: a.profile.pickupDate || '',
      eta: a.profile.eta || '',
      inhouseDate: a.profile.inhouseDate || '',
      reqMade: Boolean(a.profile.reqMade),
      inhouseStatusText: a.isInhouse
        ? 'Inhouse'
        : a.profile.eta
          ? `Will be inhouse ${fmtShortDate(a.profile.eta)}`
          : 'Pending',
      inhouseSubText: `${rows.length} item${rows.length === 1 ? '' : 's'} · Book ${fmtNum(totalBookQty)}`,
      isInhouse: a.isInhouse,
      paymentStatus: a.profile.paymentStatus || 'Pending',
      missingPickup: a.missingPickup,
      etaArrived: a.etaArrived,
    });
  }

  const fabricSliceMap = new Map<
    string,
    { name: string; season: string; buyer: string; rows: FabricRow[] }
  >();
  for (const r of fabricRows) {
    const name = (r.mill || '').trim();
    if (!name) continue;
    const season = (r.season || '').trim() || 'Unassigned Season';
    const buyer = (r.buyer || '').trim() || 'Unassigned Buyer';
    const mapKey = `${name}::${season}::${buyer}`;
    let slice = fabricSliceMap.get(mapKey);
    if (!slice) {
      slice = { name, season, buyer, rows: [] };
      fabricSliceMap.set(mapKey, slice);
    }
    slice.rows.push(r);
  }

  for (const slice of fabricSliceMap.values()) {
    const { name, season, buyer, rows } = slice;
    const a = getEntityAlerts(
      'mill',
      name,
      supplierProfiles,
      millProfiles,
      fabricRows,
      refDate,
      season,
      buyer
    );
    const st = a.millStats!;
    const samplings = uniqueSorted(rows.map((r) => r.sampling || '')).sort(compareSampling);
    let statusText = a.isInhouse
      ? 'Inhouse'
      : a.profile.eta
        ? `Will be inhouse ${fmtShortDate(a.profile.eta)}`
        : 'Pending';
    if (!a.isInhouse && st.inhouseRows > 0) {
      statusText = `Partial (${st.inhouseRows}/${st.totalRows} Inhouse)`;
    }
    const effectiveInhouseDate =
      a.profile.inhouseDate || (st.allInhouse ? st.latestInhouse : '');
    const sliceReadyDates = uniqueSorted(rows.map((r) => r.readyDate || ''));
    const sliceActReady = a.profile.actReadyDate || sliceReadyDates[0] || '';
    const unit = rows[0]?.unitsToBook || 'YDS';

    list.push({
      key: makeSummarySliceKey('mill', name, season, buyer),
      baseKey: makeEntityKey('mill', name),
      type: 'fabric',
      entityType: 'mill',
      name,
      season,
      buyer,
      seasons: [season],
      buyers: [buyer],
      samplings,
      rowCount: st.totalRows,
      totalBookQty: st.totalBookQty,
      totalRecQty: st.totalRecQty,
      qtyUnit: unit,
      item: a.profile.itemLabel || 'Fabric',
      piNo: a.profile.piNo || 'not shared',
      piValue: Number(a.profile.piValue) || 0,
      piStatus: a.profile.piStatus || 'Pending',
      piEbsStatus: a.profile.piEbsStatus || 'Pending',
      docsShared: a.profile.docsShared || 'No',
      bookingDate: a.profile.bookingDate || '',
      estReadyDate: a.profile.estReadyDate || '',
      actReadyDate: sliceActReady,
      readyDate: sliceActReady || a.profile.estReadyDate || 'N/A',
      pickupDate: a.profile.pickupDate || '',
      eta: a.profile.eta || '',
      inhouseDate: effectiveInhouseDate,
      reqMade: Boolean(a.profile.reqMade),
      inhouseStatusText: statusText,
      inhouseSubText: `${st.inhouseRows}/${st.totalRows} rows · Rec ${fmtNum(st.totalRecQty)} ${unit.toLowerCase()}`,
      isInhouse: a.isInhouse,
      paymentStatus: a.profile.paymentStatus || 'Pending',
      missingPickup: a.missingPickup,
      etaArrived: a.etaArrived,
    });
  }

  return list.sort((a, b) => {
    const sCmp = a.season.localeCompare(b.season);
    if (sCmp !== 0) return sCmp;
    const bCmp = a.buyer.localeCompare(b.buyer);
    if (bCmp !== 0) return bCmp;
    const tCmp = a.type.localeCompare(b.type);
    if (tCmp !== 0) return tCmp;
    return a.name.localeCompare(b.name);
  });
}

export function buildSeasonBuyerSummaryEntities(
  trimsRows: TrimsRow[],
  fabricRows: FabricRow[],
  supplierProfiles: Record<string, EntityProfile>,
  millProfiles: Record<string, EntityProfile>,
  refDate: string = REF_DATE
): SummaryEntity[] {
  return buildSummaryEntities(trimsRows, fabricRows, supplierProfiles, millProfiles, refDate, {
    splitBySeasonBuyer: true,
  });
}

export interface ProfilePatchTarget {
  entityType: EntityType;
  name: string;
  season?: string;
  buyer?: string;
}

export function applyBulkProfilePatch(
  supplierProfiles: Record<string, EntityProfile>,
  millProfiles: Record<string, EntityProfile>,
  targets: ProfilePatchTarget[],
  patch: Partial<EntityProfile>
): {
  supplierProfiles: Record<string, EntityProfile>;
  millProfiles: Record<string, EntityProfile>;
  updatedSuppliers: string[];
  updatedMills: string[];
} {
  let nextSuppliers = supplierProfiles;
  let nextMills = millProfiles;
  const updatedSuppliers = new Set<string>();
  const updatedMills = new Set<string>();

  for (const t of targets) {
    const cleanName = (t.name || '').trim();
    if (!cleanName) continue;
    const hasSlice = Boolean(t.season?.trim() && t.buyer?.trim());
    const profileKey = hasSlice ? makeSliceProfileKey(cleanName, t.season, t.buyer) : cleanName;

    if (t.entityType === 'mill') {
      if (nextMills === millProfiles) nextMills = { ...millProfiles };
      const base =
        nextMills[profileKey] ||
        nextMills[cleanName] ||
        createDefaultProfile('mill');
      nextMills[profileKey] = { ...base, ...patch };
      updatedMills.add(profileKey);
    } else {
      if (nextSuppliers === supplierProfiles) nextSuppliers = { ...supplierProfiles };
      const base =
        nextSuppliers[profileKey] ||
        nextSuppliers[cleanName] ||
        createDefaultProfile('supplier');
      nextSuppliers[profileKey] = { ...base, ...patch };
      updatedSuppliers.add(profileKey);
    }
  }

  return {
    supplierProfiles: nextSuppliers,
    millProfiles: nextMills,
    updatedSuppliers: Array.from(updatedSuppliers),
    updatedMills: Array.from(updatedMills),
  };
}

export type MillRowTarget = string | { name: string; season?: string; buyer?: string };

function normalizeMillTargets(targets: MillRowTarget[]): Array<{
  name: string;
  season?: string;
  buyer?: string;
}> {
  return targets
    .map((t) =>
      typeof t === 'string'
        ? { name: t.trim() }
        : {
            name: (t.name || '').trim(),
            season: t.season?.trim() || undefined,
            buyer: t.buyer?.trim() || undefined,
          }
    )
    .filter((t) => Boolean(t.name));
}

function matchesMillTarget(
  row: FabricRow,
  targets: Array<{ name: string; season?: string; buyer?: string }>
): boolean {
  const rowMill = (row.mill || '').trim();
  const rowSeason = (row.season || '').trim() || 'Unassigned Season';
  const rowBuyer = (row.buyer || '').trim() || 'Unassigned Buyer';
  return targets.some(
    (t) =>
      t.name === rowMill &&
      (!t.season || t.season === rowSeason) &&
      (!t.buyer || t.buyer === rowBuyer)
  );
}

export function syncFabricRowsFromMillInhouseDate(
  fabricRows: FabricRow[],
  millTargets: MillRowTarget[],
  inhouseDate: string,
  bulk: FabricBulkSettings
): { nextRows: FabricRow[]; changedIds: string[] } {
  const normalized = normalizeMillTargets(millTargets);
  if (normalized.length === 0) return { nextRows: fabricRows, changedIds: [] };

  const changedIds: string[] = [];
  const nextRows = fabricRows.map((r) => {
    if (!matchesMillTarget(r, normalized)) return r;
    if (!inhouseDate) {
      if (!r.inhouseDate && !r.receivedBy && r.receivingQty === '' && r.rowColor !== 'green') {
        return r;
      }
      changedIds.push(r.id);
      return clearFabricRowInhouse(r);
    }
    changedIds.push(r.id);
    if (!r.inhouseDate) {
      return autoFillFabricRow(r, { ...bulk, date: inhouseDate }, inhouseDate);
    }
    return {
      ...r,
      inhouseDate,
      rowColor: 'green' as const,
      update: r.update || 'Inhouse Received',
    };
  });

  return { nextRows, changedIds };
}

export function syncFabricRowsFromMillReadyDate(
  fabricRows: FabricRow[],
  millTargets: MillRowTarget[],
  readyDate: string
): { nextRows: FabricRow[]; changedIds: string[] } {
  const normalized = normalizeMillTargets(millTargets);
  if (normalized.length === 0) return { nextRows: fabricRows, changedIds: [] };

  const changedIds: string[] = [];
  const nextRows = fabricRows.map((r) => {
    if (!matchesMillTarget(r, normalized) || r.readyDate === readyDate) return r;
    changedIds.push(r.id);
    return { ...r, readyDate };
  });

  return { nextRows, changedIds };
}

function migrateProfileKeys(
  profiles: Record<string, EntityProfile>,
  from: string,
  to: string,
  entityType: EntityType
): Record<string, EntityProfile> {
  const next = { ...profiles };
  const existingOld = next[from];
  if (existingOld) {
    next[to] = next[to] ? { ...existingOld, ...next[to] } : existingOld;
    delete next[from];
  } else if (!next[to]) {
    next[to] = createDefaultProfile(entityType);
  }
  const oldPrefix = `${from}::`;
  for (const key of Object.keys(next)) {
    if (key.startsWith(oldPrefix)) {
      const migratedKey = `${to}::${key.slice(oldPrefix.length)}`;
      next[migratedKey] = next[migratedKey] ? { ...next[key], ...next[migratedKey] } : next[key];
      delete next[key];
    }
  }
  return next;
}

export function renameEntityAcrossRows(
  entityType: EntityType,
  oldName: string,
  newName: string,
  trimsRows: TrimsRow[],
  fabricRows: FabricRow[],
  supplierProfiles: Record<string, EntityProfile>,
  millProfiles: Record<string, EntityProfile>
): {
  trimsRows: TrimsRow[];
  fabricRows: FabricRow[];
  supplierProfiles: Record<string, EntityProfile>;
  millProfiles: Record<string, EntityProfile>;
  changedRowIds: string[];
  finalName: string;
} {
  const from = (oldName || '').trim();
  const to = (newName || '').trim();
  if (!from || !to || from === to) {
    return {
      trimsRows,
      fabricRows,
      supplierProfiles,
      millProfiles,
      changedRowIds: [],
      finalName: from,
    };
  }

  const changedRowIds: string[] = [];
  if (entityType === 'mill') {
    const nextFabricRows = fabricRows.map((r) => {
      if ((r.mill || '').trim() !== from) return r;
      changedRowIds.push(r.id);
      return { ...r, mill: to };
    });
    const nextMills = migrateProfileKeys(millProfiles, from, to, 'mill');
    return {
      trimsRows,
      fabricRows: nextFabricRows,
      supplierProfiles,
      millProfiles: nextMills,
      changedRowIds,
      finalName: to,
    };
  }

  const nextTrimsRows = trimsRows.map((r) => {
    if ((r.supplier || '').trim() !== from) return r;
    changedRowIds.push(r.id);
    return { ...r, supplier: to };
  });
  const nextSuppliers = migrateProfileKeys(supplierProfiles, from, to, 'supplier');
  return {
    trimsRows: nextTrimsRows,
    fabricRows,
    supplierProfiles: nextSuppliers,
    millProfiles,
    changedRowIds,
    finalName: to,
  };
}

export function detectImportFormat(headers: string[]): ImportTargetType {
  const hLower = headers.map((h) => h.toLowerCase()).join(' | ');
  if (
    hLower.includes('garment package') ||
    hLower.includes('garment report') ||
    hLower.includes('garment test') ||
    hLower.includes('fabric package') ||
    hLower.includes('fabric test')
  ) {
    return 'testReports';
  }
  if (hLower.includes('mill') || hLower.includes('pc5') || hLower.includes('colorway')) {
    return 'fabric';
  }
  if (hLower.includes('material supplier') || hLower.includes('section')) {
    return 'trimchart';
  }
  return 'trims';
}

export function findHeaderColumn(headers: string[], candidates: string[]): string | null {
  for (const candidate of candidates) {
    const hit = headers.find((h) => h.toLowerCase().includes(candidate));
    if (hit) return hit;
  }
  return null;
}

export interface ImportMappingOptions {
  allowedSections?: string[];
  defaultBuyer?: string;
  defaultSeason?: string;
  defaultSampling?: string;
  rowAssignments?: ImportRowAssignment[];
}

export function detectRowBuyerSeasonSampling(
  headers: string[],
  rows: Record<string, string>[]
): ImportRowAssignment[] {
  const cBuyer = findHeaderColumn(headers, ['buyer', 'account', 'brand', 'customer']);
  const cSeason = findHeaderColumn(headers, ['season', 'collection']);
  const cSampling = findHeaderColumn(headers, [
    'sampling',
    'sample stage',
    'sample type',
    'dev stage',
    'stage',
  ]);
  const cleanStr = (val: unknown): string => String(val ?? '').trim();
  return rows.map((r) => ({
    buyer: cBuyer ? cleanStr(r[cBuyer]) : '',
    season: cSeason ? cleanStr(r[cSeason]) : '',
    sampling: cSampling ? cleanStr(r[cSampling]) : '',
  }));
}

export function mapImportedFabricRows(
  headers: string[],
  rows: Record<string, string>[],
  options: ImportMappingOptions = {}
): FabricRow[] {
  const cBuyer = findHeaderColumn(headers, ['buyer', 'account', 'brand', 'customer']);
  const cSeason = findHeaderColumn(headers, ['season', 'collection']);
  const cSampling = findHeaderColumn(headers, [
    'sampling',
    'sample stage',
    'sample type',
    'dev stage',
    'stage',
  ]);
  const cPc5 = findHeaderColumn(headers, ['pc5']);
  const cCw = findHeaderColumn(headers, ['colorway code', 'colorway', 'pc9']);
  const cGen = findHeaderColumn(headers, ['gender']);
  const cDesc = findHeaderColumn(headers, ['content', 'description']);
  const cMat = findHeaderColumn(headers, ['material code', 'article']);
  const cCol = findHeaderColumn(headers, ['look color', 'color']);
  const cMill = findHeaderColumn(headers, ['mill', 'supplier']);
  const cUnit = findHeaderColumn(headers, ['unit', 'uom']);
  const cQty = findHeaderColumn(headers, [
    'booking qty',
    'booking quantity',
    'order qty',
    'req qty',
    'total qty',
    'yardage',
    'yards',
    'qty',
  ]);
  const cUpd = findHeaderColumn(headers, ['update', 'remark']);
  const cReady = findHeaderColumn(headers, ['ready date']);
  const cInh = findHeaderColumn(headers, ['inhouse date']);
  const cRecBy = findHeaderColumn(headers, ['received by', 'person']);
  const cRecQty = findHeaderColumn(headers, ['rec. qty', 'receiving qty']);
  const cRecQ = findHeaderColumn(headers, ['quality']);

  const validQualities: ReceivingQuality[] = [
    'Pass / OK',
    'Pending QC',
    'Minor Issue',
    'Hold',
    'Reject',
  ];

  const cleanStr = (val: unknown): string => String(val ?? '').trim();

  return rows.map((r, idx) => {
    const mill = cMill && cleanStr(r[cMill]) ? cleanStr(r[cMill]) : 'Imported Mill';
    const rawQ = cRecQ && cleanStr(r[cRecQ]) ? (cleanStr(r[cRecQ]) as ReceivingQuality) : 'Pending QC';
    const receivingQuality = validQualities.includes(rawQ) ? rawQ : 'Pending QC';

    const rawUnitVal = cUnit ? cleanStr(r[cUnit]) : '';
    const unitIsNumericOnly =
      rawUnitVal !== '' &&
      !/[a-zA-Z]/.test(rawUnitVal) &&
      !Number.isNaN(parseFloat(rawUnitVal.replace(/[^0-9.-]/g, '')));

    const parsedQtyFromQtyCol = cQty
      ? parseFloat(String(r[cQty]).replace(/[^0-9.-]/g, '')) || 0
      : 0;
    const parsedQtyFromUnitCol = unitIsNumericOnly
      ? parseFloat(rawUnitVal.replace(/[^0-9.-]/g, '')) || 0
      : 0;

    const bookingQty = parsedQtyFromQtyCol > 0 ? parsedQtyFromQtyCol : parsedQtyFromUnitCol;
    const unitsToBook = !unitIsNumericOnly && rawUnitVal ? rawUnitVal : 'YDS';

    const assignment = options.rowAssignments?.[idx];
    const buyer =
      cleanStr(assignment?.buyer) ||
      cleanStr(options.defaultBuyer) ||
      (cBuyer ? cleanStr(r[cBuyer]) : '') ||
      "Levi's";
    const season =
      cleanStr(assignment?.season) ||
      cleanStr(options.defaultSeason) ||
      (cSeason ? cleanStr(r[cSeason]) : '') ||
      'H2 2027';
    const sampling =
      cleanStr(assignment?.sampling) ||
      cleanStr(options.defaultSampling) ||
      (cSampling ? cleanStr(r[cSampling]) : '') ||
      'Proto';

    const rawReady = cReady ? normalizeIsoDateInput(r[cReady]) : '';
    const rawInhouse = cInh ? normalizeIsoDateInput(r[cInh]) : '';

    return {
      id: genId('f'),
      rowColor: rawInhouse ? 'green' : 'default',
      season,
      buyer,
      sampling,
      pc5: cPc5 ? cleanStr(r[cPc5]) : '',
      colorwayCode: cCw ? cleanStr(r[cCw]) : '',
      gender: cGen && cleanStr(r[cGen]) ? cleanStr(r[cGen]) : 'Mens',
      contentDesc: cDesc ? cleanStr(r[cDesc]) : '',
      materialCode: cMat ? cleanStr(r[cMat]) : '',
      lookColor: cCol ? cleanStr(r[cCol]) : '',
      mill,
      unitsToBook,
      bookingQty,
      update: cUpd ? cleanStr(r[cUpd]) : '',
      readyDate: rawReady,
      inhouseDate: rawInhouse,
      receivedBy: cRecBy ? cleanStr(r[cRecBy]) : '',
      receivingQty:
        cRecQty && cleanStr(r[cRecQty]) !== ''
          ? parseFloat(String(r[cRecQty]).replace(/[^0-9.-]/g, '')) || 0
          : '',
      receivingQuality,
    };
  });
}

export function mapImportedTrimsRows(
  headers: string[],
  rows: Record<string, string>[],
  allowedSectionsOrOptions?: string[] | ImportMappingOptions
): TrimsRow[] {
  const options: ImportMappingOptions = Array.isArray(allowedSectionsOrOptions)
    ? { allowedSections: allowedSectionsOrOptions }
    : allowedSectionsOrOptions || {};

  const secCol = headers.find((h) => h.toLowerCase() === 'section');
  const indexedRows = rows.map((row, origIdx) => ({ row, origIdx }));
  const src =
    secCol && options.allowedSections && options.allowedSections.length > 0
      ? indexedRows.filter(({ row }) => options.allowedSections!.includes(row[secCol]))
      : indexedRows;

  const cBuyer = findHeaderColumn(headers, ['buyer', 'account', 'brand', 'customer']);
  const cSeason = findHeaderColumn(headers, ['season', 'collection']);
  const cSampling = findHeaderColumn(headers, [
    'sampling',
    'sample stage',
    'sample type',
    'dev stage',
    'stage',
  ]);
  const cSup = findHeaderColumn(headers, ['material supplier', 'supplier', 'vendor']);
  const cItem = findHeaderColumn(headers, ['item name', 'item', 'trim']);
  const cCode = findHeaderColumn(headers, ['item code', 'code']);
  const cDesc = findHeaderColumn(headers, ['material description', 'description']);
  const cCol = findHeaderColumn(headers, ['color']);
  const cGen = findHeaderColumn(headers, ['gender']);
  const cMeas = findHeaderColumn(headers, ['measurement', 'size']);
  const cGmts = findHeaderColumn(headers, ['gmts', 'order qty']);
  const cPer = findHeaderColumn(headers, ['qty per', 'consumption']);
  const cEst = findHeaderColumn(headers, ['estimate', 'est']);
  const cAct = findHeaderColumn(headers, ['actual', 'act']);
  const cCom = findHeaderColumn(headers, ['comment', 'store']);
  const cDate = findHeaderColumn(headers, ['booking date']);

  const cleanStr = (val: unknown): string => String(val ?? '').trim();

  return src.map(({ row: r, origIdx }) => {
    const sup = cSup && cleanStr(r[cSup]) ? cleanStr(r[cSup]) : 'IMPORTED SUPPLIER';
    const gmts = cGmts ? parseFloat(String(r[cGmts]).replace(/[^0-9.-]/g, '')) || 0 : 0;
    const per = cPer ? parseFloat(String(r[cPer]).replace(/[^0-9.-]/g, '')) || 1 : 1;

    const assignment = options.rowAssignments?.[origIdx];
    const buyer =
      cleanStr(assignment?.buyer) ||
      cleanStr(options.defaultBuyer) ||
      (cBuyer ? cleanStr(r[cBuyer]) : '') ||
      "Levi's";
    const season =
      cleanStr(assignment?.season) ||
      cleanStr(options.defaultSeason) ||
      (cSeason ? cleanStr(r[cSeason]) : '') ||
      'S3 2027';
    const sampling =
      cleanStr(assignment?.sampling) ||
      cleanStr(options.defaultSampling) ||
      (cSampling ? cleanStr(r[cSampling]) : '') ||
      'Proto';

    return {
      id: genId('t'),
      rowColor: 'default',
      season,
      buyer,
      sampling,
      supplier: sup,
      itemName: cItem && cleanStr(r[cItem]) ? cleanStr(r[cItem]) : 'TRIM',
      itemCode: cCode ? cleanStr(r[cCode]) : '',
      materialDesc: cDesc ? cleanStr(r[cDesc]) : '',
      color: cCol ? cleanStr(r[cCol]) : '',
      gender: cGen && cleanStr(r[cGen]) ? cleanStr(r[cGen]) : 'Mens',
      measurement: cMeas ? cleanStr(r[cMeas]) : '',
      gmtsQty: gmts,
      qtyPerGmts: per,
      qty: calculateTrimsQty(gmts, per),
      estBookingQty: cEst ? parseFloat(String(r[cEst]).replace(/[^0-9.-]/g, '')) || 0 : 0,
      actBookingQty: cAct ? parseFloat(String(r[cAct]).replace(/[^0-9.-]/g, '')) || 0 : 0,
      storeComments: cCom ? cleanStr(r[cCom]) : '',
      bookingDate: (cDate ? normalizeIsoDateInput(r[cDate]) : '') || REF_DATE,
    };
  });
}

export function getQualityClass(q: ReceivingQuality | string): string {
  if (q === 'Pass / OK') return 'q-pass';
  if (q === 'Minor Issue') return 'q-minor';
  if (q === 'Hold') return 'q-hold';
  if (q === 'Reject') return 'q-reject';
  return 'q-pending';
}

export function toggleIdSelection(
  currentIds: string[],
  targetId: string,
  checked: boolean
): string[] {
  const set = new Set(currentIds);
  if (checked) set.add(targetId);
  else set.delete(targetId);
  return Array.from(set);
}

export function toggleGroupSelection(
  currentIds: string[],
  groupIds: string[],
  checked: boolean
): string[] {
  const set = new Set(currentIds);
  for (const id of groupIds) {
    if (checked) set.add(id);
    else set.delete(id);
  }
  return Array.from(set);
}

export function selectAllVisibleIds<T extends { id: string }>(rows: T[]): string[] {
  return Array.from(new Set(rows.map((r) => r.id)));
}

export function removeIdsFromRows<T extends { id: string }>(
  rows: T[],
  idsToDelete: Iterable<string>
): { remaining: T[]; deleted: T[] } {
  const targetSet = idsToDelete instanceof Set ? idsToDelete : new Set(idsToDelete);
  if (targetSet.size === 0) return { remaining: rows, deleted: [] };
  const remaining: T[] = [];
  const deleted: T[] = [];
  for (const r of rows) {
    if (targetSet.has(r.id)) deleted.push(r);
    else remaining.push(r);
  }
  return { remaining, deleted };
}

export function pruneSelectedIds<T extends { id: string }>(
  selectedIds: string[],
  rows: T[]
): string[] {
  if (selectedIds.length === 0) return selectedIds;
  const existingSet = new Set(rows.map((r) => r.id));
  return selectedIds.filter((id) => existingSet.has(id));
}
