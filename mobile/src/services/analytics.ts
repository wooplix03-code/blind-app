// Lightweight Google Analytics 4 (GA4) & Mobile Telemetry Tracker for WEZEY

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
    if (this.initialized || typeof window === 'undefined' || !this.measurementId) return;
    this.initialized = true;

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

  public trackScreen(screenName: string): void {
    this.init();
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', 'screen_view', {
        screen_name: screenName,
        app_name: 'WEZEY',
      });
    }
  }

  public trackEvent(eventName: string, params?: Record<string, any>): void {
    this.init();
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', eventName, params || {});
    }
  }
}

export const analytics = new AnalyticsService();
