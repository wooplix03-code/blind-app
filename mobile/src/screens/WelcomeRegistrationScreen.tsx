import React, { useState, useEffect, useRef } from 'react';
import { speechEngine } from '../services/speechEngine';
import { api } from '../services/api';
import { analytics } from '../services/analytics';
import { TopNavBar } from '../components/TopNavBar';
import { User, Phone, Mail, Camera, CheckCircle2, Volume2, LogIn, Mic, Fingerprint } from 'lucide-react';
import { biometricAuth } from '../services/biometricAuth';

interface WelcomeRegistrationProps {
  onSuccess: (user: any, token?: string) => void;
  navigate?: (page: string) => void;
}

export const WelcomeRegistrationScreen: React.FC<WelcomeRegistrationProps> = ({ onSuccess }) => {
  const [view, setView] = useState<'welcome' | 'registration' | 'login'>('welcome');
  const [activeField, setActiveField] = useState<'name' | 'phone' | 'email' | 'auth_choice' | 'voice_enroll' | 'face' | null>('name');
  const [awaitingConfirmField, setAwaitingConfirmField] = useState<'name' | 'phone' | 'email' | null>(null);
  const [holdCountdown, setHoldCountdown] = useState<number | null>(null);

  // Registration Form State
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [preferredAuthMethod, setPreferredAuthMethod] = useState<'voice' | 'face' | 'pending'>('voice');
  const [voiceEnrolled, setVoiceEnrolled] = useState(false);
  const [faceEnrolled, setFaceEnrolled] = useState(false);
  const [capturedFaceImage, setCapturedFaceImage] = useState<string | null>(null);

  // Always-fresh refs so async voice/camera callbacks never submit stale empty strings
  const nameRef = useRef('');
  const phoneRef = useRef('');
  const emailRef = useRef('');
  const faceImageRef = useRef<string | null>(null);
  const voiceSampleRef = useRef<string>('');
  const preferredAuthRef = useRef<'voice' | 'face' | 'pending'>('voice');
  const authChoiceRetriesRef = useRef<number>(0);
  const isSubmittingRef = useRef(false);
  const activeFieldRef = useRef<'name' | 'phone' | 'email' | 'auth_choice' | 'voice_enroll' | 'face' | null>('name');
  const awaitingConfirmRef = useRef<'name' | 'phone' | 'email' | null>(null);

  const setFieldActive = (field: 'name' | 'phone' | 'email' | 'auth_choice' | 'voice_enroll' | 'face' | null) => {
    activeFieldRef.current = field;
    setActiveField(field);
  };
  const setAwaitingConfirm = (field: 'name' | 'phone' | 'email' | null) => {
    awaitingConfirmRef.current = field;
    setAwaitingConfirmField(field);
  };
  const updatePreferredAuth = (method: 'voice' | 'face' | 'pending') => {
    preferredAuthRef.current = method;
    setPreferredAuthMethod(method);
  };

  const updateName = (val: string) => {
    nameRef.current = val;
    setName(val);
  };
  const updatePhone = (val: string) => {
    phoneRef.current = val;
    setPhone(val);
  };
  const updateEmail = (val: string) => {
    emailRef.current = val;
    setEmail(val);
  };

  // Convert spoken phrases like "rahul at gmail dot com" into "rahul@gmail.com"
  const normalizeSpokenEmail = (raw: string): string => {
    return raw
      .toLowerCase()
      .replace(/\s+at\s+the\s+rate\s+/g, '@')
      .replace(/\s+at\s+/g, '@')
      .replace(/\s+dot\s+/g, '.')
      .replace(/\s+period\s+/g, '.')
      .replace(/\s+underscore\s+/g, '_')
      .replace(/\s+(dash|hyphen)\s+/g, '-')
      .replace(/\s+/g, '')
      .trim();
  };

  // Convert spoken phone numbers ("plus nine one double eight seven oh...") into "+918870..."
  const normalizeSpokenPhone = (raw: string): string => {
    const wordMap: Record<string, string> = {
      zero: '0', oh: '0', o: '0',
      one: '1', two: '2', to: '2', too: '2',
      three: '3', four: '4', for: '4',
      five: '5', six: '6', seven: '7',
      eight: '8', ate: '8', nine: '9',
    };
    const tokens = raw
      .toLowerCase()
      .replace(/\bplus\b/g, ' + ')
      .replace(/[^\da-z+\s]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    let out = '';
    let repeat = 1;
    for (const tok of tokens) {
      if (tok === 'double') { repeat = 2; continue; }
      if (tok === 'triple') { repeat = 3; continue; }
      if (tok === '+' && out.length === 0) {
        out += '+';
        repeat = 1;
        continue;
      }
      if (wordMap[tok] !== undefined) {
        out += wordMap[tok].repeat(repeat);
        repeat = 1;
        continue;
      }
      const digitsOnly = tok.replace(/[^\d+]/g, '');
      if (digitsOnly) {
        if (repeat > 1 && digitsOnly.length === 1) {
          out += digitsOnly.repeat(repeat);
        } else {
          out += digitsOnly;
        }
        repeat = 1;
      }
    }
    return out;
  };

  // Live Camera State
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const [captureCountdown, setCaptureCountdown] = useState<number | null>(null);
  const countdownRef = useRef<any>(null);
  const silenceTimerRef = useRef<any>(null);
  const silenceRetryRef = useRef<number>(0);

  // Login Form State (Voice Biometric & Face Verification — No OTP)
  const [loginPhone, setLoginPhone] = useState('');
  const [loginAuthStep, setLoginAuthStep] = useState<'phone' | 'voice_challenge' | 'face_verify'>('phone');
  const [loginChallengePhrase, setLoginChallengePhrase] = useState('');
  const [loginSpokenPhrase, setLoginSpokenPhrase] = useState('');
  const loginChallengeRef = useRef('');
  const loginPhoneRef = useRef('');
  const loginVideoRef = useRef<HTMLVideoElement | null>(null);
  const loginStreamRef = useRef<MediaStream | null>(null);

  // Voice Interaction State
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [statusSpeech, setStatusSpeech] = useState('Welcome to Wezey');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [alreadyRegisteredPhone, setAlreadyRegisteredPhone] = useState<string | null>(null);
  const [showServerBox, setShowServerBox] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState(() => api.getServerUrl());
  const [serverSavedNote, setServerSavedNote] = useState<string | null>(null);

  const lastTapRef = useRef<number>(0);
  const timeoutRef = useRef<any>(null);
  const hasSpokenWelcomeOnGestureRef = useRef<boolean>(false);
  const SHOW_FACE_RECOGNITION = false; // Hidden for now per client request (code preserved)
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const regHoldTimerRef = useRef<any>(null);
  const holdMaxTimerRef = useRef<any>(null);
  const holdCountdownIntervalRef = useRef<any>(null);
  const regHoldActiveRef = useRef<boolean>(false);
  const regTranscriptRef = useRef<string>('');
  const gestureStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const lastTouchTimeRef = useRef<number>(0);

  const resetRegistrationFields = () => {
    clearTimeout(silenceTimerRef.current);
    clearTimeout(regHoldTimerRef.current);
    clearTimeout(holdMaxTimerRef.current);
    clearInterval(holdCountdownIntervalRef.current);
    silenceRetryRef.current = 0;
    authChoiceRetriesRef.current = 0;
    regHoldActiveRef.current = false;
    regTranscriptRef.current = '';
    updateName('');
    updatePhone('');
    updateEmail('');
    voiceSampleRef.current = '';
    faceImageRef.current = null;
    setCapturedFaceImage(null);
    setVoiceEnrolled(false);
    setFaceEnrolled(false);
    updatePreferredAuth('voice');
    setFieldActive('name');
    setAwaitingConfirm(null);
    setHoldCountdown(null);
    setInterimText('');
    setIsListening(false);
    setErrorMessage(null);
    setAlreadyRegisteredPhone(null);
    stopCamera();
  };

  const scheduleFieldSilenceReminder = (field: 'name' | 'phone' | 'email' | 'voice_enroll', retryCount = 0) => {
    clearTimeout(silenceTimerRef.current);
    silenceRetryRef.current = retryCount;
    silenceTimerRef.current = setTimeout(() => {
      if (regHoldActiveRef.current || awaitingConfirmRef.current || isSubmittingRef.current) return;
      if (activeFieldRef.current !== field) return;

      if (retryCount < 3) {
        let prompt = 'Please hold on screen and tell us your name.';
        if (field === 'phone') prompt = 'Please hold on screen and tell us your phone number.';
        else if (field === 'email') prompt = 'Please hold on screen to tell us your email address. Optional.';
        else if (field === 'voice_enroll') prompt = 'Voice recognition. Please hold on screen and say: My voice is my password for Wezey.';
        setStatusSpeech(prompt);
        speechEngine.playCue('alert');
        speechEngine.speak(prompt, () => {
          scheduleFieldSilenceReminder(field, retryCount + 1);
        });
      } else {
        const goodbye = 'Thank you for using Wezey. Goodbye!';
        setStatusSpeech(goodbye);
        speechEngine.speak(goodbye, () => {
          resetRegistrationFields();
          setView('welcome');
          try {
            window.close();
          } catch {}
        });
      }
    }, 5000);
  };

  useEffect(() => {
    analytics.trackImpression(`welcome_view_${view}`, 'welcome');

    if (view === 'welcome') {
      resetRegistrationFields();
      const welcomeMsg = 'Welcome to Wezey. Tap anywhere once to Create Account, or double tap to Sign In.';
      setStatusSpeech(welcomeMsg);
      speechEngine.speak(welcomeMsg);
    } else if (view === 'registration') {
      speechEngine.stopSpeaking();
      resetRegistrationFields();
      // Immediately highlight Full Name field and speak exact welcome + hold instruction
      const welcomePrompt = 'Welcome to Wezey. To create an account, please hold on screen and tell us your name.';
      setStatusSpeech(welcomePrompt);
      setTimeout(() => nameInputRef.current?.focus(), 100);
      speechEngine.speak(welcomePrompt, () => {
        scheduleFieldSilenceReminder('name', 0);
      });
    } else if (view === 'login') {
      stopCamera();
      speechEngine.ensureMicAccess().then(() => {
        speechEngine.speak('Login page. Please tell us your registered phone number.', () => {
          startLoginVoiceInput();
        });
      });
    }

    return () => {
      speechEngine.stopListening();
      clearTimeout(timeoutRef.current);
      clearTimeout(silenceTimerRef.current);
      clearTimeout(regHoldTimerRef.current);
      clearTimeout(holdMaxTimerRef.current);
      clearInterval(holdCountdownIntervalRef.current);
      stopCamera();
    };
  }, [view]);

  // Cleanup camera stream
  const stopCamera = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setIsCameraActive(false);
  };

  /**
   * Start Live Webcam / Phone Camera for Face Recognition.
   * BLIND UX: Auto-captures after a voice countdown — no tap needed.
   */
  const startCamera = async () => {
    stopCamera();
    speechEngine.stopSpeaking();
    speechEngine.stopListening();
    setIsListening(false);
    setActiveField('face');
    setIsCameraActive(true);

    try {
      const constraints: MediaStreamConstraints = {
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      };

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (_err) {
        // Fallback for laptop webcams without facingMode
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }

      // ---- BLIND UX: Voice countdown then auto-capture ----
      speechEngine.speak(
        'Camera is on. Step 4: Face photo. Hold your phone about 30 centimetres from your face and look straight ahead. I will take your photo automatically. Get ready.',
        () => {
          // Speak countdown: 3 … 2 … 1 … then capture
          let count = 3;
          setCaptureCountdown(count);
          const tick = () => {
            if (count <= 0) {
              setCaptureCountdown(null);
              capturePhoto();
              return;
            }
            speechEngine.speak(String(count), () => {
              count--;
              setCaptureCountdown(count > 0 ? count : null);
              countdownRef.current = setTimeout(tick, 400);
            });
          };
          countdownRef.current = setTimeout(tick, 600);
        }
      );
    } catch (err) {
      console.error('Camera access error:', err);
      // Fallback: enroll via voice profile if no camera
      setFaceEnrolled(true);
      setIsCameraActive(false);
      speechEngine.speak(
        'Camera not available. No problem — your account will be secured with your voice profile instead. Continuing to final step.',
        () => { handleFieldComplete('face', 'voice_only'); }
      );
    }
  };

  // Cleanup countdown on unmount
  useEffect(() => {
    return () => { clearTimeout(countdownRef.current); };
  }, []);

  /**
   * Capture Real Photo from Video Stream
   * Called automatically after voice countdown — no tap needed for blind users.
   */
  const capturePhoto = () => {
    clearTimeout(countdownRef.current);
    setCaptureCountdown(null);

    if (!videoRef.current) {
      // No video — still mark as enrolled
      setFaceEnrolled(true);
      setIsCameraActive(false);
      proceedAfterFace();
      return;
    }
    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 480;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        faceImageRef.current = dataUrl;
        setCapturedFaceImage(dataUrl);
        setFaceEnrolled(true);
      }
    } catch (e) {
      console.warn('Canvas snapshot error:', e);
      setFaceEnrolled(true);
    }

    speechEngine.playCue('shutter');
    stopCamera();
    proceedAfterFace();
  };

  const proceedAfterFace = () => {
    speechEngine.speak(
      'Face photo captured. All done! I am now submitting your registration. Please wait a moment.',
      () => {
        setActiveField(null);
        // Auto-submit after face — blind user does not need to tap a button
        handleCompleteRegistration();
      }
    );
  };

  const handleWelcomeTap = () => {
    // On Web browsers, autoplay policy blocks voice before first tap.
    // Let the very first tap anywhere unlock & speak Welcome instructions without navigating away!
    if (!hasSpokenWelcomeOnGestureRef.current && !speechEngine.hasInteracted()) {
      hasSpokenWelcomeOnGestureRef.current = true;
      speechEngine.speak('Welcome to Wezey. Tap anywhere once to Create Account, or double tap to Sign In.');
      return;
    }
    hasSpokenWelcomeOnGestureRef.current = true;

    const now = Date.now();
    const DOUBLE_TAP_DELAY = 300;

    if (now - lastTapRef.current < DOUBLE_TAP_DELAY) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      speechEngine.playCue('success');
      speechEngine.speak('Opening Login.');
      setErrorMessage(null);
      setAlreadyRegisteredPhone(null);
      setView('login');
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => {
        speechEngine.playCue('success');
        speechEngine.speak('Starting registration.');
        setErrorMessage(null);
        setAlreadyRegisteredPhone(null);
        setView('registration');
      }, DOUBLE_TAP_DELAY);
    }
  };

  /**
   * Start Live Voice Speech Recognition for a specific field.
   */
  const startVoiceInput = async (field: 'name' | 'phone' | 'email' | 'face', retryAttempt = 0) => {
    clearTimeout(silenceTimerRef.current);
    silenceRetryRef.current = retryAttempt;

    if (field === 'face') {
      startCamera();
      return;
    }

    setActiveField(field);
    speechEngine.stopSpeaking();
    setErrorMessage(null);
    setAlreadyRegisteredPhone(null);

    let prompt = '';
    if (field === 'name') prompt = 'Please hold on screen and tell us your name.';
    else if (field === 'phone') prompt = 'Please hold on screen and tell us your phone number.';
    else if (field === 'email') prompt = 'Please hold on screen and tell us your email address.';

    setStatusSpeech(prompt);

    // Ensure mic permission upfront
    await speechEngine.ensureMicAccess();

    speechEngine.speak(prompt, () => {
      setIsListening(true);
      setInterimText('');
      let heardAnything = false;

      // 5-second silence timeout: re-prompt up to 3 times, then exit gracefully
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = setTimeout(() => {
        if (heardAnything) return;
        speechEngine.stopListening();
        setIsListening(false);
        const nextRetry = silenceRetryRef.current + 1;
        if (nextRetry < 3) {
          startVoiceInput(field, nextRetry);
        } else {
          const byeMsg = 'We have not heard from you, please try again later, thank you.';
          setStatusSpeech(byeMsg);
          speechEngine.speak(byeMsg, () => {
            try {
              const capApp = (window as any).Capacitor?.Plugins?.App;
              if (capApp?.exitApp) {
                capApp.exitApp();
                return;
              }
            } catch {
              // Web fallback: return to Welcome screen
            }
            setView('welcome');
          });
        }
      }, 5000);

      const started = speechEngine.startListening(
        (text, isFinal) => {
          heardAnything = true;
          clearTimeout(silenceTimerRef.current);
          setInterimText(text);

          if (field === 'name') updateName(text);
          else if (field === 'phone') updatePhone(normalizeSpokenPhone(text));
          else if (field === 'email') updateEmail(normalizeSpokenEmail(text));

          if (isFinal) {
            handleFieldComplete(field, text);
          }
        },
        (err) => {
          console.log('Voice capture error:', err);
          clearTimeout(silenceTimerRef.current);
          setIsListening(false);
        }
      );

      if (!started) {
        clearTimeout(silenceTimerRef.current);
        setIsListening(false);
      }
    });
  };

  const handleFieldComplete = (field: 'name' | 'phone' | 'email' | 'face', text: string) => {
    setIsListening(false);
    setInterimText('');
    setErrorMessage(null);

    if (field === 'name') {
      const cleanName = text.trim();
      if (!cleanName) {
        speechEngine.speak('I did not catch your name. Please tap Full Name or type your name.');
        return;
      }
      speechEngine.playCue('success');
      updateName(cleanName);
      speechEngine.speak(`Great! Your name is ${cleanName}. Now, Step 2: What is your phone number? Please say the digits clearly.`, () => {
        startVoiceInput('phone');
      });
    } else if (field === 'phone') {
      const cleanPhone = normalizeSpokenPhone(text);
      if (!cleanPhone || cleanPhone.replace(/[^\d]/g, '').length < 6) {
        speechEngine.speak('Please say or type a valid phone number with at least 6 digits.');
        return;
      }
      speechEngine.playCue('success');
      updatePhone(cleanPhone);
      speechEngine.speak(`Phone number saved. Now, Step 3: What is your email address? Say it slowly, for example: rahul at gmail dot com.`, () => {
        startVoiceInput('email');
      });
    } else if (field === 'email') {
      const cleanEmail = normalizeSpokenEmail(text);
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        updateEmail(cleanEmail);
        setErrorMessage('Email address looks incomplete. Say "name at gmail dot com" or edit it below.');
        speechEngine.speak('That email looked incomplete. Please edit your email or say it slowly like name at gmail dot com.');
        return;
      }
      speechEngine.playCue('success');
      updateEmail(cleanEmail);
      speechEngine.speak('Email address saved. Now for Step 4: I will take your face photo automatically. Please hold your phone in front of your face.', () => {
        startCamera();
      });
    } else if (field === 'face') {
      speechEngine.playCue('success');
      proceedAfterFace();
    }
  };

  const handleCompleteRegistration = async () => {
    if (isSubmittingRef.current) return;

    speechEngine.stopSpeaking();
    setErrorMessage(null);
    setAlreadyRegisteredPhone(null);

    // Always read live ref values (plus DOM fallback state) so async voice/camera callbacks never use stale/default values
    const regName = (nameRef.current || name).trim();
    const regPhone = (phoneRef.current || phone).replace(/[^\d+]/g, '').trim();
    const rawEmail = (emailRef.current || email).trim();
    const regEmail = rawEmail ? normalizeSpokenEmail(rawEmail) : '';
    const regFace = faceImageRef.current || capturedFaceImage;

    if (!regName) {
      const msg = 'Please enter or speak your Full Name before creating an account.';
      setErrorMessage(msg);
      speechEngine.speak(msg);
      return;
    }

    if (!regPhone || regPhone.replace(/[^\d]/g, '').length < 6) {
      const msg = 'Please enter or speak a valid Phone Number (at least 6 digits).';
      setErrorMessage(msg);
      speechEngine.speak(msg);
      return;
    }

    if (regEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail)) {
      const msg = 'Please enter a valid email address (for example: name@gmail.com).';
      setErrorMessage(msg);
      speechEngine.speak(msg);
      return;
    }

    isSubmittingRef.current = true;
    speechEngine.playCue('success');
    speechEngine.speak(`Creating account for ${regName}. Please wait...`);

    try {
      const chosenMethod = preferredAuthRef.current;
      const res = await api.voiceRegister({
        name: regName,
        phone_number: regPhone,
        email: regEmail || undefined,
        face_data: regFace || undefined,
        auth_method: chosenMethod,
        voice_phrase: voiceSampleRef.current || undefined,
      });

      speechEngine.speak(`Registration complete! Welcome to Wezey, ${res.user?.name || regName}. Opening your main menu now.`);
      analytics.trackEvent('registration_complete', { method: chosenMethod });
      onSuccess(res.user, res.token);
    } catch (err: any) {
      console.error('Registration error:', err);
      const rawMsg = err?.message || 'Registration failed. Please check your details and try again.';
      const lowerMsg = rawMsg.toLowerCase();
      const isAlreadyTaken =
        lowerMsg.includes('already') ||
        lowerMsg.includes('taken') ||
        lowerMsg.includes('registered') ||
        err?.status === 409;

      if (isAlreadyTaken) {
        setAlreadyRegisteredPhone(regPhone);
      }

      setErrorMessage(rawMsg);
      speechEngine.speak(
        isAlreadyTaken
          ? `${rawMsg} You can sign in instead with your phone number, or use different details.`
          : rawMsg
      );
    } finally {
      isSubmittingRef.current = false;
    }
  };

  const stopLoginCamera = () => {
    if (loginStreamRef.current) {
      loginStreamRef.current.getTracks().forEach((t) => t.stop());
      loginStreamRef.current = null;
    }
  };

  const startLoginVoiceInput = async (stepOverride?: 'phone' | 'voice_challenge') => {
    const activeStep = stepOverride || loginAuthStep;
    speechEngine.stopSpeaking();
    setErrorMessage(null);
    await speechEngine.ensureMicAccess();
    setIsListening(true);
    setInterimText('');

    speechEngine.startListening(
      (text, isFinal) => {
        setInterimText(text);
        if (activeStep === 'phone') {
          const digits = normalizeSpokenPhone(text);
          setLoginPhone(digits);
          loginPhoneRef.current = digits;
          if (isFinal) {
            handleLoginPhoneComplete(digits);
          }
        } else if (activeStep === 'voice_challenge') {
          setLoginSpokenPhrase(text);
          if (isFinal) {
            handleLoginVoiceChallengeComplete(text);
          }
        }
      },
      (err) => {
        console.log('Login voice error:', err);
        setIsListening(false);
      }
    );
  };

  const startLoginFaceVerification = async (cleanPhone: string, userName: string) => {
    setLoginAuthStep('face_verify');
    stopLoginCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      loginStreamRef.current = stream;
      setTimeout(() => {
        if (loginVideoRef.current) {
          loginVideoRef.current.srcObject = stream;
          loginVideoRef.current.play().catch(() => {});
        }
      }, 150);

      speechEngine.speak(
        `Welcome back, ${userName}. Please look at the camera and hold still for face verification. Capturing in 3, 2, 1.`,
        async () => {
          await new Promise((r) => setTimeout(r, 1200));
          let imageData = 'live_face_frame';
          if (loginVideoRef.current) {
            const canvas = document.createElement('canvas');
            canvas.width = loginVideoRef.current.videoWidth || 480;
            canvas.height = loginVideoRef.current.videoHeight || 360;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(loginVideoRef.current, 0, 0, canvas.width, canvas.height);
              imageData = canvas.toDataURL('image/jpeg', 0.85);
            }
          }
          stopLoginCamera();
          try {
            const res = await api.biometricLogin({
              phone_number: cleanPhone,
              auth_method: 'face',
              image_data: imageData,
            });
            speechEngine.playCue('success');
            speechEngine.speak(`Face verified. Welcome back, ${res.user?.name || userName}.`);
            onSuccess(res.user, res.token);
          } catch (err: any) {
            const msg = err?.message || 'Face did not match. Please try again in good lighting.';
            setErrorMessage(msg);
            speechEngine.playCue('alert');
            speechEngine.speak(msg);
          }
        }
      );
    } catch {
      const msg = 'Camera not available for face verification. Please allow camera access.';
      setErrorMessage(msg);
      speechEngine.playCue('alert');
      speechEngine.speak(msg);
    }
  };

  const handleLoginPhoneComplete = async (phoneNumber: string) => {
    setIsListening(false);
    const cleanPhone = normalizeSpokenPhone(phoneNumber).trim() || phoneNumber.replace(/[^\d+]/g, '').trim();
    if (!cleanPhone || cleanPhone.replace(/[^\d]/g, '').length < 6) {
      const msg = 'Please enter or speak a valid registered phone number.';
      setErrorMessage(msg);
      speechEngine.speak(msg);
      return;
    }

    speechEngine.playCue('success');
    setErrorMessage(null);
    setLoginPhone(cleanPhone);
    loginPhoneRef.current = cleanPhone;

    try {
      const methodRes = await api.getAuthMethod(cleanPhone);
      const userName = methodRes.name || 'User';
      const method = methodRes.auth_method || 'pending';

      if (method === 'voice') {
        const challenge = methodRes.challenge_phrase || 'blue river';
        setLoginChallengePhrase(challenge);
        loginChallengeRef.current = challenge;
        setLoginAuthStep('voice_challenge');
        speechEngine.speak(
          `Welcome back, ${userName}. Voice verification required. Please tap Speak and say: ${challenge}.`,
          () => startLoginVoiceInput('voice_challenge')
        );
      } else if (method === 'face') {
        await startLoginFaceVerification(cleanPhone, userName);
      } else {
        const res = await api.login(cleanPhone);
        speechEngine.speak(`Login successful. Welcome back, ${res.user?.name || userName}.`);
        onSuccess(res.user, res.token);
      }
    } catch (err: any) {
      const msg = err?.message || 'Phone not registered. Please check the number or register first.';
      setErrorMessage(msg);
      speechEngine.speak(msg);
    }
  };

  const handleLoginVoiceChallengeComplete = async (spoken: string) => {
    setIsListening(false);
    const cleanPhone = loginPhoneRef.current || loginPhone.replace(/[^\d+]/g, '').trim();
    const expected = loginChallengeRef.current || loginChallengePhrase;
    try {
      const res = await api.biometricLogin({
        phone_number: cleanPhone,
        auth_method: 'voice',
        spoken_phrase: spoken,
        expected_phrase: expected,
      });
      speechEngine.playCue('success');
      speechEngine.speak(`Voice verified. Welcome back, ${res.user?.name || 'to Wezey'}.`);
      onSuccess(res.user, res.token);
    } catch (err: any) {
      const msg = err?.message || `Voice phrase did not match. Please say: ${expected}.`;
      setErrorMessage(msg);
      speechEngine.playCue('alert');
      speechEngine.speak(msg);
    }
  };

  // ---------------- SCREEN 1: WELCOME SCREEN — Premium 2026 ----------------
  if (view === 'welcome') {
    return (
      <div
        onClick={handleWelcomeTap}
        className="screen-content-responsive"
        style={{
          position: 'relative',
          cursor: 'pointer',
          userSelect: 'none',
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          overflowY: 'auto',
          overflowX: 'hidden',
          background: 'var(--paper)',
        }}
      >
        {/* ---- Calm Deep Ink Header Card (flow container — never clips text) ---- */}
        <div
          style={{
            flexShrink: 0,
            background: 'linear-gradient(155deg, #16324F 0%, #1C456E 100%)',
            borderRadius: '0 0 2rem 2rem',
            padding: 'clamp(1.25rem, 3vh, 2.25rem) 1.5rem clamp(1.5rem, 3.5vh, 2.25rem)',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 10px 30px -10px rgba(22, 50, 79, 0.35)',
          }}
        >
          {/* ---- Header ---- */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: '11px',
                  background: 'rgba(255,255,255,0.14)',
                  border: '1.5px solid rgba(255,255,255,0.28)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span style={{ color: '#fff', fontFamily: "'Newsreader', Georgia, serif", fontSize: '20px', fontWeight: 600 }}>W</span>
              </div>
              <span style={{ fontFamily: "'Newsreader', Georgia, serif", fontSize: '1.6rem', fontWeight: 600, color: '#ffffff', letterSpacing: '-0.02em' }}>
                Wezey
              </span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                speechEngine.playCue('mic_start');
                speechEngine.speak(
                  'Welcome to Wezey. Tap anywhere once to Create Account, or double tap to Sign In.'
                );
              }}
              aria-label="Play Voice Instructions"
              style={{
                background: 'rgba(255,255,255,0.18)',
                border: '1.5px solid rgba(255,255,255,0.45)',
                borderRadius: '9999px',
                color: '#ffffff',
                padding: '0.4rem 0.85rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
            >
              <Volume2 size={15} />
              <span>Voice Guide</span>
            </button>
          </div>

          {/* ---- Hero Center — Voice Icon ---- */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              paddingTop: 'clamp(1.25rem, 3vh, 2rem)',
            }}
          >
            <div
              onClick={(e) => {
                e.stopPropagation();
                speechEngine.speak('Welcome to Wezey. The voice-first accessibility platform. Tap once to register. Double tap to log in.');
              }}
              style={{
                width: 'clamp(74px, 11vh, 96px)',
                height: 'clamp(74px, 11vh, 96px)',
                borderRadius: '24px',
                background: 'rgba(255,255,255,0.14)',
                border: '1.5px solid rgba(255,255,255,0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                cursor: 'pointer',
              }}
            >
              <Volume2 size={40} strokeWidth={1.9} />
            </div>

            <h1
              style={{
                fontFamily: "'Newsreader', Georgia, serif",
                fontSize: 'clamp(1.75rem, 4vw, 2.15rem)',
                fontWeight: 500,
                color: '#ffffff',
                textAlign: 'center',
                marginTop: 'clamp(0.85rem, 2vh, 1.25rem)',
                letterSpacing: '-0.02em',
                lineHeight: 1.15,
              }}
            >
              Welcome to Wezey
            </h1>
            <p
              style={{
                fontSize: '0.95rem',
                color: 'rgba(239,246,255,0.9)',
                textAlign: 'center',
                marginTop: '0.45rem',
                fontWeight: 400,
                maxWidth: '300px',
                lineHeight: 1.45,
              }}
            >
              Calm, voice-guided accessibility &amp; vision companion
            </p>
          </div>
        </div>

        {/* ---- Bottom Paper Actions ---- */}
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            padding: '1.5rem 1.75rem 2rem',
            gap: '0.9rem',
            maxWidth: '480px',
            width: '100%',
            margin: '0 auto',
          }}
        >
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '0.25rem' }}>
            {['Voice Guided', 'Camera Reading', 'Face Login', 'Accessible'].map((f) => (
              <span
                key={f}
                style={{
                  background: 'var(--card)',
                  border: '1px solid var(--border)',
                  borderRadius: '9999px',
                  padding: '0.3rem 0.75rem',
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  color: 'var(--ink-soft)',
                }}
              >
                {f}
              </span>
            ))}
          </div>

          {/* Register button */}
          <button
            className="wezey-primary-btn"
            onClick={(e) => {
              e.stopPropagation();
              speechEngine.playCue('success');
              speechEngine.speak('Starting registration.');
              setView('registration');
            }}
            style={{ width: '100%', fontSize: '1.08rem' }}
          >
            <User size={19} />
            Create Account
          </button>

          {/* Login button */}
          <button
            className="wezey-secondary-btn"
            onClick={(e) => {
              e.stopPropagation();
              speechEngine.playCue('success');
              speechEngine.speak('Opening login.');
              setView('login');
            }}
            style={{ width: '100%', fontSize: '1.04rem' }}
          >
            <LogIn size={18} />
            Sign In
          </button>

          <p
            style={{
              textAlign: 'center',
              fontSize: '0.8rem',
              color: 'var(--ink-soft)',
              fontWeight: 500,
              marginTop: '0.25rem',
            }}
          >
            Tap anywhere to register &bull; Double tap to sign in
          </p>

          <div
            onClick={(e) => e.stopPropagation()}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem' }}
          >
            <button
              type="button"
              onClick={() => setShowServerBox((s) => !s)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--ink-soft)',
                fontSize: '0.76rem',
                fontWeight: 600,
                textDecoration: 'underline',
                cursor: 'pointer',
              }}
            >
              {showServerBox ? 'Hide Server URL' : 'Server Connection Settings'}
            </button>

            {showServerBox && (
              <div
                className="craft-card"
                style={{
                  width: '100%',
                  padding: '0.75rem',
                  borderRadius: '0.9rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                }}
              >
                <input
                  type="url"
                  value={serverUrlInput}
                  onChange={(e) => setServerUrlInput(e.target.value)}
                  placeholder="http://192.168.1.9:8000/api/v1"
                  style={{
                    width: '100%',
                    padding: '0.45rem 0.65rem',
                    borderRadius: '0.6rem',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--paper)',
                    color: 'var(--ink)',
                    fontSize: '0.82rem',
                  }}
                />
                <div style={{ display: 'flex', gap: '0.45rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      api.setServerUrl(serverUrlInput);
                      setServerSavedNote(`Saved: ${api.getServerUrl()}`);
                    }}
                    className="wezey-primary-btn"
                    style={{ flex: 1, padding: '0.45rem 0.75rem', fontSize: '0.8rem' }}
                  >
                    Save URL
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      api.setServerUrl(null);
                      const defUrl = api.getServerUrl();
                      setServerUrlInput(defUrl);
                      setServerSavedNote(`Reset to: ${defUrl}`);
                    }}
                    className="wezey-secondary-btn"
                    style={{ padding: '0.45rem 0.75rem', fontSize: '0.8rem' }}
                  >
                    Reset
                  </button>
                </div>
                {serverSavedNote && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--wz-sage)', fontWeight: 600 }}>
                    {serverSavedNote}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------------- SCREEN: LOGIN SCREEN ----------------
  if (view === 'login') {
    return (
      <div className="screen-content-responsive" style={{ backgroundColor: 'var(--paper)' }}>
        <TopNavBar title="Sign In" showBack={true} onBack={() => setView('welcome')} />

        <div style={{ flex: 1, padding: '1.75rem', overflowY: 'auto', maxWidth: '580px', width: '100%', margin: '0 auto' }}>
          <h2 style={{ fontFamily: "'Newsreader', Georgia, serif", fontSize: '1.7rem', fontWeight: 600, color: 'var(--ink)', marginBottom: '0.4rem' }}>
            Sign into your account
          </h2>
          <p style={{ fontSize: '0.92rem', color: 'var(--ink-soft)', fontWeight: 500, marginBottom: '1.5rem' }}>
            Speak your phone number or tap to type.
          </p>

          <div
            onClick={() => startLoginVoiceInput('phone')}
            className="craft-card"
            style={{
              padding: '1.1rem 1.25rem',
              borderRadius: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '1rem',
              marginBottom: '1.1rem',
              cursor: 'pointer',
            }}
          >
            <div style={{ width: 42, height: 42, borderRadius: '12px', backgroundColor: 'var(--wz-sage-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Phone size={20} color="var(--wz-sage)" />
            </div>
            <input
              type="tel"
              aria-label="Login Phone Number"
              value={loginPhone}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setLoginPhone(e.target.value)}
              placeholder="Speak or enter phone number"
              style={{
                flex: 1,
                border: 'none',
                outline: 'none',
                fontSize: '1.1rem',
                fontWeight: 600,
                color: 'var(--ink)',
                backgroundColor: 'transparent',
              }}
            />
          </div>

          {loginAuthStep === 'voice_challenge' && (
            <div
              onClick={() => startLoginVoiceInput('voice_challenge')}
              className="craft-card"
              style={{
                padding: '1.1rem 1.25rem',
                borderRadius: '1rem',
                borderColor: 'var(--accent)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.6rem',
                marginBottom: '1.1rem',
                cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase' }}>
                Voice Verification — Say: &ldquo;{loginChallengePhrase}&rdquo;
              </div>
              <input
                type="text"
                value={loginSpokenPhrase}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => setLoginSpokenPhrase(e.target.value)}
                placeholder={`Tap & say "${loginChallengePhrase}"`}
                style={{
                  border: 'none',
                  outline: 'none',
                  fontSize: '1.08rem',
                  fontWeight: 600,
                  color: 'var(--ink)',
                  backgroundColor: 'transparent',
                }}
              />
            </div>
          )}

          {loginAuthStep === 'face_verify' && (
            <div
              style={{
                backgroundColor: '#0f172a',
                borderRadius: '1.25rem',
                padding: '1.25rem',
                marginBottom: '1.1rem',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.75rem',
                border: '2px solid #38bdf8',
              }}
            >
              <div style={{ color: '#ffffff', fontWeight: 700, fontSize: '0.98rem' }}>
                Face Verification — Hold Still
              </div>
              <div style={{ width: 180, height: 180, borderRadius: '50%', overflow: 'hidden', border: '3px solid #38bdf8' }}>
                <video ref={loginVideoRef} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
              </div>
            </div>
          )}

          {errorMessage && (
            <div style={{ color: '#BE123C', fontWeight: 700, fontSize: '0.92rem', marginBottom: '1rem' }}>
              {errorMessage}
            </div>
          )}
        </div>

        <div style={{ padding: '1.25rem 1.75rem', backgroundColor: 'var(--card)', borderTop: '1.5px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '0.65rem', alignItems: 'center' }}>
          <button
            onClick={() => {
              if (loginAuthStep === 'voice_challenge') {
                handleLoginVoiceChallengeComplete(loginSpokenPhrase);
              } else if (loginAuthStep === 'face_verify') {
                startLoginFaceVerification(loginPhoneRef.current || loginPhone, 'User');
              } else {
                handleLoginPhoneComplete(loginPhone);
              }
            }}
            className="wezey-primary-btn"
            style={{ width: '100%', maxWidth: '580px', margin: '0 auto' }}
          >
            {loginAuthStep === 'voice_challenge' ? 'Verify Voice' : loginAuthStep === 'face_verify' ? 'Retry Face Scan' : 'Continue'}
          </button>
          {biometricAuth.isEnabled() && biometricAuth.getSavedCredential() && (
            <button
              type="button"
              onClick={async () => {
                const saved = biometricAuth.getSavedCredential();
                if (!saved) return;
                speechEngine.speak('Place your finger on the sensor to sign in.');
                const res = await biometricAuth.authenticate('Sign in to Wezey');
                if (res.success) {
                  speechEngine.playCue('success');
                  onSuccess(saved.user, saved.token);
                } else {
                  setErrorMessage(res.error || 'Fingerprint sign-in failed.');
                  speechEngine.playCue('alert');
                  speechEngine.speak(res.error || 'Fingerprint sign-in failed.');
                }
              }}
              className="wezey-secondary-btn"
              style={{ width: '100%', maxWidth: '580px', margin: '0 auto' }}
            >
              <Fingerprint size={19} />
              Sign In with Fingerprint
            </button>
          )}
        </div>
      </div>
    );
  }

  const speakHoldPromptForField = (field: 'name' | 'phone' | 'email') => {
    let prompt = 'Please hold on screen and tell us your name.';
    if (field === 'phone') prompt = 'Please hold on screen and tell us your phone number.';
    else if (field === 'email') prompt = 'Please hold on screen to tell us your email address. Optional.';
    setStatusSpeech(prompt);
    speechEngine.speak(prompt, () => {
      scheduleFieldSilenceReminder(field, 0);
    });
  };

  const focusFieldInput = (field: 'name' | 'phone' | 'email') => {
    setTimeout(() => {
      if (field === 'name') nameInputRef.current?.focus();
      else if (field === 'phone') phoneInputRef.current?.focus();
      else if (field === 'email') emailInputRef.current?.focus();
    }, 80);
  };

  const enterAuthChoiceStep = () => {
    authChoiceRetriesRef.current = 0;
    if (!SHOW_FACE_RECOGNITION) {
      selectVoiceRecognition();
      return;
    }
    updatePreferredAuth('voice');
    setFieldActive('auth_choice');
    const prompt =
      'Do you prefer voice or face recognition? Hold on screen and say voice or face. You can also swipe down or tap the screen to switch.';
    setStatusSpeech(prompt);
    speechEngine.playCue('success');
    speechEngine.speak(prompt);
  };

  const selectVoiceRecognition = () => {
    stopCamera();
    updatePreferredAuth('voice');
    setFieldActive('voice_enroll');
    const prompt =
      'Voice recognition selected. To record your voice, please hold on screen and say: My voice is my password for Wezey.';
    setStatusSpeech(prompt);
    speechEngine.playCue('success');
    speechEngine.speak(prompt, () => {
      scheduleFieldSilenceReminder('voice_enroll', 0);
    });
  };

  const selectFaceRecognition = () => {
    updatePreferredAuth('face');
    setFieldActive('face');
    const prompt = 'Face recognition selected. Opening camera. Hold your phone in front of your face.';
    setStatusSpeech(prompt);
    speechEngine.playCue('success');
    speechEngine.speak(prompt, () => {
      startCamera();
    });
  };

  const toggleAuthMethodOnSwipeDown = () => {
    const currentMethod = preferredAuthRef.current;
    if (currentMethod === 'face') {
      selectVoiceRecognition();
    } else {
      selectFaceRecognition();
    }
  };

  const finalizeHoldRecording = () => {
    if (!regHoldActiveRef.current) return;
    regHoldActiveRef.current = false;
    clearTimeout(holdMaxTimerRef.current);
    clearInterval(holdCountdownIntervalRef.current);
    setHoldCountdown(null);

    speechEngine.stopListening();
    setIsListening(false);
    setInterimText('');

    const captured = regTranscriptRef.current.trim();
    const rawField = activeFieldRef.current;

    if (rawField === 'auth_choice') {
      const lower = captured.toLowerCase();
      if (lower.includes('voice')) {
        selectVoiceRecognition();
        return;
      }
      if (lower.includes('face')) {
        selectFaceRecognition();
        return;
      }

      authChoiceRetriesRef.current += 1;
      if (authChoiceRetriesRef.current >= 3) {
        updatePreferredAuth('pending');
        setFieldActive(null);
        const deferMsg = 'We will re-authenticate next time.';
        setStatusSpeech(deferMsg);
        speechEngine.playCue('success');
        speechEngine.speak(deferMsg, () => {
          handleCompleteRegistration();
        });
      } else {
        speechEngine.playCue('alert');
        const askAgain = 'Please say voice or face. Do you prefer voice or face recognition?';
        setStatusSpeech(askAgain);
        speechEngine.speak(askAgain);
      }
      return;
    }

    if (rawField === 'voice_enroll') {
      if (!captured) {
        speechEngine.playCue('alert');
        const retryVoice = 'I did not hear your voice sample. Hold on screen and say: My voice is my password for Wezey.';
        setStatusSpeech(retryVoice);
        speechEngine.speak(retryVoice);
        return;
      }
      voiceSampleRef.current = captured;
      setVoiceEnrolled(true);
      updatePreferredAuth('voice');
      speechEngine.playCue('success');
      const doneMsg = 'Voice sample saved! Completing your registration now.';
      setStatusSpeech(doneMsg);
      speechEngine.speak(doneMsg, () => {
        setFieldActive(null);
        handleCompleteRegistration();
      });
      return;
    }

    const field: 'name' | 'phone' | 'email' =
      rawField === 'phone' || rawField === 'email' ? rawField : 'name';

    if (!captured) {
      speechEngine.playCue('alert');
      const retryMsg =
        field === 'name'
          ? 'I did not hear your name. Please hold on screen and tell us your name.'
          : field === 'phone'
          ? 'I did not hear your phone number. Please hold on screen and tell us your phone number.'
          : 'I did not hear your email address. Please hold on screen to tell us your email address, or swipe right to complete registration.';
      setStatusSpeech(retryMsg);
      speechEngine.speak(retryMsg);
      return;
    }

    if (field === 'name') {
      updateName(captured);
      setAwaitingConfirm('name');
      speechEngine.playCue('success');
      const confirmMsg = `Your name is ${captured}. If correct, please swipe to your right. If not, please swipe to your left.`;
      setStatusSpeech(confirmMsg);
      speechEngine.speak(confirmMsg);
    } else if (field === 'phone') {
      const cleanPhone = normalizeSpokenPhone(captured);
      if (!cleanPhone || cleanPhone.replace(/[^\d]/g, '').length < 6) {
        updatePhone('');
        speechEngine.playCue('alert');
        const retryPhone = 'That phone number was not clear. Please hold on screen and tell us your phone number.';
        setStatusSpeech(retryPhone);
        speechEngine.speak(retryPhone);
        return;
      }
      updatePhone(cleanPhone);
      setAwaitingConfirm('phone');
      speechEngine.playCue('success');
      const spokenDigits = cleanPhone.split('').join(' ');
      const confirmMsg = `Your phone number is ${spokenDigits}. If correct, please swipe to your right. If not, please swipe to your left.`;
      setStatusSpeech(confirmMsg);
      speechEngine.speak(confirmMsg);
    } else if (field === 'email') {
      const cleanEmail = normalizeSpokenEmail(captured);
      updateEmail(cleanEmail);
      setAwaitingConfirm('email');
      speechEngine.playCue('success');
      const confirmMsg = `Your email address is ${cleanEmail}. If correct, please swipe to your right. If not, please swipe to your left.`;
      setStatusSpeech(confirmMsg);
      speechEngine.speak(confirmMsg);
    }
  };

  const handleSwipeRight = () => {
    speechEngine.stopSpeaking();
    const confirming = awaitingConfirmRef.current;
    const current = activeFieldRef.current;

    if (confirming === 'name') {
      setAwaitingConfirm(null);
      setFieldActive('phone');
      focusFieldInput('phone');
      speechEngine.playCue('success');
      speakHoldPromptForField('phone');
    } else if (confirming === 'phone') {
      setAwaitingConfirm(null);
      setFieldActive('email');
      focusFieldInput('email');
      speechEngine.playCue('success');
      speakHoldPromptForField('email');
    } else if (confirming === 'email' || current === 'email') {
      setAwaitingConfirm(null);
      enterAuthChoiceStep();
    }
  };

  const handleSwipeLeft = () => {
    speechEngine.stopSpeaking();
    const confirming = awaitingConfirmRef.current;
    if (!confirming) return;

    setAwaitingConfirm(null);
    if (confirming === 'name') updateName('');
    else if (confirming === 'phone') updatePhone('');
    else if (confirming === 'email') updateEmail('');

    setFieldActive(confirming);
    focusFieldInput(confirming);
    speechEngine.playCue('mic_start');
    speakHoldPromptForField(confirming);
  };

  // Full-screen Press & Hold (5s max auto-output) + Swipe Left/Right during Registration
  const handleRegHoldStart = (e: React.TouchEvent | React.MouseEvent) => {
    e.stopPropagation();
    if ('touches' in e) {
      lastTouchTimeRef.current = Date.now();
    } else if (Date.now() - lastTouchTimeRef.current < 600) {
      return; // Ignore synthetic mouse event after touch
    }

    const target = e.target as HTMLElement;
    if (target.tagName === 'BUTTON' || target.closest('button')) return;

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    gestureStartRef.current = { x: clientX, y: clientY, time: Date.now() };

    const field = activeFieldRef.current || 'name';
    if (field === 'face' || isCameraActive) return;
    // While awaiting swipe confirmation, don't start recording
    if (awaitingConfirmRef.current) return;

    regHoldActiveRef.current = false;
    regTranscriptRef.current = '';
    clearTimeout(regHoldTimerRef.current);

    regHoldTimerRef.current = setTimeout(async () => {
      if (regHoldActiveRef.current) return;
      regHoldActiveRef.current = true;
      clearTimeout(silenceTimerRef.current);
      speechEngine.stopSpeaking();
      await speechEngine.ensureMicAccess();
      setIsListening(true);
      setInterimText('');
      setHoldCountdown(5);
      speechEngine.playCue('mic_start');
      try { navigator.vibrate?.(40); } catch {}

      // 5-second countdown with audio tick + haptic pulse so blind users feel/hear every second
      let secondsLeft = 5;
      clearInterval(holdCountdownIntervalRef.current);
      holdCountdownIntervalRef.current = setInterval(() => {
        secondsLeft -= 1;
        if (secondsLeft > 0) {
          setHoldCountdown(secondsLeft);
          speechEngine.playCue('tick');
          try { navigator.vibrate?.(25); } catch {}
        }
      }, 1000);

      clearTimeout(holdMaxTimerRef.current);
      holdMaxTimerRef.current = setTimeout(() => {
        try { navigator.vibrate?.([60, 40, 60]); } catch {}
        finalizeHoldRecording();
      }, 5000);

      speechEngine.startListening(
        (text) => {
          regTranscriptRef.current = text;
          setInterimText(text);
          if (field === 'name') updateName(text);
          else if (field === 'phone') updatePhone(normalizeSpokenPhone(text));
          else if (field === 'email') updateEmail(normalizeSpokenEmail(text));
          // Do NOT cut off on isFinal while user is still holding — let them finish up to 5s or release
        },
        () => {
          // If recognition stops while still holding, keep ref intact until release or 5s timer
        }
      );
    }, 200);
  };

  const handleRegHoldEnd = (e: React.TouchEvent | React.MouseEvent) => {
    e.stopPropagation();
    if ('changedTouches' in e) {
      lastTouchTimeRef.current = Date.now();
    } else if (Date.now() - lastTouchTimeRef.current < 600) {
      return;
    }

    clearTimeout(regHoldTimerRef.current);

    if (gestureStartRef.current) {
      const clientX = 'changedTouches' in e ? e.changedTouches[0].clientX : e.clientX;
      const clientY = 'changedTouches' in e ? e.changedTouches[0].clientY : e.clientY;
      const deltaX = clientX - gestureStartRef.current.x;
      const deltaY = clientY - gestureStartRef.current.y;
      gestureStartRef.current = null;

      if (Math.abs(deltaY) > 55 && Math.abs(deltaY) > Math.abs(deltaX) && deltaY > 0) {
        const cur = activeFieldRef.current;
        if (cur === 'auth_choice' || cur === 'voice_enroll' || cur === 'face') {
          if (regHoldActiveRef.current) {
            regHoldActiveRef.current = false;
            clearTimeout(holdMaxTimerRef.current);
            clearInterval(holdCountdownIntervalRef.current);
            setHoldCountdown(null);
            speechEngine.stopListening();
            setIsListening(false);
          }
          toggleAuthMethodOnSwipeDown();
          return;
        }
      }

      if (Math.abs(deltaX) > 50 && Math.abs(deltaX) > Math.abs(deltaY)) {
        if (regHoldActiveRef.current) {
          regHoldActiveRef.current = false;
          clearTimeout(holdMaxTimerRef.current);
          clearInterval(holdCountdownIntervalRef.current);
          setHoldCountdown(null);
          speechEngine.stopListening();
          setIsListening(false);
        }
        if (deltaX > 0) {
          handleSwipeRight();
        } else {
          handleSwipeLeft();
        }
        return;
      }
    }

    if (regHoldActiveRef.current) {
      finalizeHoldRecording();
    }
  };

  // ---------------- SCREEN 2: REGISTRATION SCREEN (WITH REAL CAMERA & LIVE MIC) ----------------
  return (
    <div
      className="screen-content-responsive"
      style={{ backgroundColor: 'var(--paper)' }}
      onTouchStart={handleRegHoldStart}
      onTouchEnd={handleRegHoldEnd}
      onMouseDown={handleRegHoldStart}
      onMouseUp={handleRegHoldEnd}
    >
      <TopNavBar
        title="Registration"
        showBack={true}
        onBack={() => { stopCamera(); setView('welcome'); }}
      />

      <div style={{ flex: 1, padding: '1.5rem', overflowY: 'auto', maxWidth: '640px', width: '100%', margin: '0 auto' }}>
        <h2 style={{ fontFamily: "'Newsreader', Georgia, serif", fontSize: '1.65rem', fontWeight: 600, color: 'var(--ink)', marginBottom: '0.3rem' }}>
          Please share a few details.
        </h2>
        <p style={{ fontSize: '0.9rem', color: 'var(--ink-soft)', fontWeight: 500, marginBottom: '1.25rem' }}>
          {statusSpeech}
        </p>

        {/* Live Audio Input Visualizer Banner */}
        <div
          onClick={() => {
            if (activeField === 'auth_choice') enterAuthChoiceStep();
            else if (activeField === 'voice_enroll') selectVoiceRecognition();
            else startVoiceInput(activeField || 'name');
          }}
          className="craft-card"
          style={{
            padding: '1rem 1.25rem',
            backgroundColor: isListening ? 'var(--wz-terracotta-bg)' : 'var(--card)',
            borderRadius: '1.15rem',
            border: isListening ? '2px solid #B45309' : '1.5px solid var(--border)',
            marginBottom: awaitingConfirmField ? '0.85rem' : '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            cursor: 'pointer',
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '12px',
              backgroundColor: isListening ? '#B45309' : 'var(--card-muted)',
              color: isListening ? '#ffffff' : 'var(--ink)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              fontWeight: 800,
              fontSize: '1.05rem',
            }}
          >
            {isListening && holdCountdown !== null ? `${holdCountdown}s` : <Mic size={22} />}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: isListening ? 'var(--wz-terracotta)' : 'var(--ink-soft)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {isListening
                ? holdCountdown !== null
                  ? `Recording (${holdCountdown}s max) — speak now`
                  : 'Microphone active — speak now'
                : awaitingConfirmField
                ? 'Swipe Right to confirm • Swipe Left to re-enter'
                : 'Hold anywhere on screen to speak (5s max)'}
            </div>
            <div style={{ fontSize: '1.08rem', fontWeight: 700, color: 'var(--ink)' }}>
              {interimText || (isListening ? 'Listening to your voice...' : 'Press & hold anywhere on screen')}
            </div>
          </div>
        </div>

        {/* Swipe Confirmation Banner */}
        {awaitingConfirmField && (
          <div
            style={{
              padding: '0.9rem 1rem',
              borderRadius: '1.1rem',
              backgroundColor: 'var(--accent-soft)',
              border: '2px solid var(--accent)',
              marginBottom: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              onClick={handleSwipeLeft}
              style={{
                flex: 1,
                minWidth: '120px',
                padding: '0.6rem 0.9rem',
                borderRadius: '9999px',
                border: '1.5px solid #dc2626',
                backgroundColor: '#fef2f2',
                color: '#b91c1c',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
              }}
            >
              ← Swipe Left (Retry)
            </button>
            <button
              type="button"
              onClick={handleSwipeRight}
              style={{
                flex: 1,
                minWidth: '120px',
                padding: '0.6rem 0.9rem',
                borderRadius: '9999px',
                border: 'none',
                backgroundColor: 'var(--accent)',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
              }}
            >
              {awaitingConfirmField === 'email' ? 'Swipe Right (Complete) →' : 'Swipe Right (Next) →'}
            </button>
          </div>
        )}

        {/* Real Live Camera Modal / Viewport for Face Recognition */}
        {isCameraActive && (
          <div
            style={{
              backgroundColor: '#0f172a',
              borderRadius: '1.5rem',
              overflow: 'hidden',
              marginBottom: '1.5rem',
              border: '3px solid #0284c7',
              boxShadow: '0 12px 35px rgba(2, 132, 199, 0.3)',
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '1.5rem 1rem',
            }}
          >
            <div style={{ color: '#ffffff', fontWeight: 800, fontSize: '1.1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Camera size={22} color="#38bdf8" />
              <span>Face Recognition — Auto Capture</span>
            </div>

            {/* Circular Camera Preview with Face Scan Ring */}
            <div
              style={{
                width: 220,
                height: 220,
                borderRadius: '50%',
                overflow: 'hidden',
                position: 'relative',
                border: '4px solid #38bdf8',
                boxShadow: '0 0 25px rgba(56, 189, 248, 0.5)',
                backgroundColor: '#000000',
              }}
            >
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transform: 'scaleX(-1)', // Mirror selfie
                }}
              />
              {/* Scan Line Animation */}
              <div
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: 0,
                  right: 0,
                  height: 2,
                  backgroundColor: '#38bdf8',
                  boxShadow: '0 0 10px #38bdf8',
                }}
              />
              {/* Countdown overlay — big number for partially sighted */}
              {captureCountdown !== null && (
                <div style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'rgba(0,0,0,0.45)',
                }}>
                  <span style={{
                    fontSize: '5rem',
                    fontWeight: 900,
                    color: '#38bdf8',
                    textShadow: '0 0 30px #38bdf8',
                    lineHeight: 1,
                  }}>{captureCountdown}</span>
                </div>
              )}
            </div>

            <p style={{ color: '#94a3b8', fontSize: '0.95rem', fontWeight: 600, textAlign: 'center', marginTop: '1rem' }}>
              {captureCountdown !== null
                ? `📸 Auto-capture in ${captureCountdown}...`
                : 'Hold your phone in front of your face. Photo will be taken automatically.'}
            </p>
            {/* Manual tap fallback for sighted users */}
            <button
              onClick={capturePhoto}
              style={{
                marginTop: '1rem',
                backgroundColor: 'rgba(2,132,199,0.3)',
                color: '#ffffff',
                border: '1.5px solid #38bdf8',
                borderRadius: '9999px',
                padding: '0.6rem 1.5rem',
                fontSize: '0.9rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
              }}
            >
              <Camera size={16} />
              Tap to capture now
            </button>
          </div>
        )}

        {/* 4 Accessible Input Cards — keyboard typing & voice capture synced */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {/* 1. Full Name */}
          <div
            onClick={() => startVoiceInput('name')}
            style={{
              backgroundColor: 'var(--card)',
              borderRadius: '18px',
              padding: '1rem 1.2rem',
              border: activeField === 'name' ? '3px solid #dc2626' : '1.5px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              boxShadow: activeField === 'name' ? '0 0 0 5px rgba(220, 38, 38, 0.20)' : 'var(--shadow-sm)',
              cursor: 'pointer',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flex: 1 }}>
              <User size={24} color="var(--ink-soft)" strokeWidth={2.1} />
              <input
                ref={nameInputRef}
                type="text"
                aria-label="Full Name"
                value={name}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => updateName(e.target.value)}
                placeholder="Full Name"
                style={{
                  border: 'none',
                  outline: 'none',
                  fontSize: '1.1rem',
                  fontWeight: 700,
                  color: 'var(--ink)',
                  width: '100%',
                  backgroundColor: 'transparent',
                }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
              {name.trim() && (
                <CheckCircle2 size={24} color="#16a34a" fill="#22c55e" stroke="#ffffff" />
              )}
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); startVoiceInput('name'); }}
                style={{
                  background: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  border: '1px solid rgba(11, 79, 138, 0.16)',
                  borderRadius: '9999px',
                  padding: '0.4rem 0.85rem',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  cursor: 'pointer',
                }}
              >
                <Mic size={14} /> Speak
              </button>
            </div>
          </div>

          {/* 2. Phone Number */}
          <div
            onClick={() => startVoiceInput('phone')}
            style={{
              backgroundColor: 'var(--card)',
              borderRadius: '18px',
              padding: '1rem 1.2rem',
              border: activeField === 'phone' ? '3px solid #dc2626' : '1.5px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              boxShadow: activeField === 'phone' ? '0 0 0 5px rgba(220, 38, 38, 0.20)' : 'var(--shadow-sm)',
              cursor: 'pointer',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flex: 1 }}>
              <Phone size={24} color="var(--ink-soft)" strokeWidth={2.1} />
              <input
                ref={phoneInputRef}
                type="tel"
                aria-label="Phone Number"
                value={phone}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => updatePhone(e.target.value)}
                placeholder="Phone Number (e.g. +919876543210)"
                style={{
                  border: 'none',
                  outline: 'none',
                  fontSize: '1.1rem',
                  fontWeight: 700,
                  color: 'var(--ink)',
                  width: '100%',
                  backgroundColor: 'transparent',
                }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
              {phone.replace(/[^\d]/g, '').length >= 6 && (
                <CheckCircle2 size={24} color="#16a34a" fill="#22c55e" stroke="#ffffff" />
              )}
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); startVoiceInput('phone'); }}
                style={{
                  background: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  border: '1px solid rgba(11, 79, 138, 0.16)',
                  borderRadius: '9999px',
                  padding: '0.4rem 0.85rem',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  cursor: 'pointer',
                }}
              >
                <Mic size={14} /> Speak
              </button>
            </div>
          </div>

          {/* 3. Email Address */}
          <div
            onClick={() => startVoiceInput('email')}
            style={{
              backgroundColor: 'var(--card)',
              borderRadius: '18px',
              padding: '1rem 1.2rem',
              border: activeField === 'email' ? '3px solid #dc2626' : '1.5px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              boxShadow: activeField === 'email' ? '0 0 0 5px rgba(220, 38, 38, 0.20)' : 'var(--shadow-sm)',
              cursor: 'pointer',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flex: 1 }}>
              <Mail size={24} color="var(--ink-soft)" strokeWidth={2.1} />
              <input
                ref={emailInputRef}
                type="email"
                aria-label="Email Address"
                value={email}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => updateEmail(e.target.value)}
                placeholder="Email Address (optional)"
                style={{
                  border: 'none',
                  outline: 'none',
                  fontSize: '1.1rem',
                  fontWeight: 700,
                  color: 'var(--ink)',
                  width: '100%',
                  backgroundColor: 'transparent',
                }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
              {/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && (
                <CheckCircle2 size={24} color="#16a34a" fill="#22c55e" stroke="#ffffff" />
              )}
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); startVoiceInput('email'); }}
                style={{
                  background: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  border: '1px solid rgba(11, 79, 138, 0.16)',
                  borderRadius: '9999px',
                  padding: '0.4rem 0.85rem',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  cursor: 'pointer',
                }}
              >
                <Mic size={14} /> Speak
              </button>
            </div>
          </div>

          {/* 4. Recognition Method (Voice Default / Swipe Down or Tap for Face) */}
          <div
            style={{
              backgroundColor: 'var(--card)',
              borderRadius: '18px',
              padding: '1rem 1.2rem',
              border: activeField === 'auth_choice' || activeField === 'voice_enroll' ? '3px solid #dc2626' : '1.5px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              boxShadow: activeField === 'auth_choice' || activeField === 'voice_enroll' ? '0 0 0 5px rgba(220, 38, 38, 0.20)' : 'var(--shadow-sm)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--ink)' }}>
                Recognition Method (Optional)
              </span>
              {voiceEnrolled && (
                <CheckCircle2 size={22} color="#16a34a" fill="#22c55e" stroke="#ffffff" />
              )}
            </div>
            <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); selectVoiceRecognition(); }}
                style={{
                  flex: 1,
                  minWidth: '120px',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '9999px',
                  border: preferredAuthMethod === 'voice' ? '2px solid var(--accent)' : '1.5px solid var(--border)',
                  backgroundColor: preferredAuthMethod === 'voice' ? 'var(--accent-soft)' : 'var(--paper)',
                  color: preferredAuthMethod === 'voice' ? 'var(--accent)' : 'var(--ink)',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                Voice Recognition
              </button>
              {SHOW_FACE_RECOGNITION && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); selectFaceRecognition(); }}
                  style={{
                    flex: 1,
                    minWidth: '120px',
                    padding: '0.55rem 0.85rem',
                    borderRadius: '9999px',
                    border: preferredAuthMethod === 'face' ? '2px solid var(--accent)' : '1.5px solid var(--border)',
                    backgroundColor: preferredAuthMethod === 'face' ? 'var(--accent-soft)' : 'var(--paper)',
                    color: preferredAuthMethod === 'face' ? 'var(--accent)' : 'var(--ink)',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  Face Recognition
                </button>
              )}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-soft)', fontWeight: 500 }}>
              {SHOW_FACE_RECOGNITION
                ? 'Hold & say "Voice" or "Face" • Swipe down to switch'
                : 'Hold anywhere on screen and say: My voice is my password for Wezey'}
            </div>
          </div>

          {/* 5. Face Recognition (Hidden for now — code preserved) */}
          {SHOW_FACE_RECOGNITION && <div
            onClick={startCamera}
            style={{
              backgroundColor: 'var(--card)',
              borderRadius: '18px',
              padding: '1rem 1.2rem',
              border: activeField === 'face' || isCameraActive ? '2px solid var(--accent)' : '1.5px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              boxShadow: 'var(--shadow-sm)',
              cursor: 'pointer',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flex: 1 }}>
              <Camera size={24} color="var(--ink-soft)" strokeWidth={2.1} />
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--ink)' }}>
                  Face Recognition
                </span>
                {capturedFaceImage && (
                  <img
                    src={capturedFaceImage}
                    alt="Captured"
                    style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', border: '2px solid #22c55e' }}
                  />
                )}
              </div>
            </div>
            {faceEnrolled ? (
              <CheckCircle2 size={24} color="#16a34a" fill="#22c55e" stroke="#ffffff" />
            ) : (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); startCamera(); }}
                style={{
                  background: 'var(--accent)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '9999px',
                  padding: '0.45rem 0.9rem',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  cursor: 'pointer',
                }}
              >
                <Camera size={14} /> Open Camera
              </button>
            )}
          </div>}
        </div>

        {errorMessage && (
          <div
            role="alert"
            style={{
              marginTop: '1rem',
              padding: '0.9rem 1.1rem',
              borderRadius: '14px',
              backgroundColor: '#fef2f2',
              border: '1.5px solid #fecaca',
              color: '#991b1b',
              fontWeight: 600,
              fontSize: '0.92rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
            }}
          >
            <div>⚠️ {errorMessage}</div>
            {alreadyRegisteredPhone && (
              <button
                type="button"
                onClick={() => {
                  setLoginPhone(alreadyRegisteredPhone);
                  setErrorMessage(null);
                  setAlreadyRegisteredPhone(null);
                  setView('login');
                }}
                style={{
                  alignSelf: 'flex-start',
                  backgroundColor: 'var(--accent)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '9999px',
                  padding: '0.45rem 1rem',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Sign In with {alreadyRegisteredPhone}
              </button>
            )}
          </div>
        )}
      </div>

      <div style={{ padding: '1.1rem 1.5rem', backgroundColor: 'var(--card)', borderTop: '1.5px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '0.6rem', alignItems: 'center' }}>
        <button
          onClick={handleCompleteRegistration}
          className="wezey-primary-btn"
          style={{ width: '100%', maxWidth: '640px', margin: '0 auto' }}
        >
          Complete Registration
        </button>
        <button
          type="button"
          onClick={() => { stopCamera(); setErrorMessage(null); setView('login'); }}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--accent)',
            fontSize: '0.9rem',
            fontWeight: 700,
            cursor: 'pointer',
            padding: '0.25rem 0.5rem',
          }}
        >
          Already have an account? Sign In
        </button>
      </div>
    </div>
  );
};
