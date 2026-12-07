import { createDefaultProfile, REF_DATE } from '../data/demoData';
import type {
  AlertItem,
  EntityAlertStatus,
  EntityProfile,
  EntityType,
  FabricBulkSettings,
  FabricRow,
  FilterState,
  ImportTargetType,
  MillInhouseStats,
  ReceivingQuality,
  SummaryEntity,
  TrimsRow,
} from '../types';

export function genId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function fmtShortDate(iso: string): string {
  if (!iso) return '—';
  const parts = String(iso).split('-');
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

export function getProfileOrDefault(
  profiles: Record<string, EntityProfile>,
  entityType: EntityType,
  entityName: string
): EntityProfile {
  const key = (entityName || '').trim();
  if (key && profiles[key]) return profiles[key];
  return createDefaultProfile(entityType);
}

export function getMillInhouseStats(fabricRows: FabricRow[], millName: string): MillInhouseStats {
  const mRows = fabricRows.filter((r) => (r.mill || '').trim() === millName);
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
  refDate: string = REF_DATE
): EntityAlertStatus {
  const profile = getProfileOrDefault(
    entityType === 'mill' ? millProfiles : supplierProfiles,
    entityType,
    entityName
  );
  const isMill = entityType === 'mill';
  const millStats = isMill ? getMillInhouseStats(fabricRows, entityName) : null;
  const isInhouse = isMill
    ? Boolean(millStats?.allInhouse || profile.inhouseDate)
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

  const suppliers = Array.from(
    new Set([...trimsRows.map((r) => r.supplier), ...Object.keys(supplierProfiles)].filter(Boolean))
  ).sort();

  for (const s of suppliers) {
    const a = getEntityAlerts('supplier', s, supplierProfiles, millProfiles, fabricRows, refDate);
    if (a.missingPickup) {
      alerts.push({
        id: `pickup-supplier-${s}`,
        type: 'pickup',
        entityType: 'supplier',
        entityName: s,
        date: a.profile.estReadyDate,
        label: `Est. Ready (${fmtShortDate(a.profile.estReadyDate)}) passed — Pick Up Date missing`,
      });
    }
    if (a.etaArrived) {
      alerts.push({
        id: `eta-supplier-${s}`,
        type: 'eta',
        entityType: 'supplier',
        entityName: s,
        date: a.profile.eta,
        label: `ETA (${fmtShortDate(a.profile.eta)}) arrived — Check Inbound & Make Req`,
      });
    }
  }

  const mills = Array.from(
    new Set([...fabricRows.map((r) => r.mill), ...Object.keys(millProfiles)].filter(Boolean))
  ).sort();

  for (const m of mills) {
    const a = getEntityAlerts('mill', m, supplierProfiles, millProfiles, fabricRows, refDate);
    if (a.missingPickup) {
      alerts.push({
        id: `pickup-mill-${m}`,
        type: 'pickup',
        entityType: 'mill',
        entityName: m,
        date: a.profile.estReadyDate,
        label: `Est. Ready (${fmtShortDate(a.profile.estReadyDate)}) passed — Pick Up Date missing`,
      });
    }
    if (a.etaArrived) {
      alerts.push({
        id: `eta-mill-${m}`,
        type: 'eta',
        entityType: 'mill',
        entityName: m,
        date: a.profile.eta,
        label: `ETA (${fmtShortDate(a.profile.eta)}) arrived — Check Inbound & Make Req`,
      });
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
    const p = getProfileOrDefault(supplierProfiles, 'supplier', r.supplier);
    if (filters.global) {
      const q = filters.global.toLowerCase();
      const blob = [
        r.season,
        r.buyer,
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
    if (filters.season !== 'ALL' && r.season !== filters.season) return false;
    if (filters.buyer !== 'ALL' && r.buyer !== filters.buyer) return false;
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
    const p = getProfileOrDefault(millProfiles, 'mill', r.mill);
    if (filters.global) {
      const q = filters.global.toLowerCase();
      const blob = [
        r.season,
        r.buyer,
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
    if (filters.season !== 'ALL' && r.season !== filters.season) return false;
    if (filters.buyer !== 'ALL' && r.buyer !== filters.buyer) return false;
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

export function buildSummaryEntities(
  trimsRows: TrimsRow[],
  fabricRows: FabricRow[],
  supplierProfiles: Record<string, EntityProfile>,
  millProfiles: Record<string, EntityProfile>,
  refDate: string = REF_DATE
): SummaryEntity[] {
  const list: SummaryEntity[] = [];

  const suppliers = Array.from(
    new Set([...trimsRows.map((r) => r.supplier), ...Object.keys(supplierProfiles)].filter(Boolean))
  ).sort();

  for (const name of suppliers) {
    const a = getEntityAlerts('supplier', name, supplierProfiles, millProfiles, fabricRows, refDate);
    const rows = trimsRows.filter((r) => r.supplier === name);
    list.push({
      type: 'trims',
      entityType: 'supplier',
      name,
      item: a.profile.itemLabel || rows[0]?.itemName || 'Trims',
      piNo: a.profile.piNo || 'not shared',
      readyDate: a.profile.actReadyDate || a.profile.estReadyDate || 'N/A',
      inhouseStatusText: a.isInhouse
        ? 'Inhouse'
        : a.profile.eta
          ? `Will be inhouse ${fmtShortDate(a.profile.eta)}`
          : 'Pending',
      inhouseSubText: '',
      isInhouse: a.isInhouse,
      paymentStatus: a.profile.paymentStatus || 'Pending',
      missingPickup: a.missingPickup,
      etaArrived: a.etaArrived,
    });
  }

  const mills = Array.from(
    new Set([...fabricRows.map((r) => r.mill), ...Object.keys(millProfiles)].filter(Boolean))
  ).sort();

  for (const name of mills) {
    const a = getEntityAlerts('mill', name, supplierProfiles, millProfiles, fabricRows, refDate);
    const st = a.millStats!;
    let statusText = a.isInhouse
      ? 'Inhouse'
      : a.profile.eta
        ? `Will be inhouse ${fmtShortDate(a.profile.eta)}`
        : 'Pending';
    if (!a.isInhouse && st.inhouseRows > 0) {
      statusText = `Partial (${st.inhouseRows}/${st.totalRows} Inhouse)`;
    }
    list.push({
      type: 'fabric',
      entityType: 'mill',
      name,
      item: a.profile.itemLabel || 'Fabric',
      piNo: a.profile.piNo || 'not shared',
      readyDate: a.profile.actReadyDate || a.profile.estReadyDate || 'N/A',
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

export function detectImportFormat(headers: string[]): ImportTargetType {
  const hLower = headers.map((h) => h.toLowerCase()).join(' | ');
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

export function mapImportedFabricRows(
  headers: string[],
  rows: Record<string, string>[]
): FabricRow[] {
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

  return rows.map((r) => {
    const mill = cMill && cleanStr(r[cMill]) ? cleanStr(r[cMill]) : 'Imported Mill';
    const rawQ = cRecQ && cleanStr(r[cRecQ]) ? (cleanStr(r[cRecQ]) as ReceivingQuality) : 'Pending QC';
    const receivingQuality = validQualities.includes(rawQ) ? rawQ : 'Pending QC';

    const rawUnitVal = cUnit ? cleanStr(r[cUnit]) : '';
    const unitIsNumericOnly =
      rawUnitVal !== '' && !/[a-zA-Z]/.test(rawUnitVal) && !Number.isNaN(parseFloat(rawUnitVal.replace(/[^0-9.-]/g, '')));

    const parsedQtyFromQtyCol = cQty
      ? parseFloat(String(r[cQty]).replace(/[^0-9.-]/g, '')) || 0
      : 0;
    const parsedQtyFromUnitCol = unitIsNumericOnly
      ? parseFloat(rawUnitVal.replace(/[^0-9.-]/g, '')) || 0
      : 0;

    const bookingQty = parsedQtyFromQtyCol > 0 ? parsedQtyFromQtyCol : parsedQtyFromUnitCol;
    const unitsToBook = !unitIsNumericOnly && rawUnitVal ? rawUnitVal : 'YDS';

    return {
      id: genId('f'),
      rowColor: cInh && cleanStr(r[cInh]) ? 'green' : 'default',
      season: 'H2 2027',
      buyer: "Levi's",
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
      readyDate: cReady ? cleanStr(r[cReady]) : '',
      inhouseDate: cInh ? cleanStr(r[cInh]) : '',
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
  allowedSections?: string[]
): TrimsRow[] {
  const secCol = headers.find((h) => h.toLowerCase() === 'section');
  let src = rows;
  if (secCol && allowedSections && allowedSections.length > 0) {
    src = rows.filter((r) => allowedSections.includes(r[secCol]));
  }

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

  return src.map((r) => {
    const sup = cSup && cleanStr(r[cSup]) ? cleanStr(r[cSup]) : 'IMPORTED SUPPLIER';
    const gmts = cGmts ? parseFloat(String(r[cGmts]).replace(/[^0-9.-]/g, '')) || 0 : 0;
    const per = cPer ? parseFloat(String(r[cPer]).replace(/[^0-9.-]/g, '')) || 1 : 1;
    return {
      id: genId('t'),
      rowColor: 'default',
      season: 'S3 2027',
      buyer: "Levi's",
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
      bookingDate: cDate && cleanStr(r[cDate]) ? cleanStr(r[cDate]) : REF_DATE,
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
