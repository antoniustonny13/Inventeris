import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMonthlyDepreciation,
  calculateOpnameSummary,
  computeLoanStatus,
  enqueueOfflineAction,
  flushOfflineQueue,
  generateAssetCode,
  generateCsvContent,
  generateSqlDump,
  generateTxCode,
  runBatchDepreciation,
} from './inventoryEngine';
import { createSeedDatabase } from '../data/seedData';

test('generateAssetCode increments sequence for matching year', () => {
  const existing = ['INV-2026-0001', 'INV-2026-0009', 'INV-2025-0099'];
  assert.equal(generateAssetCode(existing, 2026), 'INV-2026-0010');
  assert.equal(generateAssetCode(existing, 2027), 'INV-2027-0001');
});

test('generateTxCode formats SIS-INV transaction codes accurately', () => {
  const existing = ['PJM-20261220-0001', 'PJM-20261220-0002'];
  assert.equal(generateTxCode('PJM', existing, '2026-12-20'), 'PJM-20261220-0003');
  assert.equal(generateTxCode('MTS', existing, '2026-12-20'), 'MTS-20261220-0001');
});

test('calculateMonthlyDepreciation computes garis_lurus and saldo_menurun respecting salvage floor', () => {
  const straightLine = calculateMonthlyDepreciation({
    acquisitionValue: 12_000_000,
    salvageValue: 0,
    usefulLifeYears: 5,
    bookValue: 12_000_000,
    method: 'garis_lurus',
  });
  assert.equal(straightLine, 200_000);

  const declining = calculateMonthlyDepreciation({
    acquisitionValue: 12_000_000,
    salvageValue: 1_000_000,
    usefulLifeYears: 5,
    bookValue: 12_000_000,
    method: 'saldo_menurun',
  });
  // (12,000,000 * (2/5)) / 12 = 400,000
  assert.equal(declining, 400_000);

  const floorCapped = calculateMonthlyDepreciation({
    acquisitionValue: 12_000_000,
    salvageValue: 1_000_000,
    usefulLifeYears: 5,
    bookValue: 1_050_000,
    method: 'garis_lurus',
  });
  assert.equal(floorCapped, 50_000);
});

test('runBatchDepreciation posts entries once per period and updates book value', () => {
  const db = createSeedDatabase();
  const firstRun = runBatchDepreciation(db.items, db.depreciations, '2026-12', '2026-12-20');
  assert.ok(firstRun.newEntries.length > 0);
  assert.ok(firstRun.totalAmount > 0);

  // Re-running for the same period must be idempotent (0 new entries)
  const secondRun = runBatchDepreciation(
    firstRun.updatedItems,
    [...db.depreciations, ...firstRun.newEntries],
    '2026-12',
    '2026-12-20'
  );
  assert.equal(secondRun.newEntries.length, 0);
  assert.equal(secondRun.totalAmount, 0);
});

test('computeLoanStatus detects overdue, partial, and returned loans', () => {
  assert.equal(
    computeLoanStatus({ dueDate: '2026-12-10', qtyBorrowed: 2, qtyReturned: 0 }, '2026-12-20'),
    'terlambat'
  );
  assert.equal(
    computeLoanStatus({ dueDate: '2026-12-25', qtyBorrowed: 2, qtyReturned: 1 }, '2026-12-20'),
    'sebagian'
  );
  assert.equal(
    computeLoanStatus({ dueDate: '2026-12-10', qtyBorrowed: 2, qtyReturned: 2 }, '2026-12-20'),
    'dikembalikan'
  );
});

test('calculateOpnameSummary counts quantity and condition discrepancies', () => {
  const summary = calculateOpnameSummary([
    {
      itemId: 'i1',
      systemQty: 10,
      physicalQty: 10,
      systemCondition: 'baik',
      physicalCondition: 'baik',
      note: '',
    },
    {
      itemId: 'i2',
      systemQty: 5,
      physicalQty: 4,
      systemCondition: 'baik',
      physicalCondition: 'rusak_ringan',
      note: '1 hilang',
    },
  ]);
  assert.equal(summary.totalChecked, 2);
  assert.equal(summary.matchedCount, 1);
  assert.equal(summary.qtyVarianceCount, 1);
  assert.equal(summary.conditionMismatchCount, 1);
  assert.equal(summary.netQtyDiff, -1);
});

test('offline sync queue is idempotent by clientTxId and flushes cleanly', () => {
  let queue = enqueueOfflineAction([], {
    clientTxId: 'tx-001',
    createdAt: '2026-12-20T08:00:00Z',
    module: 'loans',
    action: 'create',
    summary: 'Peminjaman Proyektor',
  });
  queue = enqueueOfflineAction(queue, {
    clientTxId: 'tx-001',
    createdAt: '2026-12-20T08:00:01Z',
    module: 'loans',
    action: 'create',
    summary: 'Duplicate should be ignored',
  });
  assert.equal(queue.length, 1);

  const flushed = flushOfflineQueue(queue, '2026-12-20T08:05:00Z');
  assert.equal(flushed.syncedCount, 1);
  assert.equal(flushed.updatedQueue[0].status, 'synced');
});

test('generateCsvContent adds UTF-8 BOM and escapes commas/quotes, and generateSqlDump escapes single quotes', () => {
  const csv = generateCsvContent(['Kode', 'Nama'], [['INV-2026-0001', 'Proyektor, "Epson"']]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"Proyektor, ""Epson"""'));

  const db = createSeedDatabase();
  db.items[0].name = "Laptop Lab's Unit 1";
  const sql = generateSqlDump(db);
  assert.ok(sql.includes("Laptop Lab''s Unit 1"));
  assert.ok(sql.includes('START TRANSACTION;'));
  assert.ok(sql.includes('COMMIT;'));
});
