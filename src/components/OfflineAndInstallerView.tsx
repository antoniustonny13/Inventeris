import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDrive,
  MonitorDown,
  RefreshCw,
  Wifi,
  WifiOff,
  FileCode2,
} from 'lucide-react';
import type { AppDatabase, ModuleKey, WindowsInstallerConfig } from '../types/inventory';
import { estimateStorageBytes } from '../utils/offlineDb';
import { formatDateID } from '../utils/inventoryEngine';
import {
  buildElectronBuilderConfigJson,
  buildElectronMainScript,
  buildWindowsBatchScript,
  generateWindowsInstallerKitZip,
  triggerFileDownload,
} from '../utils/installerKitBuilder';
import { PWAInstallButton } from './PWAInstallButton';

interface OfflineAndInstallerViewProps {
  activeModule: ModuleKey;
  db: AppDatabase;
  storageEngine: 'electron' | 'indexeddb' | 'localstorage';
  networkOnline: boolean;
  manualOfflineMode: boolean;
  onToggleManualOffline: () => void;
  onSyncOfflineQueue: () => number;
  onUpdateInstallerConfig: (cfg: WindowsInstallerConfig) => void;
  onOpenInstallerStudio: () => void;
}

export const OfflineAndInstallerView: React.FC<OfflineAndInstallerViewProps> = ({
  activeModule,
  db,
  storageEngine,
  networkOnline,
  manualOfflineMode,
  onToggleManualOffline,
  onSyncOfflineQueue,
  onUpdateInstallerConfig,
  onOpenInstallerStudio,
}) => {
  const [storageStats, setStorageStats] = useState<{ usedBytes: number; quotaBytes: number | null }>({
    usedBytes: 0,
    quotaBytes: null,
  });
  const [swStatus, setSwStatus] = useState<'active' | 'registering' | 'unsupported'>('registering');
  const [syncNotice, setSyncNotice] = useState('');
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [codeTab, setCodeTab] = useState<'builder' | 'main' | 'bat'>('builder');
  const [cfg, setCfg] = useState<WindowsInstallerConfig>(db.installerConfig);

  useEffect(() => {
    setSyncNotice('');
  }, [activeModule]);

  useEffect(() => {
    void estimateStorageBytes(db).then(setStorageStats);
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.getRegistration().then((reg) => {
        setSwStatus(reg?.active ? 'active' : 'registering');
      });
    } else {
      setSwStatus('unsupported');
    }
  }, [db]);

  const isEffectiveOffline = !networkOnline || manualOfflineMode;
  const pendingQueue = db.offlineQueue.filter((q) => q.status === 'pending');

  if (activeModule === 'offline') {
    const handleSync = () => {
      if (isEffectiveOffline) {
        setSyncNotice('Nonaktifkan Mode Offline atau hubungkan jaringan terlebih dahulu untuk sinkronisasi.');
        return;
      }
      const synced = onSyncOfflineQueue();
      setSyncNotice(
        synced > 0
          ? `${synced} transaksi offline berhasil disinkronkan secara idempoten.`
          : 'Semua transaksi sudah tersinkronisasi.'
      );
    };

    const formatKB = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

    return (
      <div className="space-y-6">
        {syncNotice && (
          <div className="p-3.5 rounded-lg bg-slate-900 text-white text-xs font-medium">
            {syncNotice}
          </div>
        )}

        {/* Control strip */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {isEffectiveOffline ? (
                <WifiOff className="w-5 h-5 text-amber-600" />
              ) : (
                <Wifi className="w-5 h-5 text-emerald-700" />
              )}
              <h2 className="text-base font-semibold text-slate-900">
                {isEffectiveOffline ? 'Mode Offline Aktif — Bekerja dari Database Lokal' : 'Terhubung — Sinkronisasi & Cache Offline Siap'}
              </h2>
            </div>
            <p className="text-xs text-slate-600 max-w-2xl">
              Seluruh perubahan inventaris, peminjaman, mutasi, pemeliharaan, dan stock opname tetap tersimpan aman di{' '}
              <span className="font-mono text-slate-900">SIS_INV_OFFLINE_DB</span> meskipun koneksi internet diputus.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleManualOffline}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                manualOfflineMode
                  ? 'bg-amber-600 text-white border-amber-600 hover:bg-amber-700'
                  : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {manualOfflineMode ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {manualOfflineMode ? 'Kembali ke Mode Online' : 'Aktifkan Mode Offline'}
            </button>

            <button
              type="button"
              onClick={handleSync}
              disabled={pendingQueue.length === 0 || isEffectiveOffline}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1e3a5f] text-white text-xs font-medium hover:bg-[#162d4b] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sinkronkan Sekarang ({pendingQueue.length})
            </button>
          </div>
        </section>

        {/* Storage & Engine Metrics */}
        <section className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-5">
            <p className="text-xs text-slate-500">Mesin Penyimpanan Lokal</p>
            <p className="mt-1.5 text-base font-semibold text-slate-900 font-mono">
              {storageEngine === 'electron'
                ? 'Electron AppData JSON'
                : storageEngine === 'indexeddb'
                  ? 'IndexedDB (SIS_INV_OFFLINE_DB)'
                  : 'LocalStorage Fallback'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Ukuran database lokal: <span className="font-mono text-slate-800">{formatKB(storageStats.usedBytes)}</span>
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs text-slate-500">Service Worker &amp; Cache Aset</p>
            <p className="mt-1.5 text-base font-semibold text-slate-900">
              {swStatus === 'active'
                ? 'Aktif (Workbox Precache)'
                : swStatus === 'registering'
                  ? 'Terdaftar & Siap Offline'
                  : 'Browser Tanpa SW'}
            </p>
            <p className="mt-1 text-xs text-slate-500">Manifest PWA standalone terpasang</p>
          </div>

          <div className="p-5 flex flex-col justify-between">
            <div>
              <p className="text-xs text-slate-500">Pemasangan Desktop Windows</p>
              <p className="mt-1.5 text-sm font-medium text-slate-900">Jalankan sebagai aplikasi mandiri</p>
            </div>
            <div className="mt-3">
              <PWAInstallButton variant="compact" onOpenInstallerStudio={onOpenInstallerStudio} />
            </div>
          </div>
        </section>

        {/* Offline Sync Queue Table */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Antrean Sinkronisasi Transaksi Offline</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Setiap transaksi offline diberi ID idempoten agar tidak terjadi duplikasi saat sinkronisasi.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-600">
              {pendingQueue.length} tertunda · {db.offlineQueue.length - pendingQueue.length} tersinkron
            </span>
          </div>

          {db.offlineQueue.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Belum ada antrean transaksi offline. Aktifkan <strong>Mode Offline</strong> lalu buat transaksi (aset, peminjaman, atau mutasi) untuk melihat antrean sinkronisasi bekerja.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-medium text-slate-500">
                    <th className="py-2.5 px-4">ID Transaksi</th>
                    <th className="py-2.5 px-4">Waktu Dibuat</th>
                    <th className="py-2.5 px-4">Modul</th>
                    <th className="py-2.5 px-4">Ringkasan</th>
                    <th className="py-2.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.offlineQueue.map((q) => (
                    <tr key={q.clientTxId}>
                      <td className="py-3 px-4 font-mono text-[#1e3a5f] whitespace-nowrap">{q.clientTxId}</td>
                      <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">{formatDateID(q.createdAt)}</td>
                      <td className="py-3 px-4 font-medium text-slate-800">{q.module}</td>
                      <td className="py-3 px-4 text-slate-700">{q.summary}</td>
                      <td className="py-3 px-4 font-medium whitespace-nowrap">
                        {q.status === 'synced' ? (
                          <span className="text-emerald-700">Tersinkron</span>
                        ) : (
                          <span className="text-amber-700">Menunggu Sinkronisasi</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    );
  }

  // Windows .exe Installer Studio
  const handleSaveAndDownloadZip = async () => {
    setDownloadingZip(true);
    onUpdateInstallerConfig(cfg);
    try {
      const zipBlob = await generateWindowsInstallerKitZip(cfg);
      const safeName = (cfg.productName || 'SIS-INV').replace(/[^a-zA-Z0-9-_]+/g, '-');
      triggerFileDownload(zipBlob, `${safeName}-Windows-EXE-Installer-Kit-v${cfg.version}.zip`);
      setSyncNotice(`Paket Installer Windows (.exe build kit) berhasil diunduh untuk ${cfg.productName} v${cfg.version}.`);
    } finally {
      setDownloadingZip(false);
    }
  };

  const previewText =
    codeTab === 'builder'
      ? buildElectronBuilderConfigJson(cfg)
      : codeTab === 'main'
        ? buildElectronMainScript(cfg)
        : buildWindowsBatchScript(cfg);

  return (
    <div className="space-y-6">
      {syncNotice && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
          {syncNotice}
        </div>
      )}

      {/* Hero summary banner for Windows .exe + Offline Desktop */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#1e3a5f]">
            Electron NSIS Setup (.exe) · Portable Windows (.exe) · PWA Desktop Offline
          </p>
          <h2 className="mt-1 text-xl font-semibold text-slate-900">
            Generator Paket Installer Windows (.exe) Mode Offline
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Sesuaikan identitas installer Windows untuk sekolah Anda, lalu unduh paket konfigurasi Electron + NSIS
            lengkap dengan skrip 1-klik <span className="font-mono text-slate-800">build-windows-exe.bat</span> untuk
            menghasilkan file <span className="font-mono text-slate-800">{cfg.productName}-Setup-{cfg.version}-x64.exe</span>{' '}
            yang berjalan 100% offline tanpa XAMPP atau MySQL.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
          <button
            type="button"
            disabled={downloadingZip}
            onClick={() => void handleSaveAndDownloadZip()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1e3a5f] text-white text-sm font-semibold hover:bg-[#162d4b] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <MonitorDown className="w-4 h-4" />
            {downloadingZip ? 'Menyiapkan Paket...' : 'Unduh Paket Build .EXE (.ZIP)'}
          </button>
          <PWAInstallButton variant="compact" />
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Configuration form */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Konfigurasi Installer NSIS Windows</h3>

          <div>
            <label htmlFor="win-product" className="block text-xs font-medium text-slate-700 mb-1">
              Nama Aplikasi &amp; Installer
            </label>
            <input
              id="win-product"
              value={cfg.productName}
              onChange={(e) => setCfg({ ...cfg, productName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="win-appid" className="block text-xs font-medium text-slate-700 mb-1">
                Application ID
              </label>
              <input
                id="win-appid"
                value={cfg.appId}
                onChange={(e) => setCfg({ ...cfg, appId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label htmlFor="win-ver" className="block text-xs font-medium text-slate-700 mb-1">
                Versi Rilis
              </label>
              <input
                id="win-ver"
                value={cfg.version}
                onChange={(e) => setCfg({ ...cfg, version: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          <div>
            <label htmlFor="win-pub" className="block text-xs font-medium text-slate-700 mb-1">
              Nama Instansi / Penerbit
            </label>
            <input
              id="win-pub"
              value={cfg.publisher}
              onChange={(e) => setCfg({ ...cfg, publisher: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="win-storage" className="block text-xs font-medium text-slate-700 mb-1">
              Penyimpanan Database Offline Windows
            </label>
            <select
              id="win-storage"
              value={cfg.offlineStorageMode}
              onChange={(e) =>
                setCfg({ ...cfg, offlineStorageMode: e.target.value as WindowsInstallerConfig['offlineStorageMode'] })
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="appdata_json">File Lokal %APPDATA% JSON + IndexedDB (Direkomendasikan)</option>
              <option value="indexeddb_only">IndexedDB Terenkapsulasi Saja</option>
            </select>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100 text-xs text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.createDesktopShortcut}
                onChange={(e) => setCfg({ ...cfg, createDesktopShortcut: e.target.checked })}
              />
              Buat shortcut otomatis di Desktop Windows
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.createStartMenuShortcut}
                onChange={(e) => setCfg({ ...cfg, createStartMenuShortcut: e.target.checked })}
              />
              Buat entri di Windows Start Menu
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.allowChangeInstallDir}
                onChange={(e) => setCfg({ ...cfg, allowChangeInstallDir: e.target.checked })}
              />
              Izinkan pengguna memilih folder instalasi (Wizard NSIS)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.includePortableExe}
                onChange={(e) => setCfg({ ...cfg, includePortableExe: e.target.checked })}
              />
              Sertakan versi Portable (.exe tanpa instalasi untuk flashdisk)
            </label>
          </div>

          <button
            type="button"
            onClick={() => {
              onUpdateInstallerConfig(cfg);
              setSyncNotice('Konfigurasi installer Windows tersimpan ke database lokal.');
            }}
            className="w-full py-2 px-4 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-medium hover:bg-slate-50 cursor-pointer"
          >
            Simpan Konfigurasi
          </button>
        </section>

        {/* Live generated code & build instructions */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  ['builder', 'electron-builder.json'],
                  ['main', 'electron/main.cjs'],
                  ['bat', 'build-windows-exe.bat'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCodeTab(id)}
                  className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    codeTab === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                const fname =
                  codeTab === 'builder'
                    ? 'electron-builder.json'
                    : codeTab === 'main'
                      ? 'main.cjs'
                      : 'build-windows-exe.bat';
                triggerFileDownload(previewText, fname);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1e3a5f] hover:underline cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh File Ini
            </button>
          </div>

          <pre className="p-5 bg-slate-950 text-slate-200 text-xs font-mono overflow-x-auto flex-1 max-h-[380px] leading-relaxed">
            {previewText}
          </pre>

          <div className="p-5 bg-slate-50 border-t border-slate-200 space-y-2 text-xs text-slate-700">
            <p className="font-semibold text-slate-900 flex items-center gap-1.5">
              <FileCode2 className="w-4 h-4 text-[#1e3a5f]" />
              Langkah Menghasilkan File {cfg.productName}-Setup-{cfg.version}-x64.exe di PC Windows:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-slate-600">
              <li>Unduh/ekspor <strong>seluruh proyek aplikasi</strong> (yang berisi <span className="font-mono">package.json</span> dan folder <span className="font-mono">src/</span>). Jika mengubah konfigurasi di samping, ekstrak ZIP ke folder root proyek tersebut.</li>
              <li>Pastikan <strong>Node.js v20 LTS</strong> terpasang, lalu klik ganda <span className="font-mono">build-windows-exe.bat</span> di folder root proyek — folder <span className="font-mono">release-windows\</span> akan terbuka otomatis saat selesai.</li>
              <li>Alternatif tanpa Node.js lokal: push proyek ke GitHub lalu jalankan workflow <span className="font-mono">Build Windows EXE Installer</span> di tab <strong>Actions</strong> untuk mengunduh file <span className="font-mono">.exe</span> langsung dari cloud.</li>
            </ol>
            <div className="pt-2 flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Tanpa XAMPP / MySQL
              </span>
              <span className="inline-flex items-center gap-1">
                <HardDrive className="w-3.5 h-3.5 text-slate-600" /> Data tetap aman saat aplikasi diperbarui
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
