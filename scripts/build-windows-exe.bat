@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0.."

echo =====================================================================
echo   SIS-INV — Builder Installer Windows (.exe) Mode Offline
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
    echo [ERROR] Node.js tidak ditemukan. Silakan pasang Node.js LTS dari https://nodejs.org/
    echo.
    pause
    exit /b 1
)

echo [1/4] Memasang dependensi aplikasi...
call npm install --legacy-peer-deps --no-audit --no-fund
if %errorlevel% neq 0 goto :build_error

echo.
echo [2/4] Memasang Electron dan Electron-Builder untuk Windows...
call npm install -D electron@35 electron-builder@26 --legacy-peer-deps --no-audit --no-fund
if %errorlevel% neq 0 goto :build_error

echo.
echo [3/4] Membangun bundel produksi Vite ^(Mode Offline^)...
call npm run build
if %errorlevel% neq 0 goto :build_error
call node scripts/prepare-electron-app.mjs
if %errorlevel% neq 0 goto :build_error

echo.
echo [4/4] Mengemas Installer Windows ^(.exe NSIS + Portable^)...
set CSC_IDENTITY_AUTO_DISCOVERY=false
call npx electron-builder --win --projectDir=electron-app --config electron-builder.json --publish never
if %errorlevel% neq 0 goto :build_error

echo.
echo =====================================================================
echo   BERHASIL! File installer .exe tersedia di folder:
echo   %CD%\release-windows\
echo =====================================================================
if exist "release-windows" explorer "release-windows"
pause
exit /b 0

:build_error
echo.
echo =====================================================================
echo   [GAGAL] Proses build .exe terhenti. Lihat pesan error di atas.
echo   Tips:
echo   1. Pastikan koneksi internet aktif saat mengunduh paket Electron pertama kali.
echo   2. Pastikan antivirus tidak memblokir folder release-windows.
echo   3. Pastikan Node.js versi 20 LTS atau lebih baru terpasang.
echo =====================================================================
pause
exit /b 1
