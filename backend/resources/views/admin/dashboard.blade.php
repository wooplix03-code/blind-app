@extends('admin.layout')

@section('title', 'System Overview')

@section('content')
<style>
    .dash-hero {
        position: relative;
        overflow: hidden;
        background: linear-gradient(135deg, #0b1933 0%, #143666 55%, #0284c7 100%);
        border-radius: 1.35rem;
        color: #fff;
        box-shadow: 0 20px 45px -15px rgba(2, 132, 199, 0.45);
        animation: fadeSlideUp 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .dash-hero-orb {
        position: absolute;
        border-radius: 50%;
        pointer-events: none;
        filter: blur(2px);
        animation: heroFloat 9s ease-in-out infinite;
    }
    @keyframes heroFloat {
        0%, 100% { transform: translate(0, 0) scale(1); }
        50%      { transform: translate(16px, -12px) scale(1.08); }
    }
    .kpi-icon-box {
        width: 54px;
        height: 54px;
        border-radius: 16px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        color: #fff;
        box-shadow: 0 10px 20px -6px rgba(15, 23, 42, 0.25);
        transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    .metric-card:hover .kpi-icon-box {
        transform: scale(1.1) rotate(-4deg);
    }
    .kpi-accent-bar {
        position: absolute;
        bottom: 0; left: 0; right: 0;
        height: 4px;
        border-radius: 0 0 1.15rem 1.15rem;
        opacity: 0.75;
    }
    .user-avatar-circle {
        width: 38px;
        height: 38px;
        border-radius: 12px;
        background: linear-gradient(135deg, #1d4ed8 0%, #0284c7 100%);
        color: #fff;
        font-weight: 700;
        font-size: 0.9rem;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
    }
    .activity-row {
        transition: background-color 0.2s ease, transform 0.2s ease;
        border-radius: 0.75rem;
    }
    .activity-row:hover {
        background-color: #f8fafc;
        transform: translateX(4px);
    }
</style>

<!-- 1. Hero Welcome Banner -->
<div class="dash-hero p-4 p-lg-4 mb-4">
    <div class="dash-hero-orb" style="width:240px;height:240px;top:-80px;right:-40px;background:radial-gradient(circle, rgba(56,189,248,0.28) 0%, transparent 70%);"></div>
    <div class="dash-hero-orb" style="width:160px;height:160px;bottom:-60px;left:18%;background:radial-gradient(circle, rgba(167,139,250,0.2) 0%, transparent 70%);animation-delay:2.5s;"></div>

    <div class="position-relative d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3">
        <div>
            <div class="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill mb-2" style="background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.2);font-size:0.78rem;">
                <span class="live-pulse-dot"></span>
                <span>System Operational &bull; Real-time Telemetry</span>
            </div>
            <h2 class="fw-bold mb-1">Welcome back, {{ session('admin_name', 'Administrator') }}</h2>
            <p class="mb-0 opacity-75 small">Monitor Wezey AI accessibility usage, social moderation, and live API integrations in one place.</p>
        </div>

        <div class="d-flex flex-wrap gap-2">
            @if($pendingReports > 0)
            <a href="{{ route('admin.posts') }}" class="btn btn-warning btn-sm fw-semibold rounded-pill px-3 d-inline-flex align-items-center gap-1">
                <i class="bi bi-exclamation-triangle-fill"></i> {{ $pendingReports }} Pending Reports
            </a>
            @endif
            <a href="{{ route('admin.users') }}" class="btn btn-light btn-sm fw-semibold rounded-pill px-3 d-inline-flex align-items-center gap-1">
                <i class="bi bi-people-fill text-primary"></i> Users
            </a>
            <a href="{{ route('admin.ai.monitoring') }}" class="btn btn-light btn-sm fw-semibold rounded-pill px-3 d-inline-flex align-items-center gap-1">
                <i class="bi bi-cpu-fill text-info"></i> AI Logs
            </a>
            <a href="{{ route('admin.settings') }}" class="btn btn-info btn-sm text-white fw-semibold rounded-pill px-3 d-inline-flex align-items-center gap-1">
                <i class="bi bi-sliders2"></i> API Settings
            </a>
        </div>
    </div>
</div>

<!-- 2. Key Metrics Row -->
<div class="row g-3 mb-4">
    <div class="col-sm-6 col-xl-3">
        <div class="card metric-card bg-white p-3 position-relative overflow-hidden" style="animation-delay:0.06s;">
            <div class="d-flex align-items-center">
                <div class="kpi-icon-box me-3" style="background:linear-gradient(135deg,#2563eb,#0284c7);">
                    <i class="bi bi-people-fill fs-4"></i>
                </div>
                <div>
                    <div class="text-secondary small fw-semibold">Total Users</div>
                    <div class="fs-3 fw-bold text-dark count-up" data-target="{{ $totalUsers }}">{{ number_format($totalUsers) }}</div>
                    <div class="small text-success fw-medium">
                        <i class="bi bi-arrow-up-right"></i> {{ $activeUsers }} Active &bull; +{{ $newRegistrations }} (7d)
                    </div>
                </div>
            </div>
            <div class="kpi-accent-bar" style="background:linear-gradient(90deg,#2563eb,#38bdf8);"></div>
        </div>
    </div>

    <div class="col-sm-6 col-xl-3">
        <div class="card metric-card bg-white p-3 position-relative overflow-hidden" style="animation-delay:0.12s;">
            <div class="d-flex align-items-center">
                <div class="kpi-icon-box me-3" style="background:linear-gradient(135deg,#0d9488,#10b981);">
                    <i class="bi bi-camera-fill fs-4"></i>
                </div>
                <div>
                    <div class="text-secondary small fw-semibold">Social Posts</div>
                    <div class="fs-3 fw-bold text-dark count-up" data-target="{{ $totalPosts }}">{{ number_format($totalPosts) }}</div>
                    <div class="small text-muted fw-medium">
                        <i class="bi bi-images me-1"></i>{{ $totalMedia }} Media Files
                    </div>
                </div>
            </div>
            <div class="kpi-accent-bar" style="background:linear-gradient(90deg,#0d9488,#34d399);"></div>
        </div>
    </div>

    <div class="col-sm-6 col-xl-3">
        <div class="card metric-card bg-white p-3 position-relative overflow-hidden" style="animation-delay:0.18s;">
            <div class="d-flex align-items-center">
                <div class="kpi-icon-box me-3" style="background:linear-gradient(135deg,#7c3aed,#6366f1);">
                    <i class="bi bi-cpu-fill fs-4"></i>
                </div>
                <div>
                    <div class="text-secondary small fw-semibold">AI Requests</div>
                    <div class="fs-3 fw-bold text-dark count-up" data-target="{{ $totalAiRequests }}">{{ number_format($totalAiRequests) }}</div>
                    <div class="small text-muted fw-medium">
                        <i class="bi bi-lightning-charge-fill text-warning me-1"></i>{{ number_format($totalTokens) }} Tokens
                    </div>
                </div>
            </div>
            <div class="kpi-accent-bar" style="background:linear-gradient(90deg,#7c3aed,#a78bfa);"></div>
        </div>
    </div>

    <div class="col-sm-6 col-xl-3">
        <div class="card metric-card bg-white p-3 position-relative overflow-hidden" style="animation-delay:0.24s;">
            <div class="d-flex align-items-center">
                <div class="kpi-icon-box me-3" style="background:linear-gradient(135deg,#d97706,#f59e0b);">
                    <i class="bi bi-currency-dollar fs-4"></i>
                </div>
                <div>
                    <div class="text-secondary small fw-semibold">Estimated AI Cost</div>
                    <div class="fs-3 fw-bold text-dark">${{ number_format($estimatedAiCost, 4) }}</div>
                    <div class="small {{ $aiErrors > 0 ? 'text-danger' : 'text-success' }} fw-medium">
                        <i class="bi {{ $aiErrors > 0 ? 'bi-exclamation-circle' : 'bi-check-circle-fill' }} me-1"></i>{{ $aiErrors }} AI Errors
                    </div>
                </div>
            </div>
            <div class="kpi-accent-bar" style="background:linear-gradient(90deg,#d97706,#fbbf24);"></div>
        </div>
    </div>
</div>

<!-- 3. Analytics Chart + Quick Platform Controls -->
<div class="row g-4 mb-4">
    <div class="col-lg-8">
        <div class="card border-0 shadow-sm rounded-4 h-100" style="animation-delay:0.28s;">
            <div class="card-header bg-white border-0 pt-4 px-4 pb-2 d-flex justify-content-between align-items-center">
                <div>
                    <h5 class="fw-bold mb-0"><i class="bi bi-bar-chart-line-fill text-primary me-2"></i>Platform Activity Breakdown</h5>
                    <p class="text-muted small mb-0">Live distribution of users, posts, media, and AI calls</p>
                </div>
                <span class="badge bg-light text-secondary border">Live Data</span>
            </div>
            <div class="card-body px-4 pb-4">
                <canvas id="platformOverviewChart" height="115"></canvas>
            </div>
        </div>
    </div>

    <div class="col-lg-4">
        <div class="card border-0 shadow-sm rounded-4 h-100" style="animation-delay:0.32s;">
            <div class="card-header bg-white border-0 pt-4 px-4 pb-2">
                <h5 class="fw-bold mb-0"><i class="bi bi-shield-check text-success me-2"></i>Quick Actions</h5>
            </div>
            <div class="card-body px-4 pb-4 d-flex flex-column gap-2 justify-content-between">
                <a href="{{ route('admin.settings') }}" class="btn btn-outline-primary text-start d-flex align-items-center justify-content-between p-3 rounded-3">
                    <span><i class="bi bi-key-fill me-2"></i> Manage API Keys &amp; Toggles</span>
                    <i class="bi bi-chevron-right"></i>
                </a>
                <a href="{{ route('admin.posts') }}" class="btn btn-outline-secondary text-start d-flex align-items-center justify-content-between p-3 rounded-3">
                    <span><i class="bi bi-flag-fill me-2 text-warning"></i> Moderate Posts ({{ $pendingReports }})</span>
                    <i class="bi bi-chevron-right"></i>
                </a>
                <a href="{{ route('admin.ai.monitoring') }}" class="btn btn-outline-info text-start d-flex align-items-center justify-content-between p-3 rounded-3">
                    <span><i class="bi bi-robot me-2"></i> Inspect AI Token Usage</span>
                    <i class="bi bi-chevron-right"></i>
                </a>
                <div class="p-3 rounded-3 bg-light border small text-muted">
                    <i class="bi bi-info-circle-fill text-primary me-1"></i>
                    All mobile &amp; web endpoints are synced with <strong>wezey-backend</strong>.
                </div>
            </div>
        </div>
    </div>
</div>

<!-- 4. Recent Users + Recent Voice & System Activities -->
<div class="row g-4">
    <!-- Recent Users -->
    <div class="col-lg-6">
        <div class="card border-0 shadow-sm rounded-4 h-100" style="animation-delay:0.36s;">
            <div class="card-header bg-white border-0 pt-4 px-4 pb-2 d-flex justify-content-between align-items-center">
                <h5 class="fw-bold mb-0"><i class="bi bi-person-plus-fill text-primary me-2"></i>Recent User Registrations</h5>
                <a href="{{ route('admin.users') }}" class="btn btn-sm btn-outline-primary rounded-pill px-3">View All</a>
            </div>
            <div class="card-body px-4">
                <div class="table-responsive">
                    <table class="table align-middle table-hover mb-0">
                        <thead class="text-muted small">
                            <tr>
                                <th>User</th>
                                <th>Phone</th>
                                <th>Lang</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            @forelse($recentUsers as $user)
                            <tr>
                                <td>
                                    <div class="d-flex align-items-center gap-2">
                                        <span class="user-avatar-circle">{{ strtoupper(substr($user->name ?? 'U', 0, 1)) }}</span>
                                        <div>
                                            <div class="fw-semibold text-dark">{{ $user->name }}</div>
                                            <div class="small text-muted">{{ $user->email ?? 'No email' }}</div>
                                        </div>
                                    </div>
                                </td>
                                <td class="small">{{ $user->phone_number ?? '-' }}</td>
                                <td><span class="badge bg-secondary-subtle text-secondary text-uppercase">{{ $user->current_language }}</span></td>
                                <td>
                                    @if($user->is_active)
                                        <span class="badge bg-success-subtle text-success">Active</span>
                                    @else
                                        <span class="badge bg-danger-subtle text-danger">Inactive</span>
                                    @endif
                                </td>
                            </tr>
                            @empty
                            <tr><td colspan="4" class="text-center py-4 text-muted">No users registered yet.</td></tr>
                            @endforelse
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>

    <!-- Recent Activity Log -->
    <div class="col-lg-6">
        <div class="card border-0 shadow-sm rounded-4 h-100" style="animation-delay:0.4s;">
            <div class="card-header bg-white border-0 pt-4 px-4 pb-2">
                <h5 class="fw-bold mb-0"><i class="bi bi-activity text-success me-2"></i>Recent Voice &amp; System Activities</h5>
            </div>
            <div class="card-body px-4">
                <div class="list-group list-group-flush">
                    @forelse($recentActivities as $activity)
                    <div class="list-group-item activity-row px-2 py-2 border-0 d-flex justify-content-between align-items-center">
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-primary-subtle text-primary rounded-pill px-2 py-1">{{ ucfirst($activity->action) }}</span>
                            <span class="small fw-semibold text-dark">{{ $activity->user->name ?? 'Guest User' }}</span>
                        </div>
                        <span class="small text-muted">{{ $activity->created_at->diffForHumans() }}</span>
                    </div>
                    @empty
                    <div class="text-center py-4 text-muted small">No recent activity logged.</div>
                    @endforelse
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Chart.js + Count-Up Animation -->
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js"></script>
<script>
document.addEventListener('DOMContentLoaded', () => {
    // Count-up effect for KPI numbers
    document.querySelectorAll('.count-up').forEach((el) => {
        const target = parseInt(el.dataset.target || '0', 10);
        if (!target || target <= 0) return;
        let current = 0;
        const step = Math.max(1, Math.ceil(target / 24));
        const timer = setInterval(() => {
            current += step;
            if (current >= target) {
                el.textContent = target.toLocaleString();
                clearInterval(timer);
            } else {
                el.textContent = current.toLocaleString();
            }
        }, 20);
    });

    // Platform Overview Bar Chart
    const ctx = document.getElementById('platformOverviewChart');
    if (ctx && typeof Chart !== 'undefined') {
        new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Total Users', 'Active Users', 'Social Posts', 'Media Files', 'AI Requests'],
                datasets: [{
                    label: 'Count',
                    data: [{{ $totalUsers }}, {{ $activeUsers }}, {{ $totalPosts }}, {{ $totalMedia }}, {{ $totalAiRequests }}],
                    backgroundColor: [
                        'rgba(37, 99, 235, 0.85)',
                        'rgba(2, 132, 199, 0.85)',
                        'rgba(16, 185, 129, 0.85)',
                        'rgba(14, 165, 233, 0.75)',
                        'rgba(124, 58, 237, 0.85)'
                    ],
                    borderRadius: 10,
                    borderSkipped: false,
                }]
            },
            options: {
                responsive: true,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, grid: { color: 'rgba(15,23,42,0.06)' }, ticks: { precision: 0 } },
                    x: { grid: { display: false } }
                }
            }
        });
    }
});
</script>
@endsection
