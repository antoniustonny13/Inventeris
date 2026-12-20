<?php
declare(strict_types=1);

require_once __DIR__ . '/core/bootstrap.php';

$page = Security::cleanString($_GET['page'] ?? (Auth::check() ? 'dashboard' : 'login'));

switch ($page) {
    case 'login':
        $ctrl = new AuthController();
        if ($_SERVER['REQUEST_METHOD'] === 'POST') {
            $ctrl->login();
        } else {
            $ctrl->showLogin();
        }
        break;

    case 'logout':
        (new AuthController())->logout();
        break;

    case 'profile':
        (new AuthController())->profile();
        break;

    case 'dashboard':
        (new DashboardController())->index();
        break;

    case 'users':
        (new UserController())->index();
        break;

    case 'roles':
        (new RoleController())->index();
        break;

    case 'categories':
        (new CategoryController())->index();
        break;

    case 'units':
        (new UnitController())->index();
        break;

    case 'locations':
        (new LocationController())->index();
        break;

    case 'employees':
        (new EmployeeController())->index();
        break;

    case 'items':
        (new ItemController())->index();
        break;

    case 'qrcode':
        (new QrCodeController())->index();
        break;

    case 'procurements':
        (new ProcurementController())->index();
        break;

    case 'loans':
        (new LoanController())->index();
        break;

    case 'mutations':
        (new MutationController())->index();
        break;

    case 'maintenances':
        (new MaintenanceController())->index();
        break;

    case 'depreciations':
        (new DepreciationController())->index();
        break;

    case 'stock_opnames':
        (new StockOpnameController())->index();
        break;

    case 'disposals':
        (new DisposalController())->index();
        break;

    case 'monitoring':
        (new MonitoringController())->index();
        break;

    case 'reports':
        (new ReportController())->index();
        break;

    case 'backup':
        (new BackupController())->index();
        break;

    case 'offline':
        (new OfflineController())->index();
        break;

    case 'school_profile':
        (new SchoolProfileController())->index();
        break;

    default:
        http_response_code(404);
        if (!Auth::check()) {
            redirect(base_url('index.php?page=login'));
        }
        Flash::warning('Halaman tidak ditemukan.');
        redirect(base_url('index.php?page=dashboard'));
}
