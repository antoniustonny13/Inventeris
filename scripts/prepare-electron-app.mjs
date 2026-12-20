import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const electronDir = path.join(rootDir, 'electron');
const publicDir = path.join(rootDir, 'public');
const stageDir = path.join(rootDir, 'electron-app');

if (!fs.existsSync(distDir)) {
  console.error('[prepare-electron-app] Folder dist/ belum ada. Jalankan "npm run build" terlebih dahulu.');
  process.exit(1);
}

if (!fs.existsSync(electronDir)) {
  console.error('[prepare-electron-app] Folder electron/ tidak ditemukan.');
  process.exit(1);
}

const rootPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const version = rootPkg.version || '1.0.0';

fs.rmSync(stageDir, { recursive: true, force: true });
fs.mkdirSync(path.join(stageDir, 'build'), { recursive: true });
fs.cpSync(distDir, path.join(stageDir, 'dist'), { recursive: true });
fs.cpSync(electronDir, path.join(stageDir, 'electron'), { recursive: true });

if (fs.existsSync(path.join(publicDir, 'icon.ico'))) {
  fs.copyFileSync(path.join(publicDir, 'icon.ico'), path.join(stageDir, 'build', 'icon.ico'));
}
if (fs.existsSync(path.join(publicDir, 'icon.png'))) {
  fs.copyFileSync(path.join(publicDir, 'icon.png'), path.join(stageDir, 'build', 'icon.png'));
}
if (fs.existsSync(path.join(rootDir, 'electron-builder.json'))) {
  fs.copyFileSync(path.join(rootDir, 'electron-builder.json'), path.join(stageDir, 'electron-builder.json'));
}

// Detect installed electron version from root node_modules if present so electron-builder
// knows the exact runtime version when --projectDir=electron-app is used.
let electronVersion = '35.7.5';
const electronPkgPath = path.join(rootDir, 'node_modules', 'electron', 'package.json');
if (fs.existsSync(electronPkgPath)) {
  const ePkg = JSON.parse(fs.readFileSync(electronPkgPath, 'utf8'));
  if (ePkg.version) electronVersion = ePkg.version;
}

// Minimal runtime package.json with ZERO production dependencies so electron-builder
// never runs npm list against web/dev dependencies or packs 100MB+ of Vite into app.asar.
const appPkg = {
  name: rootPkg.name || 'sis-inv-sekolah',
  version,
  description: 'SIS-INV - Sistem Informasi Inventory Sekolah (Desktop Offline)',
  author: rootPkg.author || 'SIS-INV Sekolah',
  main: 'electron/main.cjs',
  dependencies: {},
  devDependencies: {
    electron: electronVersion,
  },
};

const emptyLock = {
  name: appPkg.name,
  version,
  lockfileVersion: 3,
  requires: true,
  packages: {
    '': {
      name: appPkg.name,
      version,
      dependencies: {},
    },
  },
};

fs.writeFileSync(path.join(stageDir, 'package.json'), JSON.stringify(appPkg, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(stageDir, 'package-lock.json'), JSON.stringify(emptyLock, null, 2) + '\n', 'utf8');
fs.mkdirSync(path.join(stageDir, 'node_modules'), { recursive: true });
console.log(`[prepare-electron-app] Staging electron-app/ siap (Electron ${electronVersion}, 0 production deps).`);
