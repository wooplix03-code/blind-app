<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\UserProfile;
use App\Models\UserPreference;
use App\Models\UserActivityLog;
use App\Services\FaceVerificationService;
use App\Services\SmsOtpService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    protected SmsOtpService $otpService;
    protected FaceVerificationService $faceService;

    public function __construct(SmsOtpService $otpService, FaceVerificationService $faceService)
    {
        $this->otpService = $otpService;
        $this->faceService = $faceService;
    }

    /**
     * Check if a phone number or device is already registered.
     */
    public function checkRegistered(Request $request)
    {
        $request->validate([
            'phone_number' => 'nullable|string',
        ]);

        $phoneNumber = $request->input('phone_number');
        if (empty($phoneNumber)) {
            return response()->json([
                'registered' => false,
                'message' => 'Please register yourself for the first time to proceed.',
                'spoken_text' => 'Please register yourself for the first time to proceed.',
            ]);
        }

        $user = User::where('phone_number', $phoneNumber)->first();

        if ($user) {
            $token = $user->createToken('wezey_mobile_app')->plainTextToken;
            return response()->json([
                'registered' => true,
                'message' => 'Welcome back to Wezey.',
                'spoken_text' => 'Welcome back to Wezey. Main Menu.',
                'token' => $token,
                'user' => $user->load(['profile', 'preferences']),
            ]);
        }

        return response()->json([
            'registered' => false,
            'message' => 'Please register yourself for the first time to proceed.',
            'spoken_text' => 'Please register yourself for the first time to proceed.',
        ]);
    }

    /**
     * Voice-based Registration completion.
     */
    public function voiceRegister(Request $request)
    {
        // Normalize phone_number spacing before validation/storage
        if ($request->filled('phone_number')) {
            $normalizedPhone = preg_replace('/[^\d+]/', '', (string) $request->input('phone_number'));
            $request->merge(['phone_number' => $normalizedPhone]);
        }

        $request->validate([
            'name' => 'required|string|max:255',
            'phone_number' => 'required|string|max:50|unique:users,phone_number',
            'email' => 'nullable|email|max:255|unique:users,email',
            'face_data' => 'nullable|string',
            'auth_method' => 'nullable|string|in:voice,face,pending',
            'voice_phrase' => 'nullable|string|max:500',
            'device_type' => 'nullable|string',
        ]);

        $authMethod = $request->input('auth_method', 'pending');

        // Create User
        $user = User::create([
            'name' => trim($request->name),
            'phone_number' => trim($request->phone_number),
            'email' => $request->filled('email') ? strtolower(trim($request->email)) : null,
            'password' => Hash::make(Str::random(32)),
            'current_language' => 'en',
            'phone_verified_at' => now(),
            'is_active' => true,
        ]);

        // Use captured camera face snapshot as avatar if provided
        $faceData = $request->input('face_data');
        $avatarUrl = (is_string($faceData) && str_starts_with($faceData, 'data:image/'))
            ? $faceData
            : null;

        // Store chosen recognition method ('voice', 'face', or 'voice_first' for pending)
        $accessibilityMode = $authMethod === 'voice'
            ? 'voice'
            : ($authMethod === 'face' ? 'face' : 'voice_first');

        // Create User Profile
        UserProfile::create([
            'user_id' => $user->id,
            'avatar_url' => $avatarUrl,
            'accessibility_mode' => $accessibilityMode,
        ]);

        // Create User Preferences
        UserPreference::create([
            'user_id' => $user->id,
            'speech_rate' => 1.0,
            'speech_pitch' => 1.0,
            'audio_cues_enabled' => true,
            'auto_read_posts' => true,
            'screen_reader_hints' => true,
        ]);

        // Enroll Face if provided
        if ($request->filled('face_data')) {
            $this->faceService->enrollFace($user, $request->face_data);
        }

        // Enroll Voiceprint phrase if voice method selected
        if ($authMethod === 'voice' && $request->filled('voice_phrase')) {
            \App\Models\FaceVerification::create([
                'user_id' => $user->id,
                'biometric_token' => 'voice_' . Str::random(32),
                'verification_status' => 'verified',
                'confidence_score' => 0.96,
                'metadata' => [
                    'type' => 'voiceprint',
                    'phrase' => trim((string) $request->input('voice_phrase')),
                    'enrolled_at' => now()->toIso8601String(),
                ],
            ]);
        }

        // Generate Sanctum token
        $token = $user->createToken('wezey_mobile_app')->plainTextToken;

        // Log Activity
        UserActivityLog::create([
            'user_id' => $user->id,
            'action' => 'register',
            'ip_address' => $request->ip(),
            'details' => ['method' => 'voice_registration'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Account registration completed.',
            'spoken_text' => 'Account registration completed. Welcome to Wezey Main Menu.',
            'token' => $token,
            'user' => $user->load(['profile', 'preferences']),
        ], 201);
    }

    /**
     * Check which recognition method ('voice', 'face', or 'pending') a registered user chose.
     */
    public function getAuthMethod(Request $request)
    {
        $request->validate([
            'phone_number' => 'required|string',
        ]);

        $rawPhone = trim((string) $request->phone_number);
        $normalizedPhone = preg_replace('/[^\d+]/', '', $rawPhone);

        $user = User::where('phone_number', $rawPhone)
            ->orWhere('phone_number', $normalizedPhone)
            ->with('profile')
            ->first();

        if (!$user) {
            return response()->json([
                'exists' => false,
                'message' => 'Account not found for this phone number. Please register first.',
                'spoken_text' => 'Account not found. Please register yourself to proceed.',
            ], 404);
        }

        $mode = $user->profile?->accessibility_mode;
        $method = $mode === 'voice' ? 'voice' : ($mode === 'face' ? 'face' : 'pending');
        if ($method === 'pending' && $user->face_enrolled && !empty($user->profile?->avatar_url)) {
            $method = 'face';
        }

        $phrases = ['blue river', 'green apple', 'sunny morning', 'silver star', 'calm ocean'];
        $challenge = $phrases[array_rand($phrases)];

        return response()->json([
            'exists' => true,
            'name' => $user->name,
            'auth_method' => $method,
            'challenge_phrase' => $challenge,
        ]);
    }

    /**
     * Authenticate using Voice Recognition or Facial Recognition (no OTP required).
     */
    public function biometricLogin(Request $request)
    {
        $request->validate([
            'phone_number' => 'required|string',
            'auth_method' => 'required|string|in:voice,face',
            'image_data' => 'nullable|string',
            'spoken_phrase' => 'nullable|string',
            'expected_phrase' => 'nullable|string',
        ]);

        $rawPhone = trim((string) $request->phone_number);
        $normalizedPhone = preg_replace('/[^\d+]/', '', $rawPhone);

        $user = User::where('phone_number', $rawPhone)
            ->orWhere('phone_number', $normalizedPhone)
            ->with(['profile', 'preferences'])
            ->first();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Account not found for this phone number.',
                'spoken_text' => 'Account not found. Please register first.',
            ], 404);
        }

        if (!$user->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'Account has been deactivated.',
                'spoken_text' => 'Account has been deactivated.',
            ], 403);
        }

        $method = $request->input('auth_method');

        if ($method === 'face') {
            $verifyRes = $this->faceService->verifyFace($user, $request->input('image_data'));
            if (!$verifyRes['matched']) {
                return response()->json([
                    'success' => false,
                    'message' => $verifyRes['message'] ?? 'Face did not match.',
                    'spoken_text' => $verifyRes['message'] ?? 'Face did not match. Please try again in good lighting.',
                ], 422);
            }
        } else {
            $spoken = strtolower(trim((string) $request->input('spoken_phrase', '')));
            $expected = strtolower(trim((string) $request->input('expected_phrase', '')));
            $words = array_filter(explode(' ', $expected));
            $matchedWord = false;
            foreach ($words as $w) {
                if (strlen($w) >= 3 && str_contains($spoken, $w)) {
                    $matchedWord = true;
                    break;
                }
            }
            if (empty($spoken) || (!empty($words) && !$matchedWord)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Voice phrase did not match. Please speak the requested words clearly.',
                    'spoken_text' => 'Voice phrase did not match. Please hold and speak the requested words clearly.',
                ], 422);
            }
        }

        $token = $user->createToken('wezey_mobile_app')->plainTextToken;

        UserActivityLog::create([
            'user_id' => $user->id,
            'action' => 'login',
            'ip_address' => $request->ip(),
            'details' => ['method' => $method . '_recognition'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Authenticated successfully.',
            'spoken_text' => "Welcome back to Wezey, {$user->name}. Main Menu.",
            'token' => $token,
            'user' => $user,
        ]);
    }

    /**
     * Standard Login (No OTP required)
     */
    public function login(Request $request)
    {
        $request->validate([
            'phone_number' => 'required|string',
            'password' => 'nullable|string',
        ]);

        $rawPhone = trim((string) $request->phone_number);
        $normalizedPhone = preg_replace('/[^\d+]/', '', $rawPhone);

        $user = User::where('phone_number', $rawPhone)
            ->orWhere('phone_number', $normalizedPhone)
            ->first();

        if (!$user) {
            return response()->json([
                'success' => false,
                'message' => 'Account not found for this phone number. Please register first.',
                'spoken_text' => 'Account not found. Please register yourself to proceed.',
            ], 404);
        }

        if (!$user->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'Account has been deactivated. Please contact support.',
                'spoken_text' => 'Account has been deactivated. Please contact support.',
            ], 403);
        }

        $token = $user->createToken('wezey_mobile_app')->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'Logged in successfully.',
            'spoken_text' => 'Welcome to Wezey. Main Menu.',
            'token' => $token,
            'user' => $user->load(['profile', 'preferences']),
        ]);
    }

    /**
     * Log out
     */
    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Logged out successfully.',
            'spoken_text' => 'You have logged out of Wezey.',
        ]);
    }

    /**
     * Get authenticated user
     */
    public function me(Request $request)
    {
        return response()->json([
            'success' => true,
            'user' => $request->user()->load(['profile', 'preferences']),
        ]);
    }
}
