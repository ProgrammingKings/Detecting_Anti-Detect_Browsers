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

    const isDocumentFullscreen = Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      window.matchMedia?.('(display-mode: fullscreen)')?.matches
    );

    if (!isDocumentFullscreen && window.self === window.top) {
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

      // Linux Chromium --headless=new & anti-detect offscreen synthetic window frame:
      // Offscreen window managers synthesize topbar insets (87px or 121px) with zero horizontal borders,
      // pinned at (0, 0).
      // Headless can be launched with default bounds (<= 800x600), custom viewport (e.g. 1920x1080),
      // or --start-maximized (matching screen/available dimensions without OS window-manager margin).
      const isZeroOrigin = (window.screenX === 0 || window.screenLeft === 0) &&
                           (window.screenY === 0 || window.screenTop === 0);
      const isSyntheticTopBar = (hDiff === 87 || rawHDiff === 87 || hDiff === 121 || rawHDiff === 121);
      const isHeadlessBounds = (ow <= 800 && oh <= 600) ||
                               (ow >= 1920 && oh >= 1080) ||
                               (ow > screen.availWidth || oh > screen.availHeight) ||
                               ((ow === screen.width || ow === screen.availWidth) &&
                                (oh === screen.height || oh === screen.availHeight));
      if (ow === iw && isSyntheticTopBar && isZeroOrigin && isHeadlessBounds) {
        return true;
      }

      // Linux / minimal / legacy headless: zero window frame insets (upstream Insets(0,0,0,0))
      // In headed browsers, window chrome (tab bar + address bar) ensures oh !== ih.
      // Zero insets outside genuine fullscreen indicates headless execution.
      // In genuine F11 fullscreen, dimensions match physical screen (screen.width/height) from origin (0,0).
      const isScreenFullscreen = Boolean(
        (iw === screen.width || ow === screen.width) &&
        (ih === screen.height || oh === screen.height) &&
        (window.screenX === 0 || window.screenLeft === 0) &&
        (window.screenY === 0 || window.screenTop === 0)
      );
      const isGenuineFullscreen = isDocumentFullscreen || isScreenFullscreen;

      if (ow === iw && oh === ih && !isGenuineFullscreen) {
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
