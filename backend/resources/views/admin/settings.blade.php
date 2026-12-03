@extends('admin.layout')

@section('title', 'System Settings & API Configuration')

@section('content')
<div class="d-flex justify-content-between align-items-center mb-4">
    <div>
        <h2 class="fw-bold mb-0 text-dark">System Settings &amp; API Integrations</h2>
        <p class="text-muted mb-0 small">Configure, enable, or disable OpenAI, Google Maps, Firebase (FCM), Weather, and SMS OTP directly from the dashboard</p>
    </div>
    <span class="badge bg-primary-subtle text-primary border border-primary-subtle px-3 py-2 rounded-pill d-inline-flex align-items-center gap-2">
        <span class="live-pulse-dot"></span> Live Controls Active
    </span>
</div>

@php
    $openaiKey = $settings['openai_api_key']->value ?? env('OPENAI_API_KEY');
    $mapsKey = $settings['google_maps_api_key']->value ?? env('GOOGLE_MAPS_API_KEY');
    $weatherKey = $settings['openweather_api_key']->value ?? env('OPENWEATHER_API_KEY');
    $firebaseProject = $settings['firebase_project_id']->value ?? env('FIREBASE_PROJECT_ID');
    $firebaseFcmKey = $settings['firebase_fcm_server_key']->value ?? env('FIREBASE_FCM_SERVER_KEY');
    $firebaseJson = $settings['firebase_google_services_json']->value ?? '';

    $openaiEnabled = ($settings['openai_enabled']->value ?? '1') === '1';
    $mapsEnabled = ($settings['google_maps_enabled']->value ?? '1') === '1';
    $firebaseEnabled = ($settings['firebase_enabled']->value ?? '1') === '1';
    $weatherEnabled = ($settings['weather_enabled']->value ?? '1') === '1';
    $twilioEnabled = ($settings['twilio_enabled']->value ?? '1') === '1';
@endphp

<div class="row g-4">
    <!-- API Credentials Form -->
    <div class="col-lg-7">
        <form action="{{ route('admin.settings.save') }}" method="POST" enctype="multipart/form-data">
            @csrf

            <!-- 1. OpenAI API Key Integration -->
            <div class="card border-0 shadow-sm rounded-4 mb-4" style="animation-delay: 0.05s;">
                <div class="card-header bg-white border-0 pt-4 px-4 pb-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <h5 class="fw-bold mb-0"><i class="bi bi-robot text-primary me-2"></i> 1. OpenAI API Key Integration</h5>
                    <div class="d-flex align-items-center gap-3">
                        <input type="hidden" name="openai_enabled_present" value="1">
                        <div class="form-check form-switch mb-0">
                            <input class="form-check-input" type="checkbox" role="switch" id="openai_enabled" name="openai_enabled" {{ $openaiEnabled ? 'checked' : '' }}>
                            <label class="form-check-label small fw-semibold" for="openai_enabled">{{ $openaiEnabled ? 'Enabled' : 'Disabled' }}</label>
                        </div>
                        @if(!$openaiEnabled)
                            <span class="badge bg-danger-subtle text-danger">Disabled</span>
                        @elseif(!empty($openaiKey))
                            <span class="badge bg-success-subtle text-success">Configured</span>
                        @else
                            <span class="badge bg-warning-subtle text-warning">Not Set</span>
                        @endif
                    </div>
                </div>
                <div class="card-body p-4">
                    <div class="mb-2">
                        <label class="form-label fw-semibold text-secondary small">OpenAI Secret API Key (<code>OPENAI_API_KEY</code>)</label>
                        <div class="input-group">
                            <input type="password" id="openai_api_key" name="openai_api_key" class="form-control" placeholder="sk-proj-..." value="{{ $openaiKey }}">
                            <button class="btn btn-outline-secondary" type="button" onclick="toggleSecret('openai_api_key', this)">Show</button>
                        </div>
                        <div class="form-text small">Activates live AI voice Q&amp;A, photo captioning, and scene visualization without editing backend code.</div>
                    </div>
                </div>
            </div>

            <!-- 2. Google Maps API Key Configuration -->
            <div class="card border-0 shadow-sm rounded-4 mb-4" style="animation-delay: 0.1s;">
                <div class="card-header bg-white border-0 pt-4 px-4 pb-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <h5 class="fw-bold mb-0"><i class="bi bi-geo-alt-fill text-danger me-2"></i> 2. Google Maps API Key Configuration</h5>
                    <div class="d-flex align-items-center gap-3">
                        <input type="hidden" name="google_maps_enabled_present" value="1">
                        <div class="form-check form-switch mb-0">
                            <input class="form-check-input" type="checkbox" role="switch" id="google_maps_enabled" name="google_maps_enabled" {{ $mapsEnabled ? 'checked' : '' }}>
                            <label class="form-check-label small fw-semibold" for="google_maps_enabled">{{ $mapsEnabled ? 'Enabled' : 'Disabled' }}</label>
                        </div>
                        @if(!$mapsEnabled)
                            <span class="badge bg-danger-subtle text-danger">Disabled</span>
                        @elseif(!empty($mapsKey))
                            <span class="badge bg-success-subtle text-success">Configured</span>
                        @else
                            <span class="badge bg-warning-subtle text-warning">Not Set</span>
                        @endif
                    </div>
                </div>
                <div class="card-body p-4">
                    <div class="mb-2">
                        <label class="form-label fw-semibold text-secondary small">Google Maps API Key (<code>GOOGLE_MAPS_API_KEY</code>)</label>
                        <div class="input-group">
                            <input type="password" id="google_maps_api_key" name="google_maps_api_key" class="form-control" placeholder="AIzaSy..." value="{{ $mapsKey }}">
                            <button class="btn btn-outline-secondary" type="button" onclick="toggleSecret('google_maps_api_key', this)">Show</button>
                        </div>
                        <div class="form-text small">Enables nearby places search, GPS location services, geocoding, and address-to-coordinate conversion.</div>
                    </div>
                </div>
            </div>

            <!-- 3. Firebase Credentials Management -->
            <div class="card border-0 shadow-sm rounded-4 mb-4" style="animation-delay: 0.15s;">
                <div class="card-header bg-white border-0 pt-4 px-4 pb-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <h5 class="fw-bold mb-0"><i class="bi bi-fire text-warning me-2"></i> 3. Firebase Credentials Management</h5>
                    <div class="d-flex align-items-center gap-3">
                        <input type="hidden" name="firebase_enabled_present" value="1">
                        <div class="form-check form-switch mb-0">
                            <input class="form-check-input" type="checkbox" role="switch" id="firebase_enabled" name="firebase_enabled" {{ $firebaseEnabled ? 'checked' : '' }}>
                            <label class="form-check-label small fw-semibold" for="firebase_enabled">{{ $firebaseEnabled ? 'Enabled' : 'Disabled' }}</label>
                        </div>
                        @if(!$firebaseEnabled)
                            <span class="badge bg-danger-subtle text-danger">Disabled</span>
                        @elseif(!empty($firebaseFcmKey) || !empty($firebaseJson))
                            <span class="badge bg-success-subtle text-success">Configured</span>
                        @else
                            <span class="badge bg-warning-subtle text-warning">Not Set</span>
                        @endif
                    </div>
                </div>
                <div class="card-body p-4">
                    <div class="mb-3">
                        <label class="form-label fw-semibold text-secondary small">Firebase Project ID</label>
                        <input type="text" name="firebase_project_id" class="form-control" placeholder="wezey-app" value="{{ $firebaseProject }}">
                    </div>

                    <div class="mb-3">
                        <label class="form-label fw-semibold text-secondary small">Firebase Cloud Messaging (FCM) Server / API Key</label>
                        <div class="input-group">
                            <input type="password" id="firebase_fcm_server_key" name="firebase_fcm_server_key" class="form-control" placeholder="Optional FCM Server Key..." value="{{ $firebaseFcmKey }}">
                            <button class="btn btn-outline-secondary" type="button" onclick="toggleSecret('firebase_fcm_server_key', this)">Show</button>
                        </div>
                        <div class="form-text small">Used for Firebase Cloud Messaging (FCM) push notifications.</div>
                    </div>

                    <div class="mb-3">
                        <label class="form-label fw-semibold text-secondary small">Upload <code>google-services.json</code></label>
                        <input type="file" name="google_services_file" class="form-control" accept=".json,application/json">
                        <div class="form-text small">Upload your Android <code>google-services.json</code> file directly, or paste its JSON content below.</div>
                    </div>

                    <div class="mb-2">
                        <label class="form-label fw-semibold text-secondary small"><code>google-services.json</code> Content (Optional Paste)</label>
                        <textarea name="firebase_google_services_json" rows="4" class="form-control font-monospace small" placeholder='{ "project_info": { "project_id": "wezey-app" } }'>{{ $firebaseJson }}</textarea>
                    </div>
                </div>
            </div>

            <!-- 4. Weather & SMS OTP -->
            <div class="card border-0 shadow-sm rounded-4 mb-4" style="animation-delay: 0.2s;">
                <div class="card-header bg-white border-0 pt-4 px-4 pb-2 d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <h5 class="fw-bold mb-0"><i class="bi bi-sliders text-secondary me-2"></i> 4. Weather &amp; SMS OTP Providers</h5>
                    <div class="d-flex align-items-center gap-3">
                        <input type="hidden" name="weather_enabled_present" value="1">
                        <input type="hidden" name="twilio_enabled_present" value="1">
                        <div class="form-check form-switch mb-0">
                            <input class="form-check-input" type="checkbox" role="switch" id="weather_enabled" name="weather_enabled" {{ $weatherEnabled ? 'checked' : '' }}>
                            <label class="form-check-label small" for="weather_enabled">Weather</label>
                        </div>
                        <div class="form-check form-switch mb-0">
                            <input class="form-check-input" type="checkbox" role="switch" id="twilio_enabled" name="twilio_enabled" {{ $twilioEnabled ? 'checked' : '' }}>
                            <label class="form-check-label small" for="twilio_enabled">SMS OTP</label>
                        </div>
                    </div>
                </div>
                <div class="card-body p-4">
                    <div class="mb-3">
                        <label class="form-label fw-semibold text-secondary small">OpenWeatherMap API Key</label>
                        <div class="input-group">
                            <input type="password" id="openweather_api_key" name="openweather_api_key" class="form-control" placeholder="Key..." value="{{ $weatherKey }}">
                            <button class="btn btn-outline-secondary" type="button" onclick="toggleSecret('openweather_api_key', this)">Show</button>
                        </div>
                    </div>

                    <div class="mb-3">
                        <label class="form-label fw-semibold text-secondary small">Twilio Account SID</label>
                        <input type="text" name="twilio_sid" class="form-control" placeholder="AC..." value="{{ $settings['twilio_sid']->value ?? env('TWILIO_SID') }}">
                    </div>

                    <div class="mb-3">
                        <label class="form-label fw-semibold text-secondary small">Twilio Auth Token</label>
                        <div class="input-group">
                            <input type="password" id="twilio_auth_token" name="twilio_auth_token" class="form-control" placeholder="Token..." value="{{ $settings['twilio_auth_token']->value ?? env('TWILIO_AUTH_TOKEN') }}">
                            <button class="btn btn-outline-secondary" type="button" onclick="toggleSecret('twilio_auth_token', this)">Show</button>
                        </div>
                    </div>

                    <button type="submit" class="btn btn-primary px-4 py-2 fw-semibold w-100 rounded-3">
                        <i class="bi bi-save me-1"></i> Save All API &amp; Firebase Settings
                    </button>
                </div>
            </div>
        </form>
    </div>

    <!-- Integration Quick Controls & Languages -->
    <div class="col-lg-5">
        <div class="card border-0 shadow-sm rounded-4 mb-4" style="animation-delay: 0.08s;">
            <div class="card-header bg-white border-0 pt-4 px-4 pb-2">
                <h5 class="fw-bold mb-0"><i class="bi bi-shield-check text-success me-2"></i> Quick Enable / Disable Controls</h5>
            </div>
            <div class="card-body p-4">
                <div class="list-group list-group-flush small">
                    @php
                        $quickList = [
                            ['label' => 'OpenAI (AI Chat & Vision)', 'key' => 'openai_enabled', 'enabled' => $openaiEnabled, 'configured' => !empty($openaiKey)],
                            ['label' => 'Google Maps (GPS & Places)', 'key' => 'google_maps_enabled', 'enabled' => $mapsEnabled, 'configured' => !empty($mapsKey)],
                            ['label' => 'Firebase (FCM & Config)', 'key' => 'firebase_enabled', 'enabled' => $firebaseEnabled, 'configured' => (!empty($firebaseFcmKey) || !empty($firebaseJson))],
                            ['label' => 'Weather API', 'key' => 'weather_enabled', 'enabled' => $weatherEnabled, 'configured' => !empty($weatherKey)],
                            ['label' => 'Twilio SMS OTP', 'key' => 'twilio_enabled', 'enabled' => $twilioEnabled, 'configured' => !empty($settings['twilio_sid']->value ?? env('TWILIO_SID'))],
                        ];
                    @endphp
                    @foreach($quickList as $item)
                    <div class="list-group-item d-flex justify-content-between align-items-center px-0 py-2">
                        <div>
                            <div class="fw-semibold text-dark">{{ $item['label'] }}</div>
                            @if(!$item['enabled'])
                                <span class="badge bg-danger-subtle text-danger">Disabled</span>
                            @elseif($item['configured'])
                                <span class="badge bg-success-subtle text-success">Active</span>
                            @else
                                <span class="badge bg-secondary-subtle text-secondary">Pending Key</span>
                            @endif
                        </div>
                        <form action="{{ route('admin.settings.toggle') }}" method="POST" class="m-0">
                            @csrf
                            <input type="hidden" name="key" value="{{ $item['key'] }}">
                            <button type="submit" class="btn btn-sm {{ $item['enabled'] ? 'btn-outline-danger' : 'btn-outline-success' }} rounded-pill px-3">
                                <i class="bi {{ $item['enabled'] ? 'bi-pause-circle' : 'bi-play-circle' }} me-1"></i>
                                {{ $item['enabled'] ? 'Disable' : 'Enable' }}
                            </button>
                        </form>
                    </div>
                    @endforeach
                </div>
            </div>
        </div>

        <div class="card border-0 shadow-sm rounded-4 mb-4" style="animation-delay: 0.14s;">
            <div class="card-header bg-white border-0 pt-4 px-4 pb-2">
                <h5 class="fw-bold mb-0"><i class="bi bi-translate text-info me-2"></i> Supported Accessibility Languages</h5>
            </div>
            <div class="card-body p-4">
                <div class="table-responsive">
                    <table class="table align-middle">
                        <thead class="small text-muted">
                            <tr>
                                <th>Code</th>
                                <th>Language</th>
                                <th>Native Name</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            @forelse($languages as $lang)
                            <tr>
                                <td><code>{{ $lang->code }}</code></td>
                                <td class="fw-medium">{{ $lang->name }}</td>
                                <td>{{ $lang->native_name }}</td>
                                <td>
                                    <span class="badge bg-success-subtle text-success">Enabled</span>
                                </td>
                            </tr>
                            @empty
                            <tr><td colspan="4" class="text-center text-muted">No languages listed.</td></tr>
                            @endforelse
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <div class="card border-0 shadow-sm rounded-4 bg-primary-subtle text-primary p-3" style="animation-delay: 0.2s;">
            <div class="d-flex align-items-center gap-3">
                <i class="bi bi-link-45deg fs-1"></i>
                <div>
                    <h6 class="fw-bold mb-1">Shared Website Integration</h6>
                    <p class="small mb-0">Connected to <strong>https://www.wezey.com</strong>. Mobile apps and web users share the identical database, auth sessions, and REST endpoints.</p>
                </div>
            </div>
        </div>
    </div>
</div>

<script>
function toggleSecret(inputId, btn) {
    const el = document.getElementById(inputId);
    if (!el) return;
    if (el.type === 'password') {
        el.type = 'text';
        btn.textContent = 'Hide';
    } else {
        el.type = 'password';
        btn.textContent = 'Show';
    }
}
</script>
@endsection
