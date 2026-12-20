const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const isDev = !app.isPackaged;
const dataDir = path.join(app.getPath('userData'), 'sis-inv-data');
const dbFile = path.join(dataDir, 'sis-inv-local.json');

function ensureDataDir() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: 'SIS-INV — Sistem Informasi Inventory Sekolah',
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

  const template = [
    {
      label: 'File',
      submenu: [
        { label: 'Cetak Halaman / Laporan', accelerator: 'CmdOrCtrl+P', click: () => mainWindow.webContents.print() },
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
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

ipcMain.handle('sisinv:get-runtime', () => ({
  isElectron: true,
  platform: process.platform,
  appVersion: app.getVersion(),
  dataPath: dbFile,
}));

ipcMain.handle('sisinv:read-local-db', () => {
  ensureDataDir();
  if (!fs.existsSync(dbFile)) return null;
  return fs.readFileSync(dbFile, 'utf-8');
});

ipcMain.handle('sisinv:write-local-db', (_event, jsonPayload) => {
  ensureDataDir();
  fs.writeFileSync(dbFile, String(jsonPayload), 'utf-8');
  return { ok: true, path: dbFile };
});

ipcMain.handle('sisinv:export-backup-dialog', async (_event, { filename, content }) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Simpan Backup Database SIS-INV',
    defaultPath: filename,
    filters: [
      { name: 'SIS-INV Backup', extensions: ['json', 'sql'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  if (canceled || !filePath) return { canceled: true };
  fs.writeFileSync(filePath, String(content), 'utf-8');
  return { canceled: false, filePath };
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
