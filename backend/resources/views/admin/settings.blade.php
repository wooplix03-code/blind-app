@extends('admin.layout')

@section('title', 'System Settings & API Configuration')

@section('content')
<div class="d-flex justify-content-between align-items-center mb-4">
    <div>
        <h2 class="fw-bold mb-0 text-dark">System Settings & API Integrations</h2>
        <p class="text-muted mb-0 small">Configure OpenAI, Google Maps, Firebase (FCM), Weather, and SMS OTP directly from the dashboard</p>
    </div>
</div>

@php
    $openaiKey = $settings['openai_api_key']->value ?? env('OPENAI_API_KEY');
    $mapsKey = $settings['google_maps_api_key']->value ?? env('GOOGLE_MAPS_API_KEY');
    $weatherKey = $settings['openweather_api_key']->value ?? env('OPENWEATHER_API_KEY');
    $firebaseProject = $settings['firebase_project_id']->value ?? env('FIREBASE_PROJECT_ID');
    $firebaseFcmKey = $settings['firebase_fcm_server_key']->value ?? env('FIREBASE_FCM_SERVER_KEY');
    $firebaseJson = $settings['firebase_google_services_json']->value ?? '';
@endphp

<div class="row g-4">
    <!-- API Credentials Form -->
    <div class="col-lg-7">
        <form action="{{ route('admin.settings.save') }}" method="POST" enctype="multipart/form-data">
            @csrf

            <!-- 1. OpenAI API Key Integration -->
            <div class="card border-0 shadow-sm rounded-4 mb-4">
                <div class="card-header bg-white border-0 pt-4 px-4 pb-2 d-flex justify-content-between align-items-center">
                    <h5 class="fw-bold mb-0"><i class="bi bi-robot text-primary me-2"></i> 1. OpenAI API Key Integration</h5>
                    @if(!empty($openaiKey))
                        <span class="badge bg-success-subtle text-success">Configured</span>
                    @else
                        <span class="badge bg-warning-subtle text-warning">Not Set</span>
                    @endif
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
            <div class="card border-0 shadow-sm rounded-4 mb-4">
                <div class="card-header bg-white border-0 pt-4 px-4 pb-2 d-flex justify-content-between align-items-center">
                    <h5 class="fw-bold mb-0"><i class="bi bi-geo-alt-fill text-danger me-2"></i> 2. Google Maps API Key Configuration</h5>
                    @if(!empty($mapsKey))
                        <span class="badge bg-success-subtle text-success">Configured</span>
                    @else
                        <span class="badge bg-warning-subtle text-warning">Not Set</span>
                    @endif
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
            <div class="card border-0 shadow-sm rounded-4 mb-4">
                <div class="card-header bg-white border-0 pt-4 px-4 pb-2 d-flex justify-content-between align-items-center">
                    <h5 class="fw-bold mb-0"><i class="bi bi-fire text-warning me-2"></i> 3. Firebase Credentials Management</h5>
                    @if(!empty($firebaseFcmKey) || !empty($firebaseJson))
                        <span class="badge bg-success-subtle text-success">Configured</span>
                    @else
                        <span class="badge bg-warning-subtle text-warning">Not Set</span>
                    @endif
                </div>
                <div class="card-body p-4">
                    <div class="mb-3">
                        <label class="form-label fw-semibold text-secondary small">Firebase Project ID</label>
                        <input type="text" name="firebase_project_id" class="form-control" placeholder="wezey-app-12345" value="{{ $firebaseProject }}">
                    </div>

                    <div class="mb-3">
                        <label class="form-label fw-semibold text-secondary small">Firebase Cloud Messaging (FCM) Server / API Key</label>
                        <div class="input-group">
                            <input type="password" id="firebase_fcm_server_key" name="firebase_fcm_server_key" class="form-control" placeholder="AAAA..." value="{{ $firebaseFcmKey }}">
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
                        <textarea name="firebase_google_services_json" rows="4" class="form-control font-monospace small" placeholder='{ "project_info": { "project_id": "..." } }'>{{ $firebaseJson }}</textarea>
                    </div>
                </div>
            </div>

            <!-- 4. Weather & SMS OTP -->
            <div class="card border-0 shadow-sm rounded-4 mb-4">
                <div class="card-header bg-white border-0 pt-4 px-4 pb-2">
                    <h5 class="fw-bold mb-0"><i class="bi bi-sliders text-secondary me-2"></i> Weather &amp; SMS OTP Providers</h5>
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

                    <button type="submit" class="btn btn-primary px-4 py-2 fw-semibold w-100">
                        <i class="bi bi-save me-1"></i> Save All API &amp; Firebase Settings
                    </button>
                </div>
            </div>
        </form>
    </div>

    <!-- Supported Languages & Info -->
    <div class="col-lg-5">
        <div class="card border-0 shadow-sm rounded-4 mb-4">
            <div class="card-header bg-white border-0 pt-4 px-4 pb-2">
                <h5 class="fw-bold mb-0"><i class="bi bi-shield-check text-success me-2"></i> Integration Status Summary</h5>
            </div>
            <div class="card-body p-4">
                <ul class="list-group list-group-flush small">
                    <li class="list-group-item d-flex justify-content-between align-items-center px-0">
                        <span>OpenAI (AI Chat &amp; Vision)</span>
                        <span class="badge {{ !empty($openaiKey) ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary' }}">
                            {{ !empty($openaiKey) ? 'Active' : 'Pending Key' }}
                        </span>
                    </li>
                    <li class="list-group-item d-flex justify-content-between align-items-center px-0">
                        <span>Google Maps (GPS &amp; Places)</span>
                        <span class="badge {{ !empty($mapsKey) ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary' }}">
                            {{ !empty($mapsKey) ? 'Active' : 'Pending Key' }}
                        </span>
                    </li>
                    <li class="list-group-item d-flex justify-content-between align-items-center px-0">
                        <span>Firebase (FCM &amp; google-services.json)</span>
                        <span class="badge {{ (!empty($firebaseFcmKey) || !empty($firebaseJson)) ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary' }}">
                            {{ (!empty($firebaseFcmKey) || !empty($firebaseJson)) ? 'Active' : 'Pending Config' }}
                        </span>
                    </li>
                </ul>
            </div>
        </div>

        <div class="card border-0 shadow-sm rounded-4 mb-4">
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

        <div class="card border-0 shadow-sm rounded-4 bg-primary-subtle text-primary p-3">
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
