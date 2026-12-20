import React, { useEffect, useState } from 'react';
import { Check, Plus, RefreshCw } from 'lucide-react';
import type {
  AppDatabase,
  DisposalRecord,
  ItemCondition,
  LoanRecord,
  MaintenanceRecord,
  ModuleKey,
  MutationRecord,
  Procurement,
  StockOpnameLine,
  StockOpnameRecord,
} from '../types/inventory';
import {
  calculateOpnameSummary,
  computeLoanStatus,
  formatDateID,
  formatRupiah,
  generateTxCode,
} from '../utils/inventoryEngine';

interface TransactionsViewProps {
  activeModule: ModuleKey;
  db: AppDatabase;
  currentUsername: string;
  canCreate: boolean;
  canApprove: boolean;
  onCreateProcurement: (proc: Procurement) => void;
  onApproveProcurement: (procId: string, approve: boolean) => void;
  onCreateLoan: (loan: LoanRecord) => void;
  onReturnLoan: (loanId: string, qtyReturn: number, condition: ItemCondition) => void;
  onCreateMutation: (mutation: MutationRecord) => void;
  onCreateMaintenance: (mnt: MaintenanceRecord) => void;
  onCompleteMaintenance: (mntId: string) => void;
  onRunDepreciation: (period: string) => { count: number; totalAmount: number };
  onCreateOpname: (opname: StockOpnameRecord, applyAdjustment: boolean) => void;
  onCreateDisposal: (disposal: DisposalRecord) => void;
  onApproveDisposal: (disposalId: string, approve: boolean) => void;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  activeModule,
  db,
  currentUsername,
  canCreate,
  canApprove,
  onCreateProcurement,
  onApproveProcurement,
  onCreateLoan,
  onReturnLoan,
  onCreateMutation,
  onCreateMaintenance,
  onCompleteMaintenance,
  onRunDepreciation,
  onCreateOpname,
  onCreateDisposal,
  onApproveDisposal,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setNotice('');
    setError('');
  }, [activeModule]);

  // Procurement form
  const [pgdSupplier, setPgdSupplier] = useState('');
  const [pgdFunding, setPgdFunding] = useState('Dana BOS Reguler 2026');
  const [pgdItemName, setPgdItemName] = useState('');
  const [pgdBrand, setPgdBrand] = useState('');
  const [pgdCatId, setPgdCatId] = useState(db.categories[0]?.id ?? '');
  const [pgdLocId, setPgdLocId] = useState(db.locations[0]?.id ?? '');
  const [pgdQty, setPgdQty] = useState('1');
  const [pgdPrice, setPgdPrice] = useState('3500000');

  // Loan form
  const availableLoanItems = db.items.filter((i) => i.status !== 'dihapuskan' && i.availableQty > 0);
  const [loanItemId, setLoanItemId] = useState(availableLoanItems[0]?.id ?? '');
  const [loanBorrowerId, setLoanBorrowerId] = useState(db.employees[0]?.id ?? '');
  const [loanQty, setLoanQty] = useState('1');
  const [loanDueDate, setLoanDueDate] = useState('2026-12-27');
  const [loanPurpose, setLoanPurpose] = useState('');

  // Mutation form
  const activeItems = db.items.filter((i) => i.status !== 'dihapuskan');
  const [mutItemId, setMutItemId] = useState(activeItems[0]?.id ?? '');
  const [mutToLocId, setMutToLocId] = useState(db.locations[1]?.id ?? db.locations[0]?.id ?? '');
  const [mutEmpId, setMutEmpId] = useState(db.employees[0]?.id ?? '');
  const [mutReason, setMutReason] = useState('');

  // Maintenance form
  const [mntItemId, setMntItemId] = useState(activeItems[0]?.id ?? '');
  const [mntType, setMntType] = useState<MaintenanceRecord['type']>('korektif');
  const [mntVendor, setMntVendor] = useState('');
  const [mntCost, setMntCost] = useState('500000');
  const [mntDesc, setMntDesc] = useState('');

  // Depreciation form
  const [depPeriod, setDepPeriod] = useState('2026-12');

  // Stock Opname form
  const [soLocationId, setSoLocationId] = useState(db.locations[0]?.id ?? 'ALL');
  const [soDraftLines, setSoDraftLines] = useState<StockOpnameLine[]>([]);
  const [soApplyAuto, setSoApplyAuto] = useState(true);

  // Disposal form
  const [hpsItemId, setHpsItemId] = useState(activeItems[0]?.id ?? '');
  const [hpsMethod, setHpsMethod] = useState<DisposalRecord['method']>('lelang');
  const [hpsReason, setHpsReason] = useState('');

  const clearAlerts = () => {
    setNotice('');
    setError('');
  };

  if (activeModule === 'procurements') {
    const handleAddProc = (e: React.FormEvent) => {
      e.preventDefault();
      clearAlerts();
      const qtyNum = Number.parseInt(pgdQty, 10);
      const priceNum = Number.parseFloat(pgdPrice);
      if (!pgdSupplier.trim() || !pgdItemName.trim()) {
        setError('Nama pemasok dan nama barang pengadaan wajib diisi.');
        return;
      }
      if (!Number.isFinite(qtyNum) || qtyNum <= 0 || !Number.isFinite(priceNum) || priceNum <= 0) {
        setError('Jumlah dan harga satuan harus lebih dari 0.');
        return;
      }
      const code = generateTxCode(
        'PGD',
        db.procurements.map((p) => p.code),
        todayIso
      );
      onCreateProcurement({
        id: `pgd-${Date.now()}`,
        code,
        date: todayIso,
        supplier: pgdSupplier.trim(),
        fundingSource: pgdFunding.trim() || 'Dana Sekolah',
        status: 'menunggu',
        requestedBy: currentUsername,
        notes: 'Pengajuan pengadaan barang inventaris.',
        lines: [
          {
            name: pgdItemName.trim(),
            categoryId: pgdCatId || db.categories[0]?.id || '',
            unitId: db.units[0]?.id || '',
            locationId: pgdLocId || db.locations[0]?.id || '',
            brand: pgdBrand.trim() || '-',
            quantity: qtyNum,
            unitPrice: priceNum,
          },
        ],
        totalAmount: qtyNum * priceNum,
      });
      setPgdSupplier('');
      setPgdItemName('');
      setPgdBrand('');
      setNotice(`Pengadaan ${code} tersimpan. Setujui untuk registrasi otomatis ke Master Inventaris.`);
    };

    return (
      <div className="space-y-6">
        {notice && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{notice}</div>}
        {error && <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        {canCreate && (
          <form onSubmit={handleAddProc} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Ajukan Pengadaan Barang (PGD)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Saat pengadaan disetujui, seluruh barang akan otomatis didaftarkan dengan kode INV baru.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label htmlFor="pgd-supplier" className="block text-xs font-medium text-slate-700 mb-1">Pemasok / Vendor *</label>
                <input id="pgd-supplier" value={pgdSupplier} onChange={(e) => setPgdSupplier(e.target.value)} placeholder="PT / CV Penyedia" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label htmlFor="pgd-item" className="block text-xs font-medium text-slate-700 mb-1">Nama Barang *</label>
                <input id="pgd-item" value={pgdItemName} onChange={(e) => setPgdItemName(e.target.value)} placeholder="Smart TV 65 Inch" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label htmlFor="pgd-brand" className="block text-xs font-medium text-slate-700 mb-1">Merek</label>
                <input id="pgd-brand" value={pgdBrand} onChange={(e) => setPgdBrand(e.target.value)} placeholder="Samsung / LG" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label htmlFor="pgd-funding" className="block text-xs font-medium text-slate-700 mb-1">Sumber Dana</label>
                <input id="pgd-funding" value={pgdFunding} onChange={(e) => setPgdFunding(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label htmlFor="pgd-cat" className="block text-xs font-medium text-slate-700 mb-1">Kategori</label>
                <select id="pgd-cat" value={pgdCatId} onChange={(e) => setPgdCatId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  {db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="pgd-loc" className="block text-xs font-medium text-slate-700 mb-1">Ruangan Tujuan</label>
                <select id="pgd-loc" value={pgdLocId} onChange={(e) => setPgdLocId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  {db.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="pgd-qty" className="block text-xs font-medium text-slate-700 mb-1">Jumlah *</label>
                <input id="pgd-qty" type="number" min={1} value={pgdQty} onChange={(e) => setPgdQty(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label htmlFor="pgd-price" className="block text-xs font-medium text-slate-700 mb-1">Harga Satuan (Rp) *</label>
                <input id="pgd-price" type="number" min={1} value={pgdPrice} onChange={(e) => setPgdPrice(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] cursor-pointer">
                <Plus className="w-4 h-4" />
                Simpan Pengadaan
              </button>
            </div>
          </form>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Kode</th>
                  <th className="py-3 px-4">Tanggal &amp; Pemasok</th>
                  <th className="py-3 px-4">Rincian Item</th>
                  <th className="py-3 px-4 text-right">Total Nilai</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Persetujuan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.procurements.map((proc) => (
                  <tr key={proc.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-[#1e3a5f] font-medium whitespace-nowrap">{proc.code}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{proc.supplier}</p>
                      <p className="text-xs text-slate-500">{formatDateID(proc.date)} · {proc.fundingSource}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {proc.lines.map((l, idx) => (
                        <p key={idx}>{l.name} ({l.quantity} unit)</p>
                      ))}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {formatRupiah(proc.totalAmount)}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      <span className={proc.status === 'disetujui' ? 'text-emerald-700' : proc.status === 'ditolak' ? 'text-red-700' : 'text-amber-700'}>
                        {proc.status === 'disetujui' ? 'Disetujui' : proc.status === 'ditolak' ? 'Ditolak' : 'Menunggu'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {proc.status === 'menunggu' && canApprove ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onApproveProcurement(proc.id, true);
                              setNotice(`Pengadaan ${proc.code} disetujui dan didaftarkan ke Master Inventaris.`);
                            }}
                            className="px-2.5 py-1 rounded-md bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 cursor-pointer"
                          >
                            Setujui &amp; Registrasi
                          </button>
                          <button
                            type="button"
                            onClick={() => onApproveProcurement(proc.id, false)}
                            className="px-2.5 py-1 rounded-md border border-slate-300 text-slate-700 text-xs hover:bg-slate-50 cursor-pointer"
                          >
                            Tolak
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">{proc.approvedBy ?? '-'}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (activeModule === 'loans') {
    const handleAddLoan = (e: React.FormEvent) => {
      e.preventDefault();
      clearAlerts();
      const target = db.items.find((i) => i.id === loanItemId);
      const qtyNum = Number.parseInt(loanQty, 10);
      if (!target) {
        setError('Pilih aset yang akan dipinjam.');
        return;
      }
      if (!Number.isFinite(qtyNum) || qtyNum <= 0 || qtyNum > target.availableQty) {
        setError(`Jumlah pinjam tidak valid. Stok tersedia: ${target.availableQty}.`);
        return;
      }
      if (!loanPurpose.trim()) {
        setError('Keperluan peminjaman wajib diisi.');
        return;
      }
      const code = generateTxCode(
        'PJM',
        db.loans.map((l) => l.code),
        todayIso
      );
      onCreateLoan({
        id: `pjm-${Date.now()}`,
        code,
        itemId: target.id,
        borrowerEmployeeId: loanBorrowerId || db.employees[0]?.id || '',
        borrowDate: todayIso,
        dueDate: loanDueDate,
        qtyBorrowed: qtyNum,
        qtyReturned: 0,
        conditionOut: target.condition,
        status: 'dipinjam',
        purpose: loanPurpose.trim(),
      });
      setLoanPurpose('');
      setLoanQty('1');
      setNotice(`Peminjaman ${code} berhasil dicatat.`);
    };

    return (
      <div className="space-y-6">
        {notice && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{notice}</div>}
        {error && <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        {canCreate && (
          <form onSubmit={handleAddLoan} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Catat Peminjaman Aset (PJM)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="lg:col-span-2">
                <label htmlFor="loan-item" className="block text-xs font-medium text-slate-700 mb-1">Aset Tersedia *</label>
                <select id="loan-item" value={loanItemId} onChange={(e) => setLoanItemId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  {availableLoanItems.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.code} — {i.name} (Tersedia: {i.availableQty})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="loan-borrower" className="block text-xs font-medium text-slate-700 mb-1">Peminjam (Guru/Pegawai) *</label>
                <select id="loan-borrower" value={loanBorrowerId} onChange={(e) => setLoanBorrowerId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  {db.employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="loan-qty" className="block text-xs font-medium text-slate-700 mb-1">Jumlah *</label>
                <input id="loan-qty" type="number" min={1} value={loanQty} onChange={(e) => setLoanQty(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
              </div>
              <div>
                <label htmlFor="loan-due" className="block text-xs font-medium text-slate-700 mb-1">Jatuh Tempo *</label>
                <input id="loan-due" type="date" value={loanDueDate} onChange={(e) => setLoanDueDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <label htmlFor="loan-purpose" className="block text-xs font-medium text-slate-700 mb-1">Keperluan Peminjaman *</label>
                <input id="loan-purpose" value={loanPurpose} onChange={(e) => setLoanPurpose(e.target.value)} placeholder="Contoh: Rapat Dewan Guru / Praktikum Fisika" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
              <div className="flex items-end">
                <button type="submit" className="w-full py-2 px-4 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] cursor-pointer">
                  Simpan Pinjaman
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Kode PJM</th>
                  <th className="py-3 px-4">Aset &amp; Keperluan</th>
                  <th className="py-3 px-4">Peminjam</th>
                  <th className="py-3 px-4 text-right">Kembali/Pinjam</th>
                  <th className="py-3 px-4">Jatuh Tempo</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Pengembalian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.loans.map((loan) => {
                  const status = computeLoanStatus(loan, todayIso);
                  const item = db.items.find((i) => i.id === loan.itemId);
                  const emp = db.employees.find((e) => e.id === loan.borrowerEmployeeId);
                  const remaining = loan.qtyBorrowed - loan.qtyReturned;
                  return (
                    <tr key={loan.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs text-[#1e3a5f] font-medium whitespace-nowrap">{loan.code}</td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{item?.name ?? '-'}</p>
                        <p className="text-xs text-slate-500">{loan.purpose}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">{emp?.name ?? '-'}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                        {loan.qtyReturned}/{loan.qtyBorrowed}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">{formatDateID(loan.dueDate)}</td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            status === 'terlambat'
                              ? 'text-red-700'
                              : status === 'dikembalikan'
                                ? 'text-emerald-700'
                                : status === 'sebagian'
                                  ? 'text-amber-700'
                                  : 'text-slate-700'
                          }
                        >
                          {status === 'terlambat'
                            ? 'Terlambat'
                            : status === 'dikembalikan'
                              ? 'Dikembalikan'
                              : status === 'sebagian'
                                ? 'Sebagian'
                                : 'Dipinjam'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {remaining > 0 && canApprove ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onReturnLoan(loan.id, remaining, 'baik');
                                setNotice(`Peminjaman ${loan.code} ditandai kembali penuh (kondisi baik).`);
                              }}
                              className="px-2.5 py-1 rounded-md bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 cursor-pointer"
                            >
                              Kembalikan Semua
                            </button>
                            {remaining > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  onReturnLoan(loan.id, 1, 'baik');
                                  setNotice(`1 unit pada ${loan.code} berhasil dikembalikan.`);
                                }}
                                className="px-2 py-1 rounded-md border border-slate-300 text-slate-700 text-xs hover:bg-slate-50 cursor-pointer"
                              >
                                +1 Unit
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {loan.returnDate ? formatDateID(loan.returnDate) : '-'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (activeModule === 'mutations') {
    const handleAddMutation = (e: React.FormEvent) => {
      e.preventDefault();
      clearAlerts();
      const target = db.items.find((i) => i.id === mutItemId);
      if (!target) {
        setError('Pilih aset yang akan dimutasi.');
        return;
      }
      if (target.locationId === mutToLocId) {
        setError('Ruangan tujuan harus berbeda dengan ruangan saat ini.');
        return;
      }
      if (!mutReason.trim()) {
        setError('Alasan mutasi wajib diisi.');
        return;
      }
      const code = generateTxCode(
        'MTS',
        db.mutations.map((m) => m.code),
        todayIso
      );
      onCreateMutation({
        id: `mts-${Date.now()}`,
        code,
        itemId: target.id,
        fromLocationId: target.locationId,
        toLocationId: mutToLocId,
        date: todayIso,
        responsibleEmployeeId: mutEmpId || db.employees[0]?.id || '',
        reason: mutReason.trim(),
      });
      setMutReason('');
      setNotice(`Mutasi ${code} dicatat dan lokasi aset otomatis diperbarui.`);
    };

    return (
      <div className="space-y-6">
        {notice && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{notice}</div>}
        {error && <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        {canCreate && (
          <form onSubmit={handleAddMutation} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Catat Mutasi Antar Ruangan (MTS)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label htmlFor="mut-item" className="block text-xs font-medium text-slate-700 mb-1">Pilih Aset *</label>
                <select id="mut-item" value={mutItemId} onChange={(e) => setMutItemId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  {activeItems.map((i) => {
                    const loc = db.locations.find((l) => l.id === i.locationId);
                    return <option key={i.id} value={i.id}>{i.code} — {i.name} ({loc?.code})</option>;
                  })}
                </select>
              </div>
              <div>
                <label htmlFor="mut-loc" className="block text-xs font-medium text-slate-700 mb-1">Ruangan Tujuan *</label>
                <select id="mut-loc" value={mutToLocId} onChange={(e) => setMutToLocId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  {db.locations.map((l) => <option key={l.id} value={l.id}>{l.name} ({l.code})</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="mut-emp" className="block text-xs font-medium text-slate-700 mb-1">Penanggung Jawab *</label>
                <select id="mut-emp" value={mutEmpId} onChange={(e) => setMutEmpId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  {db.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="mut-reason" className="block text-xs font-medium text-slate-700 mb-1">Alasan Mutasi *</label>
                <input id="mut-reason" value={mutReason} onChange={(e) => setMutReason(e.target.value)} placeholder="Penataan ruang baru" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] cursor-pointer">
                Proses Mutasi
              </button>
            </div>
          </form>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Kode MTS</th>
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Aset</th>
                  <th className="py-3 px-4">Perpindahan Lokasi</th>
                  <th className="py-3 px-4">Alasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.mutations.map((m) => {
                  const item = db.items.find((i) => i.id === m.itemId);
                  const fromLoc = db.locations.find((l) => l.id === m.fromLocationId);
                  const toLoc = db.locations.find((l) => l.id === m.toLocationId);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs text-[#1e3a5f] font-medium whitespace-nowrap">{m.code}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">{formatDateID(m.date)}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{item?.name ?? '-'}</td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {fromLoc?.name ?? '-'} → <strong className="text-slate-900">{toLoc?.name ?? '-'}</strong>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{m.reason}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (activeModule === 'maintenances') {
    const handleAddMnt = (e: React.FormEvent) => {
      e.preventDefault();
      clearAlerts();
      if (!mntVendor.trim() || !mntDesc.trim()) {
        setError('Vendor/teknisi dan deskripsi perbaikan wajib diisi.');
        return;
      }
      const code = generateTxCode(
        'MNT',
        db.maintenances.map((m) => m.code),
        todayIso
      );
      onCreateMaintenance({
        id: `mnt-${Date.now()}`,
        code,
        itemId: mntItemId,
        type: mntType,
        date: todayIso,
        vendor: mntVendor.trim(),
        cost: Number.parseFloat(mntCost) || 0,
        status: 'proses',
        description: mntDesc.trim(),
      });
      setMntVendor('');
      setMntDesc('');
      setNotice(`Tiket pemeliharaan ${code} dibuat dan status aset diubah menjadi Pemeliharaan.`);
    };

    return (
      <div className="space-y-6">
        {notice && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{notice}</div>}
        {error && <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        {canCreate && (
          <form onSubmit={handleAddMnt} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Catat Pemeliharaan / Servis Aset (MNT)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="lg:col-span-2">
                <label htmlFor="mnt-item" className="block text-xs font-medium text-slate-700 mb-1">Aset *</label>
                <select id="mnt-item" value={mntItemId} onChange={(e) => setMntItemId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  {activeItems.map((i) => <option key={i.id} value={i.id}>{i.code} — {i.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="mnt-type" className="block text-xs font-medium text-slate-700 mb-1">Jenis Servis</label>
                <select id="mnt-type" value={mntType} onChange={(e) => setMntType(e.target.value as MaintenanceRecord['type'])} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                  <option value="preventif">Preventif</option>
                  <option value="korektif">Korektif</option>
                  <option value="kalibrasi">Kalibrasi</option>
                </select>
              </div>
              <div>
                <label htmlFor="mnt-vendor" className="block text-xs font-medium text-slate-700 mb-1">Teknisi / Vendor *</label>
                <input id="mnt-vendor" value={mntVendor} onChange={(e) => setMntVendor(e.target.value)} placeholder="Nama Bengkel / Teknisi" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label htmlFor="mnt-cost" className="block text-xs font-medium text-slate-700 mb-1">Biaya (Rp)</label>
                <input id="mnt-cost" type="number" min={0} value={mntCost} onChange={(e) => setMntCost(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <label htmlFor="mnt-desc" className="block text-xs font-medium text-slate-700 mb-1">Deskripsi Pekerjaan *</label>
                <input id="mnt-desc" value={mntDesc} onChange={(e) => setMntDesc(e.target.value)} placeholder="Penggantian komponen / pembersihan rutin..." className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
              <div className="flex items-end">
                <button type="submit" className="w-full py-2 px-4 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] cursor-pointer">
                  Simpan Tiket
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Kode MNT</th>
                  <th className="py-3 px-4">Aset &amp; Pekerjaan</th>
                  <th className="py-3 px-4">Jenis / Vendor</th>
                  <th className="py-3 px-4 text-right">Biaya</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.maintenances.map((m) => {
                  const item = db.items.find((i) => i.id === m.itemId);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs text-[#1e3a5f] font-medium whitespace-nowrap">{m.code}</td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{item?.name ?? '-'}</p>
                        <p className="text-xs text-slate-500">{m.description}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        <span className="capitalize font-medium">{m.type}</span> · {m.vendor}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">{formatRupiah(m.cost)}</td>
                      <td className="py-3 px-4 text-xs font-medium">
                        <span className={m.status === 'selesai' ? 'text-emerald-700' : 'text-amber-700'}>
                          {m.status === 'selesai' ? 'Selesai' : 'Dalam Proses'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {m.status === 'proses' && canApprove ? (
                          <button
                            type="button"
                            onClick={() => {
                              onCompleteMaintenance(m.id);
                              setNotice(`Pemeliharaan ${m.code} selesai. Status aset dipulihkan ke Aktif / Baik.`);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Tandai Selesai
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">{m.completedDate ? formatDateID(m.completedDate) : '-'}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (activeModule === 'depreciations') {
    const handlePostDep = () => {
      clearAlerts();
      if (!/^\d{4}-\d{2}$/.test(depPeriod)) {
        setError('Format periode harus YYYY-MM (contoh: 2026-12).');
        return;
      }
      const res = onRunDepreciation(depPeriod);
      if (res.count === 0) {
        setNotice(`Periode ${depPeriod} sudah pernah diposting atau tidak ada aset yang perlu disusutkan.`);
      } else {
        setNotice(`Berhasil memposting penyusutan periode ${depPeriod} untuk ${res.count} aset (Total: ${formatRupiah(res.totalAmount)}).`);
      }
    };

    return (
      <div className="space-y-6">
        {notice && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{notice}</div>}
        {error && <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Kalkulasi &amp; Posting Penyusutan Bulanan (DEP)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mendukung metode Garis Lurus dan Saldo Menurun otomatis. Setiap periode hanya dapat diposting satu kali (idempoten).
            </p>
          </div>
          <div className="flex items-end gap-3">
            <div>
              <label htmlFor="dep-period" className="block text-xs font-medium text-slate-700 mb-1">Periode (YYYY-MM)</label>
              <input
                id="dep-period"
                type="month"
                value={depPeriod}
                onChange={(e) => setDepPeriod(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            {canCreate && (
              <button
                type="button"
                onClick={handlePostDep}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-4 h-4" />
                Hitung &amp; Posting
              </button>
            )}
          </div>
        </section>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Kode DEP</th>
                  <th className="py-3 px-4">Periode</th>
                  <th className="py-3 px-4">Aset</th>
                  <th className="py-3 px-4">Metode</th>
                  <th className="py-3 px-4 text-right">Beban Bulan Ini</th>
                  <th className="py-3 px-4 text-right">Akumulasi</th>
                  <th className="py-3 px-4 text-right">Nilai Buku Akhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.depreciations.map((dep) => {
                  const item = db.items.find((i) => i.id === dep.itemId);
                  return (
                    <tr key={dep.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs text-[#1e3a5f] font-medium whitespace-nowrap">{dep.code}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700">{dep.period}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{item?.name ?? '-'}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {dep.method === 'garis_lurus' ? 'Garis Lurus' : 'Saldo Menurun'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-red-700 font-medium">
                        {formatRupiah(dep.depreciationAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700">
                        {formatRupiah(dep.accumulatedAfter)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-900">
                        {formatRupiah(dep.bookValueAfter)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (activeModule === 'stock_opnames') {
    const loadRoomItemsForAudit = () => {
      clearAlerts();
      const targetItems = db.items.filter(
        (i) => i.status !== 'dihapuskan' && (soLocationId === 'ALL' || i.locationId === soLocationId)
      );
      setSoDraftLines(
        targetItems.map((i) => ({
          itemId: i.id,
          systemQty: i.quantity,
          physicalQty: i.quantity,
          systemCondition: i.condition,
          physicalCondition: i.condition,
          note: '',
        }))
      );
    };

    const updateDraftLine = (idx: number, patch: Partial<StockOpnameLine>) => {
      setSoDraftLines((prev) => prev.map((line, i) => (i === idx ? { ...line, ...patch } : line)));
    };

    const handleSaveOpname = () => {
      clearAlerts();
      if (soDraftLines.length === 0) {
        setError('Muat daftar aset ruangan terlebih dahulu sebelum menyimpan audit.');
        return;
      }
      const code = generateTxCode(
        'SO',
        db.stockOpnames.map((s) => s.code),
        todayIso
      );
      onCreateOpname(
        {
          id: `so-${Date.now()}`,
          code,
          date: todayIso,
          locationId: soLocationId,
          auditorName: currentUsername,
          status: soApplyAuto ? 'disesuaikan' : 'selesai',
          lines: soDraftLines,
        },
        soApplyAuto
      );
      setSoDraftLines([]);
      setNotice(
        `Stock Opname ${code} tersimpan${soApplyAuto ? ' dan stok/kondisi Master Inventaris otomatis disesuaikan.' : '.'}`
      );
    };

    const draftSummary = calculateOpnameSummary(soDraftLines);

    return (
      <div className="space-y-6">
        {notice && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{notice}</div>}
        {error && <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        {canCreate && (
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Mulai Sesi Audit Stock Opname (SO)</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Bandingkan jumlah dan kondisi fisik di ruangan terhadap catatan sistem (bisa dilakukan 100% offline di lapangan).
                </p>
              </div>
              <div className="flex items-end gap-3">
                <div>
                  <label htmlFor="so-loc" className="block text-xs font-medium text-slate-700 mb-1">Cakupan Ruangan</label>
                  <select id="so-loc" value={soLocationId} onChange={(e) => setSoLocationId(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                    <option value="ALL">Seluruh Sekolah</option>
                    {db.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </div>
                <button type="button" onClick={loadRoomItemsForAudit} className="px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] cursor-pointer whitespace-nowrap">
                  Muat Daftar Audit
                </button>
              </div>
            </div>

            {soDraftLines.length > 0 && (
              <div className="space-y-4 pt-4 border-t border-slate-200">
                <div className="text-xs text-slate-600 flex flex-wrap gap-4">
                  <span>Diperiksa: <strong className="font-mono text-slate-900">{draftSummary.totalChecked}</strong></span>
                  <span>Sesuai: <strong className="font-mono text-emerald-700">{draftSummary.matchedCount}</strong></span>
                  <span>Selisih Qty: <strong className="font-mono text-amber-700">{draftSummary.qtyVarianceCount}</strong></span>
                  <span>Beda Kondisi: <strong className="font-mono text-red-700">{draftSummary.conditionMismatchCount}</strong></span>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                        <th className="py-2.5 px-3">Aset</th>
                        <th className="py-2.5 px-3 text-right">Qty Sistem</th>
                        <th className="py-2.5 px-3 text-right">Qty Fisik</th>
                        <th className="py-2.5 px-3">Kondisi Fisik</th>
                        <th className="py-2.5 px-3">Catatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {soDraftLines.map((line, idx) => {
                        const item = db.items.find((i) => i.id === line.itemId);
                        return (
                          <tr key={line.itemId}>
                            <td className="py-2.5 px-3">
                              <p className="font-medium text-slate-900 text-xs">{item?.name}</p>
                              <p className="font-mono text-[11px] text-slate-500">{item?.code}</p>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-xs">{line.systemQty}</td>
                            <td className="py-2.5 px-3 text-right">
                              <input
                                type="number"
                                min={0}
                                aria-label={`Qty fisik ${item?.name}`}
                                value={line.physicalQty}
                                onChange={(e) => updateDraftLine(idx, { physicalQty: Number.parseInt(e.target.value, 10) || 0 })}
                                className="w-20 px-2 py-1 text-right font-mono text-xs border border-slate-300 rounded"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <select
                                aria-label={`Kondisi fisik ${item?.name}`}
                                value={line.physicalCondition}
                                onChange={(e) => updateDraftLine(idx, { physicalCondition: e.target.value as ItemCondition })}
                                className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                              >
                                <option value="baik">Baik</option>
                                <option value="rusak_ringan">Rusak Ringan</option>
                                <option value="rusak_berat">Rusak Berat</option>
                              </select>
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="text"
                                value={line.note}
                                onChange={(e) => updateDraftLine(idx, { note: e.target.value })}
                                placeholder="Catatan temuan..."
                                className="w-full px-2 py-1 text-xs border border-slate-300 rounded"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={soApplyAuto} onChange={(e) => setSoApplyAuto(e.target.checked)} />
                    Terapkan penyesuaian jumlah &amp; kondisi otomatis ke Master Inventaris
                  </label>
                  <button type="button" onClick={handleSaveOpname} className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 cursor-pointer">
                    Simpan Hasil Opname
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Kode SO</th>
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Ruangan</th>
                  <th className="py-3 px-4">Auditor</th>
                  <th className="py-3 px-4 text-right">Diperiksa / Sesuai</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.stockOpnames.map((so) => {
                  const summary = calculateOpnameSummary(so.lines);
                  const locName = so.locationId === 'ALL' ? 'Seluruh Sekolah' : db.locations.find((l) => l.id === so.locationId)?.name ?? '-';
                  return (
                    <tr key={so.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs text-[#1e3a5f] font-medium whitespace-nowrap">{so.code}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">{formatDateID(so.date)}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{locName}</td>
                      <td className="py-3 px-4 text-xs text-slate-700">{so.auditorName}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                        {summary.totalChecked} / <span className="text-emerald-700">{summary.matchedCount}</span>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-emerald-700 capitalize">{so.status}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Disposals (Penghapusan Aset)
  const handleAddDisposal = (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
    if (!hpsReason.trim()) {
      setError('Alasan penghapusan wajib diisi.');
      return;
    }
    const code = generateTxCode(
      'HPS',
      db.disposals.map((d) => d.code),
      todayIso
    );
    onCreateDisposal({
      id: `hps-${Date.now()}`,
      code,
      itemId: hpsItemId,
      date: todayIso,
      reason: hpsReason.trim(),
      method: hpsMethod,
      status: 'menunggu',
      requestedBy: currentUsername,
    });
    setHpsReason('');
    setNotice(`Usulan penghapusan ${code} dicatat dan menunggu persetujuan Kepala Sekolah/Admin.`);
  };

  return (
    <div className="space-y-6">
      {notice && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{notice}</div>}
      {error && <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

      {canCreate && (
        <form onSubmit={handleAddDisposal} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Ajukan Penghapusan Aset (HPS)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Menggunakan soft-status Dihapuskan sehingga seluruh jejak historis transaksi tetap tersimpan.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-2">
              <label htmlFor="hps-item" className="block text-xs font-medium text-slate-700 mb-1">Pilih Aset *</label>
              <select id="hps-item" value={hpsItemId} onChange={(e) => setHpsItemId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                {activeItems.map((i) => <option key={i.id} value={i.id}>{i.code} — {i.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="hps-method" className="block text-xs font-medium text-slate-700 mb-1">Metode</label>
              <select id="hps-method" value={hpsMethod} onChange={(e) => setHpsMethod(e.target.value as DisposalRecord['method'])} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="lelang">Lelang</option>
                <option value="hibah">Hibah</option>
                <option value="pemusnahan">Pemusnahan</option>
              </select>
            </div>
            <div>
              <label htmlFor="hps-reason" className="block text-xs font-medium text-slate-700 mb-1">Alasan *</label>
              <input id="hps-reason" value={hpsReason} onChange={(e) => setHpsReason(e.target.value)} placeholder="Rusak berat / usang" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] cursor-pointer">
              Ajukan Penghapusan
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Kode HPS</th>
                <th className="py-3 px-4">Aset</th>
                <th className="py-3 px-4">Metode &amp; Alasan</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Persetujuan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.disposals.map((d) => {
                const item = db.items.find((i) => i.id === d.itemId);
                return (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-[#1e3a5f] font-medium whitespace-nowrap">{d.code}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">{item?.name ?? '-'}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <span className="capitalize font-medium text-slate-800">{d.method}</span> · {d.reason}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium">
                      <span className={d.status === 'disetujui' ? 'text-emerald-700' : d.status === 'ditolak' ? 'text-red-700' : 'text-amber-700'}>
                        {d.status === 'disetujui' ? 'Disetujui' : d.status === 'ditolak' ? 'Ditolak' : 'Menunggu'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {d.status === 'menunggu' && canApprove ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onApproveDisposal(d.id, true);
                              setNotice(`Penghapusan ${d.code} disetujui. Aset ditandai Dihapuskan.`);
                            }}
                            className="px-2.5 py-1 rounded-md bg-red-700 text-white text-xs font-medium hover:bg-red-800 cursor-pointer"
                          >
                            Setujui Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => onApproveDisposal(d.id, false)}
                            className="px-2.5 py-1 rounded-md border border-slate-300 text-slate-700 text-xs hover:bg-slate-50 cursor-pointer"
                          >
                            Tolak
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">{d.approvedBy ?? '-'}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
