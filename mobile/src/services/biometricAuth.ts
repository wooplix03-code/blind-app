import { Capacitor } from '@capacitor/core';
import { BiometricAuth, BiometryType } from '@aparajita/capacitor-biometric-auth';

const BIOMETRIC_ENABLED_KEY = 'wezey_biometric_enabled';
const BIOMETRIC_CRED_KEY = 'wezey_biometric_user';

export interface BiometricSavedCred {
  token: string;
  user: any;
}

class BiometricAuthService {
  public async checkAvailability(): Promise<{
    isAvailable: boolean;
    label: string;
    reason?: string;
  }> {
    if (!Capacitor.isNativePlatform()) {
      return {
        isAvailable: false,
        label: 'Fingerprint / Biometric',
        reason: 'Biometric hardware is available in the Android and iOS mobile app.',
      };
    }

    try {
      const info = await BiometricAuth.checkBiometry();
      const label =
        info.biometryType === BiometryType.faceId
          ? 'Face ID'
          : info.biometryType === BiometryType.touchId
          ? 'Touch ID'
          : 'Fingerprint';

      return {
        isAvailable: Boolean(info.isAvailable || info.deviceIsSecure),
        label,
        reason: info.reason || undefined,
      };
    } catch (err: any) {
      return {
        isAvailable: false,
        label: 'Fingerprint',
        reason: err?.message || 'Biometric sensor unavailable',
      };
    }
  }

  public isEnabled(): boolean {
    try {
      return localStorage.getItem(BIOMETRIC_ENABLED_KEY) === 'true';
    } catch {
      return false;
    }
  }

  public setEnabled(enabled: boolean, cred?: BiometricSavedCred | null): void {
    try {
      if (enabled) {
        localStorage.setItem(BIOMETRIC_ENABLED_KEY, 'true');
        if (cred?.token && cred?.user) {
          localStorage.setItem(BIOMETRIC_CRED_KEY, JSON.stringify(cred));
        }
      } else {
        localStorage.setItem(BIOMETRIC_ENABLED_KEY, 'false');
      }
    } catch {
      // ignore storage error
    }
  }

  public getSavedCredential(): BiometricSavedCred | null {
    try {
      const raw = localStorage.getItem(BIOMETRIC_CRED_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.token && parsed?.user ? parsed : null;
    } catch {
      return null;
    }
  }

  public async authenticate(reason: string): Promise<{ success: boolean; error?: string }> {
    if (!Capacitor.isNativePlatform()) {
      return {
        success: false,
        error: 'Fingerprint unlock is supported on Android and iPhone devices.',
      };
    }

    try {
      await BiometricAuth.authenticate({
        reason,
        cancelTitle: 'Cancel',
        allowDeviceCredential: true,
        iosFallbackTitle: 'Use Passcode',
        androidTitle: 'Wezey Fingerprint',
        androidSubtitle: 'Verify your identity',
        androidConfirmationRequired: false,
      });
      return { success: true };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Fingerprint verification was cancelled or failed.',
      };
    }
  }
}

export const biometricAuth = new BiometricAuthService();
