<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Models\User;
use App\Models\UserLanguage;
use Illuminate\Http\Request;

class SystemConfigController extends Controller
{
    /**
     * List supported languages
     */
    public function languages()
    {
        $languages = UserLanguage::where('is_active', true)->get();
        return response()->json([
            'success' => true,
            'data' => $languages,
        ]);
    }

    /**
     * Search users for tagging in social posts
     */
    public function searchUsers(Request $request)
    {
        $query = trim($request->input('query', ''));
        $users = User::where('id', '!=', $request->user()?->id)
            ->where(function ($q) use ($query) {
                if (!empty($query)) {
                    $q->where('name', 'like', "%{$query}%")
                      ->orWhere('phone_number', 'like', "%{$query}%");
                }
            })
            ->take(10)
            ->get(['id', 'name', 'phone_number']);

        return response()->json([
            'success' => true,
            'users' => $users,
        ]);
    }

    /**
     * App configuration
     */
    public function appConfig()
    {
        return response()->json([
            'success' => true,
            'app_name' => 'Wezey',
            'version' => '1.0.0',
            'website_url' => 'https://www.wezey.com',
            'accessibility_features' => [
                'voice_first' => true,
                'global_gestures' => true,
                'screen_reader_optimizations' => true,
                'ai_scene_visualization' => true,
            ],
        ]);
    }

    /**
     * Get OpenAI configuration status
     */
    public function getOpenAiStatus()
    {
        $openaiEnabled = AppSetting::get('openai_enabled', '1') === '1';
        $key = $openaiEnabled ? (env('OPENAI_API_KEY') ?: AppSetting::get('openai_api_key')) : null;
        return response()->json([
            'success' => true,
            'configured' => !empty($key),
            'masked_key' => !empty($key) ? substr($key, 0, 7) . '...' . substr($key, -4) : null,
            'model' => env('OPENAI_MODEL', 'gpt-4o-mini'),
        ]);
    }

    /**
     * Set OpenAI API Key
     */
    public function setOpenAiKey(Request $request)
    {
        $request->validate([
            'api_key' => 'required|string',
        ]);
        AppSetting::set('openai_api_key', trim($request->api_key));
        return response()->json([
            'success' => true,
            'message' => 'OpenAI API key saved successfully.',
        ]);
    }

    /**
     * Reverse geocode GPS coordinates using Google Maps Geocoding API (with OSM Nominatim fallback).
     */
    public function reverseGeocode(Request $request)
    {
        $lat = $request->query('lat');
        $lon = $request->query('lon');
        if (!is_numeric($lat) || !is_numeric($lon)) {
            return response()->json(['success' => false, 'message' => 'Valid lat and lon are required.'], 422);
        }

        $mapsEnabled = AppSetting::get('google_maps_enabled', '1') === '1';
        $googleKey = $mapsEnabled ? (env('GOOGLE_MAPS_API_KEY') ?: AppSetting::get('google_maps_api_key')) : null;
        if (!empty($googleKey)) {
            try {
                $res = \Illuminate\Support\Facades\Http::timeout(8)->get(
                    'https://maps.googleapis.com/maps/api/geocode/json',
                    ['latlng' => "{$lat},{$lon}", 'key' => $googleKey]
                );
                if ($res->successful() && ($res->json()['status'] ?? '') === 'OK') {
                    $first = $res->json()['results'][0] ?? null;
                    if (!empty($first['formatted_address'])) {
                        return response()->json([
                            'success' => true,
                            'provider' => 'google_maps',
                            'location_name' => $first['formatted_address'],
                        ]);
                    }
                }
            } catch (\Throwable $e) {
                // fallback below
            }
        }

        try {
            $nom = \Illuminate\Support\Facades\Http::timeout(8)
                ->withHeaders(['User-Agent' => 'WezeyAccessibilityApp/1.0'])
                ->get('https://nominatim.openstreetmap.org/reverse', [
                    'format' => 'jsonv2',
                    'lat' => $lat,
                    'lon' => $lon,
                ]);
            if ($nom->successful()) {
                $geo = $nom->json();
                $place = $geo['address']['suburb']
                    ?? $geo['address']['neighbourhood']
                    ?? $geo['address']['city']
                    ?? $geo['address']['town']
                    ?? ($geo['display_name'] ?? null);
                if (!empty($place)) {
                    return response()->json([
                        'success' => true,
                        'provider' => 'nominatim',
                        'location_name' => $place,
                    ]);
                }
            }
        } catch (\Throwable $e) {
            // ignore
        }

        return response()->json([
            'success' => true,
            'provider' => 'coordinates',
            'location_name' => round((float) $lat, 4) . ', ' . round((float) $lon, 4),
        ]);
    }

    /**
     * Translate any English (or mixed) text into Bahasa Melayu (or target language) for voice narration.
     * Uses free Google Translate endpoint with 30-day cache so it works instantly even without OpenAI credits.
     */
    public function translateText(Request $request)
    {
        $text = trim((string) $request->input('text', ''));
        $target = strtolower(substr((string) $request->input('target_lang', 'ms'), 0, 2));

        if ($text === '' || !in_array($target, ['ms', 'en'], true)) {
            return response()->json(['success' => true, 'translated_text' => $text]);
        }

        // Limit single translation payload to safe length
        $snippet = mb_substr($text, 0, 1200);
        $cacheKey = 'wezey_tr_' . $target . '_' . md5($snippet);

        $translated = \Illuminate\Support\Facades\Cache::remember($cacheKey, now()->addDays(30), function () use ($snippet, $target) {
            try {
                $res = \Illuminate\Support\Facades\Http::timeout(6)->get('https://translate.googleapis.com/translate_a/single', [
                    'client' => 'gtx',
                    'sl' => 'auto',
                    'tl' => $target,
                    'dt' => 't',
                    'q' => $snippet,
                ]);
                if ($res->successful()) {
                    $json = $res->json();
                    if (is_array($json) && isset($json[0]) && is_array($json[0])) {
                        $out = '';
                        foreach ($json[0] as $segment) {
                            if (isset($segment[0]) && is_string($segment[0])) {
                                $out .= $segment[0];
                            }
                        }
                        $out = trim($out);
                        if ($out !== '') {
                            return $out;
                        }
                    }
                }
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning('Translate error: ' . $e->getMessage());
            }
            return $snippet;
        });

        return response()->json([
            'success' => true,
            'target_lang' => $target,
            'translated_text' => $translated,
        ]);
    }
}
