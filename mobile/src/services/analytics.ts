// Unified Firebase Analytics (Native Android/iOS) + Google Analytics 4 (Web) Tracker for WEZEY
import { Capacitor } from '@capacitor/core';
import { FirebaseAnalytics } from '@capacitor-firebase/analytics';

declare global {
  interface Window {
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
  }
}

class AnalyticsService {
  private initialized = false;
  private measurementId = (import.meta as any).env?.VITE_GA_MEASUREMENT_ID || '';

  public init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    if (Capacitor.isNativePlatform()) {
      FirebaseAnalytics.setEnabled({ enabled: true }).catch(() => {});
      return;
    }

    if (!this.measurementId) return;

    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
      window.dataLayer!.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', this.measurementId, { send_page_view: false });

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(this.measurementId)}`;
    document.head.appendChild(script);
  }

  public setUserId(userId: string | number | null): void {
    this.init();
    const idStr = userId ? String(userId) : '';
    if (Capacitor.isNativePlatform()) {
      if (idStr) {
        FirebaseAnalytics.setUserId({ userId: idStr }).catch(() => {});
      }
      return;
    }
    if (typeof window !== 'undefined' && typeof window.gtag === 'function' && idStr) {
      window.gtag('set', { user_id: idStr });
    }
  }

  public trackScreen(screenName: string): void {
    this.init();
    if (Capacitor.isNativePlatform()) {
      FirebaseAnalytics.setCurrentScreen({
        screenName,
        screenClassOverride: screenName,
      }).catch(() => {});
      FirebaseAnalytics.logEvent({
        name: 'screen_view',
        params: { screen_name: screenName, app_name: 'WEZEY' },
      }).catch(() => {});
      FirebaseAnalytics.logEvent({
        name: 'ui_impression',
        params: { section: screenName, screen_name: screenName },
      }).catch(() => {});
      return;
    }

    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', 'screen_view', {
        screen_name: screenName,
        app_name: 'WEZEY',
      });
    }
  }

  public trackClick(elementName: string, screenName: string, extra?: Record<string, any>): void {
    this.trackEvent('ui_click', {
      element: elementName,
      screen_name: screenName,
      ...(extra || {}),
    });
  }

  public trackImpression(sectionName: string, screenName: string, extra?: Record<string, any>): void {
    this.trackEvent('ui_impression', {
      section: sectionName,
      screen_name: screenName,
      ...(extra || {}),
    });
  }

  public trackEvent(eventName: string, params?: Record<string, any>): void {
    this.init();
    const payload = params || {};

    if (Capacitor.isNativePlatform()) {
      FirebaseAnalytics.logEvent({
        name: eventName,
        params: payload,
      }).catch(() => {});
      return;
    }

    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', eventName, payload);
    }
  }
}

export const analytics = new AnalyticsService();
