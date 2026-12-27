export type PageId = 'trims' | 'fabric' | 'summary' | 'testReports' | 'history';
export type HistorySection =
  | 'Fabric'
  | 'Trims'
  | 'Summary'
  | 'Test Reports'
  | 'Import'
  | 'Cloud Sync'
  | 'Workspace';
export type HistoryAction =
  | 'Added'
  | 'Edited'
  | 'Deleted'
  | 'Inhouse'
  | 'Imported'
  | 'Synced'
  | 'Bulk Edit'
  | 'Restored';

export interface HistoryEvent {
  id: string;
  timestampIso: string;
  actorName: string;
  section: HistorySection;
  action: HistoryAction;
  target: string;
  details: string;
}

export type RowColor = 'default' | 'green' | 'red';
export type EntityType = 'supplier' | 'mill';
export type TrimsViewMode = 'supplier_cat' | 'supplier' | 'buyer_season_sampling' | 'flat';
export type FabricViewMode = 'mill' | 'buyer_season_sampling' | 'flat';
export type TestReportViewMode = 'buyer_season_sampling' | 'flat';
export type SummaryFilterType = 'ALL' | 'trims' | 'fabric';
export type SummaryKpiFilter = 'ALL' | 'inhouse' | 'pending' | 'alerts';
export type SummaryViewMode = 'season_buyer' | 'separated' | 'combined';
export type RightPanelTab = 'inDate' | 'pi' | 'docs' | 'analyzer';

export type TestReportAccount = "Levi's" | 'Orbico' | 'Liverpool';
export type TestPackageOption = '' | 'FULL TEST' | 'PARTIAL TEST';
export type TestResultOption =
  | ''
  | 'ACCEPTED'
  | 'REJECTED'
  | 'PENDING'
  | 'FAIL BUT REPORT NOT PUBLISHED';

export interface TestReportRow {
  id: string;
  account: TestReportAccount;
  rowColor: RowColor;
  buyer: string;
  season: string;
  sampling: string;
  poNo: string;
  styleName: string;
  pc5: string;
  colorwayCode: string;
  materialCode: string;
  mill: string;
  washColor: string;
  labName: string;
  garmentPackage: TestPackageOption;
  garmentReportNo: string;
  garmentTestResult: TestResultOption;
  garmentReportDate: string;
  garmentReportRemarks: string;
  fabricPackage: TestPackageOption;
  fabricTestNo: string;
  fabricTestResult: TestResultOption;
  fabricReportRemarks: string;
  extraFields?: Record<string, string>;
}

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
  sampling: string;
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
  sampling: string;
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
  sampling: string;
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
  season?: string;
  buyer?: string;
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
  season?: string;
  buyer?: string;
  date: string;
  label: string;
}

export interface SummaryEntity {
  key: string;
  baseKey: string;
  type: 'trims' | 'fabric';
  entityType: EntityType;
  name: string;
  season: string;
  buyer: string;
  seasons: string[];
  buyers: string[];
  samplings: string[];
  rowCount: number;
  totalBookQty: number;
  totalRecQty: number;
  qtyUnit: string;
  item: string;
  piNo: string;
  piValue: number;
  piStatus: PiStatus;
  piEbsStatus: PiEbsStatus;
  docsShared: DocsSharedStatus;
  bookingDate: string;
  estReadyDate: string;
  actReadyDate: string;
  readyDate: string;
  pickupDate: string;
  eta: string;
  inhouseDate: string;
  reqMade: boolean;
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

export type ImportTargetType = 'fabric' | 'trims' | 'trimchart' | 'testReports';
export type ImportMergeMode = 'append' | 'replace';

export interface ParsedExcelSheet {
  name: string;
  headers: string[];
  rows: Record<string, string>[];
}

export interface ImportRowAssignment {
  buyer: string;
  season: string;
  sampling: string;
}

export interface ImportConfirmOptions {
  target: ImportTargetType;
  mergeMode: ImportMergeMode;
  allowedSections: string[];
  defaultBuyer: string;
  defaultSeason: string;
  defaultSampling: string;
  rowAssignments: ImportRowAssignment[];
  testReportFallbackAccount?: TestReportAccount;
}

export interface PendingImportData {
  fileName: string;
  headers: string[];
  rows: Record<string, string>[];
  sheets?: ParsedExcelSheet[];
  detectedType: ImportTargetType;
  initialMergeMode?: ImportMergeMode;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error' | 'warn';
  actionLabel?: string;
  onAction?: () => void;
}
