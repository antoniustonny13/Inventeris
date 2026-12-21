import React, { useEffect, useState } from 'react';
import { Building2, Calendar, Landmark, Save, Printer } from 'lucide-react';
import type { SchoolProfile } from '../types/inventory';
import { formatDateID } from '../utils/inventoryEngine';

interface SettingsViewProps {
  schoolProfile: SchoolProfile;
  canEdit: boolean;
  onSaveProfile: (profile: SchoolProfile) => void;
  onOpenReports: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  schoolProfile,
  canEdit,
  onSaveProfile,
  onOpenReports,
}) => {
  const [form, setForm] = useState<SchoolProfile>(schoolProfile);
  const [savedNotice, setSavedNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

  useEffect(() => {
    setForm(schoolProfile);
  }, [schoolProfile]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setErrorNotice('Nama sekolah wajib diisi.');
      setSavedNotice('');
      return;
    }
    if (!form.departmentName.trim()) {
      setErrorNotice('Nama instansi (nama dinas) wajib diisi.');
      setSavedNotice('');
      return;
    }
    onSaveProfile({
      ...form,
      name: form.name.trim(),
      npsn: form.npsn.trim(),
      address: form.address.trim(),
      city: form.regencyName.trim() || form.reportPrintPlace.trim() || form.city.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      principalName: form.principalName.trim(),
      principalNip: form.principalNip.trim(),
      sarprasHeadName: form.sarprasHeadName.trim(),
      sarprasHeadNip: form.sarprasHeadNip.trim(),
      provinceName: form.provinceName.trim(),
      regencyName: form.regencyName.trim(),
      districtName: form.districtName.trim(),
      departmentName: form.departmentName.trim(),
      reportPrintPlace: form.reportPrintPlace.trim(),
      reportPrintDate: form.reportPrintDate || new Date().toISOString().slice(0, 10),
    });
    setErrorNotice('');
    setSavedNotice('Pengaturan sekolah, instansi pemerintah, dan cetak laporan berhasil disimpan.');
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const rawGov = [form.regencyName, form.provinceName]
    .map((v) => v.trim())
    .filter(Boolean)
    .join(' · ')
    .toUpperCase();
  const govTopLine = rawGov
    ? rawGov.startsWith('PEMERINTAH ')
      ? rawGov
      : `PEMERINTAH ${rawGov}`
    : '';

  const addressParts = [form.address, form.districtName, form.regencyName || form.city, form.provinceName]
    .map((v) => v.trim())
    .filter(Boolean)
    .join(', ');

  const displayPlace = form.reportPrintPlace.trim() || form.regencyName.trim() || form.city.trim() || '-';
  const displayDate = formatDateID(form.reportPrintDate || todayIso);

  return (
    <div className="space-y-6">
      {savedNotice && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex flex-wrap items-center justify-between gap-3">
          <span>{savedNotice}</span>
          <button
            type="button"
            onClick={onOpenReports}
            className="inline-flex items-center gap-1.5 font-semibold text-emerald-900 underline hover:text-emerald-950 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Lihat di Laporan A4
          </button>
        </div>
      )}

      {errorNotice && (
        <div role="alert" className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
          {errorNotice}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="xl:col-span-7 space-y-6">
          {/* 1. Instansi Pemerintah & Nama Dinas */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <Landmark className="w-4 h-4 text-[#1e3a5f]" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Instansi Pemerintah &amp; Nama Dinas</h2>
                <p className="text-xs text-slate-500">Digunakan sebagai baris atas kop surat resmi pada seluruh laporan A4</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="set-province" className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Provinsi
                </label>
                <input
                  id="set-province"
                  type="text"
                  disabled={!canEdit}
                  value={form.provinceName}
                  onChange={(e) => setForm({ ...form, provinceName: e.target.value })}
                  placeholder="Contoh: Provinsi Jawa Tengah"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>

              <div>
                <label htmlFor="set-regency" className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Kabupaten / Kota
                </label>
                <input
                  id="set-regency"
                  type="text"
                  disabled={!canEdit}
                  value={form.regencyName}
                  onChange={(e) => setForm({ ...form, regencyName: e.target.value })}
                  placeholder="Contoh: Pemerintah Kabupaten Sleman"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>

              <div>
                <label htmlFor="set-district" className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Kecamatan
                </label>
                <input
                  id="set-district"
                  type="text"
                  disabled={!canEdit}
                  value={form.districtName}
                  onChange={(e) => setForm({ ...form, districtName: e.target.value })}
                  placeholder="Contoh: Kecamatan Menteng"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>

              <div>
                <label htmlFor="set-department" className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Instansi (Nama Dinas)
                </label>
                <input
                  id="set-department"
                  type="text"
                  required
                  disabled={!canEdit}
                  value={form.departmentName}
                  onChange={(e) => setForm({ ...form, departmentName: e.target.value })}
                  placeholder="Contoh: Dinas Pendidikan dan Kebudayaan"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>
            </div>
          </section>

          {/* 2. Profil Sekolah & Pejabat Penandatangan */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <Building2 className="w-4 h-4 text-[#1e3a5f]" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Profil Sekolah &amp; Penandatangan</h2>
                <p className="text-xs text-slate-500">Identitas satuan pendidikan, alamat kontak, dan pejabat penandatangan laporan</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="set-school-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Sekolah
                </label>
                <input
                  id="set-school-name"
                  type="text"
                  required
                  disabled={!canEdit}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: SMA Negeri 1 Nusantara"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>

              <div>
                <label htmlFor="set-npsn" className="block text-xs font-medium text-slate-700 mb-1">
                  NPSN
                </label>
                <input
                  id="set-npsn"
                  type="text"
                  disabled={!canEdit}
                  value={form.npsn}
                  onChange={(e) => setForm({ ...form, npsn: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono disabled:bg-slate-50"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="set-address" className="block text-xs font-medium text-slate-700 mb-1">
                  Alamat Jalan / Lengkap
                </label>
                <input
                  id="set-address"
                  type="text"
                  disabled={!canEdit}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>

              <div>
                <label htmlFor="set-phone" className="block text-xs font-medium text-slate-700 mb-1">
                  Nomor Telepon
                </label>
                <input
                  id="set-phone"
                  type="text"
                  disabled={!canEdit}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono disabled:bg-slate-50"
                />
              </div>

              <div>
                <label htmlFor="set-email" className="block text-xs font-medium text-slate-700 mb-1">
                  Email Sekolah
                </label>
                <input
                  id="set-email"
                  type="email"
                  disabled={!canEdit}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>

              <div>
                <label htmlFor="set-principal-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Kepala Sekolah
                </label>
                <input
                  id="set-principal-name"
                  type="text"
                  disabled={!canEdit}
                  value={form.principalName}
                  onChange={(e) => setForm({ ...form, principalName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>

              <div>
                <label htmlFor="set-principal-nip" className="block text-xs font-medium text-slate-700 mb-1">
                  NIP Kepala Sekolah
                </label>
                <input
                  id="set-principal-nip"
                  type="text"
                  disabled={!canEdit}
                  value={form.principalNip}
                  onChange={(e) => setForm({ ...form, principalNip: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono disabled:bg-slate-50"
                />
              </div>

              <div>
                <label htmlFor="set-sarpras-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Wakasek / Pengurus Sarpras
                </label>
                <input
                  id="set-sarpras-name"
                  type="text"
                  disabled={!canEdit}
                  value={form.sarprasHeadName}
                  onChange={(e) => setForm({ ...form, sarprasHeadName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>

              <div>
                <label htmlFor="set-sarpras-nip" className="block text-xs font-medium text-slate-700 mb-1">
                  NIP Wakasek / Pengurus Sarpras
                </label>
                <input
                  id="set-sarpras-nip"
                  type="text"
                  disabled={!canEdit}
                  value={form.sarprasHeadNip}
                  onChange={(e) => setForm({ ...form, sarprasHeadNip: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono disabled:bg-slate-50"
                />
              </div>
            </div>
          </section>

          {/* 3. Tempat & Tanggal Cetak Laporan */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <Calendar className="w-4 h-4 text-[#1e3a5f]" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Tempat &amp; Tanggal Cetak Laporan</h2>
                <p className="text-xs text-slate-500">Tampil otomatis pada header tanggal cetak dan baris pengesahan laporan</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="set-print-place" className="block text-xs font-medium text-slate-700 mb-1">
                  Tempat Cetak Laporan
                </label>
                <input
                  id="set-print-place"
                  type="text"
                  disabled={!canEdit}
                  value={form.reportPrintPlace}
                  onChange={(e) => setForm({ ...form, reportPrintPlace: e.target.value })}
                  placeholder="Contoh: Jakarta Pusat"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>

              <div>
                <label htmlFor="set-print-date" className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Cetak Laporan
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="set-print-date"
                    type="date"
                    disabled={!canEdit}
                    value={form.reportPrintDate}
                    onChange={(e) => setForm({ ...form, reportPrintDate: e.target.value })}
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono disabled:bg-slate-50"
                  />
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, reportPrintDate: todayIso })}
                      className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                    >
                      Hari Ini
                    </button>
                  )}
                </div>
              </div>
            </div>

            {canEdit && (
              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1e3a5f] text-white text-sm font-semibold hover:bg-[#162d4b] transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  Simpan Pengaturan
                </button>
              </div>
            )}
          </section>
        </form>

        {/* Live Letterhead & Report Signature Preview */}
        <aside className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5 xl:sticky xl:top-20">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Pratinjau Kop Surat &amp; Cetak Laporan</h2>
              <p className="text-xs text-slate-500">Tampilan langsung yang digunakan saat mencetak PDF / A4</p>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg p-5 bg-slate-50/40">
            <header className="text-center pb-4 border-b-2 border-slate-900 space-y-0.5">
              {govTopLine && (
                <p className="text-[11px] font-semibold tracking-wide text-slate-700">
                  {govTopLine}
                </p>
              )}
              <p className="text-xs font-bold tracking-wider text-slate-900 uppercase">
                {form.departmentName || 'DINAS PENDIDIKAN'}
              </p>
              <h3 className="text-base font-bold text-slate-900 pt-0.5">
                {form.name || 'Nama Sekolah'}
              </h3>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {addressParts || 'Alamat sekolah'}
              </p>
              <p className="text-[11px] text-slate-500">
                Telp. {form.phone || '-'} · Email: {form.email || '-'} · NPSN {form.npsn || '-'}
              </p>
            </header>

            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 text-[11px]">
              <span className="font-semibold text-slate-800">Laporan Master Inventaris Sekolah</span>
              <span className="font-mono text-slate-500 whitespace-nowrap">Tanggal Cetak: {displayDate}</span>
            </div>

            <div className="mt-4 h-12 border border-dashed border-slate-300 rounded flex items-center justify-center text-[11px] text-slate-400">
              Tabel data inventaris / transaksi laporan A4
            </div>

            <footer className="mt-6 grid grid-cols-2 gap-4 text-[11px] text-slate-700">
              <div className="text-center">
                <p>Mengetahui,</p>
                <p>Kepala Sekolah</p>
                <p className="mt-10 font-semibold underline">{form.principalName || '-'}</p>
                <p className="font-mono text-[10px] text-slate-500">NIP. {form.principalNip || '-'}</p>
              </div>
              <div className="text-center">
                <p>
                  {displayPlace}, {displayDate}
                </p>
                <p>Wakasek Sarana Prasarana</p>
                <p className="mt-10 font-semibold underline">{form.sarprasHeadName || '-'}</p>
                <p className="font-mono text-[10px] text-slate-500">NIP. {form.sarprasHeadNip || '-'}</p>
              </div>
            </footer>
          </div>
        </aside>
      </div>
    </div>
  );
};
