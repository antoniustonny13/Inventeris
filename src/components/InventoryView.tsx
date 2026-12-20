import React, { useMemo, useState } from 'react';
import { Plus, QrCode, Search, Trash2, Edit3, Eye, X } from 'lucide-react';
import type {
  AppDatabase,
  DepreciationMethod,
  InventoryItem,
  ItemCondition,
} from '../types/inventory';
import { formatDateID, formatRupiah, generateAssetCode } from '../utils/inventoryEngine';

interface InventoryViewProps {
  db: AppDatabase;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onSaveItem: (item: InventoryItem, isNew: boolean) => void;
  onDeleteItem: (itemId: string) => void;
  onOpenQrForItem: (itemId: string) => void;
}

const CONDITION_LABEL: Record<ItemCondition, string> = {
  baik: 'Baik',
  rusak_ringan: 'Rusak Ringan',
  rusak_berat: 'Rusak Berat',
};

const CONDITION_COLOR: Record<ItemCondition, string> = {
  baik: 'text-emerald-700',
  rusak_ringan: 'text-amber-700',
  rusak_berat: 'text-red-700',
};

const STATUS_LABEL: Record<InventoryItem['status'], string> = {
  aktif: 'Aktif',
  dipinjam: 'Dipinjam',
  pemeliharaan: 'Pemeliharaan',
  dihapuskan: 'Dihapuskan',
};

export const InventoryView: React.FC<InventoryViewProps> = ({
  db,
  canCreate,
  canEdit,
  canDelete,
  onSaveItem,
  onDeleteItem,
  onOpenQrForItem,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [conditionFilter, setConditionFilter] = useState<'ALL' | ItemCondition>('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [detailItem, setDetailItem] = useState<InventoryItem | null>(null);
  const [formError, setFormError] = useState('');

  // Form states
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [brand, setBrand] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [condition, setCondition] = useState<ItemCondition>('baik');
  const [acquisitionDate, setAcquisitionDate] = useState('2026-12-20');
  const [acquisitionValue, setAcquisitionValue] = useState('1000000');
  const [salvageValue, setSalvageValue] = useState('100000');
  const [usefulLifeYears, setUsefulLifeYears] = useState('5');
  const [depreciationMethod, setDepreciationMethod] = useState<DepreciationMethod>('garis_lurus');
  const [fundingSource, setFundingSource] = useState('Dana BOS Reguler 2026');
  const [notes, setNotes] = useState('');

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.items.filter((item) => {
      if (categoryFilter !== 'ALL' && item.categoryId !== categoryFilter) return false;
      if (locationFilter !== 'ALL' && item.locationId !== locationFilter) return false;
      if (conditionFilter !== 'ALL' && item.condition !== conditionFilter) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        item.serialNumber.toLowerCase().includes(q)
      );
    });
  }, [db.items, search, categoryFilter, locationFilter, conditionFilter]);

  const openAddModal = () => {
    const defaultCat = db.categories[0];
    setEditingItem(null);
    setName('');
    setCategoryId(defaultCat?.id ?? '');
    setUnitId(db.units[0]?.id ?? '');
    setLocationId(db.locations[0]?.id ?? '');
    setBrand('');
    setSerialNumber('');
    setQuantity('1');
    setCondition('baik');
    setAcquisitionDate(new Date().toISOString().slice(0, 10));
    setAcquisitionValue('2500000');
    setSalvageValue('250000');
    setUsefulLifeYears(String(defaultCat?.usefulLifeYears ?? 5));
    setDepreciationMethod(defaultCat?.depreciationMethod ?? 'garis_lurus');
    setFundingSource('Dana BOS Reguler 2026');
    setNotes('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item: InventoryItem) => {
    setEditingItem(item);
    setName(item.name);
    setCategoryId(item.categoryId);
    setUnitId(item.unitId);
    setLocationId(item.locationId);
    setBrand(item.brand);
    setSerialNumber(item.serialNumber);
    setQuantity(String(item.quantity));
    setCondition(item.condition);
    setAcquisitionDate(item.acquisitionDate);
    setAcquisitionValue(String(item.acquisitionValue));
    setSalvageValue(String(item.salvageValue));
    setUsefulLifeYears(String(item.usefulLifeYears));
    setDepreciationMethod(item.depreciationMethod);
    setFundingSource(item.fundingSource);
    setNotes(item.notes);
    setFormError('');
    setModalOpen(true);
  };

  const handleCategoryChange = (newCatId: string) => {
    setCategoryId(newCatId);
    const cat = db.categories.find((c) => c.id === newCatId);
    if (cat && !editingItem) {
      setUsefulLifeYears(String(cat.usefulLifeYears));
      setDepreciationMethod(cat.depreciationMethod);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qtyNum = Number.parseInt(quantity, 10);
    const acqNum = Number.parseFloat(acquisitionValue);
    const salvNum = Number.parseFloat(salvageValue) || 0;
    const lifeNum = Number.parseInt(usefulLifeYears, 10);

    if (!name.trim()) {
      setFormError('Nama barang wajib diisi.');
      return;
    }
    if (!categoryId || !locationId || !unitId) {
      setFormError('Kategori, satuan, dan lokasi ruangan wajib dipilih.');
      return;
    }
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setFormError('Jumlah unit harus minimal 1.');
      return;
    }
    if (!Number.isFinite(acqNum) || acqNum <= 0) {
      setFormError('Nilai perolehan per unit harus lebih dari 0.');
      return;
    }
    if (!Number.isFinite(lifeNum) || lifeNum <= 0) {
      setFormError('Umur ekonomis minimal 1 tahun.');
      return;
    }

    const totalCost = acqNum * qtyNum;
    const year = Number.parseInt(acquisitionDate.slice(0, 4), 10) || new Date().getFullYear();

    const itemPayload: InventoryItem = editingItem
      ? {
          ...editingItem,
          name: name.trim(),
          categoryId,
          unitId,
          locationId,
          brand: brand.trim() || '-',
          serialNumber: serialNumber.trim() || '-',
          quantity: qtyNum,
          availableQty: Math.min(qtyNum, Math.max(0, editingItem.availableQty + (qtyNum - editingItem.quantity))),
          condition,
          acquisitionDate,
          acquisitionValue: acqNum,
          salvageValue: salvNum,
          usefulLifeYears: lifeNum,
          depreciationMethod,
          bookValue: Math.max(salvNum * qtyNum, totalCost - editingItem.accumulatedDepreciation),
          fundingSource: fundingSource.trim() || 'Dana Sekolah',
          notes: notes.trim(),
        }
      : {
          id: `item-${Date.now()}`,
          code: generateAssetCode(
            db.items.map((i) => i.code),
            year
          ),
          name: name.trim(),
          categoryId,
          unitId,
          locationId,
          brand: brand.trim() || '-',
          serialNumber: serialNumber.trim() || '-',
          quantity: qtyNum,
          availableQty: qtyNum,
          condition,
          status: 'aktif',
          acquisitionDate,
          acquisitionValue: acqNum,
          salvageValue: salvNum,
          usefulLifeYears: lifeNum,
          depreciationMethod,
          accumulatedDepreciation: 0,
          bookValue: totalCost,
          fundingSource: fundingSource.trim() || 'Dana Sekolah',
          notes: notes.trim(),
        };

    onSaveItem(itemPayload, !editingItem);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Cari kode, nama, merek, atau nomor seri aset"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode INV, nama barang, merek..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-[#1e3a5f]"
            />
          </div>

          <select
            aria-label="Filter kategori"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="py-2 px-3 text-sm border border-slate-300 rounded-lg bg-white text-slate-800"
          >
            <option value="ALL">Semua Kategori</option>
            {db.categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter ruangan"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="py-2 px-3 text-sm border border-slate-300 rounded-lg bg-white text-slate-800"
          >
            <option value="ALL">Semua Ruangan</option>
            {db.locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter kondisi"
            value={conditionFilter}
            onChange={(e) => setConditionFilter(e.target.value as 'ALL' | ItemCondition)}
            className="py-2 px-3 text-sm border border-slate-300 rounded-lg bg-white text-slate-800"
          >
            <option value="ALL">Semua Kondisi</option>
            <option value="baik">Baik</option>
            <option value="rusak_ringan">Rusak Ringan</option>
            <option value="rusak_berat">Rusak Berat</option>
          </select>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Aset
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>
            Menampilkan <strong className="text-slate-900 font-mono">{filteredItems.length}</strong> dari{' '}
            <strong className="text-slate-900 font-mono">{db.items.length}</strong> kode inventaris
          </span>
          <span className="font-mono tabular-nums">
            Total Nilai Buku: <strong className="text-slate-900">{formatRupiah(filteredItems.reduce((s, i) => s + i.bookValue, 0))}</strong>
          </span>
        </div>

        {filteredItems.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-800">Tidak ada aset yang cocok dengan filter.</p>
            <p className="mt-1 text-xs text-slate-500">
              Ubah kata kunci pencarian atau tambahkan aset inventaris baru.
            </p>
            {canCreate && (
              <button
                type="button"
                onClick={openAddModal}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-xs font-medium hover:bg-[#162d4b] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Aset Pertama
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Kode Aset</th>
                  <th className="py-3 px-4">Nama &amp; Spesifikasi</th>
                  <th className="py-3 px-4">Lokasi</th>
                  <th className="py-3 px-4 text-right">Stok</th>
                  <th className="py-3 px-4">Kondisi / Status</th>
                  <th className="py-3 px-4 text-right">Nilai Buku</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => {
                  const cat = db.categories.find((c) => c.id === item.categoryId);
                  const loc = db.locations.find((l) => l.id === item.locationId);
                  const unit = db.units.find((u) => u.id === item.unitId);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs font-medium text-[#1e3a5f] whitespace-nowrap">
                        {item.code}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{item.name}</p>
                        <p className="text-xs text-slate-500">
                          {cat?.name ?? '-'} · {item.brand} · {item.fundingSource}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        <p className="font-medium text-slate-800">{loc?.name ?? '-'}</p>
                        <p className="text-slate-500">{loc?.building ?? ''}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        <span className="font-semibold text-slate-900">{item.availableQty}</span>
                        <span className="text-slate-400">/{item.quantity} {unit?.name ?? 'Unit'}</span>
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span className={`font-medium ${CONDITION_COLOR[item.condition]}`}>
                          {CONDITION_LABEL[item.condition]}
                        </span>
                        <span className="text-slate-400"> · </span>
                        <span className="text-slate-600">{STATUS_LABEL[item.status]}</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-medium text-slate-900 whitespace-nowrap">
                        {formatRupiah(item.bookValue)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Detail ${item.name}`}
                            onClick={() => setDetailItem(item)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`QR Code ${item.name}`}
                            onClick={() => onOpenQrForItem(item.id)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-[#1e3a5f] hover:bg-slate-100 cursor-pointer"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              aria-label={`Edit ${item.name}`}
                              onClick={() => openEditModal(item)}
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              aria-label={`Hapus ${item.name}`}
                              onClick={() => onDeleteItem(item.id)}
                              className="p-1.5 rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl my-8 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editingItem ? `Edit Aset ${editingItem.code}` : 'Tambah Aset Inventaris Baru'}
              </h3>
              <button
                type="button"
                aria-label="Tutup form aset"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="asset-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Barang / Aset *
                  </label>
                  <input
                    id="asset-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Laptop Asus ExpertBook B1"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label htmlFor="asset-cat" className="block text-xs font-medium text-slate-700 mb-1">
                    Kategori *
                  </label>
                  <select
                    id="asset-cat"
                    value={categoryId}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {db.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="asset-loc" className="block text-xs font-medium text-slate-700 mb-1">
                    Lokasi / Ruangan *
                  </label>
                  <select
                    id="asset-loc"
                    value={locationId}
                    onChange={(e) => setLocationId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {db.locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} ({l.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="asset-brand" className="block text-xs font-medium text-slate-700 mb-1">
                    Merek / Produsen
                  </label>
                  <input
                    id="asset-brand"
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="Lenovo, Epson, Olympus..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label htmlFor="asset-serial" className="block text-xs font-medium text-slate-700 mb-1">
                    Nomor Seri / Batch
                  </label>
                  <input
                    id="asset-serial"
                    type="text"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    placeholder="SN-2026-001"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="asset-qty" className="block text-xs font-medium text-slate-700 mb-1">
                      Jumlah *
                    </label>
                    <input
                      id="asset-qty"
                      type="number"
                      min={1}
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="asset-unit" className="block text-xs font-medium text-slate-700 mb-1">
                      Satuan *
                    </label>
                    <select
                      id="asset-unit"
                      value={unitId}
                      onChange={(e) => setUnitId(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {db.units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="asset-cond" className="block text-xs font-medium text-slate-700 mb-1">
                    Kondisi Fisik
                  </label>
                  <select
                    id="asset-cond"
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as ItemCondition)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="baik">Baik</option>
                    <option value="rusak_ringan">Rusak Ringan</option>
                    <option value="rusak_berat">Rusak Berat</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="asset-acq-val" className="block text-xs font-medium text-slate-700 mb-1">
                    Harga Perolehan / Unit (Rp) *
                  </label>
                  <input
                    id="asset-acq-val"
                    type="number"
                    min={0}
                    value={acquisitionValue}
                    onChange={(e) => setAcquisitionValue(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label htmlFor="asset-salvage" className="block text-xs font-medium text-slate-700 mb-1">
                    Nilai Residu / Unit (Rp)
                  </label>
                  <input
                    id="asset-salvage"
                    type="number"
                    min={0}
                    value={salvageValue}
                    onChange={(e) => setSalvageValue(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label htmlFor="asset-date" className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Perolehan
                  </label>
                  <input
                    id="asset-date"
                    type="date"
                    value={acquisitionDate}
                    onChange={(e) => setAcquisitionDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="asset-life" className="block text-xs font-medium text-slate-700 mb-1">
                      Umur (Thn)
                    </label>
                    <input
                      id="asset-life"
                      type="number"
                      min={1}
                      value={usefulLifeYears}
                      onChange={(e) => setUsefulLifeYears(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="asset-method" className="block text-xs font-medium text-slate-700 mb-1">
                      Penyusutan
                    </label>
                    <select
                      id="asset-method"
                      value={depreciationMethod}
                      onChange={(e) => setDepreciationMethod(e.target.value as DepreciationMethod)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="garis_lurus">Garis Lurus</option>
                      <option value="saldo_menurun">Saldo Menurun</option>
                    </select>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="asset-funding" className="block text-xs font-medium text-slate-700 mb-1">
                    Sumber Dana
                  </label>
                  <input
                    id="asset-funding"
                    type="text"
                    value={fundingSource}
                    onChange={(e) => setFundingSource(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="asset-notes" className="block text-xs font-medium text-slate-700 mb-1">
                    Catatan
                  </label>
                  <textarea
                    id="asset-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#1e3a5f] rounded-lg hover:bg-[#162d4b] cursor-pointer"
                >
                  {editingItem ? 'Simpan Perubahan' : 'Simpan Aset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Slide-over Drawer */}
      {detailItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex justify-end">
          <div className="bg-white w-full max-w-md h-full border-l border-slate-200 p-6 overflow-y-auto flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <p className="font-mono text-xs text-[#1e3a5f] font-semibold">{detailItem.code}</p>
                  <h3 className="text-lg font-semibold text-slate-900 mt-1">{detailItem.name}</h3>
                </div>
                <button
                  type="button"
                  aria-label="Tutup detail aset"
                  onClick={() => setDetailItem(null)}
                  className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <dl className="mt-5 divide-y divide-slate-100 text-sm">
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Kategori</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {db.categories.find((c) => c.id === detailItem.categoryId)?.name ?? '-'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Ruangan</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {db.locations.find((l) => l.id === detailItem.locationId)?.name ?? '-'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Merek / No. Seri</dt>
                  <dd className="font-mono text-xs text-slate-900 text-right">
                    {detailItem.brand} / {detailItem.serialNumber}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Tersedia / Total</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900">
                    {detailItem.availableQty} / {detailItem.quantity}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Tanggal Perolehan</dt>
                  <dd className="font-mono text-xs text-slate-900">{formatDateID(detailItem.acquisitionDate)}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Nilai Perolehan Total</dt>
                  <dd className="font-mono tabular-nums text-slate-900">
                    {formatRupiah(detailItem.acquisitionValue * detailItem.quantity)}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Akumulasi Penyusutan</dt>
                  <dd className="font-mono tabular-nums text-slate-900">
                    {formatRupiah(detailItem.accumulatedDepreciation)}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Nilai Buku Saat Ini</dt>
                  <dd className="font-mono tabular-nums font-semibold text-[#1e3a5f]">
                    {formatRupiah(detailItem.bookValue)}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Sumber Dana</dt>
                  <dd className="text-slate-900 text-right">{detailItem.fundingSource}</dd>
                </div>
              </dl>

              {detailItem.notes && (
                <div className="mt-4 pt-4 border-t border-slate-200">
                  <p className="text-xs font-medium text-slate-500">Catatan Aset</p>
                  <p className="mt-1 text-sm text-slate-700 leading-relaxed">{detailItem.notes}</p>
                </div>
              )}
            </div>

            <div className="pt-5 border-t border-slate-200 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const id = detailItem.id;
                  setDetailItem(null);
                  onOpenQrForItem(id);
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                Cetak Label QR
              </button>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
