import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, Search } from 'lucide-react';
import type { AppDatabase } from '../types/inventory';
import { formatRupiah } from '../utils/inventoryEngine';

interface QrCodeViewProps {
  db: AppDatabase;
  initialItemId?: string | null;
}

export const QrCodeView: React.FC<QrCodeViewProps> = ({ db, initialItemId }) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    initialItemId ? [initialItemId] : db.items.slice(0, 6).map((i) => i.id)
  );
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [lookupCode, setLookupCode] = useState('');

  useEffect(() => {
    if (initialItemId) {
      setSelectedIds((prev) => (prev.includes(initialItemId) ? prev : [initialItemId, ...prev]));
    }
  }, [initialItemId]);

  useEffect(() => {
    let active = true;
    const generateAll = async () => {
      const next: Record<string, string> = {};
      for (const item of db.items) {
        if (!selectedIds.includes(item.id)) continue;
        const loc = db.locations.find((l) => l.id === item.locationId)?.name ?? '-';
        const payload = `SIS-INV|${item.code}|${item.name}|${loc}`;
        try {
          next[item.id] = await QRCode.toDataURL(payload, {
            width: 180,
            margin: 1,
            color: { dark: '#0f172a', light: '#ffffff' },
          });
        } catch {
          // ignore
        }
      }
      if (active) setQrMap(next);
    };
    void generateAll();
    return () => {
      active = false;
    };
  }, [db.items, db.locations, selectedIds]);

  const toggleSelection = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectAll = () => setSelectedIds(db.items.map((i) => i.id));
  const clearAll = () => setSelectedIds([]);

  const lookupResult = lookupCode.trim()
    ? db.items.find(
        (i) =>
          i.code.toLowerCase() === lookupCode.trim().toLowerCase() ||
          i.code.toLowerCase().includes(lookupCode.trim().toLowerCase()) ||
          i.serialNumber.toLowerCase().includes(lookupCode.trim().toLowerCase())
      )
    : null;

  const selectedItems = db.items.filter((i) => selectedIds.includes(i.id));

  return (
    <div className="space-y-6">
      {/* Offline QR Lookup Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 no-print">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex-1 max-w-xl">
            <label htmlFor="qr-lookup" className="block text-sm font-semibold text-slate-900">
              Pemindai &amp; Pencarian QR Code (Offline &amp; Online)
            </label>
            <p className="text-xs text-slate-500 mt-0.5">
              Arahkan scanner barcode/QR USB ke kolom ini atau ketik kode aset seperti{' '}
              <span className="font-mono text-slate-700">INV-2026-0001</span> untuk cek aset langsung dari IndexedDB.
            </p>
            <div className="mt-3 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="qr-lookup"
                type="text"
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder="Scan atau ketik kode INV-2026-0001..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            disabled={selectedItems.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            Cetak {selectedItems.length} Stiker QR (A4)
          </button>
        </div>

        {lookupCode.trim() && (
          <div className="mt-4 pt-4 border-t border-slate-200">
            {lookupResult ? (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Kode Inventaris</p>
                  <p className="font-mono font-semibold text-[#1e3a5f]">{lookupResult.code}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Nama Aset</p>
                  <p className="font-medium text-slate-900">{lookupResult.name}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Lokasi Terdaftar</p>
                  <p className="text-slate-800">
                    {db.locations.find((l) => l.id === lookupResult.locationId)?.name ?? '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Stok &amp; Nilai Buku</p>
                  <p className="font-mono tabular-nums text-slate-900">
                    {lookupResult.availableQty}/{lookupResult.quantity} · {formatRupiah(lookupResult.bookValue)}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-red-700 font-medium">
                Kode &ldquo;{lookupCode}&rdquo; tidak ditemukan pada database inventaris lokal.
              </p>
            )}
          </div>
        )}
      </section>

      {/* Asset selector + Printable Sticker Sheet */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 no-print">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">Pilih Aset untuk Label</h2>
            <div className="flex items-center gap-2 text-xs">
              <button type="button" onClick={selectAll} className="text-[#1e3a5f] hover:underline cursor-pointer">
                Semua
              </button>
              <span className="text-slate-300">/</span>
              <button type="button" onClick={clearAll} className="text-slate-500 hover:underline cursor-pointer">
                Kosongkan
              </button>
            </div>
          </div>

          <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
            {db.items.map((item) => {
              const checked = selectedIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                    checked ? 'border-[#1e3a5f] bg-slate-50' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSelection(item.id)}
                    className="mt-0.5 rounded border-slate-300 text-[#1e3a5f]"
                  />
                  <div className="min-w-0">
                    <p className="font-mono font-semibold text-slate-900">{item.code}</p>
                    <p className="text-slate-600 truncate">{item.name}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </aside>

        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-4 pb-3 border-b border-slate-200 flex items-center justify-between no-print">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Pratinjau Lembar Stiker QR Inventaris</h2>
              <p className="text-xs text-slate-500">
                QR dibuat 100% secara lokal tanpa koneksi internet
              </p>
            </div>
            <span className="font-mono text-xs text-slate-600">{selectedItems.length} label terpilih</span>
          </div>

          {selectedItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Pilih minimal satu aset di panel sebelah kiri untuk menghasilkan stiker QR.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {selectedItems.map((item) => {
                const loc = db.locations.find((l) => l.id === item.locationId);
                return (
                  <div
                    key={item.id}
                    className="border border-slate-300 rounded-lg p-3.5 flex items-center gap-3.5 bg-white break-inside-avoid"
                  >
                    <div className="w-24 h-24 shrink-0 border border-slate-200 rounded flex items-center justify-center bg-white">
                      {qrMap[item.id] ? (
                        <img
                          src={qrMap[item.id]}
                          alt={`QR Code ${item.code}`}
                          className="w-22 h-22 object-contain"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="text-[10px] text-slate-400 font-mono">Membuat QR...</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-semibold tracking-wide text-slate-500">
                        {db.schoolProfile.name}
                      </p>
                      <p className="font-mono text-sm font-bold text-[#1e3a5f] mt-0.5">{item.code}</p>
                      <p className="text-xs font-medium text-slate-900 line-clamp-2 mt-0.5">{item.name}</p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {loc?.code ?? '-'} · {loc?.name ?? '-'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
