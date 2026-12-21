import React, { useState } from 'react';
import { Lock, ShieldCheck, User, WifiOff, MonitorDown } from 'lucide-react';
import type { SchoolProfile, UserAccount } from '../types/inventory';

interface LoginViewProps {
  schoolProfile: SchoolProfile;
  users: UserAccount[];
  isOfflineEffective: boolean;
  onLogin: (user: UserAccount) => void;
}

const DEMO_ACCOUNTS = [
  { username: 'admin', label: 'Administrator', roleText: 'Akses penuh 21 modul' },
  { username: 'sarpras', label: 'Operator Sarpras', roleText: 'Kelola aset & transaksi' },
  { username: 'kepsek', label: 'Kepala Sekolah', roleText: 'Persetujuan & laporan' },
  { username: 'guru', label: 'Guru / Pegawai', roleText: 'Katalog & peminjaman' },
];

export const LoginView: React.FC<LoginViewProps> = ({
  schoolProfile,
  users,
  isOfflineEffective,
  onLogin,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUser = username.trim().toLowerCase();
    if (!trimmedUser || !password) {
      setError('Username dan password wajib diisi.');
      return;
    }
    const found = users.find(
      (u) => u.username.toLowerCase() === trimmedUser && u.password === password
    );
    if (!found) {
      setError('Username atau password tidak sesuai.');
      return;
    }
    if (!found.active) {
      setError('Akun ini sedang dinonaktifkan oleh Administrator.');
      return;
    }
    setError('');
    onLogin(found);
  };

  const handleQuickFill = (uname: string) => {
    setUsername(uname);
    setPassword('password');
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-50 grid lg:grid-cols-12">
      {/* Left institutional panel */}
      <div className="lg:col-span-5 bg-[#0f172a] text-slate-100 p-8 lg:p-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <img
              src="./icon.svg"
              alt="Logo SIS-INV"
              className="w-10 h-10 rounded-lg shrink-0"
              referrerPolicy="no-referrer"
            />
            <div>
              <p className="text-base font-semibold tracking-tight text-white">SIS-INV</p>
              <p className="text-xs text-slate-400">Sistem Informasi Inventory Sekolah</p>
            </div>
          </div>

          <div className="mt-12">
            <h1 className="text-3xl lg:text-4xl font-semibold tracking-tight text-white leading-tight">
              Manajemen Aset Sekolah Siap Offline &amp; Desktop Windows
            </h1>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed max-w-md">
              Kelola inventaris, QR Code, pengadaan, peminjaman, mutasi, pemeliharaan, penyusutan,
              dan stock opname langsung dari penyimpanan lokal IndexedDB maupun installer Windows (.exe).
            </p>
          </div>

          <div className="mt-10 space-y-4 border-t border-slate-800 pt-8 text-sm">
            <div className="flex items-start gap-3">
              <WifiOff className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-white">Mode Offline Lokal Penuh</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Database lokal SIS_INV_OFFLINE_DB menyimpan seluruh transaksi tanpa perlu server XAMPP atau internet.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MonitorDown className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-white">Paket Installer Windows (.exe)</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Dilengkapi konfigurasi Electron NSIS Setup, Portable .exe, dan pemasangan PWA Desktop.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-white">Kontrol Akses Peran (RBAC)</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Matriks hak akses dinamis untuk Administrator, Operator Sarpras, Kepala Sekolah, dan Guru.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-slate-800 text-xs text-slate-400">
          <p className="font-medium text-slate-200">{schoolProfile.name}</p>
          <p className="mt-0.5">
            NPSN {schoolProfile.npsn} · {schoolProfile.regencyName || schoolProfile.city}
          </p>
        </div>
      </div>

      {/* Right authentication panel */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <p className="text-xs font-medium text-slate-500">
              Masuk ke Workspace · {isOfflineEffective ? 'Mode Offline Aktif' : 'Penyimpanan Lokal Siap'}
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">Autentikasi Pengguna</h2>
            <p className="mt-1 text-sm text-slate-600">
              Gunakan kredensial akun sekolah Anda untuk membuka aplikasi inventaris.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
            noValidate
          >
            {error && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700"
              >
                {error}
              </div>
            )}

            <div>
              <label htmlFor="login-username" className="block text-sm font-medium text-slate-700 mb-1.5">
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin / sarpras / kepsek / guru"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:border-[#1e3a5f] focus:ring-2 focus:ring-[#1e3a5f]/15"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:border-[#1e3a5f] focus:ring-2 focus:ring-[#1e3a5f]/15"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg bg-[#1e3a5f] text-white text-sm font-semibold hover:bg-[#162d4b] transition-colors cursor-pointer whitespace-nowrap"
            >
              Masuk ke SIS-INV
            </button>
          </form>

          {/* Default seed accounts matching README */}
          <div className="mt-6">
            <p className="text-xs font-medium text-slate-500 mb-2.5">
              Akun awal (password: <span className="font-mono text-slate-700">password</span>) — klik untuk mengisi:
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.username}
                  type="button"
                  onClick={() => handleQuickFill(acc.username)}
                  className="text-left p-3 rounded-lg bg-white border border-slate-200 hover:border-[#1e3a5f] hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-slate-900">{acc.label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                    {acc.username} · {acc.roleText}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
