import type {
  AppDatabase,
  DepreciationEntry,
  DepreciationMethod,
  InventoryItem,
  LoanRecord,
  ModuleKey,
  OfflineQueueItem,
  RoleId,
  RolePermissionMatrix,
  StockOpnameLine,
} from '../types/inventory';

/**
 * Generates sequential asset code matching SIS-INV format: INV-YYYY-XXXX
 */
export function generateAssetCode(existingCodes: string[], year: number): string {
  const prefix = `INV-${year}-`;
  let maxSeq = 0;
  for (const code of existingCodes) {
    if (code.startsWith(prefix)) {
      const seq = Number.parseInt(code.slice(prefix.length), 10);
      if (Number.isFinite(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

/**
 * Generates sequential transaction code matching SIS-INV formats:
 * PGD-YYYYMMDD-XXXX, PJM-YYYYMMDD-XXXX, MTS-YYYYMMDD-XXXX, MNT-YYYYMMDD-XXXX,
 * DEP-YYYYMMDD-XXXX, SO-YYYYMMDD-XXXX, HPS-YYYYMMDD-XXXX
 */
export function generateTxCode(
  prefix: 'PGD' | 'PJM' | 'MTS' | 'MNT' | 'DEP' | 'SO' | 'HPS',
  existingCodes: string[],
  dateIso: string
): string {
  const compactDate = dateIso.slice(0, 10).replace(/-/g, '');
  const fullPrefix = `${prefix}-${compactDate}-`;
  let maxSeq = 0;
  for (const code of existingCodes) {
    if (code.startsWith(fullPrefix)) {
      const seq = Number.parseInt(code.slice(fullPrefix.length), 10);
      if (Number.isFinite(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }
  return `${fullPrefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

/**
 * Calculates single-month depreciation for an inventory item using either
 * Garis Lurus (Straight Line) or Saldo Menurun (Double Declining Balance).
 * Book value never drops below salvageValue.
 */
export function calculateMonthlyDepreciation(params: {
  acquisitionValue: number;
  salvageValue: number;
  usefulLifeYears: number;
  bookValue: number;
  method: DepreciationMethod;
}): number {
  const { acquisitionValue, salvageValue, usefulLifeYears, bookValue, method } = params;
  if (usefulLifeYears <= 0 || acquisitionValue <= salvageValue || bookValue <= salvageValue) {
    return 0;
  }

  let monthly = 0;
  if (method === 'garis_lurus') {
    monthly = (acquisitionValue - salvageValue) / (usefulLifeYears * 12);
  } else {
    // Double declining balance monthly rate = (2 / usefulLifeYears) / 12
    const annualRate = 2 / usefulLifeYears;
    monthly = (bookValue * annualRate) / 12;
  }

  const rounded = Math.round(monthly);
  const maxAllowed = Math.max(0, bookValue - salvageValue);
  return Math.min(rounded, maxAllowed);
}

/**
 * Runs batch monthly depreciation across all eligible active items for a given period (YYYY-MM).
 * Skips items already depreciated in that period or disposed items.
 */
export function runBatchDepreciation(
  items: InventoryItem[],
  existingEntries: DepreciationEntry[],
  period: string,
  postedDateIso: string
): { updatedItems: InventoryItem[]; newEntries: DepreciationEntry[]; totalAmount: number } {
  const alreadyPostedItemIds = new Set(
    existingEntries.filter((e) => e.period === period).map((e) => e.itemId)
  );
  const allCodes = existingEntries.map((e) => e.code);
  const newEntries: DepreciationEntry[] = [];
  let totalAmount = 0;

  const updatedItems = items.map((item) => {
    if (item.status === 'dihapuskan' || alreadyPostedItemIds.has(item.id)) {
      return item;
    }
    const totalAcquisition = item.acquisitionValue * Math.max(1, item.quantity);
    const totalSalvage = item.salvageValue * Math.max(1, item.quantity);
    const amount = calculateMonthlyDepreciation({
      acquisitionValue: totalAcquisition,
      salvageValue: totalSalvage,
      usefulLifeYears: item.usefulLifeYears,
      bookValue: item.bookValue,
      method: item.depreciationMethod,
    });
    if (amount <= 0) {
      return item;
    }

    const accumulatedAfter = item.accumulatedDepreciation + amount;
    const bookValueAfter = Math.max(totalSalvage, item.bookValue - amount);
    const code = generateTxCode('DEP', allCodes, postedDateIso);
    allCodes.push(code);

    newEntries.push({
      id: `dep-${period}-${item.id}`,
      code,
      period,
      itemId: item.id,
      method: item.depreciationMethod,
      depreciationAmount: amount,
      accumulatedAfter,
      bookValueAfter,
      postedAt: postedDateIso,
    });

    totalAmount += amount;
    return {
      ...item,
      accumulatedDepreciation: accumulatedAfter,
      bookValue: bookValueAfter,
    };
  });

  return { updatedItems, newEntries, totalAmount };
}

/**
 * Determines whether an active loan is overdue compared to a reference date (YYYY-MM-DD).
 */
export function isLoanOverdue(loan: Pick<LoanRecord, 'dueDate' | 'qtyBorrowed' | 'qtyReturned'>, todayIso: string): boolean {
  if (loan.qtyReturned >= loan.qtyBorrowed) return false;
  return loan.dueDate < todayIso.slice(0, 10);
}

export function computeLoanStatus(
  loan: Pick<LoanRecord, 'dueDate' | 'qtyBorrowed' | 'qtyReturned'>,
  todayIso: string
): LoanRecord['status'] {
  if (loan.qtyReturned >= loan.qtyBorrowed) return 'dikembalikan';
  if (isLoanOverdue(loan, todayIso)) return 'terlambat';
  if (loan.qtyReturned > 0) return 'sebagian';
  return 'dipinjam';
}

/**
 * Summarizes stock opname physical vs system count and condition discrepancies.
 */
export function calculateOpnameSummary(lines: StockOpnameLine[]): {
  totalChecked: number;
  matchedCount: number;
  qtyVarianceCount: number;
  conditionMismatchCount: number;
  totalSystemQty: number;
  totalPhysicalQty: number;
  netQtyDiff: number;
} {
  let matchedCount = 0;
  let qtyVarianceCount = 0;
  let conditionMismatchCount = 0;
  let totalSystemQty = 0;
  let totalPhysicalQty = 0;

  for (const line of lines) {
    totalSystemQty += line.systemQty;
    totalPhysicalQty += line.physicalQty;
    const qtyDiff = line.physicalQty !== line.systemQty;
    const condDiff = line.physicalCondition !== line.systemCondition;
    if (qtyDiff) qtyVarianceCount += 1;
    if (condDiff) conditionMismatchCount += 1;
    if (!qtyDiff && !condDiff) matchedCount += 1;
  }

  return {
    totalChecked: lines.length,
    matchedCount,
    qtyVarianceCount,
    conditionMismatchCount,
    totalSystemQty,
    totalPhysicalQty,
    netQtyDiff: totalPhysicalQty - totalSystemQty,
  };
}

/**
 * Idempotently adds an offline transaction to the queue using clientTxId.
 * Duplicate clientTxId entries are ignored so replayed syncs never duplicate records.
 */
export function enqueueOfflineAction(
  queue: OfflineQueueItem[],
  item: Omit<OfflineQueueItem, 'status'>
): OfflineQueueItem[] {
  if (queue.some((q) => q.clientTxId === item.clientTxId)) {
    return queue;
  }
  return [{ ...item, status: 'pending' }, ...queue];
}

/**
 * Marks all pending offline queue items as synced with a timestamp.
 */
export function flushOfflineQueue(
  queue: OfflineQueueItem[],
  syncedAtIso: string
): { updatedQueue: OfflineQueueItem[]; syncedCount: number } {
  let syncedCount = 0;
  const updatedQueue = queue.map((entry) => {
    if (entry.status === 'pending') {
      syncedCount += 1;
      return { ...entry, status: 'synced' as const, syncedAt: syncedAtIso };
    }
    return entry;
  });
  return { updatedQueue, syncedCount };
}

export function hasModuleAccess(
  matrix: RolePermissionMatrix,
  role: RoleId,
  module: ModuleKey
): boolean {
  return Boolean(matrix[role]?.[module]?.view);
}

export function canPerformAction(
  matrix: RolePermissionMatrix,
  role: RoleId,
  module: ModuleKey,
  action: 'create' | 'edit' | 'delete' | 'approve'
): boolean {
  return Boolean(matrix[role]?.[module]?.[action]);
}

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatDateID(isoDate?: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

/**
 * Escapes CSV field and prefixes UTF-8 BOM for clean Microsoft Excel compatibility.
 */
export function generateCsvContent(headers: string[], rows: Array<Array<string | number>>): string {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r;]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))];
  return `\uFEFF${lines.join('\r\n')}`;
}

function sqlEscape(val: string | number | boolean | null | undefined): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '0';
  if (typeof val === 'boolean') return val ? '1' : '0';
  return `'${String(val).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
}

/**
 * Generates a MySQL/MariaDB compatible SQL backup dump matching SIS-INV schema.
 */
export function generateSqlDump(db: AppDatabase): string {
  const lines: string[] = [
    `-- SIS-INV Database Backup (MySQL/MariaDB Compatible)`,
    `-- Sekolah: ${db.schoolProfile.name} (NPSN: ${db.schoolProfile.npsn})`,
    `-- Generated At: ${new Date().toISOString()}`,
    `SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";`,
    `START TRANSACTION;`,
    ``,
    `-- Categories (${db.categories.length} rows)`,
  ];

  for (const cat of db.categories) {
    lines.push(
      `INSERT INTO categories (id, code, name, useful_life_years, depreciation_method) VALUES (${sqlEscape(cat.id)}, ${sqlEscape(cat.code)}, ${sqlEscape(cat.name)}, ${sqlEscape(cat.usefulLifeYears)}, ${sqlEscape(cat.depreciationMethod)});`
    );
  }

  lines.push('', `-- Locations (${db.locations.length} rows)`);
  for (const loc of db.locations) {
    lines.push(
      `INSERT INTO locations (id, code, name, building, floor, capacity) VALUES (${sqlEscape(loc.id)}, ${sqlEscape(loc.code)}, ${sqlEscape(loc.name)}, ${sqlEscape(loc.building)}, ${sqlEscape(loc.floor)}, ${sqlEscape(loc.capacity)});`
    );
  }

  lines.push('', `-- Inventory Items (${db.items.length} rows)`);
  for (const item of db.items) {
    lines.push(
      `INSERT INTO items (id, code, name, category_id, unit_id, location_id, brand, quantity, available_qty, condition_state, status, acquisition_date, acquisition_value, book_value) VALUES (${sqlEscape(item.id)}, ${sqlEscape(item.code)}, ${sqlEscape(item.name)}, ${sqlEscape(item.categoryId)}, ${sqlEscape(item.unitId)}, ${sqlEscape(item.locationId)}, ${sqlEscape(item.brand)}, ${sqlEscape(item.quantity)}, ${sqlEscape(item.availableQty)}, ${sqlEscape(item.condition)}, ${sqlEscape(item.status)}, ${sqlEscape(item.acquisitionDate)}, ${sqlEscape(item.acquisitionValue)}, ${sqlEscape(item.bookValue)});`
    );
  }

  lines.push('', `-- Loans (${db.loans.length} rows)`);
  for (const loan of db.loans) {
    lines.push(
      `INSERT INTO loans (id, code, item_id, borrower_id, borrow_date, due_date, qty_borrowed, qty_returned, status) VALUES (${sqlEscape(loan.id)}, ${sqlEscape(loan.code)}, ${sqlEscape(loan.itemId)}, ${sqlEscape(loan.borrowerEmployeeId)}, ${sqlEscape(loan.borrowDate)}, ${sqlEscape(loan.dueDate)}, ${sqlEscape(loan.qtyBorrowed)}, ${sqlEscape(loan.qtyReturned)}, ${sqlEscape(loan.status)});`
    );
  }

  lines.push('', 'COMMIT;');
  return lines.join('\n');
}
