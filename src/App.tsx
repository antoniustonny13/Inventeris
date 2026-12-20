import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  ClipboardCheck,
  DatabaseBackup,
  FileBarChart2,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MonitorDown,
  Package,
  QrCode,
  Repeat,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  TrendingDown,
  Wifi,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AppDatabase,
  Category,
  DisposalRecord,
  Employee,
  InventoryItem,
  ItemCondition,
  LoanRecord,
  LocationRoom,
  MaintenanceRecord,
  ModuleKey,
  MutationRecord,
  Procurement,
  RoleId,
  SchoolProfile,
  StockOpnameRecord,
  UnitItem,
  UserAccount,
  WindowsInstallerConfig,
} from './types/inventory';
import { createSeedDatabase } from './data/seedData';
import { loadDatabase, saveDatabase } from './utils/offlineDb';
import {
  canPerformAction,
  computeLoanStatus,
  enqueueOfflineAction,
  flushOfflineQueue,
  generateAssetCode,
  hasModuleAccess,
  runBatchDepreciation,
} from './utils/inventoryEngine';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { InventoryView } from './components/InventoryView';
import { QrCodeView } from './components/QrCodeView';
import { TransactionsView } from './components/TransactionsView';
import { MasterAndAdminView } from './components/MasterAndAdminView';
import { OfflineAndInstallerView } from './components/OfflineAndInstallerView';
import { PWAInstallButton } from './components/PWAInstallButton';

interface NavGroup {
  label: string;
  items: Array<{ key: ModuleKey; label: string; icon: React.ComponentType<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Utama',
    items: [
      { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { key: 'items', label: 'Master Inventaris', icon: Package },
      { key: 'qrcode', label: 'QR Code & Label', icon: QrCode },
    ],
  },
  {
    label: 'Transaksi Aset',
    items: [
      { key: 'procurements', label: 'Pengadaan', icon: ShoppingCart },
      { key: 'loans', label: 'Peminjaman', icon: Repeat },
      { key: 'mutations', label: 'Mutasi Ruangan', icon: ArrowLeftRight },
      { key: 'maintenances', label: 'Pemeliharaan', icon: Wrench },
      { key: 'depreciations', label: 'Penyusutan', icon: TrendingDown },
      { key: 'stock_opnames', label: 'Stock Opname', icon: ClipboardCheck },
      { key: 'disposals', label: 'Penghapusan', icon: Trash2 },
    ],
  },
  {
    label: 'Administrasi & Laporan',
    items: [
      { key: 'master_data', label: 'Data Master', icon: FolderKanban },
      { key: 'monitoring', label: 'Monitoring & Audit', icon: Activity },
      { key: 'reports', label: 'Laporan A4 & Excel', icon: FileBarChart2 },
      { key: 'backup', label: 'Backup & Restore', icon: DatabaseBackup },
      { key: 'users_rbac', label: 'Pengguna & RBAC', icon: ShieldCheck },
    ],
  },
  {
    label: 'Offline & Desktop',
    items: [
      { key: 'offline', label: 'Mode Offline & Sync', icon: WifiOff },
      { key: 'installer', label: 'Installer Windows (.exe)', icon: MonitorDown },
    ],
  },
];

const MODULE_TITLES: Record<ModuleKey, { group: string; title: string }> = {
  dashboard: { group: 'Utama', title: 'Dashboard Inventaris' },
  items: { group: 'Utama', title: 'Master Inventaris' },
  qrcode: { group: 'Utama', title: 'QR Code & Label Aset' },
  procurements: { group: 'Transaksi', title: 'Pengadaan Barang' },
  loans: { group: 'Transaksi', title: 'Peminjaman & Pengembalian' },
  mutations: { group: 'Transaksi', title: 'Mutasi Antar Ruangan' },
  maintenances: { group: 'Transaksi', title: 'Pemeliharaan & Servis' },
  depreciations: { group: 'Transaksi', title: 'Penyusutan Aset' },
  stock_opnames: { group: 'Transaksi', title: 'Audit Stock Opname' },
  disposals: { group: 'Transaksi', title: 'Penghapusan Aset' },
  master_data: { group: 'Administrasi', title: 'Data Master Sekolah' },
  monitoring: { group: 'Administrasi', title: 'Monitoring & Audit Log' },
  reports: { group: 'Administrasi', title: 'Laporan PDF & Excel' },
  backup: { group: 'Administrasi', title: 'Backup & Restore Database' },
  users_rbac: { group: 'Administrasi', title: 'Pengguna, RBAC & Profil Sekolah' },
  offline: { group: 'Offline & Desktop', title: 'Mode Offline & Sinkronisasi' },
  installer: { group: 'Offline & Desktop', title: 'Installer Windows (.exe)' },
};

const SESSION_USER_KEY = 'sis_inv_active_user_v1';

export default function App() {
  const [db, setDb] = useState<AppDatabase | null>(null);
  const [storageEngine, setStorageEngine] = useState<'electron' | 'indexeddb' | 'localstorage'>('indexeddb');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [qrSelectedItemId, setQrSelectedItemId] = useState<string | null>(null);
  const [manualOfflineMode, setManualOfflineMode] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const networkOnline = useOnlineStatus();
  const isOfflineEffective = !networkOnline || manualOfflineMode;

  useEffect(() => {
    let mounted = true;
    void loadDatabase().then(({ db: loadedDb, engine }) => {
      if (!mounted) return;
      setDb(loadedDb);
      setStorageEngine(engine);

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        const admin = loadedDb.users.find((u) => u.role === 'admin' && u.active) ?? loadedDb.users[0];
        if (admin) setCurrentUserId(admin.id);
        return;
      }

      try {
        const savedId = sessionStorage.getItem(SESSION_USER_KEY);
        if (savedId && loadedDb.users.some((u) => u.id === savedId && u.active)) {
          setCurrentUserId(savedId);
        }
      } catch {
        // ignore
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const currentUser = useMemo(() => {
    if (!db || !currentUserId) return null;
    return db.users.find((u) => u.id === currentUserId) ?? null;
  }, [db, currentUserId]);

  const commitDb = (
    updater: (prev: AppDatabase) => AppDatabase,
    audit?: { module: string; action: string; detail: string; queueSummary?: string; actorOverride?: string }
  ) => {
    setDb((prev) => {
      if (!prev) return prev;
      let next = updater(prev);
      const nowIso = new Date().toISOString();
      const actor = audit?.actorOverride ?? currentUser?.username ?? 'sistem';

      if (audit) {
        next = {
          ...next,
          auditLogs: [
            {
              id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              timestamp: nowIso,
              username: actor,
              module: audit.module,
              action: audit.action,
              detail: audit.detail,
              offlineCreated: isOfflineEffective,
            },
            ...next.auditLogs,
          ].slice(0, 200),
        };

        if (isOfflineEffective && audit.queueSummary) {
          next = {
            ...next,
            offlineQueue: enqueueOfflineAction(next.offlineQueue, {
              clientTxId: `OFF-${Date.now().toString(36).toUpperCase()}`,
              createdAt: nowIso,
              module: audit.module,
              action: audit.action,
              summary: audit.queueSummary,
            }),
          };
        }
      }

      void saveDatabase(next);
      return next;
    });
  };

  const handleLogin = (user: UserAccount) => {
    setCurrentUserId(user.id);
    setActiveModule('dashboard');
    try {
      sessionStorage.setItem(SESSION_USER_KEY, user.id);
    } catch {
      // ignore
    }
    commitDb(
      (prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === user.id ? { ...u, lastLoginAt: new Date().toISOString() } : u
        ),
      }),
      {
        module: 'Autentikasi',
        action: 'LOGIN',
        detail: `${user.fullName} (${user.role}) masuk ke sistem.`,
        actorOverride: user.username,
      }
    );
  };

  const handleLogout = () => {
    setCurrentUserId(null);
    setMobileNavOpen(false);
    try {
      sessionStorage.removeItem(SESSION_USER_KEY);
    } catch {
      // ignore
    }
  };

  if (!db) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="h-5 w-40 bg-slate-200 rounded animate-pulse" />
          <div className="h-3.5 w-64 bg-slate-100 rounded animate-pulse" />
          <p className="text-xs text-slate-500 pt-2">Memuat database lokal SIS_INV_OFFLINE_DB...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginView
        schoolProfile={db.schoolProfile}
        users={db.users}
        isOfflineEffective={isOfflineEffective}
        onLogin={handleLogin}
      />
    );
  }

  const canCreate = canPerformAction(db.rolePermissions, currentUser.role, activeModule, 'create');
  const canEdit = canPerformAction(db.rolePermissions, currentUser.role, activeModule, 'edit');
  const canDelete = canPerformAction(db.rolePermissions, currentUser.role, activeModule, 'delete');
  const canApprove = canPerformAction(db.rolePermissions, currentUser.role, activeModule, 'approve');
  const pendingOfflineCount = db.offlineQueue.filter((q) => q.status === 'pending').length;
  const activeMeta = MODULE_TITLES[activeModule];

  const handleSelectModule = (mod: ModuleKey) => {
    setActiveModule(mod);
    setMobileNavOpen(false);
  };

  // Transaction & Data Handlers
  const handleSaveItem = (item: InventoryItem, isNew: boolean) => {
    commitDb(
      (prev) => ({
        ...prev,
        items: isNew ? [item, ...prev.items] : prev.items.map((i) => (i.id === item.id ? item : i)),
      }),
      {
        module: 'Master Inventaris',
        action: isNew ? 'CREATE' : 'UPDATE',
        detail: `${isNew ? 'Menambahkan' : 'Memperbarui'} aset ${item.code} (${item.name}).`,
        queueSummary: `${isNew ? 'Tambah' : 'Ubah'} aset ${item.code} — ${item.name}`,
      }
    );
  };

  const handleDeleteItem = (itemId: string) => {
    const found = db.items.find((i) => i.id === itemId);
    commitDb(
      (prev) => ({
        ...prev,
        items: prev.items.filter((i) => i.id !== itemId),
      }),
      {
        module: 'Master Inventaris',
        action: 'DELETE',
        detail: `Menghapus data aset ${found?.code ?? itemId} (${found?.name ?? '-'}).`,
        queueSummary: `Hapus aset ${found?.code ?? itemId}`,
      }
    );
  };

  const handleCreateProcurement = (proc: Procurement) => {
    commitDb(
      (prev) => ({ ...prev, procurements: [proc, ...prev.procurements] }),
      {
        module: 'Pengadaan',
        action: 'CREATE',
        detail: `Mengajukan pengadaan ${proc.code} dari ${proc.supplier}.`,
        queueSummary: `Pengadaan ${proc.code} (${proc.supplier})`,
      }
    );
  };

  const handleApproveProcurement = (procId: string, approve: boolean) => {
    const proc = db.procurements.find((p) => p.id === procId);
    if (!proc) return;
    commitDb(
      (prev) => {
        const updatedProcs = prev.procurements.map((p) =>
          p.id === procId
            ? {
                ...p,
                status: approve ? ('disetujui' as const) : ('ditolak' as const),
                approvedBy: currentUser.fullName,
              }
            : p
        );

        let updatedItems = prev.items;
        if (approve) {
          const allCodes = prev.items.map((i) => i.code);
          const year = Number.parseInt(proc.date.slice(0, 4), 10) || new Date().getFullYear();
          const registered: InventoryItem[] = proc.lines.map((line, idx) => {
            const cat = prev.categories.find((c) => c.id === line.categoryId);
            const code = generateAssetCode(allCodes, year);
            allCodes.push(code);
            return {
              id: `item-pgd-${Date.now()}-${idx}`,
              code,
              name: line.name,
              categoryId: line.categoryId,
              unitId: line.unitId,
              locationId: line.locationId,
              brand: line.brand,
              serialNumber: proc.code,
              quantity: line.quantity,
              availableQty: line.quantity,
              condition: 'baik',
              status: 'aktif',
              acquisitionDate: proc.date,
              acquisitionValue: line.unitPrice,
              salvageValue: Math.round(line.unitPrice * 0.1),
              usefulLifeYears: cat?.usefulLifeYears ?? 5,
              depreciationMethod: cat?.depreciationMethod ?? 'garis_lurus',
              accumulatedDepreciation: 0,
              bookValue: line.unitPrice * line.quantity,
              fundingSource: proc.fundingSource,
              notes: `Registrasi otomatis dari pengadaan ${proc.code}.`,
            };
          });
          updatedItems = [...registered, ...prev.items];
        }

        return { ...prev, procurements: updatedProcs, items: updatedItems };
      },
      {
        module: 'Pengadaan',
        action: approve ? 'APPROVE' : 'REJECT',
        detail: `${approve ? 'Menyetujui' : 'Menolak'} pengadaan ${proc.code}.`,
        queueSummary: `${approve ? 'Setujui' : 'Tolak'} pengadaan ${proc.code}`,
      }
    );
  };

  const handleCreateLoan = (loan: LoanRecord) => {
    const item = db.items.find((i) => i.id === loan.itemId);
    commitDb(
      (prev) => ({
        ...prev,
        loans: [loan, ...prev.loans],
        items: prev.items.map((i) => {
          if (i.id !== loan.itemId) return i;
          const nextAvail = Math.max(0, i.availableQty - loan.qtyBorrowed);
          return {
            ...i,
            availableQty: nextAvail,
            status: nextAvail < i.quantity ? 'dipinjam' : i.status,
          };
        }),
      }),
      {
        module: 'Peminjaman',
        action: 'CREATE',
        detail: `Mencatat peminjaman ${loan.code} (${loan.qtyBorrowed} unit ${item?.name ?? '-'}).`,
        queueSummary: `Pinjam ${loan.code} — ${item?.name ?? 'Aset'} (${loan.qtyBorrowed} unit)`,
      }
    );
  };

  const handleReturnLoan = (loanId: string, qtyReturn: number, condition: ItemCondition) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const targetLoan = db.loans.find((l) => l.id === loanId);
    if (!targetLoan) return;

    commitDb(
      (prev) => {
        const updatedLoans = prev.loans.map((l) => {
          if (l.id !== loanId) return l;
          const nextReturned = Math.min(l.qtyBorrowed, l.qtyReturned + qtyReturn);
          const nextStatus = computeLoanStatus(
            { dueDate: l.dueDate, qtyBorrowed: l.qtyBorrowed, qtyReturned: nextReturned },
            todayIso
          );
          return {
            ...l,
            qtyReturned: nextReturned,
            returnDate: nextReturned >= l.qtyBorrowed ? todayIso : l.returnDate,
            conditionReturn: condition,
            status: nextStatus,
          };
        });

        const updatedItems = prev.items.map((i) => {
          if (i.id !== targetLoan.itemId) return i;
          const nextAvail = Math.min(i.quantity, i.availableQty + qtyReturn);
          return {
            ...i,
            availableQty: nextAvail,
            condition,
            status: nextAvail >= i.quantity ? ('aktif' as const) : ('dipinjam' as const),
          };
        });

        return { ...prev, loans: updatedLoans, items: updatedItems };
      },
      {
        module: 'Peminjaman',
        action: 'RETURN',
        detail: `Pengembalian ${qtyReturn} unit pada transaksi ${targetLoan.code}.`,
        queueSummary: `Kembali ${targetLoan.code} (${qtyReturn} unit)`,
      }
    );
  };

  const handleCreateMutation = (mutation: MutationRecord) => {
    const item = db.items.find((i) => i.id === mutation.itemId);
    const toLoc = db.locations.find((l) => l.id === mutation.toLocationId);
    commitDb(
      (prev) => ({
        ...prev,
        mutations: [mutation, ...prev.mutations],
        items: prev.items.map((i) =>
          i.id === mutation.itemId ? { ...i, locationId: mutation.toLocationId } : i
        ),
      }),
      {
        module: 'Mutasi',
        action: 'CREATE',
        detail: `Mutasi ${mutation.code}: ${item?.name ?? '-'} dipindah ke ${toLoc?.name ?? '-'}.`,
        queueSummary: `Mutasi ${mutation.code} ke ${toLoc?.name ?? '-'}`,
      }
    );
  };

  const handleCreateMaintenance = (mnt: MaintenanceRecord) => {
    const item = db.items.find((i) => i.id === mnt.itemId);
    commitDb(
      (prev) => ({
        ...prev,
        maintenances: [mnt, ...prev.maintenances],
        items: prev.items.map((i) =>
          i.id === mnt.itemId ? { ...i, status: 'pemeliharaan' } : i
        ),
      }),
      {
        module: 'Pemeliharaan',
        action: 'CREATE',
        detail: `Membuka tiket servis ${mnt.code} untuk ${item?.name ?? '-'}.`,
        queueSummary: `Servis ${mnt.code} — ${item?.name ?? 'Aset'}`,
      }
    );
  };

  const handleCompleteMaintenance = (mntId: string) => {
    const mnt = db.maintenances.find((m) => m.id === mntId);
    if (!mnt) return;
    const todayIso = new Date().toISOString().slice(0, 10);
    commitDb(
      (prev) => ({
        ...prev,
        maintenances: prev.maintenances.map((m) =>
          m.id === mntId ? { ...m, status: 'selesai', completedDate: todayIso } : m
        ),
        items: prev.items.map((i) =>
          i.id === mnt.itemId ? { ...i, status: 'aktif', condition: 'baik' } : i
        ),
      }),
      {
        module: 'Pemeliharaan',
        action: 'COMPLETE',
        detail: `Menyelesaikan pemeliharaan ${mnt.code} dan memulihkan kondisi aset ke Baik.`,
        queueSummary: `Selesai servis ${mnt.code}`,
      }
    );
  };

  const handleRunDepreciation = (period: string): { count: number; totalAmount: number } => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const result = runBatchDepreciation(db.items, db.depreciations, period, todayIso);
    if (result.newEntries.length > 0) {
      commitDb(
        (prev) => {
          const run = runBatchDepreciation(prev.items, prev.depreciations, period, todayIso);
          return {
            ...prev,
            items: run.updatedItems,
            depreciations: [...run.newEntries, ...prev.depreciations],
          };
        },
        {
          module: 'Penyusutan',
          action: 'POST_BATCH',
          detail: `Posting penyusutan periode ${period} untuk ${result.newEntries.length} aset.`,
          queueSummary: `Penyusutan periode ${period} (${result.newEntries.length} aset)`,
        }
      );
    }
    return { count: result.newEntries.length, totalAmount: result.totalAmount };
  };

  const handleCreateOpname = (opname: StockOpnameRecord, applyAdjustment: boolean) => {
    commitDb(
      (prev) => {
        let updatedItems = prev.items;
        if (applyAdjustment) {
          const lineMap = new Map(opname.lines.map((l) => [l.itemId, l]));
          updatedItems = prev.items.map((item) => {
            const line = lineMap.get(item.id);
            if (!line) return item;
            const delta = line.physicalQty - item.quantity;
            return {
              ...item,
              quantity: line.physicalQty,
              availableQty: Math.max(0, Math.min(line.physicalQty, item.availableQty + delta)),
              condition: line.physicalCondition,
            };
          });
        }
        return {
          ...prev,
          stockOpnames: [opname, ...prev.stockOpnames],
          items: updatedItems,
        };
      },
      {
        module: 'Stock Opname',
        action: 'CREATE',
        detail: `Menyimpan hasil audit fisik ${opname.code} (${opname.lines.length} aset diperiksa).`,
        queueSummary: `Stock Opname ${opname.code} (${opname.lines.length} aset)`,
      }
    );
  };

  const handleCreateDisposal = (disposal: DisposalRecord) => {
    const item = db.items.find((i) => i.id === disposal.itemId);
    commitDb(
      (prev) => ({ ...prev, disposals: [disposal, ...prev.disposals] }),
      {
        module: 'Penghapusan',
        action: 'CREATE',
        detail: `Mengajukan penghapusan ${disposal.code} untuk ${item?.name ?? '-'}.`,
        queueSummary: `Usul hapus ${disposal.code}`,
      }
    );
  };

  const handleApproveDisposal = (disposalId: string, approve: boolean) => {
    const disp = db.disposals.find((d) => d.id === disposalId);
    if (!disp) return;
    commitDb(
      (prev) => ({
        ...prev,
        disposals: prev.disposals.map((d) =>
          d.id === disposalId
            ? { ...d, status: approve ? 'disetujui' : 'ditolak', approvedBy: currentUser.fullName }
            : d
        ),
        items: approve
          ? prev.items.map((i) =>
              i.id === disp.itemId ? { ...i, status: 'dihapuskan', availableQty: 0 } : i
            )
          : prev.items,
      }),
      {
        module: 'Penghapusan',
        action: approve ? 'APPROVE' : 'REJECT',
        detail: `${approve ? 'Menyetujui' : 'Menolak'} penghapusan aset ${disp.code}.`,
        queueSummary: `${approve ? 'Setujui' : 'Tolak'} penghapusan ${disp.code}`,
      }
    );
  };

  const handleSyncOfflineQueue = (): number => {
    const nowIso = new Date().toISOString();
    const res = flushOfflineQueue(db.offlineQueue, nowIso);
    if (res.syncedCount > 0) {
      commitDb(
        (prev) => ({
          ...prev,
          offlineQueue: flushOfflineQueue(prev.offlineQueue, nowIso).updatedQueue,
        }),
        {
          module: 'Offline Sync',
          action: 'SYNC',
          detail: `Sinkronisasi idempoten berhasil untuk ${res.syncedCount} transaksi antrean lokal.`,
        }
      );
    }
    return res.syncedCount;
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0f172a] text-slate-200">
      <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="./icon.svg"
            alt="SIS-INV"
            className="w-8 h-8 rounded-lg shrink-0"
            referrerPolicy="no-referrer"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white tracking-tight truncate">SIS-INV</p>
            <p className="text-[11px] text-slate-400 truncate">{db.schoolProfile.name}</p>
          </div>
        </div>
        <button
          type="button"
          aria-label="Tutup menu navigasi"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Navigasi Modul SIS-INV" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((it) =>
            hasModuleAccess(db.rolePermissions, currentUser.role, it.key)
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label}>
              <p className="px-3 mb-1.5 text-[11px] font-medium text-slate-400">{group.label}</p>
              <ul className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.key;
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => handleSelectModule(item.key)}
                        aria-current={active ? 'page' : undefined}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#1e3a5f] text-white'
                            : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0 truncate">
                          <Icon className="w-4 h-4 shrink-0 opacity-85" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.key === 'offline' && pendingOfflineCount > 0 && (
                          <span className="font-mono text-[11px] text-amber-300 shrink-0">
                            {pendingOfflineCount}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-white truncate">{currentUser.fullName}</p>
          <p className="text-[11px] text-slate-400 capitalize truncate">
            {currentUser.role} · {currentUser.username}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Keluar dari akun"
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {renderSidebarContent()}
      </aside>

      {/* Mobile drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-72 max-w-[85vw] h-full shadow-xl">{renderSidebarContent()}</div>
          <button
            type="button"
            aria-label="Tutup latar menu"
            className="flex-1 bg-slate-950/50"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 1-row Top Bar per SaaS contract */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Buka menu navigasi"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">{activeMeta.group}</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <h1 className="font-semibold text-slate-900 truncate">{activeMeta.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setManualOfflineMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isOfflineEffective
                  ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isOfflineEffective ? (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-700" />
                  <span>Mode Offline</span>
                </>
              ) : (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Online</span>
                </>
              )}
            </button>

            <div className="hidden sm:block">
              <PWAInstallButton onOpenInstallerStudio={() => handleSelectModule('installer')} />
            </div>
          </div>
        </header>

        {/* Contextual offline notice strip when offline */}
        {isOfflineEffective && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 no-print">
            <span>
              <strong>Mode Offline Aktif</strong> — Semua perubahan disimpan ke database lokal{' '}
              <span className="font-mono">SIS_INV_OFFLINE_DB</span>
              {pendingOfflineCount > 0 ? ` (${pendingOfflineCount} transaksi menunggu sinkronisasi)` : ''}.
            </span>
            <button
              type="button"
              onClick={() => handleSelectModule('offline')}
              className="font-semibold underline hover:text-amber-950 cursor-pointer whitespace-nowrap"
            >
              Lihat Antrean Sync
            </button>
          </div>
        )}

        {/* Active module workspace */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {activeModule === 'dashboard' && (
            <DashboardView db={db} onNavigate={handleSelectModule} />
          )}

          {activeModule === 'items' && (
            <InventoryView
              db={db}
              canCreate={canCreate}
              canEdit={canEdit}
              canDelete={canDelete}
              onSaveItem={handleSaveItem}
              onDeleteItem={handleDeleteItem}
              onOpenQrForItem={(itemId) => {
                setQrSelectedItemId(itemId);
                handleSelectModule('qrcode');
              }}
            />
          )}

          {activeModule === 'qrcode' && (
            <QrCodeView db={db} initialItemId={qrSelectedItemId} />
          )}

          {(activeModule === 'procurements' ||
            activeModule === 'loans' ||
            activeModule === 'mutations' ||
            activeModule === 'maintenances' ||
            activeModule === 'depreciations' ||
            activeModule === 'stock_opnames' ||
            activeModule === 'disposals') && (
            <TransactionsView
              activeModule={activeModule}
              db={db}
              currentUsername={currentUser.fullName}
              canCreate={canCreate}
              canApprove={canApprove}
              onCreateProcurement={handleCreateProcurement}
              onApproveProcurement={handleApproveProcurement}
              onCreateLoan={handleCreateLoan}
              onReturnLoan={handleReturnLoan}
              onCreateMutation={handleCreateMutation}
              onCreateMaintenance={handleCreateMaintenance}
              onCompleteMaintenance={handleCompleteMaintenance}
              onRunDepreciation={handleRunDepreciation}
              onCreateOpname={handleCreateOpname}
              onCreateDisposal={handleCreateDisposal}
              onApproveDisposal={handleApproveDisposal}
            />
          )}

          {(activeModule === 'master_data' ||
            activeModule === 'users_rbac' ||
            activeModule === 'monitoring' ||
            activeModule === 'reports' ||
            activeModule === 'backup') && (
            <MasterAndAdminView
              activeModule={activeModule}
              db={db}
              canEdit={canEdit}
              onAddCategory={(cat: Category) =>
                commitDb(
                  (prev) => ({ ...prev, categories: [...prev.categories, cat] }),
                  { module: 'Master Data', action: 'CREATE', detail: `Menambahkan kategori ${cat.name}.` }
                )
              }
              onAddUnit={(unit: UnitItem) =>
                commitDb(
                  (prev) => ({ ...prev, units: [...prev.units, unit] }),
                  { module: 'Master Data', action: 'CREATE', detail: `Menambahkan satuan ${unit.name}.` }
                )
              }
              onAddLocation={(loc: LocationRoom) =>
                commitDb(
                  (prev) => ({ ...prev, locations: [...prev.locations, loc] }),
                  { module: 'Master Data', action: 'CREATE', detail: `Menambahkan ruangan ${loc.name}.` }
                )
              }
              onAddEmployee={(emp: Employee) =>
                commitDb(
                  (prev) => ({ ...prev, employees: [...prev.employees, emp] }),
                  { module: 'Master Data', action: 'CREATE', detail: `Menambahkan pegawai ${emp.name}.` }
                )
              }
              onAddUser={(u: UserAccount) =>
                commitDb(
                  (prev) => ({ ...prev, users: [...prev.users, u] }),
                  { module: 'Pengguna', action: 'CREATE', detail: `Membuat akun ${u.username} (${u.role}).` }
                )
              }
              onToggleUserActive={(userId: string) =>
                commitDb(
                  (prev) => ({
                    ...prev,
                    users: prev.users.map((u) => (u.id === userId ? { ...u, active: !u.active } : u)),
                  }),
                  { module: 'Pengguna', action: 'UPDATE', detail: `Mengubah status aktif akun ${userId}.` }
                )
              }
              onToggleRbacPermission={(role: RoleId, mod: ModuleKey, perm) =>
                commitDb(
                  (prev) => ({
                    ...prev,
                    rolePermissions: {
                      ...prev.rolePermissions,
                      [role]: {
                        ...prev.rolePermissions[role],
                        [mod]: {
                          ...prev.rolePermissions[role][mod],
                          [perm]: !prev.rolePermissions[role][mod][perm],
                        },
                      },
                    },
                  }),
                  { module: 'RBAC', action: 'UPDATE', detail: `Memperbarui izin ${perm} modul ${mod} untuk peran ${role}.` }
                )
              }
              onUpdateSchoolProfile={(profile: SchoolProfile) =>
                commitDb(
                  (prev) => ({ ...prev, schoolProfile: profile }),
                  { module: 'Profil Sekolah', action: 'UPDATE', detail: `Memperbarui profil ${profile.name}.` }
                )
              }
              onRestoreDatabase={(newDb: AppDatabase) =>
                commitDb(() => newDb, {
                  module: 'Backup & Restore',
                  action: 'RESTORE',
                  detail: 'Memulihkan database lokal dari file backup JSON.',
                })
              }
              onResetSeedDatabase={() =>
                commitDb(() => createSeedDatabase(), {
                  module: 'Backup & Restore',
                  action: 'RESET',
                  detail: 'Mengembalikan database lokal ke data awal SIS-INV.',
                })
              }
            />
          )}

          {(activeModule === 'offline' || activeModule === 'installer') && (
            <OfflineAndInstallerView
              activeModule={activeModule}
              db={db}
              storageEngine={storageEngine}
              networkOnline={networkOnline}
              manualOfflineMode={manualOfflineMode}
              onToggleManualOffline={() => setManualOfflineMode((v) => !v)}
              onSyncOfflineQueue={handleSyncOfflineQueue}
              onUpdateInstallerConfig={(installerConfig: WindowsInstallerConfig) =>
                commitDb(
                  (prev) => ({ ...prev, installerConfig }),
                  {
                    module: 'Installer Windows',
                    action: 'UPDATE',
                    detail: `Menyimpan konfigurasi installer ${installerConfig.productName} v${installerConfig.version}.`,
                  }
                )
              }
              onOpenInstallerStudio={() => handleSelectModule('installer')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
