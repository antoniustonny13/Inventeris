import JSZip from 'jszip';
import type { WindowsInstallerConfig } from '../types/inventory';

export function buildElectronBuilderConfigJson(cfg: WindowsInstallerConfig): string {
  const targets: Array<{ target: string; arch: string[] }> = [{ target: 'nsis', arch: ['x64'] }];
  if (cfg.includePortableExe) {
    targets.push({ target: 'portable', arch: ['x64'] });
  }

  const obj = {
    appId: cfg.appId.trim() || 'id.sch.sisinv.desktop',
    productName: cfg.productName.trim() || 'SIS-INV Sekolah',
    copyright: `Copyright © ${new Date().getFullYear()} ${cfg.publisher.trim() || 'SIS-INV Sekolah'}`,
    directories: {
      output: 'release-windows',
      buildResources: 'public',
    },
    npmRebuild: false,
    files: ['dist/**/*', 'electron/**/*', 'package.json', '!node_modules/**/*'],
    extraMetadata: {
      main: 'electron/main.cjs',
      version: cfg.version.trim() || '1.0.0',
    },
    win: {
      icon: 'public/icon.ico',
      signAndEditExecutable: false,
      target: targets,
    },
    nsis: {
      oneClick: false,
      allowToChangeInstallationDirectory: cfg.allowChangeInstallDir,
      createDesktopShortcut: cfg.createDesktopShortcut,
      createStartMenuShortcut: cfg.createStartMenuShortcut,
      shortcutName: cfg.shortcutName.trim() || cfg.productName.trim() || 'SIS-INV Sekolah',
      deleteAppDataOnUninstall: false,
      artifactName: '${productName}-Setup-${version}-${arch}.${ext}',
    },
    ...(cfg.includePortableExe
      ? {
          portable: {
            artifactName: '${productName}-Portable-${version}-${arch}.${ext}',
          },
        }
      : {}),
  };

  return JSON.stringify(obj, null, 2);
}

export function buildElectronMainScript(cfg: WindowsInstallerConfig): string {
  return `const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const isDev = !app.isPackaged;
const dataDir = path.join(app.getPath('userData'), 'sis-inv-data');
const dbFile = path.join(dataDir, 'sis-inv-local.json');

function ensureDataDir() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: ${JSON.stringify(cfg.productName || 'SIS-INV Sekolah')},
    backgroundColor: '#0f172a',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: 'File',
      submenu: [
        { label: 'Cetak Laporan / QR', accelerator: 'CmdOrCtrl+P', click: () => mainWindow.webContents.print() },
        { type: 'separator' },
        { label: 'Keluar', accelerator: 'Alt+F4', click: () => app.quit() },
      ],
    },
    {
      label: 'Tampilan',
      submenu: [
        { role: 'reload', label: 'Muat Ulang' },
        { role: 'resetZoom', label: 'Zoom Normal' },
        { role: 'zoomIn', label: 'Perbesar' },
        { role: 'zoomOut', label: 'Perkecil' },
        { role: 'togglefullscreen', label: 'Layar Penuh' },
      ],
    },
  ]));
}

ipcMain.handle('sisinv:get-runtime', () => ({
  isElectron: true,
  platform: process.platform,
  appVersion: ${JSON.stringify(cfg.version || '1.0.0')},
  dataPath: ${cfg.offlineStorageMode === 'appdata_json' ? 'dbFile' : "'IndexedDB (Browser Engine)'"},
}));

ipcMain.handle('sisinv:read-local-db', () => {
  ${
    cfg.offlineStorageMode === 'appdata_json'
      ? `ensureDataDir();
  if (!fs.existsSync(dbFile)) return null;
  return fs.readFileSync(dbFile, 'utf-8');`
      : 'return null;'
  }
});

ipcMain.handle('sisinv:write-local-db', (_event, jsonPayload) => {
  ${
    cfg.offlineStorageMode === 'appdata_json'
      ? `ensureDataDir();
  fs.writeFileSync(dbFile, String(jsonPayload), 'utf-8');
  return { ok: true, path: dbFile };`
      : 'return { ok: true, path: "indexeddb" };'
  }
});

ipcMain.handle('sisinv:export-backup-dialog', async (_event, { filename, content }) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Simpan Backup Database SIS-INV',
    defaultPath: filename,
    filters: [{ name: 'SIS-INV Backup', extensions: ['json', 'sql'] }],
  });
  if (canceled || !filePath) return { canceled: true };
  fs.writeFileSync(filePath, String(content), 'utf-8');
  return { canceled: false, filePath };
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
`;
}

export function buildWindowsBatchScript(cfg: WindowsInstallerConfig): string {
  return `@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0.."

echo =====================================================================
echo   ${cfg.productName} v${cfg.version} — Builder Installer Windows (.exe)
echo =====================================================================
echo Folder proyek: %CD%
echo.

if not exist "package.json" (
    echo [ERROR] File package.json tidak ditemukan di folder: %CD%
    echo.
    echo Pastikan Anda mengekstrak seluruh proyek aplikasi SIS-INV terlebih dahulu
    echo ^(bukan hanya isi file ZIP konfigurasi^), lalu jalankan skrip ini dari folder proyek tersebut.
    echo.
    pause
    exit /b 1
)

where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js belum terpasang. Unduh Node.js LTS di https://nodejs.org/
    echo.
    pause
    exit /b 1
)

echo [1/4] Memasang dependensi proyek...
call npm install --legacy-peer-deps --no-audit --no-fund
if %errorlevel% neq 0 goto :build_error

echo.
echo [2/4] Memasang Electron dan Electron-Builder...
call npm install -D electron electron-builder --legacy-peer-deps --no-audit --no-fund
if %errorlevel% neq 0 goto :build_error

echo.
echo [3/4] Membangun aplikasi produksi ^(Mode Offline^)...
call npm run build
if %errorlevel% neq 0 goto :build_error

echo.
echo [4/4] Mengemas Installer Windows ^(.exe NSIS${cfg.includePortableExe ? ' + Portable' : ''}^)...
set CSC_IDENTITY_AUTO_DISCOVERY=false
call npx electron-builder --win --config electron-builder.json
if %errorlevel% neq 0 goto :build_error

echo.
echo =====================================================================
echo   BERHASIL! Installer siap di folder: %CD%\\release-windows\\
echo   File: ${cfg.productName}-Setup-${cfg.version}-x64.exe
echo =====================================================================
if exist "release-windows" explorer "release-windows"
pause
exit /b 0

:build_error
echo.
echo =====================================================================
echo   [GAGAL] Proses build .exe terhenti. Lihat pesan error di atas.
echo   Tips:
echo   1. Pastikan seluruh kode sumber proyek sudah diekstrak ^(ada package.json & src^).
echo   2. Pastikan koneksi internet aktif saat mengunduh paket Electron pertama kali.
echo   3. Pastikan Node.js versi 20/22 LTS sudah terpasang.
echo =====================================================================
pause
exit /b 1
`;
}

export function buildReadmeGuide(cfg: WindowsInstallerConfig): string {
  return `PANDUAN PEMBUATAN INSTALLER WINDOWS (.EXE) — ${cfg.productName} v${cfg.version}
=======================================================================

1. PRASYARAT DI PC WINDOWS (Hanya saat build .exe, tidak perlu di PC klien):
   - Windows 10 / 11 (64-bit)
   - Node.js v22 LTS atau v20 LTS (https://nodejs.org)

2. LANGKAH CEPAT DI PC WINDOWS (1 KLIK):
   a. Unduh / ekspor SELURUH proyek aplikasi SIS-INV (yang berisi package.json dan folder src/).
   b. Jika Anda mengubah konfigurasi di menu Installer Studio, ekstrak ZIP ini ke folder root proyek tersebut (timpa file lama).
   c. Klik ganda file: build-windows-exe.bat di folder root proyek (atau scripts\\build-windows-exe.bat).
   d. Tunggu proses instalasi Electron & pengemasan NSIS selesai (±1–2 menit).
   e. Folder release-windows\\ akan terbuka otomatis berisi:
      release-windows\\${cfg.productName}-Setup-${cfg.version}-x64.exe

3. ALTERNATIF TANPA NODE.JS LOKAL (BUILD OTOMATIS VIA GITHUB ACTIONS):
   - Sinkronkan/push proyek penuh ini ke repositori GitHub Anda.
   - Buka tab "Actions" di GitHub -> pilih workflow "Build Windows EXE Installer" -> klik "Run workflow".
   - Setelah selesai, unduh file .exe langsung dari bagian Artifacts ("SIS-INV-Windows-Installer-EXE").

4. MODE OFFLINE PENUH DI WINDOWS:
   - Setelah terpasang via .exe, aplikasi berjalan 100% OFFLINE tanpa XAMPP,
     tanpa MySQL, dan tanpa koneksi internet.
   - Database lokal tersimpan otomatis di:
     ${
       cfg.offlineStorageMode === 'appdata_json'
         ? '%APPDATA%\\SIS-INV Sekolah\\sis-inv-data\\sis-inv-local.json + IndexedDB'
         : 'IndexedDB lokal (SIS_INV_OFFLINE_DB) terenkapsulasi di profil Desktop'
     }
   - Anda tetap bisa ekspor backup .SQL (kompatibel MySQL/MariaDB) atau .JSON kapan saja.

5. INSTALASI LANGSUNG TANPA BUILD (PWA DESKTOP WINDOWS):
   - Buka aplikasi di Microsoft Edge / Google Chrome, lalu klik tombol
     "Pasang Aplikasi Desktop" di pojok atas atau menu Installer Windows.
   - Windows otomatis membuat shortcut Desktop & Start Menu yang berjalan
     dalam jendela aplikasi mandiri dan 100% Offline via Service Worker.
`;
}

export async function generateWindowsInstallerKitZip(cfg: WindowsInstallerConfig): Promise<Blob> {
  const zip = new JSZip();
  zip.file('.npmrc', 'legacy-peer-deps=true\n');
  zip.file('electron-builder.json', buildElectronBuilderConfigJson(cfg));
  zip.file('electron/main.cjs', buildElectronMainScript(cfg));
  zip.file(
    'electron/preload.cjs',
    `const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('sisInvDesktop', {
  getRuntime: () => ipcRenderer.invoke('sisinv:get-runtime'),
  readLocalDb: () => ipcRenderer.invoke('sisinv:read-local-db'),
  writeLocalDb: (jsonPayload) => ipcRenderer.invoke('sisinv:write-local-db', jsonPayload),
  exportBackupDialog: (payload) => ipcRenderer.invoke('sisinv:export-backup-dialog', payload),
});
`
  );
  zip.file(
    'build-windows-exe.bat',
    `@echo off\r\ncall "%~dp0scripts\\build-windows-exe.bat"\r\n`
  );
  zip.file('scripts/build-windows-exe.bat', buildWindowsBatchScript(cfg));
  zip.file('PANDUAN_INSTALLER_WINDOWS.txt', buildReadmeGuide(cfg));
  return zip.generateAsync({ type: 'blob' });
}

export function triggerFileDownload(blobOrText: Blob | string, filename: string, mimeType = 'text/plain;charset=utf-8') {
  const blob = blobOrText instanceof Blob ? blobOrText : new Blob([blobOrText], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
