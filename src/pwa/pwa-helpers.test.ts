import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAFEOONJA_IDENTITY,
  detectInstallPlatform,
  isRunningStandalone,
  isShortNameCompliant,
  resolveInstallActionMode,
} from './pwa-helpers';

test('cafeoonja identity meets PWA short_name and APK naming requirements', () => {
  assert.equal(CAFEOONJA_IDENTITY.name, 'cafeoonja');
  assert.equal(CAFEOONJA_IDENTITY.shortName, 'cafeoonja');
  assert.equal(CAFEOONJA_IDENTITY.apkFileName, 'cafeoonja.apk');
  assert.equal(CAFEOONJA_IDENTITY.appId, 'com.cafeoonja.app');
  assert.equal(isShortNameCompliant(CAFEOONJA_IDENTITY.shortName), true);
  assert.equal(isShortNameCompliant('A Very Long Name Exceeding Twelve'), false);
});

test('detectInstallPlatform classifies iOS, Android, and desktop user agents', () => {
  assert.equal(
    detectInstallPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'),
    'ios'
  );
  assert.equal(
    detectInstallPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36'),
    'android'
  );
  assert.equal(
    detectInstallPlatform('Mozilla/5.0 (X11; Linux x86_64) Chrome/126.0.0.0'),
    'desktop'
  );
});

test('isRunningStandalone detects both media query and iOS navigator flag', () => {
  assert.equal(isRunningStandalone(false, false), false);
  assert.equal(isRunningStandalone(true, false), true);
  assert.equal(isRunningStandalone(false, true), true);
});

test('resolveInstallActionMode hides install UI in standalone and prioritizes native prompt', () => {
  assert.equal(
    resolveInstallActionMode({
      userAgent: 'Android',
      isStandaloneMatch: true,
      navigatorStandalone: false,
      hasDeferredPrompt: true,
    }),
    'hidden'
  );
  assert.equal(
    resolveInstallActionMode({
      userAgent: 'Android',
      isStandaloneMatch: false,
      navigatorStandalone: false,
      hasDeferredPrompt: true,
    }),
    'native-prompt'
  );
  assert.equal(
    resolveInstallActionMode({
      userAgent: 'iPhone',
      isStandaloneMatch: false,
      navigatorStandalone: false,
      hasDeferredPrompt: false,
    }),
    'ios-guide'
  );
  assert.equal(
    resolveInstallActionMode({
      userAgent: 'Linux Android 14',
      isStandaloneMatch: false,
      navigatorStandalone: false,
      hasDeferredPrompt: false,
    }),
    'android-guide'
  );
  assert.equal(
    resolveInstallActionMode({
      userAgent: 'X11 Linux Chrome',
      isStandaloneMatch: false,
      navigatorStandalone: false,
      hasDeferredPrompt: false,
    }),
    'desktop-guide'
  );
});
