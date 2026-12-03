<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>@yield('title', 'Admin Dashboard') - WEZEY Accessibility Platform</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <script>
        (function () {
            if (localStorage.getItem('wezey_admin_theme') === 'dark') {
                document.documentElement.classList.add('dark');
            }
        })();
    </script>
    <style>
        /* ── DropX Admin UI Kit Design Tokens ── */
        :root {
            --primary: #6366f1;
            --primary-hover: #4f46e5;
            --primary-soft: rgba(99, 102, 241, 0.09);
            --background: #f9fafb;
            --foreground: #111827;
            --muted: #f3f4f6;
            --muted-foreground: #6b7280;
            --card: #ffffff;
            --border: #e5e7eb;
            --sidebar: #ffffff;
            --sidebar-fg: #374151;
            --sidebar-hover: #f3f4f6;
            --shadow-card: 0 1px 3px 0 rgb(0 0 0 / 0.05), 0 1px 2px -1px rgb(0 0 0 / 0.05);
            --shadow-hover: 0 10px 25px -8px rgb(99 102 241 / 0.16), 0 4px 10px -4px rgb(0 0 0 / 0.06);
        }
        html.dark {
            --primary: #818cf8;
            --primary-hover: #6366f1;
            --primary-soft: rgba(129, 140, 248, 0.14);
            --background: #0f172a;
            --foreground: #f1f5f9;
            --muted: #1e293b;
            --muted-foreground: #94a3b8;
            --card: #1e293b;
            --border: #334155;
            --sidebar: #0f172a;
            --sidebar-fg: #cbd5e1;
            --sidebar-hover: #1e293b;
            --shadow-card: 0 1px 3px 0 rgb(0 0 0 / 0.35);
            --shadow-hover: 0 12px 28px -8px rgb(0 0 0 / 0.45);
        }

        * { box-sizing: border-box; }
        body {
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
            background-color: var(--background);
            color: var(--foreground);
            min-height: 100vh;
            margin: 0;
            transition: background-color 0.2s ease, color 0.2s ease;
        }

        /* ── DropX Shell ── */
        .dx-shell {
            display: flex;
            min-height: 100vh;
            width: 100%;
        }

        /* ── DropX Sidebar ── */
        .dx-sidebar {
            width: 256px;
            flex-shrink: 0;
            background: var(--sidebar);
            border-right: 1px solid var(--border);
            display: flex;
            flex-direction: column;
            position: sticky;
            top: 0;
            height: 100vh;
            z-index: 40;
            transition: width 0.22s cubic-bezier(0.4, 0, 0.2, 1), transform 0.22s ease;
        }
        .dx-sidebar.collapsed {
            width: 74px;
        }
        .dx-sidebar.collapsed .dx-label,
        .dx-sidebar.collapsed .dx-section-title,
        .dx-sidebar.collapsed .dx-brand-text,
        .dx-sidebar.collapsed .dx-footer-meta {
            display: none !important;
        }
        .dx-sidebar.collapsed .dx-nav-link {
            justify-content: center;
            padding: 0.6rem;
        }
        .dx-brand {
            height: 68px;
            padding: 0 1.15rem;
            display: flex;
            align-items: center;
            gap: 0.7rem;
            border-bottom: 1px solid var(--border);
            text-decoration: none;
        }
        .dx-logo-mark {
            width: 34px;
            height: 34px;
            border-radius: 10px;
            background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
            color: #fff;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 800;
            font-size: 1rem;
            flex-shrink: 0;
            box-shadow: 0 4px 12px rgba(99, 102, 241, 0.35);
        }
        .dx-brand-name {
            font-weight: 800;
            font-size: 1.05rem;
            letter-spacing: -0.02em;
            color: var(--foreground);
        }
        .dx-brand-pill {
            font-size: 0.65rem;
            font-weight: 700;
            padding: 0.15rem 0.45rem;
            border-radius: 6px;
            background: var(--primary-soft);
            color: var(--primary);
            margin-left: auto;
        }

        .dx-nav-scroll {
            flex: 1;
            overflow-y: auto;
            padding: 1rem 0.75rem;
        }
        .dx-section-title {
            font-size: 0.68rem;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            color: var(--muted-foreground);
            padding: 0.5rem 0.75rem 0.35rem;
        }
        .dx-nav-link {
            display: flex;
            align-items: center;
            gap: 0.75rem;
            padding: 0.55rem 0.75rem;
            margin-bottom: 0.2rem;
            border-radius: 0.5rem;
            font-size: 0.85rem;
            font-weight: 500;
            color: var(--sidebar-fg);
            text-decoration: none;
            transition: background-color 0.15s ease, color 0.15s ease, transform 0.15s ease;
        }
        .dx-nav-link i {
            font-size: 1rem;
            flex-shrink: 0;
        }
        .dx-nav-link:hover {
            background: var(--sidebar-hover);
            color: var(--foreground);
        }
        .dx-nav-link.active {
            background: var(--primary-soft);
            color: var(--primary);
            font-weight: 600;
        }

        .dx-sidebar-footer {
            padding: 0.85rem 0.75rem;
            border-top: 1px solid var(--border);
        }

        /* ── DropX Top Sticky Header ── */
        .dx-main-col {
            flex: 1;
            min-width: 0;
            display: flex;
            flex-direction: column;
        }
        .dx-header {
            height: 68px;
            position: sticky;
            top: 0;
            z-index: 30;
            background: rgba(255, 255, 255, 0.88);
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
            border-bottom: 1px solid var(--border);
            padding: 0 1.25rem;
            display: flex;
            align-items: center;
            gap: 0.75rem;
        }
        html.dark .dx-header {
            background: rgba(30, 41, 59, 0.88);
        }
        .dx-icon-btn {
            width: 36px;
            height: 36px;
            border-radius: 0.6rem;
            border: 1px solid var(--border);
            background: var(--background);
            color: var(--muted-foreground);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: all 0.15s ease;
        }
        .dx-icon-btn:hover {
            border-color: var(--primary);
            color: var(--primary);
            background: var(--primary-soft);
        }
        .dx-search-box {
            max-width: 420px;
            width: 100%;
            height: 38px;
            border-radius: 0.7rem;
            border: 1px solid var(--border);
            background: var(--background);
            padding: 0 0.75rem;
            display: flex;
            align-items: center;
            gap: 0.5rem;
            transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .dx-search-box:focus-within {
            border-color: var(--primary);
            box-shadow: 0 0 0 3px var(--primary-soft);
        }
        .dx-search-box input {
            border: none;
            outline: none;
            background: transparent;
            width: 100%;
            font-size: 0.84rem;
            color: var(--foreground);
        }
        .dx-kbd {
            font-size: 0.68rem;
            font-weight: 600;
            padding: 0.12rem 0.4rem;
            border-radius: 5px;
            border: 1px solid var(--border);
            background: var(--muted);
            color: var(--muted-foreground);
            white-space: nowrap;
        }

        /* ── Cards, Animations & Dark Overrides ── */
        @keyframes fadeSlideUp {
            from { opacity: 0; transform: translateY(12px); }
            to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes pulseGlow {
            0%, 100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.45); }
            50%      { box-shadow: 0 0 0 7px rgba(16, 185, 129, 0); }
        }
        .card {
            background-color: var(--card) !important;
            border: 1px solid var(--border) !important;
            border-radius: 0.9rem !important;
            box-shadow: var(--shadow-card) !important;
            color: var(--foreground);
            animation: fadeSlideUp 0.4s ease-out both;
            transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
        }
        .card:hover {
            box-shadow: var(--shadow-hover) !important;
            border-color: rgba(99, 102, 241, 0.28) !important;
        }
        .card-header {
            background-color: transparent !important;
            border-bottom-color: var(--border) !important;
        }
        .metric-card:hover {
            transform: translateY(-3px);
        }
        .live-pulse-dot {
            display: inline-block;
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #10b981;
            animation: pulseGlow 2s infinite;
        }

        html.dark .text-dark { color: var(--foreground) !important; }
        html.dark .text-secondary, html.dark .text-muted { color: var(--muted-foreground) !important; }
        html.dark .bg-white, html.dark .bg-light { background-color: var(--card) !important; }
        html.dark .table { color: var(--foreground); --bs-table-bg: transparent; --bs-table-hover-bg: rgba(255,255,255,0.04); }
        html.dark .form-control, html.dark .form-select {
            background-color: var(--background);
            border-color: var(--border);
            color: var(--foreground);
        }
        html.dark .list-group-item {
            background-color: transparent;
            border-color: var(--border);
            color: var(--foreground);
        }

        /* ── Mobile Drawer ── */
        @media (max-width: 991.98px) {
            .dx-sidebar {
                position: fixed;
                left: 0;
                transform: translateX(-100%);
            }
            .dx-sidebar.mobile-open {
                transform: translateX(0);
            }
        }
    </style>
</head>
<body>
<div class="dx-shell">
    <!-- Sidebar -->
    <aside id="dxSidebar" class="dx-sidebar">
        <a href="{{ route('admin.dashboard') }}" class="dx-brand">
            <span class="dx-logo-mark"><i class="bi bi-eye-fill"></i></span>
            <span class="dx-brand-name dx-brand-text">WEZEY</span>
            <span class="dx-brand-pill dx-brand-text">ADMIN</span>
        </a>

        <div class="dx-nav-scroll">
            <div class="dx-section-title">Overview</div>
            <a href="{{ route('admin.dashboard') }}" class="dx-nav-link {{ request()->routeIs('admin.dashboard') ? 'active' : '' }}">
                <i class="bi bi-grid-1x2-fill"></i>
                <span class="dx-label">Dashboard</span>
            </a>

            <div class="dx-section-title mt-2">Management</div>
            <a href="{{ route('admin.users') }}" class="dx-nav-link {{ request()->routeIs('admin.users') ? 'active' : '' }}">
                <i class="bi bi-people-fill"></i>
                <span class="dx-label">Users</span>
            </a>
            <a href="{{ route('admin.posts') }}" class="dx-nav-link {{ request()->routeIs('admin.posts') ? 'active' : '' }}">
                <i class="bi bi-card-image"></i>
                <span class="dx-label">Posts &amp; Moderation</span>
            </a>

            <div class="dx-section-title mt-2">System &amp; AI</div>
            <a href="{{ route('admin.ai.monitoring') }}" class="dx-nav-link {{ request()->routeIs('admin.ai.monitoring') ? 'active' : '' }}">
                <i class="bi bi-cpu-fill"></i>
                <span class="dx-label">AI Monitoring</span>
            </a>
            <a href="{{ route('admin.settings') }}" class="dx-nav-link {{ request()->routeIs('admin.settings') ? 'active' : '' }}">
                <i class="bi bi-sliders2"></i>
                <span class="dx-label">Settings &amp; APIs</span>
            </a>
        </div>

        <div class="dx-sidebar-footer">
            <div class="d-flex align-items-center gap-2 mb-2 px-1 dx-footer-meta">
                <span class="dx-logo-mark" style="width:30px;height:30px;font-size:0.78rem;border-radius:8px;">
                    {{ strtoupper(substr(session('admin_name', 'A'), 0, 1)) }}
                </span>
                <div class="min-w-0">
                    <div class="fw-semibold small text-truncate">{{ session('admin_name', 'Admin') }}</div>
                    <div class="text-muted text-truncate" style="font-size:0.72rem;">{{ session('admin_email', 'admin@wezey.com') }}</div>
                </div>
            </div>
            <form action="{{ route('admin.logout') }}" method="POST">
                @csrf
                <button type="submit" class="btn btn-outline-danger btn-sm w-100 d-flex align-items-center justify-content-center gap-2 rounded-3">
                    <i class="bi bi-box-arrow-right"></i>
                    <span class="dx-label">Sign Out</span>
                </button>
            </form>
        </div>
    </aside>

    <!-- Main Column -->
    <div class="dx-main-col">
        <!-- Sticky DropX Header -->
        <header class="dx-header">
            <button type="button" class="dx-icon-btn d-lg-none" onclick="document.getElementById('dxSidebar').classList.toggle('mobile-open')" aria-label="Toggle Menu">
                <i class="bi bi-list fs-5"></i>
            </button>
            <button type="button" class="dx-icon-btn d-none d-lg-inline-flex" onclick="toggleDesktopSidebar()" aria-label="Collapse Sidebar">
                <i class="bi bi-layout-sidebar"></i>
            </button>

            <div class="dx-search-box">
                <i class="bi bi-search text-muted"></i>
                <input id="dxQuickJump" type="text" placeholder="Jump to Users, Posts, AI Logs, Settings..." autocomplete="off">
                <span class="dx-kbd d-none sm-inline d-sm-inline">Ctrl K</span>
            </div>

            <div class="ms-auto d-flex align-items-center gap-2">
                <span class="badge bg-success-subtle text-success border border-success-subtle px-3 py-2 rounded-pill d-none d-md-inline-flex align-items-center gap-2">
                    <span class="live-pulse-dot"></span> Live
                </span>
                <button type="button" class="dx-icon-btn" onclick="toggleAdminTheme()" title="Toggle Light / Dark Mode" aria-label="Toggle Theme">
                    <i id="dxThemeIcon" class="bi bi-moon-stars"></i>
                </button>
            </div>
        </header>

        <!-- Page Content -->
        <main class="p-3 p-md-4 flex-grow-1">
            @if(session('success'))
                <div class="alert alert-success alert-dismissible fade show rounded-3 shadow-sm" role="alert">
                    <i class="bi bi-check-circle-fill me-2"></i>{{ session('success') }}
                    <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
                </div>
            @endif

            @if($errors->any())
                <div class="alert alert-danger alert-dismissible fade show rounded-3 shadow-sm" role="alert">
                    <i class="bi bi-exclamation-triangle-fill me-2"></i>{{ $errors->first() }}
                    <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
                </div>
            @endif

            @yield('content')
        </main>
    </div>
</div>

<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
<script>
function toggleDesktopSidebar() {
    const sb = document.getElementById('dxSidebar');
    if (!sb) return;
    sb.classList.toggle('collapsed');
    localStorage.setItem('wezey_admin_sidebar', sb.classList.contains('collapsed') ? '1' : '0');
}
function toggleAdminTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('wezey_admin_theme', isDark ? 'dark' : 'light');
    const icon = document.getElementById('dxThemeIcon');
    if (icon) icon.className = isDark ? 'bi bi-sun-fill' : 'bi bi-moon-stars';
}
document.addEventListener('DOMContentLoaded', () => {
    const sb = document.getElementById('dxSidebar');
    if (sb && localStorage.getItem('wezey_admin_sidebar') === '1') {
        sb.classList.add('collapsed');
    }
    const icon = document.getElementById('dxThemeIcon');
    if (icon && document.documentElement.classList.contains('dark')) {
        icon.className = 'bi bi-sun-fill';
    }
    const jump = document.getElementById('dxQuickJump');
    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            jump && jump.focus();
        }
    });
    if (jump) {
        jump.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter') return;
            const q = jump.value.toLowerCase();
            if (q.includes('user')) location.href = "{{ route('admin.users') }}";
            else if (q.includes('post') || q.includes('report')) location.href = "{{ route('admin.posts') }}";
            else if (q.includes('ai') || q.includes('token') || q.includes('log')) location.href = "{{ route('admin.ai.monitoring') }}";
            else if (q.includes('set') || q.includes('key') || q.includes('api') || q.includes('fire') || q.includes('map')) location.href = "{{ route('admin.settings') }}";
            else location.href = "{{ route('admin.dashboard') }}";
        });
    }
});
</script>
</body>
</html>
