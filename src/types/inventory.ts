export type RoleId = 'admin' | 'sarpras' | 'kepsek' | 'guru';

export type ModuleKey =
  | 'dashboard'
  | 'items'
  | 'qrcode'
  | 'procurements'
  | 'loans'
  | 'mutations'
  | 'maintenances'
  | 'depreciations'
  | 'stock_opnames'
  | 'disposals'
  | 'master_data'
  | 'monitoring'
  | 'reports'
  | 'backup'
  | 'users_rbac'
  | 'settings';

export type ItemCondition = 'baik' | 'rusak_ringan' | 'rusak_berat';
export type ItemStatus = 'aktif' | 'dipinjam' | 'pemeliharaan' | 'dihapuskan';
export type DepreciationMethod = 'garis_lurus' | 'saldo_menurun';

export interface RolePermission {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  approve: boolean;
}

export type RolePermissionMatrix = Record<RoleId, Record<ModuleKey, RolePermission>>;

export interface UserAccount {
  id: string;
  username: string;
  password: string;
  fullName: string;
  role: RoleId;
  employeeId?: string;
  active: boolean;
  lastLoginAt?: string;
}

export interface SchoolProfile {
  name: string;
  npsn: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  principalName: string;
  principalNip: string;
  sarprasHeadName: string;
  sarprasHeadNip: string;
  provinceName: string;
  regencyName: string;
  districtName: string;
  departmentName: string;
  reportPrintPlace: string;
  reportPrintDate: string;
}

export interface Category {
  id: string;
  code: string;
  name: string;
  usefulLifeYears: number;
  depreciationMethod: DepreciationMethod;
}

export interface UnitItem {
  id: string;
  code: string;
  name: string;
}

export interface LocationRoom {
  id: string;
  code: string;
  name: string;
  building: string;
  floor: string;
  capacity: number;
  picEmployeeId: string;
}

export interface Employee {
  id: string;
  nip: string;
  name: string;
  position: string;
  department: string;
  status: 'PNS' | 'PPPK' | 'Honorer';
  phone: string;
}

export interface InventoryItem {
  id: string;
  code: string; // INV-YYYY-XXXX
  name: string;
  categoryId: string;
  unitId: string;
  locationId: string;
  brand: string;
  serialNumber: string;
  quantity: number;
  availableQty: number;
  condition: ItemCondition;
  status: ItemStatus;
  acquisitionDate: string; // YYYY-MM-DD
  acquisitionValue: number;
  salvageValue: number;
  usefulLifeYears: number;
  depreciationMethod: DepreciationMethod;
  accumulatedDepreciation: number;
  bookValue: number;
  fundingSource: string;
  notes: string;
}

export interface ProcurementLine {
  name: string;
  categoryId: string;
  unitId: string;
  locationId: string;
  brand: string;
  quantity: number;
  unitPrice: number;
}

export interface Procurement {
  id: string;
  code: string; // PGD-YYYYMMDD-XXXX
  date: string;
  supplier: string;
  fundingSource: string;
  status: 'menunggu' | 'disetujui' | 'ditolak';
  requestedBy: string;
  approvedBy?: string;
  notes: string;
  lines: ProcurementLine[];
  totalAmount: number;
}

export interface LoanRecord {
  id: string;
  code: string; // PJM-YYYYMMDD-XXXX
  itemId: string;
  borrowerEmployeeId: string;
  borrowDate: string;
  dueDate: string;
  returnDate?: string;
  qtyBorrowed: number;
  qtyReturned: number;
  conditionOut: ItemCondition;
  conditionReturn?: ItemCondition;
  status: 'dipinjam' | 'sebagian' | 'dikembalikan' | 'terlambat';
  purpose: string;
}

export interface MutationRecord {
  id: string;
  code: string; // MTS-YYYYMMDD-XXXX
  itemId: string;
  fromLocationId: string;
  toLocationId: string;
  date: string;
  responsibleEmployeeId: string;
  reason: string;
}

export interface MaintenanceRecord {
  id: string;
  code: string; // MNT-YYYYMMDD-XXXX
  itemId: string;
  type: 'preventif' | 'korektif' | 'kalibrasi';
  date: string;
  completedDate?: string;
  vendor: string;
  cost: number;
  status: 'proses' | 'selesai';
  description: string;
}

export interface DepreciationEntry {
  id: string;
  code: string; // DEP-YYYYMMDD-XXXX
  period: string; // YYYY-MM
  itemId: string;
  method: DepreciationMethod;
  depreciationAmount: number;
  accumulatedAfter: number;
  bookValueAfter: number;
  postedAt: string;
}

export interface StockOpnameLine {
  itemId: string;
  systemQty: number;
  physicalQty: number;
  systemCondition: ItemCondition;
  physicalCondition: ItemCondition;
  note: string;
}

export interface StockOpnameRecord {
  id: string;
  code: string; // SO-YYYYMMDD-XXXX
  date: string;
  locationId: string; // 'ALL' or specific locationId
  auditorName: string;
  status: 'draft' | 'selesai' | 'disesuaikan';
  lines: StockOpnameLine[];
}

export interface DisposalRecord {
  id: string;
  code: string; // HPS-YYYYMMDD-XXXX
  itemId: string;
  date: string;
  reason: string;
  method: 'lelang' | 'hibah' | 'pemusnahan';
  status: 'menunggu' | 'disetujui' | 'ditolak';
  requestedBy: string;
  approvedBy?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  username: string;
  module: string;
  action: string;
  detail: string;
  offlineCreated?: boolean;
}

export interface OfflineQueueItem {
  clientTxId: string;
  createdAt: string;
  module: string;
  action: string;
  summary: string;
  status: 'pending' | 'synced';
  syncedAt?: string;
}

export interface WindowsInstallerConfig {
  productName: string;
  appId: string;
  version: string;
  publisher: string;
  shortcutName: string;
  allowChangeInstallDir: boolean;
  createDesktopShortcut: boolean;
  createStartMenuShortcut: boolean;
  includePortableExe: boolean;
  offlineStorageMode: 'appdata_json' | 'indexeddb_only';
}

export interface AppDatabase {
  schemaVersion: number;
  lastUpdatedAt: string;
  schoolProfile: SchoolProfile;
  users: UserAccount[];
  rolePermissions: RolePermissionMatrix;
  categories: Category[];
  units: UnitItem[];
  locations: LocationRoom[];
  employees: Employee[];
  items: InventoryItem[];
  procurements: Procurement[];
  loans: LoanRecord[];
  mutations: MutationRecord[];
  maintenances: MaintenanceRecord[];
  depreciations: DepreciationEntry[];
  stockOpnames: StockOpnameRecord[];
  disposals: DisposalRecord[];
  auditLogs: AuditLogEntry[];
  offlineQueue: OfflineQueueItem[];
  installerConfig: WindowsInstallerConfig;
}
