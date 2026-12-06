import type { EntityProfile, FabricRow, FilterState, TrimsRow } from '../types';

export const REF_DATE = '2026-12-06';
export const STORAGE_KEY = 'merchgrid_v6_state';
export const RECEIVER_KEY = 'merchgrid_v6_receiver_name';

export function createDefaultFilters(): FilterState {
  return {
    global: '',
    season: 'ALL',
    buyer: 'ALL',
    entity: 'ALL',
    category: 'ALL',
    rowColor: 'ALL',
    piStatus: 'ALL',
    piEbsStatus: 'ALL',
    docsShared: 'ALL',
    inhouseState: 'ALL',
    recQuality: 'ALL',
    dateField: 'bookingDate',
    dateFrom: '',
    dateTo: '',
  };
}

export function createDefaultProfile(entityType: 'supplier' | 'mill'): EntityProfile {
  return {
    itemLabel: entityType === 'mill' ? 'Fabric' : 'Trims',
    bookingDate: REF_DATE,
    estReadyDate: '',
    actReadyDate: '',
    pickupDate: '',
    eta: '',
    inhouseDate: '',
    piNo: 'not shared',
    piValue: 0,
    piStatus: 'Pending',
    piEbsStatus: 'Pending',
    piEbsRef: '',
    paymentStatus: 'Pending',
    ttFileName: '',
    docsShared: 'No',
    packingListName: '',
    reqMade: false,
  };
}

export function buildDemoData(): {
  trimsRows: TrimsRow[];
  supplierProfiles: Record<string, EntityProfile>;
  fabricRows: FabricRow[];
  millProfiles: Record<string, EntityProfile>;
} {
  const trimsRows: TrimsRow[] = [
    { id: 't-1', rowColor: 'green', season: 'S3 2027', buyer: "Levi's", supplier: 'AD BD', itemName: 'MAIN LABEL', itemCode: '5129456', materialDesc: 'Woven Damask Main Label', color: 'Black/White', gender: 'Mens', measurement: '50x22mm', gmtsQty: 1200, qtyPerGmts: 1, qty: 1200, estBookingQty: 1250, actBookingQty: 1250, storeComments: 'B03 Verified', bookingDate: '2026-11-05' },
    { id: 't-2', rowColor: 'green', season: 'S3 2027', buyer: "Levi's", supplier: 'AD BD', itemName: 'CARE LABEL', itemCode: '5129457', materialDesc: 'Satin Wash Care 3-Loop', color: 'Off White', gender: 'Mens', measurement: '35x60mm', gmtsQty: 1200, qtyPerGmts: 1, qty: 1200, estBookingQty: 1250, actBookingQty: 1250, storeComments: 'B03', bookingDate: '2026-11-05' },
    { id: 't-3', rowColor: 'green', season: 'S3 2027', buyer: "Levi's", supplier: 'AD HK', itemName: 'SIZE TAB', itemCode: '5130770', materialDesc: 'End Fold Size Tab S-XXL', color: 'Navy/White', gender: 'Mens', measurement: '12x30mm', gmtsQty: 1500, qtyPerGmts: 1, qty: 1500, estBookingQty: 1550, actBookingQty: 1550, storeComments: 'Inhouse OK', bookingDate: '2026-11-06' },
    { id: 't-4', rowColor: 'default', season: 'S3 2027', buyer: "Levi's", supplier: 'AD HK', itemName: 'CARE LABEL', itemCode: '5130775', materialDesc: 'Recycled Poly Care Label', color: 'Natural', gender: 'Womens', measurement: '32x55mm', gmtsQty: 900, qtyPerGmts: 1, qty: 900, estBookingQty: 950, actBookingQty: 950, storeComments: 'Approved', bookingDate: '2026-11-06' },
    { id: 't-5', rowColor: 'green', season: 'S3 2027', buyer: "Levi's", supplier: 'BOSS GROUP', itemName: 'ELASTIC', itemCode: '5122820', materialDesc: '38mm Soft Waistband Elastic', color: 'DTM Charcoal', gender: 'Mens', measurement: '38mm', gmtsQty: 1400, qtyPerGmts: 0.85, qty: 1190, estBookingQty: 1250, actBookingQty: 1250, storeComments: 'Shrinkage <2%', bookingDate: '2026-11-08' },
    { id: 't-6', rowColor: 'green', season: 'S3 2027', buyer: 'Dockers', supplier: 'BOSS GROUP', itemName: 'DRAWCORD', itemCode: '5122835', materialDesc: 'Flat Cotton Drawcord w/ Tip', color: 'Ecru', gender: 'Mens', measurement: '125cm', gmtsQty: 800, qtyPerGmts: 1, qty: 800, estBookingQty: 840, actBookingQty: 840, storeComments: 'Aglet OK', bookingDate: '2026-11-08' },
    { id: 't-7', rowColor: 'default', season: 'H2 2027', buyer: "Levi's", supplier: 'CHARMING HK', itemName: 'HANGTAG', itemCode: '5125819', materialDesc: '400gsm FSC Brand Hangtag', color: 'Kraft/Red', gender: 'Unisex', measurement: '55x95mm', gmtsQty: 2400, qtyPerGmts: 1, qty: 2400, estBookingQty: 2500, actBookingQty: 2500, storeComments: 'Awaiting Pickup', bookingDate: '2026-11-12' },
    { id: 't-8', rowColor: 'red', season: 'H2 2027', buyer: "Levi's", supplier: 'CHARMING HK', itemName: 'MAIN LABEL', itemCode: '5125824', materialDesc: 'High-Density Woven Label', color: 'Midnight', gender: 'Unisex', measurement: '48x20mm', gmtsQty: 2400, qtyPerGmts: 1, qty: 2400, estBookingQty: 2500, actBookingQty: 2500, storeComments: 'Pickup Overdue!', bookingDate: '2026-11-12' },
    { id: 't-9', rowColor: 'default', season: 'H2 2027', buyer: "Levi's", supplier: 'EMSIG', itemName: 'BUTTON', itemCode: '5126767', materialDesc: '18L 4-Hole Horn Look Button', color: 'Dark Tortoise', gender: 'Mens', measurement: '18L', gmtsQty: 1200, qtyPerGmts: 6, qty: 7200, estBookingQty: 7500, actBookingQty: 7500, storeComments: 'Check Inbound Req', bookingDate: '2026-11-10' },
    { id: 't-10', rowColor: 'default', season: 'H2 2027', buyer: "Levi's", supplier: 'EMSIG', itemName: 'BUTTON', itemCode: '5130447', materialDesc: '15L Collar Stay Button', color: 'Dark Tortoise', gender: 'Mens', measurement: '15L', gmtsQty: 1200, qtyPerGmts: 2, qty: 2400, estBookingQty: 2500, actBookingQty: 2500, storeComments: 'ok(AS PER MILAN)', bookingDate: '2026-11-10' },
    { id: 't-11', rowColor: 'red', season: 'H2 2027', buyer: 'Dockers', supplier: 'NEXGEN', itemName: 'RFID TICKET', itemCode: '5145421', materialDesc: 'EPC Gen2 Barcode Sticker', color: 'White', gender: 'Mens', measurement: '45x75mm', gmtsQty: 3000, qtyPerGmts: 1, qty: 3000, estBookingQty: 3100, actBookingQty: 3100, storeComments: 'Urgent ETA & Pickup', bookingDate: '2026-11-11' },
    { id: 't-12', rowColor: 'default', season: 'H2 2027', buyer: 'Dockers', supplier: 'NEXGEN', itemName: 'BARCODE LABEL', itemCode: '5145429', materialDesc: 'Polybag Carton Barcode', color: 'White', gender: 'Mens', measurement: '50x30mm', gmtsQty: 3000, qtyPerGmts: 1, qty: 3000, estBookingQty: 3100, actBookingQty: 3100, storeComments: 'Verify EAN', bookingDate: '2026-11-11' },
    { id: 't-13', rowColor: 'green', season: 'S3 2027', buyer: "Levi's", supplier: 'PRODUCT CITY HK', itemName: 'BUTTON', itemCode: '5188201', materialDesc: '22L Matte Metal Shank', color: 'Antique Brass', gender: 'Mens', measurement: '22L', gmtsQty: 1800, qtyPerGmts: 1, qty: 1800, estBookingQty: 1880, actBookingQty: 1880, storeComments: 'Pull test pass', bookingDate: '2026-11-04' },
    { id: 't-14', rowColor: 'green', season: 'S3 2027', buyer: "Levi's", supplier: 'PRODUCT CITY HK', itemName: 'RIVET', itemCode: '5188210', materialDesc: '9mm Copper Burr Rivet', color: 'Antique Copper', gender: 'Mens', measurement: '9mm', gmtsQty: 1800, qtyPerGmts: 6, qty: 10800, estBookingQty: 11200, actBookingQty: 11200, storeComments: 'Inhouse', bookingDate: '2026-11-04' },
    { id: 't-15', rowColor: 'green', season: 'S3 2027', buyer: "Levi's", supplier: 'YKK', itemName: 'ZIPPER', itemCode: '5130384', materialDesc: '#4.5 Brass Fly Zipper Auto-Lock', color: 'DTM Navy 580', gender: 'Mens', measurement: '14cm', gmtsQty: 2000, qtyPerGmts: 1, qty: 2000, estBookingQty: 2060, actBookingQty: 2060, storeComments: 'Received in store', bookingDate: '2026-11-02' },
    { id: 't-16', rowColor: 'green', season: 'H2 2027', buyer: 'Gap', supplier: 'YKK', itemName: 'ZIPPER', itemCode: '5130399', materialDesc: '#5 Coil Pocket Zipper', color: 'Black 580', gender: 'Womens', measurement: '18cm', gmtsQty: 1100, qtyPerGmts: 2, qty: 2200, estBookingQty: 2260, actBookingQty: 2260, storeComments: 'DTM Approved', bookingDate: '2026-11-03' },
  ];

  const supplierProfiles: Record<string, EntityProfile> = {
    'AD BD': { itemLabel: 'Label', bookingDate: '2026-11-05', estReadyDate: '2026-11-15', actReadyDate: '2026-11-15', pickupDate: '2026-11-16', eta: '2026-11-17', inhouseDate: '2026-11-18', piNo: '470397', piValue: 1180.5, piStatus: 'Approved', piEbsStatus: 'Done', piEbsRef: 'EBS-88410', paymentStatus: 'RTGS Shared', ttFileName: 'AD_BD_RTGS_470397.pdf', docsShared: 'Yes', packingListName: 'AD_BD_PKL.xlsx', reqMade: true },
    'AD HK': { itemLabel: 'Label', bookingDate: '2026-11-06', estReadyDate: '2026-11-20', actReadyDate: '2026-11-19', pickupDate: '2026-11-20', eta: '2026-11-23', inhouseDate: '2026-11-24', piNo: 'ADHK-26119', piValue: 1490, piStatus: 'Approved', piEbsStatus: 'Done', piEbsRef: 'EBS-88455', paymentStatus: 'TT Shared', ttFileName: 'AD_HK_TT.pdf', docsShared: 'Yes', packingListName: 'AD_HK_PKL.pdf', reqMade: true },
    'BOSS GROUP': { itemLabel: 'Elastic', bookingDate: '2026-11-08', estReadyDate: '2026-11-26', actReadyDate: '2026-11-25', pickupDate: '2026-11-26', eta: '2026-11-28', inhouseDate: '2026-11-29', piNo: 'BG-992104', piValue: 1620, piStatus: 'Approved', piEbsStatus: 'Done', piEbsRef: 'EBS-88512', paymentStatus: 'RTGS Shared', ttFileName: 'BOSS_RTGS.pdf', docsShared: 'Yes', packingListName: 'BOSS_PKL.xlsx', reqMade: true },
    'CHARMING HK': { itemLabel: 'Label / Hangtag', bookingDate: '2026-11-12', estReadyDate: '2026-11-30', actReadyDate: '', pickupDate: '', eta: '2026-12-14', inhouseDate: '', piNo: '20261102087', piValue: 2145, piStatus: 'Checked', piEbsStatus: 'Done', piEbsRef: 'EBS-88602', paymentStatus: 'TT Shared', ttFileName: 'CHARMING_TT.pdf', docsShared: 'Partial', packingListName: '', reqMade: false },
    EMSIG: { itemLabel: 'Button', bookingDate: '2026-11-10', estReadyDate: '2026-11-28', actReadyDate: '2026-11-28', pickupDate: '2026-11-29', eta: '2026-12-04', inhouseDate: '', piNo: '26TS167218-23', piValue: 2890.4, piStatus: 'Approved', piEbsStatus: 'Done', piEbsRef: 'EBS-88590', paymentStatus: 'TT Shared', ttFileName: 'EMSIG_TT.pdf', docsShared: 'Yes', packingListName: 'EMSIG_PKL.pdf', reqMade: false },
    NEXGEN: { itemLabel: 'RFID / Label', bookingDate: '2026-11-11', estReadyDate: '2026-11-25', actReadyDate: '', pickupDate: '', eta: '2026-12-05', inhouseDate: '', piNo: 'PI-026350/2026', piValue: 1870, piStatus: 'Received', piEbsStatus: 'Pending', piEbsRef: '', paymentStatus: 'RTGS Shared', ttFileName: '', docsShared: 'No', packingListName: '', reqMade: false },
    'PRODUCT CITY HK': { itemLabel: 'Button / Rivet', bookingDate: '2026-11-04', estReadyDate: '2026-11-20', actReadyDate: '2026-11-19', pickupDate: '2026-11-20', eta: '2026-11-22', inhouseDate: '2026-11-23', piNo: '1S26110011D', piValue: 2450, piStatus: 'Approved', piEbsStatus: 'Done', piEbsRef: 'EBS-88399', paymentStatus: 'TT Shared', ttFileName: 'PRODCITY_TT.pdf', docsShared: 'Yes', packingListName: 'PRODCITY_PKL.pdf', reqMade: true },
    YKK: { itemLabel: 'Zipper', bookingDate: '2026-11-02', estReadyDate: '2026-11-16', actReadyDate: '2026-11-15', pickupDate: '2026-11-16', eta: '2026-11-18', inhouseDate: '2026-11-19', piNo: 'YKK-BD-26891', piValue: 3120.75, piStatus: 'Approved', piEbsStatus: 'Done', piEbsRef: 'EBS-88310', paymentStatus: 'LC Shared', ttFileName: 'YKK_LC_26891.pdf', docsShared: 'Yes', packingListName: 'YKK_PKL.xlsx', reqMade: true },
  };

  const fabricRows: FabricRow[] = [
    // Akij (4 rows - pending)
    { id: 'f-1', rowColor: 'default', season: 'H2 2027', buyer: "Levi's", pc5: '00501-3421', colorwayCode: '3421', gender: 'Mens', contentDesc: '99% Cotton 1% Elastane 12.5oz RHT Denim', materialCode: 'AKJ-DM-1250', lookColor: 'Indigo Rinse', mill: 'Akij', unitsToBook: 'YDS', bookingQty: 4200, update: 'Bulk Looming', readyDate: '2026-12-02', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-2', rowColor: 'default', season: 'H2 2027', buyer: "Levi's", pc5: '00501-3422', colorwayCode: '3422', gender: 'Mens', contentDesc: '100% Cotton 13.5oz Rigid Selvedge', materialCode: 'AKJ-DM-1350', lookColor: 'Deep Raw Indigo', mill: 'Akij', unitsToBook: 'YDS', bookingQty: 3100, update: 'Finishing', readyDate: '2026-12-03', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-3', rowColor: 'default', season: 'H2 2027', buyer: "Levi's", pc5: '00511-2104', colorwayCode: '2104', gender: 'Mens', contentDesc: '98% Cotton 2% Elastane Comfort Stretch', materialCode: 'AKJ-ST-1180', lookColor: 'Black Overdye', mill: 'Akij', unitsToBook: 'YDS', bookingQty: 2650, update: 'Shade Approved', readyDate: '2026-12-04', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-4', rowColor: 'default', season: 'H2 2027', buyer: 'Dockers', pc5: 'A3410-0012', colorwayCode: '0012', gender: 'Mens', contentDesc: '97% Cotton 3% Elastane Peached Twill', materialCode: 'AKJ-TW-0920', lookColor: 'British Khaki', mill: 'Akij', unitsToBook: 'YDS', bookingQty: 1850, update: 'QC Inspection', readyDate: '2026-12-05', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },

    // Anhui (3 rows - inhouse)
    { id: 'f-5', rowColor: 'green', season: 'H2 2027', buyer: "Levi's", pc5: '00505-1901', colorwayCode: '1901', gender: 'Mens', contentDesc: '100% Cotton 11.5oz Ring Slub Denim', materialCode: 'ANH-SL-1150', lookColor: 'Mid Vintage Blue', mill: 'Anhui', unitsToBook: 'YDS', bookingQty: 3600, update: 'Received Complete', readyDate: '2026-11-20', inhouseDate: '2026-11-27', receivedBy: 'Rahat', receivingQty: 3600, receivingQuality: 'Pass / OK' },
    { id: 'f-6', rowColor: 'green', season: 'H2 2027', buyer: "Levi's", pc5: '00505-1904', colorwayCode: '1904', gender: 'Mens', contentDesc: '99% Cotton 1% Lycra Broken Twill', materialCode: 'ANH-BT-1200', lookColor: 'Stone Wash Blue', mill: 'Anhui', unitsToBook: 'YDS', bookingQty: 2400, update: 'Received Complete', readyDate: '2026-11-20', inhouseDate: '2026-11-27', receivedBy: 'Rahat', receivingQty: 2415, receivingQuality: 'Pass / OK' },
    { id: 'f-7', rowColor: 'green', season: 'H2 2027', buyer: 'Gap', pc5: 'G7721-0088', colorwayCode: '0088', gender: 'Womens', contentDesc: '85% Cotton 14% Poly 1% Spandex', materialCode: 'ANH-CP-1080', lookColor: 'Light Sky Indigo', mill: 'Anhui', unitsToBook: 'YDS', bookingQty: 1950, update: 'Received Complete', readyDate: '2026-11-21', inhouseDate: '2026-11-28', receivedBy: 'Rahat', receivingQty: 1950, receivingQuality: 'Pass / OK' },

    // Eminent (2 rows)
    { id: 'f-8', rowColor: 'default', season: 'H2 2027', buyer: "Levi's", pc5: '00512-0840', colorwayCode: '0840', gender: 'Mens', contentDesc: '98% Cotton 2% Elastane 10.5oz Bull Denim', materialCode: 'EMN-BD-1050', lookColor: 'Ecru Natural', mill: 'Eminent', unitsToBook: 'YDS', bookingQty: 2100, update: 'Dyeing Lot #2', readyDate: '2026-12-09', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-9', rowColor: 'default', season: 'H2 2027', buyer: "Levi's", pc5: '00512-0845', colorwayCode: '0845', gender: 'Mens', contentDesc: '98% Cotton 2% Elastane 10.5oz Bull Denim', materialCode: 'EMN-BD-1055', lookColor: 'Olive Night', mill: 'Eminent', unitsToBook: 'YDS', bookingQty: 1750, update: 'Lab Dip OK', readyDate: '2026-12-10', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },

    // Furui (2 rows)
    { id: 'f-10', rowColor: 'default', season: 'S3 2027', buyer: "Levi's", pc5: '18882-0411', colorwayCode: '0411', gender: 'Womens', contentDesc: '78% Cotton 20% Recycled Poly 2% Elastane', materialCode: 'FUR-RC-1120', lookColor: 'Clean Dark Indigo', mill: 'Furui', unitsToBook: 'YDS', bookingQty: 2800, update: 'Packing Ready', readyDate: '2026-12-08', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-11', rowColor: 'default', season: 'S3 2027', buyer: "Levi's", pc5: '18882-0412', colorwayCode: '0412', gender: 'Womens', contentDesc: '78% Cotton 20% Recycled Poly 2% Elastane', materialCode: 'FUR-RC-1122', lookColor: 'Washed Grey', mill: 'Furui', unitsToBook: 'YDS', bookingQty: 1900, update: 'Packing Ready', readyDate: '2026-12-08', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },

    // Laitak (4 rows - ETA arrived)
    { id: 'f-12', rowColor: 'default', season: 'H2 2027', buyer: "Levi's", pc5: '00550-4891', colorwayCode: '4891', gender: 'Mens', contentDesc: '100% Cotton 14oz Heavy Rope Dyed', materialCode: 'LTK-HR-1400', lookColor: 'Heritage Indigo', mill: 'Laitak', unitsToBook: 'YDS', bookingQty: 5100, update: 'At Port — Check Req', readyDate: '2026-11-26', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-13', rowColor: 'default', season: 'H2 2027', buyer: "Levi's", pc5: '00550-4892', colorwayCode: '4892', gender: 'Mens', contentDesc: '100% Cotton 13.75oz Open End Denim', materialCode: 'LTK-OE-1375', lookColor: 'Black Sulphur', mill: 'Laitak', unitsToBook: 'YDS', bookingQty: 3400, update: 'At Port — Check Req', readyDate: '2026-11-26', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-14', rowColor: 'default', season: 'H2 2027', buyer: 'Dockers', pc5: 'A2901-0102', colorwayCode: '0102', gender: 'Mens', contentDesc: '98% Cotton 2% Elastane Fine Cavalry Twill', materialCode: 'LTK-CT-0980', lookColor: 'Dark Pebble', mill: 'Laitak', unitsToBook: 'YDS', bookingQty: 2250, update: 'ETA Arrived', readyDate: '2026-11-27', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-15', rowColor: 'default', season: 'H2 2027', buyer: 'Dockers', pc5: 'A2901-0105', colorwayCode: '0105', gender: 'Mens', contentDesc: '98% Cotton 2% Elastane Fine Cavalry Twill', materialCode: 'LTK-CT-0985', lookColor: 'Navy Blazer', mill: 'Laitak', unitsToBook: 'YDS', bookingQty: 1900, update: 'ETA Arrived', readyDate: '2026-11-27', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },

    // Paramount (4 rows - missing pickup)
    { id: 'f-16', rowColor: 'red', season: 'H2 2027', buyer: "Levi's", pc5: '72775-0018', colorwayCode: '0018', gender: 'Womens', contentDesc: '100% Cotton Yarn Dyed Poplin Shirting', materialCode: 'PRM-YD-0140', lookColor: 'Blue/White Stripe', mill: 'Paramount', unitsToBook: 'YDS', bookingQty: 3200, update: 'Pickup Overdue', readyDate: '2026-12-01', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-17', rowColor: 'default', season: 'H2 2027', buyer: "Levi's", pc5: '72775-0019', colorwayCode: '0019', gender: 'Womens', contentDesc: '100% Cotton Brushed Flannel Check', materialCode: 'PRM-FL-0165', lookColor: 'Crimson Plaid', mill: 'Paramount', unitsToBook: 'YDS', bookingQty: 2700, update: 'Ready at Mill', readyDate: '2026-12-01', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-18', rowColor: 'default', season: 'H2 2027', buyer: 'Gap', pc5: 'G5501-0210', colorwayCode: '0210', gender: 'Mens', contentDesc: '100% Organic Cotton Oxford Weave', materialCode: 'PRM-OX-0155', lookColor: 'Optic White', mill: 'Paramount', unitsToBook: 'YDS', bookingQty: 4000, update: 'Ready at Mill', readyDate: '2026-12-02', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-19', rowColor: 'default', season: 'H2 2027', buyer: 'Gap', pc5: 'G5501-0214', colorwayCode: '0214', gender: 'Mens', contentDesc: '100% Organic Cotton Oxford Weave', materialCode: 'PRM-OX-0158', lookColor: 'Chambray Blue', mill: 'Paramount', unitsToBook: 'YDS', bookingQty: 2950, update: 'Ready at Mill', readyDate: '2026-12-02', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },

    // Pinytex (3 rows)
    { id: 'f-20', rowColor: 'default', season: 'S3 2027', buyer: "Levi's", pc5: '00514-1602', colorwayCode: '1602', gender: 'Mens', contentDesc: '84% Cotton 15% Poly 1% Elastane Flex', materialCode: 'PNX-FX-1140', lookColor: 'Dark Hollow', mill: 'Pinytex', unitsToBook: 'YDS', bookingQty: 3300, update: 'Weaving 80%', readyDate: '2026-12-12', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-21', rowColor: 'default', season: 'S3 2027', buyer: "Levi's", pc5: '00514-1608', colorwayCode: '1608', gender: 'Mens', contentDesc: '84% Cotton 15% Poly 1% Elastane Flex', materialCode: 'PNX-FX-1148', lookColor: 'Cast Shadow', mill: 'Pinytex', unitsToBook: 'YDS', bookingQty: 2600, update: 'Weaving 75%', readyDate: '2026-12-12', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-22', rowColor: 'default', season: 'S3 2027', buyer: 'Dockers', pc5: 'A4100-0033', colorwayCode: '0033', gender: 'Mens', contentDesc: '96% Cotton 4% Elastane Tech Chino', materialCode: 'PNX-TC-0890', lookColor: 'Timber Wolf', mill: 'Pinytex', unitsToBook: 'YDS', bookingQty: 1800, update: 'Yarn Inhouse', readyDate: '2026-12-14', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },

    // Shantex (4 rows - ETA arrived)
    { id: 'f-23', rowColor: 'default', season: 'H2 2027', buyer: "Levi's", pc5: '00541-0244', colorwayCode: '0244', gender: 'Mens', contentDesc: '99% Cotton 1% Elastane Athletic Stretch', materialCode: 'SHX-AS-1220', lookColor: 'Midnight Indigo', mill: 'Shantex', unitsToBook: 'YDS', bookingQty: 4400, update: 'ETA Arrived', readyDate: '2026-11-28', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-24', rowColor: 'default', season: 'H2 2027', buyer: "Levi's", pc5: '00541-0249', colorwayCode: '0249', gender: 'Mens', contentDesc: '99% Cotton 1% Elastane Athletic Stretch', materialCode: 'SHX-AS-1225', lookColor: 'Jet Black', mill: 'Shantex', unitsToBook: 'YDS', bookingQty: 3150, update: 'ETA Arrived', readyDate: '2026-11-28', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-25', rowColor: 'default', season: 'H2 2027', buyer: "Levi's", pc5: '36200-0115', colorwayCode: '0115', gender: 'Womens', contentDesc: '93% Cotton 5% Poly 2% Elastane Sculpt', materialCode: 'SHX-SC-1090', lookColor: 'Clean Rinse', mill: 'Shantex', unitsToBook: 'YDS', bookingQty: 2500, update: 'ETA Arrived', readyDate: '2026-11-29', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },
    { id: 'f-26', rowColor: 'default', season: 'H2 2027', buyer: "Levi's", pc5: '36200-0119', colorwayCode: '0119', gender: 'Womens', contentDesc: '93% Cotton 5% Poly 2% Elastane Sculpt', materialCode: 'SHX-SC-1095', lookColor: 'Vintage Light', mill: 'Shantex', unitsToBook: 'YDS', bookingQty: 2100, update: 'ETA Arrived', readyDate: '2026-11-29', inhouseDate: '', receivedBy: '', receivingQty: '', receivingQuality: 'Pending QC' },

    // Silverline (1 row - inhouse)
    { id: 'f-27', rowColor: 'green', season: 'H2 2027', buyer: "Levi's", pc5: '00502-0910', colorwayCode: '0910', gender: 'Mens', contentDesc: '100% Cotton 6.5oz Chambray Pocketing', materialCode: 'SLV-CH-0650', lookColor: 'Natural Ecru', mill: 'Silverline', unitsToBook: 'YDS', bookingQty: 6000, update: 'Received Complete', readyDate: '2026-11-18', inhouseDate: '2026-11-22', receivedBy: 'Rahat', receivingQty: 6000, receivingQuality: 'Pass / OK' },
  ];

  const millProfiles: Record<string, EntityProfile> = {
    Akij: { itemLabel: 'Denim / Twill Fabric', bookingDate: '2026-11-08', estReadyDate: '2026-12-02', actReadyDate: '', pickupDate: '', eta: '2026-12-09', inhouseDate: '', piNo: 'AKJ-PI-261188', piValue: 38450, piStatus: 'Approved', piEbsStatus: 'Done', piEbsRef: 'EBS-F9011', paymentStatus: 'LC Shared', ttFileName: 'AKIJ_LC_261188.pdf', docsShared: 'Yes', packingListName: 'AKIJ_PKL_DRAFT.xlsx', reqMade: false },
    Anhui: { itemLabel: 'Slub Denim Fabric', bookingDate: '2026-11-02', estReadyDate: '2026-11-20', actReadyDate: '2026-11-20', pickupDate: '2026-11-21', eta: '2026-11-26', inhouseDate: '2026-11-27', piNo: 'ANH-2026-7741', piValue: 26890, piStatus: 'Approved', piEbsStatus: 'Done', piEbsRef: 'EBS-F8922', paymentStatus: 'LC Shared', ttFileName: 'ANHUI_LC.pdf', docsShared: 'Yes', packingListName: 'ANHUI_PKL_FINAL.pdf', reqMade: true },
    Eminent: { itemLabel: 'Bull Denim Fabric', bookingDate: '2026-11-14', estReadyDate: '2026-12-10', actReadyDate: '', pickupDate: '', eta: '2026-12-15', inhouseDate: '', piNo: 'EMN-PI-8840', piValue: 14210, piStatus: 'Checked', piEbsStatus: 'Pending', piEbsRef: '', paymentStatus: 'Pending', ttFileName: '', docsShared: 'No', packingListName: '', reqMade: false },
    Furui: { itemLabel: 'Recycled Denim', bookingDate: '2026-11-12', estReadyDate: '2026-12-08', actReadyDate: '', pickupDate: '', eta: '2026-12-14', inhouseDate: '', piNo: 'FR-2611-0092', piValue: 16920, piStatus: 'Received', piEbsStatus: 'Pending', piEbsRef: '', paymentStatus: 'TT Shared', ttFileName: 'FURUI_TT.pdf', docsShared: 'Partial', packingListName: '', reqMade: false },
    Laitak: { itemLabel: 'Heavy Denim / Twill', bookingDate: '2026-11-04', estReadyDate: '2026-11-26', actReadyDate: '2026-11-26', pickupDate: '2026-11-27', eta: '2026-12-05', inhouseDate: '', piNo: 'LTK-PI-44109', piValue: 44180, piStatus: 'Approved', piEbsStatus: 'Done', piEbsRef: 'EBS-F8980', paymentStatus: 'LC Shared', ttFileName: 'LAITAK_LC.pdf', docsShared: 'Yes', packingListName: 'LAITAK_PKL.pdf', reqMade: false },
    Paramount: { itemLabel: 'Shirting / Oxford', bookingDate: '2026-11-09', estReadyDate: '2026-12-01', actReadyDate: '', pickupDate: '', eta: '2026-12-08', inhouseDate: '', piNo: 'PRM-2611-3302', piValue: 31650, piStatus: 'Approved', piEbsStatus: 'Done', piEbsRef: 'EBS-F9004', paymentStatus: 'RTGS Shared', ttFileName: 'PARAMOUNT_RTGS.pdf', docsShared: 'Yes', packingListName: '', reqMade: false },
    Pinytex: { itemLabel: 'Flex Denim / Chino', bookingDate: '2026-11-16', estReadyDate: '2026-12-12', actReadyDate: '', pickupDate: '', eta: '2026-12-18', inhouseDate: '', piNo: 'PNX-88012', piValue: 24900, piStatus: 'Pending', piEbsStatus: 'Pending', piEbsRef: '', paymentStatus: 'Pending', ttFileName: '', docsShared: 'No', packingListName: '', reqMade: false },
    Shantex: { itemLabel: 'Stretch / Sculpt Denim', bookingDate: '2026-11-05', estReadyDate: '2026-11-28', actReadyDate: '2026-11-28', pickupDate: '2026-11-29', eta: '2026-12-06', inhouseDate: '', piNo: 'SHX-2611-5520', piValue: 41200, piStatus: 'Approved', piEbsStatus: 'Done', piEbsRef: 'EBS-F8995', paymentStatus: 'LC Shared', ttFileName: 'SHANTEX_LC.pdf', docsShared: 'Yes', packingListName: 'SHANTEX_PKL.xlsx', reqMade: false },
    Silverline: { itemLabel: 'Chambray Pocketing', bookingDate: '2026-11-01', estReadyDate: '2026-11-18', actReadyDate: '2026-11-18', pickupDate: '2026-11-19', eta: '2026-11-21', inhouseDate: '2026-11-22', piNo: 'SLV-PI-10982', piValue: 12900, piStatus: 'Approved', piEbsStatus: 'Done', piEbsRef: 'EBS-F8890', paymentStatus: 'RTGS Shared', ttFileName: 'SILVERLINE_RTGS.pdf', docsShared: 'Yes', packingListName: 'SILVERLINE_PKL.pdf', reqMade: true },
  };

  return { trimsRows, supplierProfiles, fabricRows, millProfiles };
}
