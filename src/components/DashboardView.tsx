import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { AppDatabase, ModuleKey } from '../types/inventory';
import { computeLoanStatus, formatDateID, formatRupiah } from '../utils/inventoryEngine';

interface DashboardViewProps {
  db: AppDatabase;
  onNavigate: (mod: ModuleKey) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ db, onNavigate }) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const activeItems = db.items.filter((i) => i.status !== 'dihapuskan');
  const totalUnitQty = activeItems.reduce((sum, i) => sum + i.quantity, 0);
  const totalBookValue = activeItems.reduce((sum, i) => sum + i.bookValue, 0);
  const totalAcquisitionValue = activeItems.reduce(
    (sum, i) => sum + i.acquisitionValue * i.quantity,
    0
  );

  const conditionCounts = {
    baik: activeItems.filter((i) => i.condition === 'baik').length,
    rusak_ringan: activeItems.filter((i) => i.condition === 'rusak_ringan').length,
    rusak_berat: activeItems.filter((i) => i.condition === 'rusak_berat').length,
  };
  const totalActiveSku = Math.max(1, activeItems.length);

  const enrichedLoans = db.loans.map((loan) => ({
    ...loan,
    computedStatus: computeLoanStatus(loan, todayIso),
  }));
  const activeLoans = enrichedLoans.filter((l) => l.computedStatus !== 'dikembalikan');
  const overdueLoans = activeLoans.filter((l) => l.computedStatus === 'terlambat');

  const roomStats = db.locations
    .map((loc) => {
      const roomItems = activeItems.filter((i) => i.locationId === loc.id);
      const qty = roomItems.reduce((s, i) => s + i.quantity, 0);
      const val = roomItems.reduce((s, i) => s + i.bookValue, 0);
      return { loc, skuCount: roomItems.length, qty, val };
    })
    .sort((a, b) => b.qty - a.qty);
  const maxRoomQty = Math.max(1, ...roomStats.map((r) => r.qty));

  const attentionCount = conditionCounts.rusak_ringan + conditionCounts.rusak_berat;

  return (
    <div className="space-y-8">
      {/* KPI strip: single flat surface divided by hairlines */}
      <section
        aria-label="Ringkasan KPI Inventaris"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Total Aset Aktif</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {totalUnitQty.toLocaleString('id-ID')}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeItems.length} kode inventaris · {db.locations.length} ruangan
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Total Nilai Buku</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {formatRupiah(totalBookValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Perolehan {formatRupiah(totalAcquisitionValue)}
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Peminjaman Aktif</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {activeLoans.length}
          </p>
          <p className={`mt-1 text-xs font-medium ${overdueLoans.length > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
            {overdueLoans.length > 0
              ? `${overdueLoans.length} transaksi terlambat dikembalikan`
              : 'Seluruh peminjaman dalam batas waktu'}
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Perlu Perhatian</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {attentionCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {conditionCounts.rusak_ringan} rusak ringan · {conditionCounts.rusak_berat} rusak berat
          </p>
        </div>
      </section>

      {/* Charts row: 100% offline SVG visualizations */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Room distribution horizontal bar chart */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Distribusi Aset per Ruangan</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Jumlah unit aktif dan nilai buku tersimpan di tiap lokasi sekolah
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('monitoring')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1e3a5f] hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Monitoring
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-4">
            {roomStats.map(({ loc, skuCount, qty, val }) => {
              const pct = Math.round((qty / maxRoomQty) * 100);
              return (
                <div key={loc.id}>
                  <div className="flex items-baseline justify-between gap-4 text-xs mb-1.5">
                    <div className="min-w-0">
                      <span className="font-medium text-slate-900">{loc.name}</span>
                      <span className="text-slate-400"> · {loc.code}</span>
                    </div>
                    <div className="font-mono tabular-nums text-slate-600 shrink-0">
                      <span className="font-semibold text-slate-900">{qty} unit</span>
                      <span className="text-slate-400"> / {skuCount} jenis · </span>
                      <span>{formatRupiah(val)}</span>
                    </div>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1e3a5f] rounded-full transition-all"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Condition breakdown */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Kondisi Fisik Inventaris</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Proporsi kelayakan aset aktif berdasarkan kode barang
            </p>

            {/* Stacked progress bar */}
            <div className="mt-6 h-3.5 w-full rounded-full overflow-hidden flex bg-slate-100">
              <div
                className="bg-emerald-600 h-full"
                style={{ width: `${(conditionCounts.baik / totalActiveSku) * 100}%` }}
                title="Kondisi Baik"
              />
              <div
                className="bg-amber-500 h-full"
                style={{ width: `${(conditionCounts.rusak_ringan / totalActiveSku) * 100}%` }}
                title="Rusak Ringan"
              />
              <div
                className="bg-red-600 h-full"
                style={{ width: `${(conditionCounts.rusak_berat / totalActiveSku) * 100}%` }}
                title="Rusak Berat"
              />
            </div>

            <div className="mt-6 divide-y divide-slate-100 text-sm">
              <div className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-emerald-700">Kondisi Baik</p>
                  <p className="text-xs text-slate-500">Siap digunakan untuk operasional sekolah</p>
                </div>
                <p className="font-mono tabular-nums font-semibold text-slate-900">
                  {conditionCounts.baik} kode ({Math.round((conditionCounts.baik / totalActiveSku) * 100)}%)
                </p>
              </div>
              <div className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-amber-700">Rusak Ringan</p>
                  <p className="text-xs text-slate-500">Memerlukan pemeliharaan atau servis berkala</p>
                </div>
                <p className="font-mono tabular-nums font-semibold text-slate-900">
                  {conditionCounts.rusak_ringan} kode (
                  {Math.round((conditionCounts.rusak_ringan / totalActiveSku) * 100)}%)
                </p>
              </div>
              <div className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-red-700">Rusak Berat</p>
                  <p className="text-xs text-slate-500">Kandidat pengajuan penghapusan aset</p>
                </div>
                <p className="font-mono tabular-nums font-semibold text-slate-900">
                  {conditionCounts.rusak_berat} kode (
                  {Math.round((conditionCounts.rusak_berat / totalActiveSku) * 100)}%)
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Antrean offline tertunda: <strong className="font-mono text-slate-900">{db.offlineQueue.filter((q) => q.status === 'pending').length}</strong>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('offline')}
              className="font-medium text-[#1e3a5f] hover:underline cursor-pointer"
            >
              Buka Mode Offline
            </button>
          </div>
        </div>
      </section>

      {/* Bottom two columns: Active Loans & Audit Log */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Peminjaman Sedang Berjalan</h2>
              <p className="text-xs text-slate-500 mt-0.5">Pantau tenggat pengembalian aset sekolah</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('loans')}
              className="text-xs font-medium text-[#1e3a5f] hover:underline cursor-pointer whitespace-nowrap"
            >
              Kelola Peminjaman
            </button>
          </div>

          {activeLoans.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Tidak ada peminjaman aktif saat ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Kode</th>
                    <th className="py-2.5 px-4">Aset &amp; Peminjam</th>
                    <th className="py-2.5 px-4 text-right">Jml</th>
                    <th className="py-2.5 px-4">Jatuh Tempo</th>
                    <th className="py-2.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeLoans.slice(0, 6).map((loan) => {
                    const item = db.items.find((i) => i.id === loan.itemId);
                    const borrower = db.employees.find((e) => e.id === loan.borrowerEmployeeId);
                    const statusColor =
                      loan.computedStatus === 'terlambat'
                        ? 'text-red-700 font-semibold'
                        : loan.computedStatus === 'sebagian'
                          ? 'text-amber-700 font-medium'
                          : 'text-slate-700 font-medium';
                    const statusLabel =
                      loan.computedStatus === 'terlambat'
                        ? 'Terlambat'
                        : loan.computedStatus === 'sebagian'
                          ? 'Kembali Sebagian'
                          : 'Dipinjam';
                    return (
                      <tr key={loan.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                          {loan.code}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{item?.name ?? 'Aset'}</p>
                          <p className="text-xs text-slate-500">{borrower?.name ?? '-'}</p>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                          {loan.qtyBorrowed - loan.qtyReturned}/{loan.qtyBorrowed}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {formatDateID(loan.dueDate)}
                        </td>
                        <td className={`py-3 px-4 text-xs whitespace-nowrap ${statusColor}`}>
                          {statusLabel}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Aktivitas Terbaru</h2>
              <p className="text-xs text-slate-500 mt-0.5">Jejak audit lokal transaksi &amp; sinkronisasi</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('monitoring')}
              className="text-xs font-medium text-[#1e3a5f] hover:underline cursor-pointer whitespace-nowrap"
            >
              Audit Log
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {db.auditLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="px-6 py-3.5">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    <strong className="font-medium text-slate-800">{log.username}</strong> · {log.module}
                    {log.offlineCreated ? ' · Offline' : ''}
                  </span>
                  <span className="font-mono tabular-nums whitespace-nowrap">
                    {formatDateID(log.timestamp)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-700 leading-relaxed">{log.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
