// High-Fidelity Human-Like Speech & Audio Feedback Engine for WEZEY
// Uses native Android/iOS TextToSpeech via Capacitor when running as an app,
// and natural neural Web SpeechSynthesis voices on desktop/mobile browsers.
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

class SpeechEngine {
  private synth: SpeechSynthesis | null = null;
  private recognition: any = null;
  private audioCtx: AudioContext | null = null;
  private voices: SpeechSynthesisVoice[] = [];
  public currentLanguage: string = 'en-US';
  public isListening: boolean = false;
  private micPermissionGranted: boolean = false;
  private voicesReady: boolean = false;
  private hasUserInteracted: boolean = false;
  private pendingGestureSpeech: { text: string; onEnd?: () => void; lang?: string } | null = null;

  public hasInteracted(): boolean {
    return this.hasUserInteracted;
  }

  constructor() {
    if (typeof window !== 'undefined') {
      const unlockOnGesture = () => {
        this.hasUserInteracted = true;
        if (this.audioCtx && this.audioCtx.state === 'suspended') {
          this.audioCtx.resume().catch(() => {});
        }
        if (this.synth && this.synth.paused) {
          this.synth.resume();
        }
        if (this.pendingGestureSpeech) {
          const pending = this.pendingGestureSpeech;
          this.pendingGestureSpeech = null;
          this.speak(pending.text, pending.onEnd, pending.lang);
        }
        window.removeEventListener('touchstart', unlockOnGesture, true);
        window.removeEventListener('pointerdown', unlockOnGesture, true);
        window.removeEventListener('click', unlockOnGesture, true);
      };
      window.addEventListener('touchstart', unlockOnGesture, { capture: true, passive: true });
      window.addEventListener('pointerdown', unlockOnGesture, { capture: true, passive: true });
      window.addEventListener('click', unlockOnGesture, { capture: true, passive: true });
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
      this.loadVoices();
      if (this.synth.onvoiceschanged !== undefined) {
        this.synth.onvoiceschanged = () => {
          this.loadVoices();
          this.voicesReady = true;
        };
      }
      // Windows Edge: voices load lazily — force a speech to trigger lazy load
      // then re-fetch after short delay
      setTimeout(() => {
        if (!this.voicesReady && this.synth) {
          this.voices = this.synth.getVoices();
          this.voicesReady = true;
        }
      }, 500);
      setTimeout(() => {
        if (this.synth) {
          const freshVoices = this.synth.getVoices();
          if (freshVoices.length > this.voices.length) {
            this.voices = freshVoices;
          }
        }
      }, 2500);
    }
    this.initAudioContext();
  }

  private loadVoices(): void {
    if (!this.synth) return;
    const v = this.synth.getVoices();
    if (v.length > 0) {
      this.voices = v;
      this.voicesReady = true;
    }
  }

  private initAudioContext(): void {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    } catch (e) {
      console.warn('AudioContext not available:', e);
    }
  }

  public setLanguage(lang: 'en' | 'ms' | string): void {
    if (lang === 'ms' || lang.startsWith('ms')) {
      this.currentLanguage = 'ms-MY';
    } else {
      this.currentLanguage = 'en-US';
    }
    const voice = this.getBestHumanVoice(this.currentLanguage);
    console.log(`Language set to ${this.currentLanguage}, selected voice:`, voice?.name);
  }

  /**
   * Request browser microphone permission explicitly upfront.
   */
  public async ensureMicAccess(): Promise<boolean> {
    if (this.micPermissionGranted) return true;
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
        this.micPermissionGranted = true;
        return true;
      }
    } catch (err) {
      console.warn('Microphone permission request error:', err);
    }
    return false;
  }

  /**
   * Find the most natural, human-sounding voice available on the device.
   * Filters out obsolete robotic desktop voices (e.g. David Desktop).
   */
  public getBestHumanVoice(lang?: string): SpeechSynthesisVoice | null {
    if (!this.voices || this.voices.length === 0) {
      if (this.synth) this.voices = this.synth.getVoices();
    }
    if (!this.voices || this.voices.length === 0) return null;

    const targetLang = (lang || this.currentLanguage || 'en').toLowerCase().slice(0, 2);
    let langVoices = this.voices.filter((v) => v.lang.toLowerCase().startsWith(targetLang));

    if (langVoices.length === 0) {
      langVoices = this.voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
    }

    if (langVoices.length === 0) {
      return this.voices[0] || null;
    }

    const scoreVoice = (v: SpeechSynthesisVoice): number => {
      const name = v.name.toLowerCase();
      let score = 0;

      // ── TIER 1: Microsoft Edge Natural (best human voices on Windows) ──
      // Exact match gets highest score
      if (name === 'microsoft aria online (natural)') return 400;
      if (name === 'microsoft jenny online (natural)') return 390;
      if (name === 'microsoft guy online (natural)') return 380;
      if (name === 'microsoft ana online (natural)') return 375;

      // Partial match for aria/jenny online
      if (name.includes('aria') && name.includes('online')) score += 300;
      if (name.includes('jenny') && name.includes('online')) score += 290;
      if (name.includes('guy') && name.includes('online')) score += 280;

      // Any "online (natural)" voice
      if (name.includes('online') && name.includes('natural')) score += 250;
      if (name.includes('natural')) score += 180;
      if (name.includes('neural')) score += 160;
      if (name.includes('online')) score += 140;

      // Any aria/jenny voice (even without "online")
      if (name.includes('aria')) score += 95;
      if (name.includes('jenny')) score += 90;
      if (name.includes('guy') && !name.includes('desktop')) score += 85;

      // ── TIER 2: Google Natural Voices (Chrome / Android) ──
      if (name.includes('google')) score += 80;
      if (name.includes('female') || name.includes('us english') || name.includes('uk english')) score += 20;

      // ── TIER 3: Apple Natural Voices (iOS / macOS) ──
      if (name.includes('siri')) score += 90;
      if (name.includes('samantha')) score += 75;
      if (name.includes('karen') || name.includes('moira')) score += 60;

      // Premium / Enhanced markers
      if (name.includes('premium')) score += 50;
      if (name.includes('enhanced')) score += 40;

      // ── PENALIZE robotic Windows Desktop voices ──
      if (name.includes('desktop')) score -= 150;
      if (name.includes('david')) score -= 160;
      if (name.includes('mark') && name.includes('desktop')) score -= 150;
      if (name.includes('george')) score -= 100;
      if (name.includes('espeak')) score -= 200;
      if (name.includes('zira') && name.includes('desktop')) score -= 100;

      return score;
    };

    const sorted = [...langVoices].sort((a, b) => scoreVoice(b) - scoreVoice(a));
    return sorted[0] || null;
  }

  /**
   * Speak text clearly with natural human conversational cadence.
   * Cancels prior speech immediately to avoid overlapping audio.
   * Uses warm human-sounding rate/pitch and auto-retries voice on Windows.
   */
  public speak(text: string, onEnd?: () => void, lang?: string): void {
    const cleanText = text.replace(/[*#_`]/g, '').trim();
    if (!cleanText) {
      if (onEnd) onEnd();
      return;
    }

    const chosenLang = lang || this.currentLanguage || 'en-US';

    // Native Android / iOS TTS via @capacitor-community/text-to-speech
    if (Capacitor.isNativePlatform()) {
      const speakNative = (attempt = 0) => {
        TextToSpeech.speak({
          text: cleanText,
          lang: chosenLang,
          rate: 0.95,
          pitch: 1.05,
          volume: 1.0,
          category: 'playback', // Always audible for blind users even if Silent switch is ON
        })
          .then(() => {
            if (onEnd) setTimeout(onEnd, 150);
          })
          .catch((err) => {
            if (attempt < 1) {
              // Cold-start retry: Android TTS service may still be binding on launch
              setTimeout(() => speakNative(attempt + 1), 650);
              return;
            }
            console.warn('Native TTS error, falling back to Web Speech:', err);
            this.speakWeb(cleanText, onEnd, chosenLang);
          });
      };

      TextToSpeech.stop()
        .catch(() => {})
        .finally(() => speakNative(0));
      return;
    }

    this.speakWeb(cleanText, onEnd, chosenLang);
  }

  private speakWeb(cleanText: string, onEnd?: () => void, chosenLang?: string): void {
    if (!this.synth) {
      if (onEnd) onEnd();
      return;
    }

    // iOS Safari silently drops speechSynthesis calls before first user gesture without firing onerror
    if (!this.hasUserInteracted) {
      this.pendingGestureSpeech = { text: cleanText, onEnd, lang: chosenLang };
    }

    this.synth.cancel();

    const doSpeak = () => {
      if (!this.synth) { if (onEnd) onEnd(); return; }

      const utterance = new SpeechSynthesisUtterance(cleanText);
      const targetLang = chosenLang || this.currentLanguage;
      utterance.lang = targetLang;

      // Human-warm cadence: slightly slower + slightly warmer pitch
      // 0.92 rate sounds natural & easy to follow for blind users
      utterance.rate = 0.92;
      utterance.pitch = 1.08;  // slightly warmer/friendlier tone
      utterance.volume = 1.0;

      // Re-fetch voices fresh in case they loaded after app start
      if (this.voices.length === 0 && this.synth) {
        this.voices = this.synth.getVoices();
      }
      const bestVoice = this.getBestHumanVoice(targetLang);
      if (bestVoice) {
        utterance.voice = bestVoice;
        // Log selected voice for debug
        console.log('[Wezey Voice]', bestVoice.name, '| lang:', bestVoice.lang, '| local:', bestVoice.localService);
      }

      utterance.onend = () => {
        if (onEnd) {
          // Small delay so speech finishes completely before mic starts
          setTimeout(onEnd, 150);
        }
      };

      utterance.onerror = (e: any) => {
        console.warn('Speech error:', e?.error || e);
        if (e?.error === 'not-allowed' || e?.error === 'audio-busy') {
          this.pendingGestureSpeech = { text: cleanText, onEnd, lang: targetLang };
        }
        if (onEnd) onEnd();
      };

      if (this.synth.paused) {
        this.synth.resume();
      }
      this.synth.speak(utterance);
    };

    doSpeak();
  }

  public stopSpeaking(): void {
    if (Capacitor.isNativePlatform()) {
      TextToSpeech.stop().catch(() => {});
    }
    if (this.synth) {
      this.synth.cancel();
    }
  }

  /**
   * Play warm, pleasant acoustic earcon cues using Web Audio API
   */
  public playCue(type: 'mic_start' | 'mic_end' | 'shutter' | 'success' | 'alert' | 'tick'): void {
    if (!this.audioCtx) this.initAudioContext();
    if (!this.audioCtx) return;

    try {
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }

      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      if (type === 'mic_start') {
        // Soft warm ascending chime
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.14);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
      } else if (type === 'mic_end') {
        // Soft descending chime
        osc.type = 'sine';
        osc.frequency.setValueAtTime(783.99, now);
        osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.14);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
      } else if (type === 'shutter') {
        // Camera snap sound
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1000, now);
        osc.frequency.exponentialRampToValueAtTime(250, now + 0.08);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.09);
      } else if (type === 'success') {
        // Gentle major chord chime
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.08);
        osc.frequency.setValueAtTime(783.99, now + 0.16);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (type === 'alert') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.18);
      } else if (type === 'tick') {
        // Gentle, subtle 1-second timer pulse for blind users
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, now);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.start(now);
        osc.stop(now + 0.055);
      }
    } catch (e) {
      console.warn('Audio cue error:', e);
    }
  }

  /**
   * Listen to user speech with REAL-TIME interim streaming.
   * Words type live onto the screen as they are spoken.
   */
  public startListening(
    onResult: (text: string, isFinal: boolean) => void,
    onError?: (err: any) => void
  ): boolean {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRec) {
      if (onError) onError('Speech recognition not supported in browser');
      return false;
    }

    try {
      this.stopListening();
      this.recognition = new SpeechRec();
      this.recognition.continuous = true; // Keep listening continuously until user pauses
      this.recognition.interimResults = true; // Live real-time typing
      this.recognition.lang = this.currentLanguage;
      this.isListening = true;

      this.recognition.onstart = () => {
        this.playCue('mic_start');
      };

      this.recognition.onresult = (event: any) => {
        const finalChunks: string[] = [];
        const interimChunks: string[] = [];

        for (let i = 0; i < event.results.length; ++i) {
          const raw = (event.results[i]?.[0]?.transcript || '').trim();
          if (!raw) continue;

          if (event.results[i].isFinal) {
            const prev = finalChunks[finalChunks.length - 1];
            if (prev) {
              const prevLower = prev.toLowerCase();
              const rawLower = raw.toLowerCase();
              // Android WebView quirk: same multi-char chunk emitted twice or cumulative prefix repeated
              if (rawLower === prevLower && rawLower.length > 1) continue;
              if (rawLower.startsWith(prevLower) && rawLower.length > prevLower.length) {
                finalChunks[finalChunks.length - 1] = raw;
                continue;
              }
              if (prevLower.startsWith(rawLower) && prevLower.length > rawLower.length) {
                continue;
              }
            }
            finalChunks.push(raw);
          } else {
            const prevInterim = interimChunks[interimChunks.length - 1];
            if (prevInterim && prevInterim.toLowerCase() === raw.toLowerCase()) continue;
            interimChunks.push(raw);
          }
        }

        const finalTranscript = finalChunks.join(' ').trim();
        let interimTranscript = interimChunks.join(' ').trim();

        // Android WebView quirk: interim repeats what's already in finalTranscript
        if (finalTranscript && interimTranscript) {
          const fLower = finalTranscript.toLowerCase();
          const iLower = interimTranscript.toLowerCase();
          if (iLower === fLower || fLower.endsWith(iLower)) {
            interimTranscript = '';
          } else if (iLower.startsWith(fLower)) {
            interimTranscript = interimTranscript.slice(finalTranscript.length).trim();
          }
        }

        const combined = [finalTranscript, interimTranscript].filter(Boolean).join(' ').trim();
        const isFinal = Boolean(finalTranscript) && !interimTranscript;
        if (combined) {
          onResult(combined, isFinal);
        }
      };

      this.recognition.onerror = (event: any) => {
        if (event.error === 'no-speech') {
          // ignore momentary silence
          return;
        }
        this.isListening = false;
        console.warn('SpeechRecognition error:', event.error);
        if (onError) onError(event.error);
      };

      this.recognition.onend = () => {
        this.isListening = false;
        this.playCue('mic_end');
      };

      this.recognition.start();
      return true;
    } catch (e) {
      this.isListening = false;
      console.warn('SpeechRecognition start error:', e);
      if (onError) onError(e);
      return false;
    }
  }

  public stopListening(): void {
    if (this.recognition) {
      try {
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.stop();
      } catch (e) {
        // ignore
      }
      this.recognition = null;
    }
    this.isListening = false;
  }
}

export const speechEngine = new SpeechEngine();
