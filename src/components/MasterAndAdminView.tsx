import React, { useEffect, useState } from 'react';
import { Download, Printer, RotateCcw, Upload, Plus } from 'lucide-react';
import type {
  AppDatabase,
  Category,
  DepreciationMethod,
  Employee,
  LocationRoom,
  ModuleKey,
  RoleId,
  SchoolProfile,
  UnitItem,
  UserAccount,
} from '../types/inventory';
import {
  formatDateID,
  formatRupiah,
  generateCsvContent,
  generateSqlDump,
} from '../utils/inventoryEngine';
import { triggerFileDownload } from '../utils/installerKitBuilder';

interface MasterAndAdminViewProps {
  activeModule: ModuleKey;
  db: AppDatabase;
  canEdit: boolean;
  onAddCategory: (cat: Category) => void;
  onAddUnit: (unit: UnitItem) => void;
  onAddLocation: (loc: LocationRoom) => void;
  onAddEmployee: (emp: Employee) => void;
  onAddUser: (user: UserAccount) => void;
  onToggleUserActive: (userId: string) => void;
  onToggleRbacPermission: (role: RoleId, mod: ModuleKey, perm: 'view' | 'create' | 'edit' | 'delete' | 'approve') => void;
  onUpdateSchoolProfile: (profile: SchoolProfile) => void;
  onRestoreDatabase: (newDb: AppDatabase) => void;
  onResetSeedDatabase: () => void;
}

const REPORT_TYPES = [
  { id: 'items', label: '1. Daftar Master Inventaris' },
  { id: 'procurements', label: '2. Laporan Pengadaan Barang' },
  { id: 'loans', label: '3. Laporan Peminjaman & Pengembalian' },
  { id: 'mutations', label: '4. Laporan Mutasi Ruangan' },
  { id: 'maintenances', label: '5. Laporan Pemeliharaan Aset' },
  { id: 'depreciations', label: '6. Laporan Penyusutan Aset' },
  { id: 'stock_opnames', label: '7. Laporan Stock Opname' },
  { id: 'disposals', label: '8. Laporan Penghapusan Aset' },
] as const;

const RBAC_MODULE_LABELS: Array<{ key: ModuleKey; label: string }> = [
  { key: 'items', label: 'Master Inventaris' },
  { key: 'qrcode', label: 'QR Code' },
  { key: 'procurements', label: 'Pengadaan' },
  { key: 'loans', label: 'Peminjaman' },
  { key: 'mutations', label: 'Mutasi' },
  { key: 'maintenances', label: 'Pemeliharaan' },
  { key: 'depreciations', label: 'Penyusutan' },
  { key: 'stock_opnames', label: 'Stock Opname' },
  { key: 'disposals', label: 'Penghapusan' },
  { key: 'reports', label: 'Laporan' },
  { key: 'backup', label: 'Backup & Restore' },
  { key: 'users_rbac', label: 'Pengguna & RBAC' },
];

export const MasterAndAdminView: React.FC<MasterAndAdminViewProps> = ({
  activeModule,
  db,
  canEdit,
  onAddCategory,
  onAddUnit,
  onAddLocation,
  onAddEmployee,
  onAddUser,
  onToggleUserActive,
  onToggleRbacPermission,
  onUpdateSchoolProfile,
  onRestoreDatabase,
  onResetSeedDatabase,
}) => {
  const [masterTab, setMasterTab] = useState<'categories' | 'units' | 'locations' | 'employees'>('categories');
  const [adminTab, setAdminTab] = useState<'users' | 'rbac' | 'school'>('users');
  const [selectedReport, setSelectedReport] = useState<(typeof REPORT_TYPES)[number]['id']>('items');
  const [auditFilter, setAuditFilter] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setStatusMsg('');
    setErrorMsg('');
  }, [activeModule]);

  // Master Data Quick Add states
  const [catCode, setCatCode] = useState('');
  const [catName, setCatName] = useState('');
  const [catLife, setCatLife] = useState('5');
  const [catMethod, setCatMethod] = useState<DepreciationMethod>('garis_lurus');

  const [unitCode, setUnitCode] = useState('');
  const [unitName, setUnitName] = useState('');

  const [locCode, setLocCode] = useState('');
  const [locName, setLocName] = useState('');
  const [locBldg, setLocBldg] = useState('Gedung A');
  const [locFloor, setLocFloor] = useState('Lantai 1');

  const [empNip, setEmpNip] = useState('');
  const [empName, setEmpName] = useState('');
  const [empPos, setEmpPos] = useState('');
  const [empDept, setEmpDept] = useState('');

  // User Add state
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newPassword, setNewPassword] = useState('password');
  const [newRole, setNewRole] = useState<RoleId>('guru');

  // School Profile state
  const [schoolForm, setSchoolForm] = useState<SchoolProfile>(db.schoolProfile);

  // Selected RBAC role
  const [rbacRole, setRbacRole] = useState<RoleId>('sarpras');

  if (activeModule === 'master_data') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
          {(
            [
              ['categories', `Kategori (${db.categories.length})`],
              ['units', `Satuan (${db.units.length})`],
              ['locations', `Lokasi & Ruangan (${db.locations.length})`],
              ['employees', `Guru & Pegawai (${db.employees.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMasterTab(id);
                setErrorMsg('');
                setStatusMsg('');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                masterTab === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {statusMsg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{statusMsg}</div>}
        {errorMsg && <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{errorMsg}</div>}

        {masterTab === 'categories' && (
          <div className="space-y-4">
            {canEdit && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!catCode.trim() || !catName.trim()) {
                    setErrorMsg('Kode dan nama kategori wajib diisi.');
                    return;
                  }
                  onAddCategory({
                    id: `cat-${Date.now()}`,
                    code: catCode.trim().toUpperCase(),
                    name: catName.trim(),
                    usefulLifeYears: Number.parseInt(catLife, 10) || 5,
                    depreciationMethod: catMethod,
                  });
                  setCatCode('');
                  setCatName('');
                  setErrorMsg('');
                  setStatusMsg('Kategori baru berhasil ditambahkan.');
                }}
                className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <div>
                  <label htmlFor="m-cat-code" className="block text-xs font-medium text-slate-700 mb-1">Kode *</label>
                  <input id="m-cat-code" value={catCode} onChange={(e) => setCatCode(e.target.value)} placeholder="OLR" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="m-cat-name" className="block text-xs font-medium text-slate-700 mb-1">Nama Kategori *</label>
                  <input id="m-cat-name" value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Peralatan Olahraga" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="m-cat-life" className="block text-xs font-medium text-slate-700 mb-1">Umur (Thn)</label>
                    <input id="m-cat-life" type="number" min={1} value={catLife} onChange={(e) => setCatLife(e.target.value)} className="w-full px-2 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
                  </div>
                  <div>
                    <label htmlFor="m-cat-meth" className="block text-xs font-medium text-slate-700 mb-1">Metode</label>
                    <select id="m-cat-meth" value={catMethod} onChange={(e) => setCatMethod(e.target.value as DepreciationMethod)} className="w-full px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                      <option value="garis_lurus">Garis Lurus</option>
                      <option value="saldo_menurun">Saldo Menurun</option>
                    </select>
                  </div>
                </div>
                <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] cursor-pointer">
                  <Plus className="w-4 h-4" /> Tambah
                </button>
              </form>
            )}

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Kode</th>
                    <th className="py-3 px-4">Nama Kategori</th>
                    <th className="py-3 px-4 text-right">Umur Ekonomis</th>
                    <th className="py-3 px-4">Metode Default</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.categories.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 px-4 font-mono text-xs text-[#1e3a5f] font-semibold">{c.code}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{c.name}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs">{c.usefulLifeYears} tahun</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{c.depreciationMethod === 'garis_lurus' ? 'Garis Lurus' : 'Saldo Menurun'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {masterTab === 'units' && (
          <div className="space-y-4">
            {canEdit && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!unitCode.trim() || !unitName.trim()) {
                    setErrorMsg('Kode dan nama satuan wajib diisi.');
                    return;
                  }
                  onAddUnit({ id: `unit-${Date.now()}`, code: unitCode.trim().toUpperCase(), name: unitName.trim() });
                  setUnitCode('');
                  setUnitName('');
                  setErrorMsg('');
                  setStatusMsg('Satuan baru ditambahkan.');
                }}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap gap-3 items-end"
              >
                <div>
                  <label htmlFor="m-unit-code" className="block text-xs font-medium text-slate-700 mb-1">Kode *</label>
                  <input id="m-unit-code" value={unitCode} onChange={(e) => setUnitCode(e.target.value)} placeholder="BOX" className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
                </div>
                <div className="flex-1 min-w-[200px]">
                  <label htmlFor="m-unit-name" className="block text-xs font-medium text-slate-700 mb-1">Nama Satuan *</label>
                  <input id="m-unit-name" value={unitName} onChange={(e) => setUnitName(e.target.value)} placeholder="Kotak / Box" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] cursor-pointer">
                  Tambah Satuan
                </button>
              </form>
            )}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Kode</th>
                    <th className="py-3 px-4">Nama Satuan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.units.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4 font-mono text-xs text-[#1e3a5f] font-semibold">{u.code}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{u.name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {masterTab === 'locations' && (
          <div className="space-y-4">
            {canEdit && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!locCode.trim() || !locName.trim()) {
                    setErrorMsg('Kode dan nama ruangan wajib diisi.');
                    return;
                  }
                  onAddLocation({
                    id: `loc-${Date.now()}`,
                    code: locCode.trim().toUpperCase(),
                    name: locName.trim(),
                    building: locBldg.trim() || 'Gedung A',
                    floor: locFloor.trim() || 'Lantai 1',
                    capacity: 36,
                    picEmployeeId: db.employees[0]?.id ?? '',
                  });
                  setLocCode('');
                  setLocName('');
                  setErrorMsg('');
                  setStatusMsg('Lokasi ruangan berhasil ditambahkan.');
                }}
                className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <div>
                  <label htmlFor="m-loc-code" className="block text-xs font-medium text-slate-700 mb-1">Kode *</label>
                  <input id="m-loc-code" value={locCode} onChange={(e) => setLocCode(e.target.value)} placeholder="R-KLS-11B" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="m-loc-name" className="block text-xs font-medium text-slate-700 mb-1">Nama Ruangan *</label>
                  <input id="m-loc-name" value={locName} onChange={(e) => setLocName(e.target.value)} placeholder="Ruang Kelas XI-IPS 2" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input value={locBldg} onChange={(e) => setLocBldg(e.target.value)} aria-label="Gedung" className="w-full px-2 py-2 text-sm border border-slate-300 rounded-lg" />
                  <input value={locFloor} onChange={(e) => setLocFloor(e.target.value)} aria-label="Lantai" className="w-full px-2 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] cursor-pointer">
                  Tambah Ruangan
                </button>
              </form>
            )}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Kode</th>
                    <th className="py-3 px-4">Nama Ruangan</th>
                    <th className="py-3 px-4">Gedung / Lantai</th>
                    <th className="py-3 px-4">Penanggung Jawab (PIC)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.locations.map((l) => (
                    <tr key={l.id}>
                      <td className="py-3 px-4 font-mono text-xs text-[#1e3a5f] font-semibold">{l.code}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{l.name}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{l.building} · {l.floor}</td>
                      <td className="py-3 px-4 text-xs text-slate-700">{db.employees.find((e) => e.id === l.picEmployeeId)?.name ?? '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {masterTab === 'employees' && (
          <div className="space-y-4">
            {canEdit && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!empNip.trim() || !empName.trim()) {
                    setErrorMsg('NIP/NIK dan nama lengkap wajib diisi.');
                    return;
                  }
                  onAddEmployee({
                    id: `emp-${Date.now()}`,
                    nip: empNip.trim(),
                    name: empName.trim(),
                    position: empPos.trim() || 'Guru',
                    department: empDept.trim() || 'Kurikulum',
                    status: 'PNS',
                    phone: '-',
                  });
                  setEmpNip('');
                  setEmpName('');
                  setEmpPos('');
                  setEmpDept('');
                  setErrorMsg('');
                  setStatusMsg('Data Guru/Pegawai ditambahkan.');
                }}
                className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <div>
                  <label htmlFor="m-emp-nip" className="block text-xs font-medium text-slate-700 mb-1">NIP / NIK *</label>
                  <input id="m-emp-nip" value={empNip} onChange={(e) => setEmpNip(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label htmlFor="m-emp-name" className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap *</label>
                  <input id="m-emp-name" value={empName} onChange={(e) => setEmpName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label htmlFor="m-emp-pos" className="block text-xs font-medium text-slate-700 mb-1">Jabatan</label>
                  <input id="m-emp-pos" value={empPos} onChange={(e) => setEmpPos(e.target.value)} placeholder="Guru Matematika" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label htmlFor="m-emp-dept" className="block text-xs font-medium text-slate-700 mb-1">Unit Kerja</label>
                  <input id="m-emp-dept" value={empDept} onChange={(e) => setEmpDept(e.target.value)} placeholder="Kurikulum" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] cursor-pointer">
                  Tambah Pegawai
                </button>
              </form>
            )}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">NIP / NIK</th>
                    <th className="py-3 px-4">Nama Lengkap</th>
                    <th className="py-3 px-4">Jabatan &amp; Unit</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.employees.map((e) => (
                    <tr key={e.id}>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700">{e.nip}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{e.name}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{e.position} · {e.department}</td>
                      <td className="py-3 px-4 text-xs text-slate-700">{e.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeModule === 'users_rbac') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
          {(
            [
              ['users', 'Manajemen Pengguna'],
              ['rbac', 'Matriks Hak Akses (RBAC)'],
              ['school', 'Profil Sekolah & Kop Surat'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setAdminTab(id);
                setStatusMsg('');
                setErrorMsg('');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                adminTab === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {statusMsg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{statusMsg}</div>}
        {errorMsg && <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{errorMsg}</div>}

        {adminTab === 'users' && (
          <div className="space-y-4">
            {canEdit && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newUsername.trim() || !newFullName.trim()) {
                    setErrorMsg('Username dan nama lengkap wajib diisi.');
                    return;
                  }
                  if (db.users.some((u) => u.username.toLowerCase() === newUsername.trim().toLowerCase())) {
                    setErrorMsg('Username sudah terdaftar.');
                    return;
                  }
                  onAddUser({
                    id: `usr-${Date.now()}`,
                    username: newUsername.trim().toLowerCase(),
                    password: newPassword || 'password',
                    fullName: newFullName.trim(),
                    role: newRole,
                    active: true,
                  });
                  setNewUsername('');
                  setNewFullName('');
                  setErrorMsg('');
                  setStatusMsg('Pengguna baru berhasil ditambahkan.');
                }}
                className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <div>
                  <label htmlFor="u-name" className="block text-xs font-medium text-slate-700 mb-1">Username *</label>
                  <input id="u-name" value={newUsername} onChange={(e) => setNewUsername(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label htmlFor="u-full" className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap *</label>
                  <input id="u-full" value={newFullName} onChange={(e) => setNewFullName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label htmlFor="u-pass" className="block text-xs font-medium text-slate-700 mb-1">Password Awal</label>
                  <input id="u-pass" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
                </div>
                <div>
                  <label htmlFor="u-role" className="block text-xs font-medium text-slate-700 mb-1">Peran</label>
                  <select id="u-role" value={newRole} onChange={(e) => setNewRole(e.target.value as RoleId)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                    <option value="admin">Administrator</option>
                    <option value="sarpras">Operator Sarpras</option>
                    <option value="kepsek">Kepala Sekolah</option>
                    <option value="guru">Guru / Pegawai</option>
                  </select>
                </div>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] cursor-pointer">
                  Tambah Akun
                </button>
              </form>
            )}

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Username</th>
                    <th className="py-3 px-4">Nama Lengkap</th>
                    <th className="py-3 px-4">Peran</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4 font-mono text-xs text-[#1e3a5f] font-semibold">{u.username}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{u.fullName}</td>
                      <td className="py-3 px-4 text-xs text-slate-600 capitalize">{u.role}</td>
                      <td className="py-3 px-4 text-xs font-medium">
                        <span className={u.active ? 'text-emerald-700' : 'text-red-700'}>
                          {u.active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canEdit && u.username !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => onToggleUserActive(u.id)}
                            className="text-xs text-[#1e3a5f] hover:underline cursor-pointer"
                          >
                            {u.active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {adminTab === 'rbac' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Matriks Hak Akses Dinamis (RBAC)</h2>
                <p className="text-xs text-slate-500">Perubahan langsung diterapkan ke navigasi dan otorisasi aksi.</p>
              </div>
              <select
                aria-label="Pilih peran RBAC"
                value={rbacRole}
                onChange={(e) => setRbacRole(e.target.value as RoleId)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="admin">Administrator</option>
                <option value="sarpras">Operator Sarpras</option>
                <option value="kepsek">Kepala Sekolah</option>
                <option value="guru">Guru / Pegawai</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Modul</th>
                    <th className="py-2.5 px-4 text-center">Lihat</th>
                    <th className="py-2.5 px-4 text-center">Tambah</th>
                    <th className="py-2.5 px-4 text-center">Edit</th>
                    <th className="py-2.5 px-4 text-center">Hapus</th>
                    <th className="py-2.5 px-4 text-center">Setujui</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {RBAC_MODULE_LABELS.map(({ key, label }) => {
                    const perm = db.rolePermissions[rbacRole][key];
                    return (
                      <tr key={key}>
                        <td className="py-2.5 px-4 font-medium text-slate-800 text-xs">{label}</td>
                        {(['view', 'create', 'edit', 'delete', 'approve'] as const).map((field) => (
                          <td key={field} className="py-2.5 px-4 text-center">
                            <input
                              type="checkbox"
                              aria-label={`${rbacRole} ${label} ${field}`}
                              checked={perm[field]}
                              disabled={!canEdit || rbacRole === 'admin'}
                              onChange={() => onToggleRbacPermission(rbacRole, key, field)}
                              className="rounded border-slate-300 text-[#1e3a5f]"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {adminTab === 'school' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateSchoolProfile(schoolForm);
              setStatusMsg('Profil sekolah berhasil disimpan untuk kop surat laporan A4.');
            }}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-3xl"
          >
            <h2 className="text-base font-semibold text-slate-900">Profil Sekolah &amp; Kop Surat</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="sp-name" className="block text-xs font-medium text-slate-700 mb-1">Nama Sekolah</label>
                <input id="sp-name" value={schoolForm.name} onChange={(e) => setSchoolForm({ ...schoolForm, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label htmlFor="sp-npsn" className="block text-xs font-medium text-slate-700 mb-1">NPSN</label>
                <input id="sp-npsn" value={schoolForm.npsn} onChange={(e) => setSchoolForm({ ...schoolForm, npsn: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono" />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="sp-addr" className="block text-xs font-medium text-slate-700 mb-1">Alamat Lengkap</label>
                <input id="sp-addr" value={schoolForm.address} onChange={(e) => setSchoolForm({ ...schoolForm, address: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label htmlFor="sp-kepsek" className="block text-xs font-medium text-slate-700 mb-1">Nama Kepala Sekolah</label>
                <input id="sp-kepsek" value={schoolForm.principalName} onChange={(e) => setSchoolForm({ ...schoolForm, principalName: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label htmlFor="sp-sarpras" className="block text-xs font-medium text-slate-700 mb-1">Wakasek Sarpras</label>
                <input id="sp-sarpras" value={schoolForm.sarprasHeadName} onChange={(e) => setSchoolForm({ ...schoolForm, sarprasHeadName: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
            </div>
            {canEdit && (
              <div className="flex justify-end">
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] cursor-pointer">
                  Simpan Profil Sekolah
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    );
  }

  if (activeModule === 'monitoring') {
    const criticalAssets = db.items.filter((i) => i.condition !== 'baik' && i.status !== 'dihapuskan');
    const filteredLogs = db.auditLogs.filter((l) => {
      const q = auditFilter.trim().toLowerCase();
      if (!q) return true;
      return (
        l.username.toLowerCase().includes(q) ||
        l.module.toLowerCase().includes(q) ||
        l.detail.toLowerCase().includes(q)
      );
    });

    return (
      <div className="space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Daftar Aset Kritis &amp; Perlu Penanganan</h2>
            <p className="text-xs text-slate-500 mt-0.5">Aset dengan kondisi rusak ringan atau rusak berat</p>
          </div>
          {criticalAssets.length === 0 ? (
            <p className="p-6 text-sm text-emerald-700">Seluruh aset aktif berada dalam kondisi baik.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Kode</th>
                    <th className="py-2.5 px-4">Nama Aset</th>
                    <th className="py-2.5 px-4">Ruangan</th>
                    <th className="py-2.5 px-4">Kondisi</th>
                    <th className="py-2.5 px-4">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {criticalAssets.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 px-4 font-mono text-xs text-[#1e3a5f]">{item.code}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{item.name}</td>
                      <td className="py-3 px-4 text-xs text-slate-700">{db.locations.find((l) => l.id === item.locationId)?.name ?? '-'}</td>
                      <td className={`py-3 px-4 text-xs font-medium ${item.condition === 'rusak_berat' ? 'text-red-700' : 'text-amber-700'}`}>
                        {item.condition === 'rusak_berat' ? 'Rusak Berat' : 'Rusak Ringan'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{item.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Audit Log Transaksi</h2>
              <p className="text-xs text-slate-500">Rekaman kronologis seluruh aktivitas online dan offline</p>
            </div>
            <input
              type="search"
              aria-label="Filter audit log"
              value={auditFilter}
              onChange={(e) => setAuditFilter(e.target.value)}
              placeholder="Cari user, modul, detail..."
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg max-w-xs w-full"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-500">
                  <th className="py-2.5 px-4">Waktu</th>
                  <th className="py-2.5 px-4">Pengguna</th>
                  <th className="py-2.5 px-4">Modul / Aksi</th>
                  <th className="py-2.5 px-4">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.slice(0, 40).map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">{formatDateID(log.timestamp)}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{log.username}</td>
                    <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                      {log.module} · <span className="font-mono">{log.action}</span>
                      {log.offlineCreated ? ' (Offline)' : ''}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{log.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  if (activeModule === 'reports') {
    const getReportData = (): { title: string; headers: string[]; rows: Array<Array<string | number>> } => {
      switch (selectedReport) {
        case 'procurements':
          return {
            title: 'Laporan Pengadaan Barang',
            headers: ['Kode', 'Tanggal', 'Pemasok', 'Sumber Dana', 'Status', 'Total Nilai (Rp)'],
            rows: db.procurements.map((p) => [p.code, p.date, p.supplier, p.fundingSource, p.status, p.totalAmount]),
          };
        case 'loans':
          return {
            title: 'Laporan Peminjaman & Pengembalian',
            headers: ['Kode', 'Aset', 'Peminjam', 'Tgl Pinjam', 'Jatuh Tempo', 'Qty Pinjam', 'Qty Kembali', 'Status'],
            rows: db.loans.map((l) => [
              l.code,
              db.items.find((i) => i.id === l.itemId)?.name ?? '-',
              db.employees.find((e) => e.id === l.borrowerEmployeeId)?.name ?? '-',
              l.borrowDate,
              l.dueDate,
              l.qtyBorrowed,
              l.qtyReturned,
              l.status,
            ]),
          };
        case 'mutations':
          return {
            title: 'Laporan Mutasi Barang',
            headers: ['Kode', 'Tanggal', 'Aset', 'Dari Ruangan', 'Ke Ruangan', 'Alasan'],
            rows: db.mutations.map((m) => [
              m.code,
              m.date,
              db.items.find((i) => i.id === m.itemId)?.name ?? '-',
              db.locations.find((l) => l.id === m.fromLocationId)?.name ?? '-',
              db.locations.find((l) => l.id === m.toLocationId)?.name ?? '-',
              m.reason,
            ]),
          };
        case 'maintenances':
          return {
            title: 'Laporan Pemeliharaan Barang',
            headers: ['Kode', 'Tanggal', 'Aset', 'Jenis', 'Vendor', 'Biaya (Rp)', 'Status'],
            rows: db.maintenances.map((m) => [
              m.code,
              m.date,
              db.items.find((i) => i.id === m.itemId)?.name ?? '-',
              m.type,
              m.vendor,
              m.cost,
              m.status,
            ]),
          };
        case 'depreciations':
          return {
            title: 'Laporan Penyusutan Aset',
            headers: ['Kode', 'Periode', 'Aset', 'Metode', 'Beban (Rp)', 'Akumulasi (Rp)', 'Nilai Buku (Rp)'],
            rows: db.depreciations.map((d) => [
              d.code,
              d.period,
              db.items.find((i) => i.id === d.itemId)?.name ?? '-',
              d.method,
              d.depreciationAmount,
              d.accumulatedAfter,
              d.bookValueAfter,
            ]),
          };
        case 'stock_opnames':
          return {
            title: 'Laporan Stock Opname',
            headers: ['Kode', 'Tanggal', 'Ruangan', 'Auditor', 'Jumlah Item', 'Status'],
            rows: db.stockOpnames.map((s) => [
              s.code,
              s.date,
              s.locationId === 'ALL' ? 'Seluruh Sekolah' : db.locations.find((l) => l.id === s.locationId)?.name ?? '-',
              s.auditorName,
              s.lines.length,
              s.status,
            ]),
          };
        case 'disposals':
          return {
            title: 'Laporan Penghapusan Aset',
            headers: ['Kode', 'Tanggal', 'Aset', 'Metode', 'Alasan', 'Status'],
            rows: db.disposals.map((d) => [
              d.code,
              d.date,
              db.items.find((i) => i.id === d.itemId)?.name ?? '-',
              d.method,
              d.reason,
              d.status,
            ]),
          };
        default:
          return {
            title: 'Laporan Master Inventaris Sekolah',
            headers: ['Kode', 'Nama Aset', 'Kategori', 'Lokasi', 'Qty', 'Kondisi', 'Nilai Buku (Rp)'],
            rows: db.items.map((i) => [
              i.code,
              i.name,
              db.categories.find((c) => c.id === i.categoryId)?.name ?? '-',
              db.locations.find((l) => l.id === i.locationId)?.name ?? '-',
              i.quantity,
              i.condition,
              i.bookValue,
            ]),
          };
      }
    };

    const report = getReportData();

    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 flex-1">
            <label htmlFor="report-select" className="text-xs font-medium text-slate-700 whitespace-nowrap">
              Jenis Laporan:
            </label>
            <select
              id="report-select"
              value={selectedReport}
              onChange={(e) => setSelectedReport(e.target.value as (typeof REPORT_TYPES)[number]['id'])}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white flex-1 max-w-sm"
            >
              {REPORT_TYPES.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const csv = generateCsvContent(report.headers, report.rows);
                triggerFileDownload(csv, `SIS-INV-${selectedReport}-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8');
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor Excel (.CSV)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-xs font-medium hover:bg-[#162d4b] cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak / PDF (A4)
            </button>
          </div>
        </div>

        {/* Printable A4 Sheet with Official School Letterhead */}
        <article className="bg-white border border-slate-200 rounded-xl p-8">
          <header className="text-center pb-5 border-b-2 border-slate-900">
            <p className="text-xs font-semibold tracking-wider text-slate-600">PEMERINTAH DAERAH · DINAS PENDIDIKAN</p>
            <h2 className="text-xl font-bold text-slate-900 mt-1">{db.schoolProfile.name}</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {db.schoolProfile.address}, {db.schoolProfile.city} · Telp. {db.schoolProfile.phone} · NPSN {db.schoolProfile.npsn}
            </p>
          </header>

          <div className="my-6 flex items-baseline justify-between">
            <h3 className="text-base font-semibold text-slate-900">{report.title}</h3>
            <span className="text-xs font-mono text-slate-500">Tanggal Cetak: {formatDateID(new Date().toISOString())}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-y border-slate-300 bg-slate-50 font-semibold text-slate-700">
                  {report.headers.map((h) => (
                    <th key={h} className="py-2.5 px-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {report.rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-2.5 px-3 text-slate-800 font-mono tabular-nums">
                        {typeof cell === 'number' && cell > 10000 ? formatRupiah(cell) : cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <footer className="mt-10 grid grid-cols-2 gap-8 text-xs text-slate-700 pt-4">
            <div className="text-center">
              <p>Mengetahui,</p>
              <p>Kepala Sekolah</p>
              <p className="mt-14 font-semibold underline">{db.schoolProfile.principalName}</p>
              <p className="font-mono text-[11px] text-slate-500">NIP. {db.schoolProfile.principalNip}</p>
            </div>
            <div className="text-center">
              <p>{db.schoolProfile.city}, {formatDateID(new Date().toISOString())}</p>
              <p>Wakasek Sarana Prasarana</p>
              <p className="mt-14 font-semibold underline">{db.schoolProfile.sarprasHeadName}</p>
              <p className="font-mono text-[11px] text-slate-500">NIP. {db.schoolProfile.sarprasHeadNip}</p>
            </div>
          </footer>
        </article>
      </div>
    );
  }

  // Backup & Restore Database
  const handleRestoreUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppDatabase;
        if (!parsed || !Array.isArray(parsed.items) || !parsed.schoolProfile) {
          setErrorMsg('File JSON tidak sesuai struktur database SIS-INV.');
          return;
        }
        onRestoreDatabase(parsed);
        setErrorMsg('');
        setStatusMsg(`Restore berhasil! ${parsed.items.length} aset dan seluruh transaksi telah dipulihkan.`);
      } catch {
        setErrorMsg('Gagal membaca file backup JSON. Pastikan file tidak rusak.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      {statusMsg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{statusMsg}</div>}
      {errorMsg && <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{errorMsg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Backup Database Lokal</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Unduh salinan cadangan penuh dari database offline Anda. Tersedia format <strong>.JSON</strong> (untuk restore instan ke aplikasi Desktop/Offline) dan format <strong>.SQL</strong> (kompatibel MySQL/MariaDB XAMPP).
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                triggerFileDownload(
                  JSON.stringify(db, null, 2),
                  `sis-inv-backup-${new Date().toISOString().slice(0, 10)}.json`,
                  'application/json'
                );
                setStatusMsg('File backup JSON berhasil diunduh.');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-sm font-medium hover:bg-[#162d4b] cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Unduh Backup (.JSON)
            </button>
            <button
              type="button"
              onClick={() => {
                const sql = generateSqlDump(db);
                triggerFileDownload(
                  sql,
                  `sis-inv-mysql-${new Date().toISOString().slice(0, 10)}.sql`,
                  'application/sql'
                );
                setStatusMsg('Dump SQL kompatibel MySQL/MariaDB berhasil diunduh.');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Ekspor SQL Dump (.SQL)
            </button>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Restore &amp; Reset Database</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Pulihkan data dari file <span className="font-mono">.json</span> hasil backup sebelumnya, atau kembalikan ke data awal sekolah jika diperlukan.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 cursor-pointer">
              <Upload className="w-4 h-4" />
              Unggah File Restore (.JSON)
              <input type="file" accept=".json,application/json" onChange={handleRestoreUpload} className="sr-only" />
            </label>
            <button
              type="button"
              onClick={() => {
                onResetSeedDatabase();
                setStatusMsg('Database lokal telah dikembalikan ke data awal default.');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-red-200 text-red-700 text-sm font-medium hover:bg-red-50 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Data Awal
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
