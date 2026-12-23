export type InstallPlatform = 'ios' | 'android' | 'desktop';

export interface PwaAppIdentity {
  readonly appId: string;
  readonly name: string;
  readonly shortName: string;
  readonly apkFileName: string;
  readonly themeColor: string;
  readonly backgroundColor: string;
}

export const CAFEOONJA_IDENTITY: PwaAppIdentity = {
  appId: 'com.cafeoonja.app',
  name: 'cafeoonja',
  shortName: 'cafeoonja',
  apkFileName: 'cafeoonja.apk',
  themeColor: '#111111',
  backgroundColor: '#111111',
};

export interface InstallEnvironment {
  userAgent: string;
  isStandaloneMatch: boolean;
  navigatorStandalone: boolean;
  hasDeferredPrompt: boolean;
}

export type InstallActionMode = 'hidden' | 'native-prompt' | 'ios-guide' | 'android-guide' | 'desktop-guide';

export function detectInstallPlatform(userAgent: string): InstallPlatform {
  const ua = userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) {
    return 'ios';
  }
  if (/android/.test(ua)) {
    return 'android';
  }
  return 'desktop';
}

export function isRunningStandalone(isStandaloneMatch: boolean, navigatorStandalone: boolean): boolean {
  return Boolean(isStandaloneMatch || navigatorStandalone);
}

export function resolveInstallActionMode(env: InstallEnvironment): InstallActionMode {
  if (isRunningStandalone(env.isStandaloneMatch, env.navigatorStandalone)) {
    return 'hidden';
  }
  if (env.hasDeferredPrompt) {
    return 'native-prompt';
  }
  const platform = detectInstallPlatform(env.userAgent);
  if (platform === 'ios') {
    return 'ios-guide';
  }
  if (platform === 'android') {
    return 'android-guide';
  }
  return 'desktop-guide';
}

export function isShortNameCompliant(shortName: string): boolean {
  return shortName.trim().length > 0 && shortName.trim().length <= 12;
}
