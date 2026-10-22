// Independent Headless Detection (Windows, Linux, macOS)
// Causal engine invariants: window chrome geometry physics, permission subsystem desync,
// and Chromium headless-new synthetic frame metrics.
window.detect_headless = async function () {
  try {
    // 1. Notification Subsystem Desync (Chromium headless stubs dispatch daemon)
    if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
      try {
        const query = await navigator.permissions?.query?.({ name: 'notifications' });
        if (query?.state === 'prompt') return true;
      } catch (_) {}
    }

    // 2. Window Chrome Geometry Physics & Synthetic Inset Contracts
    const { outerWidth: ow, outerHeight: oh, innerWidth: iw, innerHeight: ih } = window;
    if (ow === 0 && oh === 0) return true;

    const isFullscreen = Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      window.matchMedia?.('(display-mode: fullscreen)')?.matches
    );

    if (!isFullscreen && window.self === window.top) {
      const wDiff = ow - iw;
      const hDiff = oh - ih;
      const dpr = window.devicePixelRatio || 1;
      const rawWDiff = Math.round(wDiff * dpr);
      const rawHDiff = Math.round(hDiff * dpr);

      // Chromium --headless=new synthetic window frame insets (upstream HeadlessModeBrowserWindow):
      // Windows: Insets(87, 9, 9, 9) -> wDiff === 18, hDiff === 96
      // macOS:   Insets(87, 13, 13, 13) -> wDiff === 26, hDiff === 100
      if ((wDiff === 18 && hDiff === 96) || (rawWDiff === 18 && rawHDiff === 96)) return true;
      if ((wDiff === 26 && hDiff === 100) || (rawWDiff === 26 && rawHDiff === 100)) return true;

      // Linux / minimal / legacy headless: zero window frame insets (upstream Insets(0,0,0,0))
      // In headed browsers, window chrome (tab bar + address bar) ensures oh !== ih.
      // Zero insets outside fullscreen indicates headless execution.
      // In genuine F11 fullscreen, iw === screen.width && ih === screen.height.
      // Checking (iw < screen.width || ih < screen.height) excludes F11 fullscreen without touching navigator.webdriver.
      if (ow === iw && oh === ih && (iw < screen.width || ih < screen.height)) {
        return true;
      }
    }

    // 3. Chromium Headless Architecture Invariants (headless-shell / minimal headless)
    const isBlink = Boolean(window.chrome || 'webkitRequestFileSystem' in window);
    if (isBlink && (!window.chrome || (navigator.plugins?.length === 0 && navigator.pdfViewerEnabled === false && ow === iw))) {
      return true;
    }

    return false;
  } catch (_) {
    return false;
  }
};
