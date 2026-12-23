import { registerSW } from 'virtual:pwa-register';
import {
  CAFEOONJA_IDENTITY,
  isRunningStandalone,
  resolveInstallActionMode,
  type InstallActionMode,
} from './pwa-helpers.js';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function getStandaloneState(): { isStandaloneMatch: boolean; navigatorStandalone: boolean } {
  const isStandaloneMatch =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const navigatorStandalone =
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  return { isStandaloneMatch, navigatorStandalone };
}

function injectPwaStyles(): void {
  if (document.getElementById('cafeoonja-pwa-styles')) {
    return;
  }
  const style = document.createElement('style');
  style.id = 'cafeoonja-pwa-styles';
  style.textContent = `
    .pwa-install-btn {
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 11px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      font-weight: 600;
      padding: 7px 12px;
      background: var(--c1, #f4f03a);
      color: var(--ink, #111111);
      border: 1.5px solid var(--ink, #111111);
      cursor: pointer;
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: transform 0.12s ease, background-color 0.16s ease, color 0.16s ease;
    }
    .pwa-install-btn:hover {
      background: var(--bone, #f3f0e6);
      color: var(--ink, #111111);
    }
    .pwa-install-btn:active {
      transform: scale(0.95);
    }
    .pwa-install-btn[hidden] {
      display: none !important;
    }
    body.film .pwa-install-btn,
    body.film #pwa-offline-banner {
      display: none !important;
    }
    #stage-hud-nav .pwa-install-btn {
      border: 0;
      border-left: 1.5px solid #3a3a38;
      background: var(--c1, #f4f03a);
      color: var(--ink, #111111);
    }
    #stage-hud-nav .pwa-install-btn:hover {
      background: var(--bone, #f3f0e6);
    }
    #pwa-offline-banner {
      position: fixed;
      left: 16px;
      bottom: 16px;
      z-index: 95;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      background: #ff5a14;
      color: #111111;
      border: 1.5px solid #111111;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    #pwa-offline-banner[hidden] {
      display: none !important;
    }
    #pwa-offline-dot {
      width: 8px;
      height: 8px;
      border-radius: 999px;
      background: #111111;
      flex-shrink: 0;
    }
    dialog#pwa-install-dialog {
      margin: auto;
      width: min(92vw, 480px);
      padding: 0;
      border: 2px solid #111111;
      background: #f3f0e6;
      color: #111111;
      font-family: 'Inter Tight', system-ui, sans-serif;
    }
    dialog#pwa-install-dialog::backdrop {
      background: rgba(17, 17, 17, 0.78);
    }
    .pwa-dlg-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 20px;
      background: #f4f03a;
      border-bottom: 2px solid #111111;
    }
    .pwa-dlg-head h2 {
      font-size: 20px;
      font-weight: 600;
      letter-spacing: -0.02em;
    }
    .pwa-dlg-body {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      font-size: 14.5px;
      line-height: 1.5;
    }
    .pwa-dlg-section {
      padding: 12px 14px;
      background: #ffffff;
      border: 1.5px solid #111111;
    }
    .pwa-dlg-section h3 {
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 11px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 6px;
    }
    .pwa-dlg-section code {
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 12px;
      background: #e6e4de;
      padding: 1px 4px;
    }
    .pwa-dlg-close {
      padding: 6px 10px;
      border: 1.5px solid #111111;
      background: #111111;
      color: #f3f0e6;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      cursor: pointer;
    }
    .pwa-dlg-close:hover {
      background: #ff5a14;
      color: #111111;
    }
  `;
  document.head.appendChild(style);
}

function createInstallButton(id: string, label: string): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = id;
  btn.className = 'pwa-install-btn';
  btn.setAttribute('data-testid', id);
  btn.setAttribute('aria-label', `Install ${CAFEOONJA_IDENTITY.name} app`);
  btn.textContent = label;
  return btn;
}

export interface PwaController {
  destroy: () => void;
}

export function initPwaSupport(rootEl: HTMLElement): PwaController {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { destroy: () => undefined };
  }

  injectPwaStyles();

  // Register Workbox service worker when not running inside automated capture/film mode
  if (!window.location.search.includes('film=1')) {
    try {
      registerSW({ immediate: true });
    } catch {
      // Service worker registration skipped if blocked by browser context
    }
  }

  let deferredPrompt: BeforeInstallPromptEvent | null = null;
  const standaloneInitial = getStandaloneState();
  let isInstalled = isRunningStandalone(
    standaloneInitial.isStandaloneMatch,
    standaloneInitial.navigatorStandalone
  );

  // Build accessible install & APK guide dialog
  const dialog = document.createElement('dialog');
  dialog.id = 'pwa-install-dialog';
  dialog.setAttribute('data-testid', 'pwa-install-dialog');
  dialog.setAttribute('aria-labelledby', 'pwa-dlg-title');
  dialog.innerHTML = `
    <div class="pwa-dlg-head">
      <h2 id="pwa-dlg-title">Install ${CAFEOONJA_IDENTITY.name}</h2>
      <button type="button" class="pwa-dlg-close" id="pwa-dlg-close-btn" data-testid="pwa-dlg-close-btn">Close</button>
    </div>
    <div class="pwa-dlg-body">
      <div class="pwa-dlg-section" id="pwa-guide-android">
        <h3>Android (Chrome)</h3>
        <p>Open the browser menu (<strong>⋮</strong>) and tap <strong>Install app</strong> or <strong>Add to Home screen</strong> to install <strong>${CAFEOONJA_IDENTITY.name}</strong> in standalone mode.</p>
      </div>
      <div class="pwa-dlg-section" id="pwa-guide-ios">
        <h3>iPhone / iPad (Safari)</h3>
        <p>Tap the <strong>Share</strong> button, scroll down, and tap <strong>Add to Home Screen</strong>.</p>
      </div>
      <div class="pwa-dlg-section" id="pwa-guide-apk">
        <h3>Android APK (${CAFEOONJA_IDENTITY.apkFileName})</h3>
        <p>This repository includes <code>capacitor.config.json</code> and a GitHub Actions workflow (<code>.github/workflows/build-apk.yml</code>) configured for <strong>${CAFEOONJA_IDENTITY.name}</strong>. Push to GitHub to download the compiled <code>${CAFEOONJA_IDENTITY.apkFileName}</code> artifact, or run <code>npm run build:apk:sync</code> and build in Android Studio.</p>
      </div>
      <button type="button" class="pwa-dlg-close" id="pwa-dlg-done-btn" style="width:100%;padding:10px;">Got it</button>
    </div>
  `;
  document.body.appendChild(dialog);

  const closeDialog = (): void => {
    if (dialog.open) {
      dialog.close();
    }
  };
  dialog.querySelector('#pwa-dlg-close-btn')?.addEventListener('click', closeDialog);
  dialog.querySelector('#pwa-dlg-done-btn')?.addEventListener('click', closeDialog);
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) {
      closeDialog();
    }
  });

  // Build offline indicator banner
  const offlineBanner = document.createElement('div');
  offlineBanner.id = 'pwa-offline-banner';
  offlineBanner.setAttribute('data-testid', 'pwa-offline-banner');
  offlineBanner.setAttribute('role', 'status');
  offlineBanner.setAttribute('aria-live', 'polite');
  offlineBanner.innerHTML = `<span id="pwa-offline-dot"></span><span>Offline Mode — Cached data in use</span>`;
  offlineBanner.hidden = navigator.onLine;
  document.body.appendChild(offlineBanner);

  // Mount native-styled install buttons into start screen header and stage HUD nav
  const buttons: HTMLButtonElement[] = [];

  const startTopBar = rootEl.querySelector('#start-top-right-label')?.parentElement;
  if (startTopBar) {
    const startBtn = createInstallButton('start-install-btn', `↓ Install ${CAFEOONJA_IDENTITY.name}`);
    const rightGroup = document.createElement('div');
    rightGroup.style.display = 'flex';
    rightGroup.style.alignItems = 'center';
    rightGroup.style.gap = '14px';
    const rightLabel = rootEl.querySelector('#start-top-right-label')!;
    rightLabel.replaceWith(rightGroup);
    rightGroup.appendChild(rightLabel);
    rightGroup.appendChild(startBtn);
    buttons.push(startBtn);
  }

  const hudNav = rootEl.querySelector('#stage-hud-nav');
  if (hudNav) {
    const hudBtn = createInstallButton('hud-install-btn', '↓ Install');
    hudNav.appendChild(hudBtn);
    buttons.push(hudBtn);
  }

  const currentMode = (): InstallActionMode => {
    const st = getStandaloneState();
    return resolveInstallActionMode({
      userAgent: navigator.userAgent || '',
      isStandaloneMatch: isInstalled || st.isStandaloneMatch,
      navigatorStandalone: st.navigatorStandalone,
      hasDeferredPrompt: deferredPrompt !== null,
    });
  };

  const syncButtons = (): void => {
    const mode = currentMode();
    const shouldHide = mode === 'hidden';
    for (const btn of buttons) {
      btn.hidden = shouldHide;
      if (mode === 'native-prompt') {
        btn.title = `Install ${CAFEOONJA_IDENTITY.name} on this device`;
      } else {
        btn.title = `How to install ${CAFEOONJA_IDENTITY.name} or build ${CAFEOONJA_IDENTITY.apkFileName}`;
      }
    }
  };

  const handleInstallClick = async (): Promise<void> => {
    const mode = currentMode();
    if (mode === 'native-prompt' && deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        isInstalled = true;
        deferredPrompt = null;
        syncButtons();
        return;
      }
      deferredPrompt = null;
      syncButtons();
      return;
    }
    if (!dialog.open) {
      dialog.showModal();
    }
  };

  for (const btn of buttons) {
    btn.addEventListener('click', () => {
      void handleInstallClick();
    });
  }

  const onBeforeInstallPrompt = (e: Event): void => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    syncButtons();
  };

  const onAppInstalled = (): void => {
    isInstalled = true;
    deferredPrompt = null;
    syncButtons();
  };

  const onOnline = (): void => {
    offlineBanner.hidden = true;
  };

  const onOffline = (): void => {
    offlineBanner.hidden = false;
  };

  window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
  window.addEventListener('appinstalled', onAppInstalled);
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);

  syncButtons();

  return {
    destroy: () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      for (const btn of buttons) {
        btn.remove();
      }
      dialog.remove();
      offlineBanner.remove();
    },
  };
}
