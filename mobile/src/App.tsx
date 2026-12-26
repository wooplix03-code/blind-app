import { useState, useEffect } from 'react';
import { GlobalGestureOverlay } from './components/GlobalGestureOverlay';
import { WelcomeRegistrationScreen } from './screens/WelcomeRegistrationScreen';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { SocialFeedScreen } from './screens/SocialFeedScreen';
import { FriendsScreen } from './screens/FriendsScreen';
import { AlbumScreen } from './screens/AlbumScreen';
import { PostSearchScreen } from './screens/PostSearchScreen';
import { CreatePostScreen } from './screens/CreatePostScreen';
import { AskQuestionsScreen } from './screens/AskQuestionsScreen';
import { VisualizationScreen } from './screens/VisualizationScreen';
import { UserProfileScreen } from './screens/UserProfileScreen';
import { speechEngine } from './services/speechEngine';
import { api } from './services/api';
import { analytics } from './services/analytics';
import { biometricAuth } from './services/biometricAuth';
import { Fingerprint } from 'lucide-react';

export function App() {
  const [currentUser, setCurrentUser] = useState<any>(() => api.getUser());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => !!(api.getToken() || api.getUser()));
  const [biometricLocked, setBiometricLocked] = useState<boolean>(() => {
    const hasSession = !!(api.getToken() || api.getUser());
    return hasSession && biometricAuth.isEnabled();
  });
  const [biometricError, setBiometricError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState<string>(() => {
    return (api.getToken() || api.getUser()) ? 'menu' : 'welcome';
  });
  const [albumUserId, setAlbumUserId] = useState<number | undefined>(undefined);
  const [currentLanguage, setCurrentLanguage] = useState<string>(() => {
    try {
      return window.localStorage?.getItem('wezey_lang') === 'ms' ? 'ms' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    analytics.trackScreen(currentPage);
  }, [currentPage]);

  // Persistent session: Verify in background without auto-logout on network/page refresh
  useEffect(() => {
    // Wake up Render free-tier backend silently on app launch
    const base = api.getServerUrl();
    if (base.startsWith('http')) {
      fetch(`${base}/system/openai-status`).catch(() => {});
    }

    const token = api.getToken();
    const savedUser = api.getUser();

    if (token || savedUser) {
      setIsAuthenticated(true);
      if (savedUser) {
        setCurrentUser(savedUser);
      }

      // If user was on welcome screen but is already logged in, navigate directly to menu
      setCurrentPage((prev) => (prev === 'welcome' ? 'menu' : prev));

      // Quiet background refresh of profile data
      if (token) {
        api.getProfile()
          .then((res) => {
            if (res.user || res.id) {
              const userData = res.user || res;
              api.setUser(userData);
              setCurrentUser(userData);
            }
          })
          .catch((err) => {
            // Only log out if server explicitly returned 401 Unauthorized
            // On offline, network delay, or server reload, NEVER log out automatically
            if (err?.status === 401) {
              console.warn('Session expired by server (401).');
              handleLogout();
            } else {
              console.log('Background sync skipped, persistent session kept active.');
            }
          });
      }
    } else {
      setIsAuthenticated(false);
      setCurrentUser(null);
      setCurrentPage('welcome');
    }
  }, []);

  const triggerBiometricUnlock = async () => {
    setBiometricError(null);
    speechEngine.speak('Wezey is locked. Place your finger on the sensor to unlock.');
    const res = await biometricAuth.authenticate('Unlock Wezey');
    if (res.success) {
      speechEngine.playCue('success');
      setBiometricLocked(false);
      speechEngine.speak(`Unlocked. Welcome back, ${currentUser?.name || ''}.`);
    } else {
      setBiometricError(res.error || 'Fingerprint verification failed. Tap to try again.');
      speechEngine.playCue('alert');
      speechEngine.speak('Fingerprint not recognized. Tap Unlock with Fingerprint to try again.');
    }
  };

  useEffect(() => {
    if (biometricLocked && isAuthenticated) {
      triggerBiometricUnlock();
    }
  }, [biometricLocked, isAuthenticated]);

  const handleLogout = async () => {
    await api.logout();
    setIsAuthenticated(false);
    setBiometricLocked(false);
    setCurrentUser(null);
    setCurrentPage('welcome');
    speechEngine.speak('You have been logged out. Welcome to Wezey.');
  };

  const navigate = (page: string) => {
    speechEngine.stopSpeaking();

    // Instagram-style strict security guard: unauthenticated users cannot access any menu or features
    if (!isAuthenticated && page !== 'welcome' && page !== 'register' && page !== 'login') {
      speechEngine.speak('Access restricted. Please register or log in first to use Wezey.');
      setCurrentPage('welcome');
      return;
    }

    if (page === 'logout') {
      handleLogout();
      return;
    }
    if (page === 'language') {
      handleLanguageToggle();
      return;
    }

    if (page === 'back') {
      handleSwipeLeft();
      return;
    }
    if (page === 'next') {
      handleSwipeRight();
      return;
    }

    // Normalize route aliases & album:<userId> deep links
    if (page.startsWith('album:')) {
      const targetId = Number(page.split(':')[1]);
      setAlbumUserId(Number.isFinite(targetId) && targetId > 0 ? targetId : undefined);
      setCurrentPage('album');
      return;
    }

    const routeMap: Record<string, string> = {
      ask: 'ask-questions',
      visual: 'visualization',
      social: 'feed',
    };
    const resolved = routeMap[page] || page;
    if (resolved === 'album') {
      setAlbumUserId(undefined);
    }
    setCurrentPage(resolved);
  };

  const handleSwipeLeft = () => {
    if (!isAuthenticated) {
      speechEngine.speak('Please register or log in first.');
      return;
    }
    analytics.trackEvent('gesture_navigation', { direction: 'left', from_screen: currentPage });

    // Main Menu -> Social Page. Social sub-pages -> Social Page.
    // Do NOT override swipes inside Create Post (Step 2 uses Swipe Left to Tag, Step 4 to regenerate caption).
    if (currentPage === 'create-post') {
      return;
    }
    if (currentPage === 'menu') {
      speechEngine.speak('Opening Social Page.');
      setCurrentPage('feed');
    } else if (
      currentPage === 'album' ||
      currentPage === 'friends' ||
      currentPage === 'search-posts'
    ) {
      speechEngine.speak('Returning to Social Feed.');
      setCurrentPage('feed');
    } else {
      speechEngine.speak('Returning to Main Menu.');
      setCurrentPage('menu');
    }
  };

  const handleSwipeRight = () => {
    if (!isAuthenticated) {
      speechEngine.speak('Please register or log in first.');
      return;
    }

    // Do NOT override swipes inside Create Post (it manages Steps 2/3/4 internally).
    if (currentPage === 'create-post') {
      return;
    }
    // Only allow Swipe Right on Main Menu (-> Ask Questions) and Social Feed (-> Create Post)
    if (currentPage === 'feed') {
      analytics.trackEvent('gesture_navigation', { direction: 'right', from_screen: currentPage });
      speechEngine.playCue('success');
      speechEngine.speak('Opening Create Post.');
      setCurrentPage('create-post');
    } else if (currentPage === 'menu') {
      analytics.trackEvent('gesture_navigation', { direction: 'right', from_screen: currentPage });
      speechEngine.playCue('success');
      speechEngine.speak('Opening Ask Questions.');
      setCurrentPage('ask-questions');
    }
  };

  const handleSwipeUp = () => {
    if (!isAuthenticated) {
      speechEngine.speak('Please register or log in first.');
      return;
    }
    // Only allow Swipe Up to Visualize from Main Menu — never jump out of other product pages
    if (currentPage !== 'menu') return;
    speechEngine.playCue('success');
    speechEngine.speak('Opening Visualization Page.');
    setCurrentPage('visualization');
  };

  // Keep React language state & speechEngine synced whenever currentUser profile loads
  useEffect(() => {
    const profileLang =
      currentUser?.preference?.current_language ||
      currentUser?.current_language ||
      currentUser?.preferred_language;
    if (profileLang === 'ms' || profileLang === 'en') {
      setCurrentLanguage(profileLang);
      speechEngine.setLanguage(profileLang);
    }
  }, [currentUser]);

  // Swipe Down to change language between Malay and English
  const handleLanguageToggle = () => {
    const nextLang = currentLanguage === 'en' ? 'ms' : 'en';
    setCurrentLanguage(nextLang);
    speechEngine.setLanguage(nextLang);

    if (nextLang === 'ms') {
      speechEngine.speak('Bahasa ditukar ke Bahasa Melayu.');
    } else {
      speechEngine.speak('Language changed to English.');
    }

    if (currentUser) {
      api.updateLanguage(nextLang).catch(() => {});
    }
  };

  // Swipe Down on Main Menu opens Capture & Ask Questions (Visualization)
  const handleSwipeDownOnMenu = () => {
    if (!isAuthenticated) {
      speechEngine.speak('Please register or log in first.');
      return;
    }
    if (currentPage !== 'menu') return;
    analytics.trackEvent('gesture_navigation', { direction: 'down', from_screen: currentPage });
    speechEngine.playCue('success');
    speechEngine.speak('Opening Capture and Ask Questions.');
    setCurrentPage('visualization');
  };

  // Device Sensor Shake Handlers
  // Shake device: ALWAYS close & reset any product and return to Main Menu
  const handleShakeOnce = () => {
    if (!isAuthenticated) return;
    speechEngine.stopListening();
    speechEngine.stopSpeaking();
    setAlbumUserId(undefined);
    setCurrentPage('menu');
    speechEngine.speak('Returning to Main Menu.');
  };

  const handleShakeTwice = () => {
    if (!isAuthenticated) return;
    speechEngine.stopListening();
    speechEngine.stopSpeaking();
    setAlbumUserId(undefined);
    setCurrentPage('menu');
    speechEngine.speak('Returning to Main Menu.');
  };

  if (isAuthenticated && biometricLocked) {
    return (
      <div
        className="screen-content-responsive"
        style={{
          backgroundColor: 'var(--paper)',
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem 1.5rem',
          textAlign: 'center',
          gap: '1.25rem',
        }}
      >
        <div
          style={{
            width: 92,
            height: 92,
            borderRadius: '28px',
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '2px solid var(--accent)',
          }}
        >
          <Fingerprint size={46} />
        </div>
        <h1 style={{ fontFamily: "'Newsreader', Georgia, serif", fontSize: '1.75rem', fontWeight: 700, color: 'var(--ink)' }}>
          Wezey Locked
        </h1>
        <p style={{ fontSize: '0.98rem', color: 'var(--ink-soft)', maxWidth: '340px' }}>
          Place your finger on the sensor to unlock your account.
        </p>
        {biometricError && (
          <p role="alert" style={{ fontSize: '0.9rem', fontWeight: 600, color: '#BE123C' }}>
            {biometricError}
          </p>
        )}
        <button
          type="button"
          onClick={triggerBiometricUnlock}
          className="wezey-primary-btn"
          style={{ width: '100%', maxWidth: '340px' }}
        >
          <Fingerprint size={20} />
          Unlock with Fingerprint
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="wezey-secondary-btn"
          style={{ width: '100%', maxWidth: '340px' }}
        >
          Sign Out
        </button>
      </div>
    );
  }

  return (
    <GlobalGestureOverlay
      currentPage={currentPage}
      navigate={navigate}
      isAuthenticated={isAuthenticated}
      onSwipeLeft={handleSwipeLeft}
      onSwipeRight={handleSwipeRight}
      onSwipeUp={handleSwipeUp}
      onSwipeDown={handleSwipeDownOnMenu}
      onLanguageToggle={handleLanguageToggle}
      onShakeOnce={handleShakeOnce}
      onShakeTwice={handleShakeTwice}
    >
      {(!isAuthenticated || currentPage === 'welcome') && (
        <WelcomeRegistrationScreen
          navigate={navigate}
          onSuccess={(user, token) => {
            if (token) api.setToken(token);
            if (user) api.setUser(user);
            if (user?.id) analytics.setUserId(user.id);
            analytics.trackEvent('auth_success', { user_id: user?.id || 'unknown' });
            setCurrentUser(user);
            setIsAuthenticated(true);
            setCurrentPage('menu');
            speechEngine.speak(`Account verified. Welcome to Wezey, ${user?.name || ''}. Main Menu.`);
          }}
        />
      )}

      {isAuthenticated && currentPage === 'menu' && (
        <MainMenuScreen
          userName={currentUser?.name || 'User'}
          navigate={navigate}
        />
      )}

      {isAuthenticated && currentPage === 'feed' && (
        <SocialFeedScreen
          currentUser={currentUser}
          navigate={navigate}
        />
      )}

      {isAuthenticated && currentPage === 'friends' && (
        <FriendsScreen
          currentUser={currentUser}
          navigate={navigate}
        />
      )}

      {isAuthenticated && currentPage === 'album' && (
        <AlbumScreen
          currentUser={currentUser}
          viewingUserId={albumUserId}
          navigate={navigate}
        />
      )}

      {isAuthenticated && currentPage === 'search-posts' && (
        <PostSearchScreen
          navigate={navigate}
        />
      )}

      {isAuthenticated && currentPage === 'create-post' && (
        <CreatePostScreen
          currentUser={currentUser}
          navigate={navigate}
        />
      )}

      {isAuthenticated && currentPage === 'ask-questions' && (
        <AskQuestionsScreen
          navigate={navigate}
        />
      )}

      {isAuthenticated && currentPage === 'visualization' && (
        <VisualizationScreen
          navigate={navigate}
        />
      )}

      {isAuthenticated && currentPage === 'profile' && (
        <UserProfileScreen
          currentUser={currentUser}
          setCurrentUser={setCurrentUser}
          navigate={navigate}
        />
      )}
    </GlobalGestureOverlay>
  );
}

export default App;
