import { render } from 'preact';
import { App } from './app.tsx';
import { installPreviewListener, isPreview } from './data/preview.ts';
import { onStreamOpen } from './data/bundle.ts';
import { installPageVersionCheck } from './data/pageVersion.ts';
import { installRecovery, isKioskBusy } from './data/recovery.ts';
import { installCursorIdle } from './ui/cursorIdle.ts';
import { isColumnView } from './screens/ColumnOnly.tsx';

// Preview (the admin app's pratonton): listen for the host's token before anything renders, and stay out of the
// service worker and the self-reload logic, which belong to a paired display.
const preview = isPreview();
if (preview) installPreviewListener();

const root = document.getElementById('app');
if (root) {
  // The boot text in index.html (BM, small English and Arabic) is the first paint; the program replaces it here.
  root.textContent = '';
  render(<App />, root);
}
installCursorIdle();

// Self-healing for the unattended TV: production only (inert in Vitest and the dev server).
const column = isColumnView();
if (import.meta.env.PROD && !preview && !column) installRecovery({ reload: () => location.reload() });

// A newer page on the Box (an update) is loaded by itself.
const own = document.querySelector('script[type="module"][src^="/assets/"]')?.getAttribute('src');
if (import.meta.env.PROD && !preview && !column && own) {
  installPageVersionCheck({
    own,
    url: location.pathname,
    reload: () => location.reload(),
    isBusy: () => isKioskBusy(),
    onStreamOpen,
    updateWorker: () => void navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => undefined),
  });
}

// Offline app shell: production builds only (never Vitest or the dev server).
if (import.meta.env.PROD && !preview && !column && 'serviceWorker' in navigator) {
  try {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.error('service worker registration failed', error);
    });
  } catch (error) {
    console.error('service worker registration failed', error);
  }
}
