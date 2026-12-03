<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>@yield('title', 'Admin Dashboard') - WEZEY Accessibility Platform</title>
    <!-- Bootstrap 5 CSS & Modern Font -->
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <style>
        :root {
            --wezey-primary: #1e3a8a;
            --wezey-accent: #0284c7;
            --wezey-bg: #f1f5f9;
        }
        body {
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
            background: radial-gradient(circle at top right, #e0f2fe 0%, var(--wezey-bg) 45%, #eef2ff 100%);
            min-height: 100vh;
        }
        .sidebar {
            background: linear-gradient(180deg, #090f1d 0%, #0f172a 60%, #13223d 100%);
            min-height: 100vh;
            color: #fff;
            box-shadow: 4px 0 24px rgba(15, 23, 42, 0.14);
        }
        .sidebar .nav-link {
            color: #94a3b8;
            font-weight: 600;
            padding: 0.75rem 1.15rem;
            border-radius: 0.75rem;
            margin-bottom: 0.35rem;
            display: flex;
            align-items: center;
            gap: 0.75rem;
            transition: all 0.22s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .sidebar .nav-link:hover {
            color: #fff;
            background: rgba(56, 189, 248, 0.12);
            transform: translateX(4px);
        }
        .sidebar .nav-link.active {
            color: #fff;
            background: linear-gradient(135deg, #0284c7 0%, #1d4ed8 100%);
            box-shadow: 0 6px 18px rgba(2, 132, 199, 0.35);
        }
        @keyframes fadeSlideUp {
            from { opacity: 0; transform: translateY(14px); }
            to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes pulseGlow {
            0%, 100% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.45); }
            50%      { box-shadow: 0 0 0 8px rgba(34, 197, 94, 0); }
        }
        .card {
            animation: fadeSlideUp 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
            transition: transform 0.22s ease, box-shadow 0.22s ease;
        }
        .card:hover {
            transform: translateY(-2px);
            box-shadow: 0 14px 30px -10px rgba(15, 23, 42, 0.12) !important;
        }
        .metric-card {
            border: 1px solid rgba(255, 255, 255, 0.8);
            border-radius: 1.15rem;
            box-shadow: 0 8px 24px -6px rgba(15, 23, 42, 0.08);
            transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.25s ease;
        }
        .metric-card:hover {
            transform: translateY(-4px) scale(1.01);
            box-shadow: 0 18px 34px -10px rgba(2, 132, 199, 0.2);
        }
        .live-pulse-dot {
            display: inline-block;
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #22c55e;
            animation: pulseGlow 2s infinite;
        }
        .btn {
            transition: transform 0.15s ease, box-shadow 0.2s ease;
        }
        .btn:active {
            transform: scale(0.97);
        }
    </style>
</head>
<body>
<div class="container-fluid">
    <div class="row">
        <!-- Sidebar -->
        <nav class="col-md-3 col-lg-2 d-md-block sidebar py-3 px-3">
            <div class="d-flex align-items-center gap-2 mb-4 px-2">
                <i class="bi bi-eye-fill fs-3 text-info"></i>
                <span class="fs-4 fw-bold text-white tracking-wide">WEZEY</span>
                <span class="badge bg-primary ms-auto">ADMIN</span>
            </div>

            <ul class="nav flex-column mb-auto">
                <li class="nav-item">
                    <a href="{{ route('admin.dashboard') }}" class="nav-link {{ request()->routeIs('admin.dashboard') ? 'active' : '' }}">
                        <i class="bi bi-grid-fill"></i> Dashboard
                    </a>
                </li>
                <li class="nav-item">
                    <a href="{{ route('admin.users') }}" class="nav-link {{ request()->routeIs('admin.users') ? 'active' : '' }}">
                        <i class="bi bi-people-fill"></i> Users
                    </a>
                </li>
                <li class="nav-item">
                    <a href="{{ route('admin.posts') }}" class="nav-link {{ request()->routeIs('admin.posts') ? 'active' : '' }}">
                        <i class="bi bi-card-image"></i> Posts & Moderation
                    </a>
                </li>
                <li class="nav-item">
                    <a href="{{ route('admin.ai.monitoring') }}" class="nav-link {{ request()->routeIs('admin.ai.monitoring') ? 'active' : '' }}">
                        <i class="bi bi-robot"></i> AI Monitoring
                    </a>
                </li>
                <li class="nav-item">
                    <a href="{{ route('admin.settings') }}" class="nav-link {{ request()->routeIs('admin.settings') ? 'active' : '' }}">
                        <i class="bi bi-gear-fill"></i> Settings & APIs
                    </a>
                </li>
            </ul>

            <hr class="border-secondary my-4">

            <div class="px-2">
                <div class="small text-secondary mb-1">Signed in as:</div>
                <div class="fw-bold text-light mb-3 text-truncate">{{ session('admin_email', 'admin@wezey.com') }}</div>
                <form action="{{ route('admin.logout') }}" method="POST">
                    @csrf
                    <button type="submit" class="btn btn-outline-danger btn-sm w-100">
                        <i class="bi bi-box-arrow-right"></i> Sign Out
                    </button>
                </form>
            </div>
        </nav>

        <!-- Main Content -->
        <main class="col-md-9 ms-sm-auto col-lg-10 px-md-4 py-4">
            @if(session('success'))
                <div class="alert alert-success alert-dismissible fade show" role="alert">
                    <i class="bi bi-check-circle-fill me-2"></i> {{ session('success') }}
                    <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
                </div>
            @endif

            @if($errors->any())
                <div class="alert alert-danger alert-dismissible fade show" role="alert">
                    <i class="bi bi-exclamation-triangle-fill me-2"></i> {{ $errors->first() }}
                    <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
                </div>
            @endif

            @yield('content')
        </main>
    </div>
</div>

<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
</body>
</html>
