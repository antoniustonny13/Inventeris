# SIS-INV — Sistem Informasi Inventory Sekolah

Aplikasi manajemen inventaris dan aset sekolah berbasis **PHP Native 8.x**, **MySQL / MariaDB (MySQLi Prepared Statements)**, **Bootstrap 5**, **JavaScript Vanilla**, **Chart.js**, **QR Code**, serta **PWA + IndexedDB** untuk dukungan mode offline.

## Modul Utama (21 Modul Lengkap)

1. **Dashboard** — Statistik KPI real-time, grafik Chart.js kondisi & distribusi ruangan, peminjaman aktif, dan aktivitas terbaru.
2. **Login & Autentikasi** — Session hardening, bcrypt password hashing, rate limiting login, CSRF protection, dan profil pengguna.
3. **Manajemen Pengguna** — CRUD pengguna, aktivasi akun, relasi ke Guru/Pegawai, dan soft delete.
4. **Role-Based Access Control (RBAC)** — Matriks hak akses dinamis per modul & aksi yang tersimpan ke database.
5. **Kategori Barang** — Master kategori dengan umur ekonomis & metode penyusutan default.
6. **Satuan Barang** — Master satuan inventaris.
7. **Lokasi & Ruangan** — Master gedung, lantai, kapasitas, dan PIC ruangan.
8. **Data Guru & Pegawai** — Master NIP/NIK, jabatan, unit kerja, dan status kepegawaian.
9. **Master Inventaris** — Pencatatan aset lengkap, kode otomatis `INV-YYYY-XXXX`, upload foto aman, filter multi-kriteria, dan riwayat aset.
10. **QR Code Inventaris** — Generator QR per aset, cetak stiker label massal, dan pemindai/lookup QR (online & offline).
11. **Pengadaan Barang** — Multi-item pengadaan `PGD-YYYYMMDD-XXXX`, persetujuan, dan registrasi otomatis ke Master Inventaris dalam DB transaction.
12. **Peminjaman & Pengembalian** — Transaksi `PJM-YYYYMMDD-XXXX`, pengembalian penuh/sebagian, deteksi otomatis keterlambatan, dan pembaruan kondisi.
13. **Mutasi Barang** — Perpindahan antar ruangan `MTS-YYYYMMDD-XXXX` dengan update lokasi otomatis.
14. **Pemeliharaan Barang** — Pencatatan servis preventif/korektif/kalibrasi `MNT-YYYYMMDD-XXXX` & pemulihan status aset.
15. **Penyusutan Aset** — Kalkulasi & posting bulanan otomatis (Garis Lurus & Saldo Menurun) `DEP-YYYYMMDD-XXXX`.
16. **Stock Opname** — Audit fisik per ruangan/sekolah `SO-YYYYMMDD-XXXX`, perbandingan stok sistem vs fisik, dan opsi penyesuaian otomatis.
17. **Penghapusan Aset** — Pengajuan & persetujuan penghapusan aset `HPS-YYYYMMDD-XXXX` (soft status, tidak menghapus riwayat transaksi).
18. **Monitoring Inventaris** — Kesehatan aset per ruangan, aset kritis, grafik bertumpuk, dan Audit Log viewer.
19. **Laporan PDF & Excel** — Ekspor native `.pdf`, `.xlsx`, dan cetak A4 berkop surat untuk 8 jenis laporan.
20. **Backup & Restore Database** — Engine native MySQLi backup `.sql` ke `storage/backups/` & restore langsung dari web.
21. **PWA & Sinkronisasi Offline** — `manifest.json`, `sw.js`, IndexedDB (`SIS_INV_OFFLINE_DB`), serta sinkronisasi antrean transaksi idempoten.

## Akun Awal (Seed Default)

| Peran | Username | Password |
| :--- | :--- | :--- |
| Administrator | `admin` | `password` |
| Operator Sarpras | `sarpras` | `password` |
| Kepala Sekolah | `kepsek` | `password` |
| Guru / Pegawai | `guru` | `password` |

> Segera ubah password melalui menu **Profil & Password** setelah login pertama kali.

## Dokumentasi Lengkap

- [Panduan Instalasi XAMPP](docs/INSTALASI.md)
- [Panduan Penggunaan Aplikasi](docs/PANDUAN_PENGGUNAAN.md)
- [Dokumentasi API & Offline Sync](docs/API_DOCS.md)
- [Panduan Backup & Restore Database](docs/BACKUP_RESTORE.md)
