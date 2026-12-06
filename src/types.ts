export type PageId = 'trims' | 'fabric' | 'summary';
export type RowColor = 'default' | 'green' | 'red';
export type EntityType = 'supplier' | 'mill';
export type TrimsViewMode = 'supplier_cat' | 'supplier' | 'flat';
export type FabricViewMode = 'mill' | 'flat';
export type SummaryFilterType = 'ALL' | 'trims' | 'fabric';
export type SummaryKpiFilter = 'ALL' | 'inhouse' | 'pending' | 'alerts';
export type RightPanelTab = 'inDate' | 'pi' | 'docs' | 'analyzer';

export type ReceivingQuality =
  | 'Pass / OK'
  | 'Pending QC'
  | 'Minor Issue'
  | 'Hold'
  | 'Reject';

export type PiStatus = 'Pending' | 'Received' | 'Checked' | 'Revised' | 'Approved';
export type PiEbsStatus = 'Pending' | 'Done' | 'N/A';
export type PaymentStatus = 'LC Shared' | 'RTGS Shared' | 'TT Shared' | 'Pending';
export type DocsSharedStatus = 'Yes' | 'No' | 'Partial';

export interface TrimsRow {
  id: string;
  rowColor: RowColor;
  season: string;
  buyer: string;
  supplier: string;
  itemName: string;
  itemCode: string;
  materialDesc: string;
  color: string;
  gender: string;
  measurement: string;
  gmtsQty: number;
  qtyPerGmts: number;
  qty: number;
  estBookingQty: number;
  actBookingQty: number;
  storeComments: string;
  bookingDate: string;
}

export interface FabricRow {
  id: string;
  rowColor: RowColor;
  season: string;
  buyer: string;
  pc5: string;
  colorwayCode: string;
  gender: string;
  contentDesc: string;
  materialCode: string;
  lookColor: string;
  mill: string;
  unitsToBook: string;
  bookingQty: number;
  update: string;
  readyDate: string;
  inhouseDate: string;
  receivedBy: string;
  receivingQty: number | '';
  receivingQuality: ReceivingQuality;
}

export interface EntityProfile {
  itemLabel: string;
  bookingDate: string;
  estReadyDate: string;
  actReadyDate: string;
  pickupDate: string;
  eta: string;
  inhouseDate: string;
  piNo: string;
  piValue: number;
  piStatus: PiStatus;
  piEbsStatus: PiEbsStatus;
  piEbsRef: string;
  paymentStatus: PaymentStatus;
  ttFileName: string;
  docsShared: DocsSharedStatus;
  packingListName: string;
  reqMade: boolean;
}

export interface FabricBulkSettings {
  date: string;
  personName: string;
  autoQty: boolean;
  customQty: string;
  quality: ReceivingQuality;
  autoFillOnCheck: boolean;
}

export interface FilterState {
  global: string;
  season: string;
  buyer: string;
  entity: string;
  category: string;
  rowColor: string;
  piStatus: string;
  piEbsStatus: string;
  docsShared: string;
  inhouseState: 'ALL' | 'inhouse' | 'pending';
  recQuality: string;
  dateField: 'bookingDate' | 'inhouseDate';
  dateFrom: string;
  dateTo: string;
}

export interface RightPanelState {
  open: boolean;
  entityType: EntityType;
  entityName: string;
  activeTab: RightPanelTab;
}

export interface MillInhouseStats {
  totalRows: number;
  inhouseRows: number;
  totalBookQty: number;
  totalRecQty: number;
  latestInhouse: string;
  allInhouse: boolean;
}

export interface EntityAlertStatus {
  missingPickup: boolean;
  etaArrived: boolean;
  isInhouse: boolean;
  profile: EntityProfile;
  millStats: MillInhouseStats | null;
}

export interface AlertItem {
  id: string;
  type: 'pickup' | 'eta';
  entityType: EntityType;
  entityName: string;
  date: string;
  label: string;
}

export interface SummaryEntity {
  type: 'trims' | 'fabric';
  entityType: EntityType;
  name: string;
  item: string;
  piNo: string;
  readyDate: string;
  inhouseStatusText: string;
  inhouseSubText: string;
  isInhouse: boolean;
  paymentStatus: PaymentStatus;
  missingPickup: boolean;
  etaArrived: boolean;
}

export interface ParsedPiItem {
  itemCode: string;
  color: string;
  unitPrice: number;
  qty: number;
  lineValue: number;
}

export interface AttachmentBlob {
  name: string;
  type: string;
  dataUrl: string;
}

export type ImportTargetType = 'fabric' | 'trims' | 'trimchart';
export type ImportMergeMode = 'append' | 'replace';

export interface PendingImportData {
  fileName: string;
  headers: string[];
  rows: Record<string, string>[];
  detectedType: ImportTargetType;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error' | 'warn';
}
