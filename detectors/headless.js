// Independent Headless Detection (Windows, Linux, macOS)
// Causal engine invariants: window chrome geometry physics, permission subsystem desync,
// and Chromium headless-new synthetic frame metrics.
window.detect_headless = async function () {
  try {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return false;
    }

    const { outerWidth: ow, outerHeight: oh, innerWidth: iw, innerHeight: ih } = window;
    if ((ow === 0 && oh === 0) || (iw === 0 || ih === 0)) return true;

    // 1. Fullscreen Guard (F11 Window Fullscreen & DOM Element Fullscreen)
    // Multi-monitor safe: content viewport matches physical display dimensions.
    const isDocumentFullscreen = Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      window.matchMedia?.('(display-mode: fullscreen)')?.matches
    );

    const isDisplayFullscreen = typeof screen !== 'undefined' && Boolean(
      screen.width > 800 && screen.height > 600 &&
      iw === screen.width && ih === screen.height &&
      (screen.availWidth < screen.width || screen.availHeight < screen.height)
    );
    const isGenuineFullscreen = isDocumentFullscreen || isDisplayFullscreen;

    if (!isGenuineFullscreen && window.self === window.top) {
      const wDiff = ow - iw;
      const hDiff = oh - ih;
      const dpr = window.devicePixelRatio || 1;
      const rawWDiff = Math.round(wDiff * dpr);
      const rawHDiff = Math.round(hDiff * dpr);

      const hasNoTaskbarMargin = typeof screen !== 'undefined' &&
                                 screen.availWidth === screen.width &&
                                 screen.availHeight === screen.height;

      // Invariant 1: Upstream Chromium default virtual window bounds (800x600)
      if ((ow === 800 && oh === 600 && (wDiff === 18 || rawWDiff === 18 || ow === iw || hDiff >= 87)) ||
          (typeof screen !== 'undefined' && screen.width === 800 && screen.height === 600 && hasNoTaskbarMargin)) {
        return true;
      }

      // Invariant 2: HeadlessModeBrowserWindow synthetic frame insets
      // Windows: Insets(87, 9, 9, 9)  -> wDiff === 18, hDiff === 96 (or 105 with DPI/scaling)
      // Standard 100% DPI Windows: wDiff === 16, hDiff === 87 or 88
      // macOS:   Insets(87, 13, 13, 13) -> wDiff === 26, hDiff === 100 (or 109 with DPI/scaling)
      if ((wDiff === 18 && (hDiff === 96 || hDiff === 105)) || (rawWDiff === 18 && (rawHDiff === 96 || rawHDiff === 105))) return true;
      if ((wDiff === 16 && (hDiff === 87 || hDiff === 88)) || (rawWDiff === 16 && (rawHDiff === 87 || rawHDiff === 88))) return true;
      if ((wDiff === 26 && (hDiff === 100 || hDiff === 109)) || (rawWDiff === 26 && (rawHDiff === 100 || rawHDiff === 109))) return true;

      // Invariant 3: Linux Ozone & Virtual Headless Offscreen Bounds
      // In headless mode, virtual displays have no system taskbars (availHeight === height, availWidth === width).
      // Either synthetic Linux top bar (hDiff === 87, ow === iw at origin 0,0)
      // or virtual screen is clamped to viewport while synthetic chrome exceeds bounds (iw === screen.width && ih === screen.height && (ow > iw || oh > ih)).
      const isSyntheticLinuxTop = (hDiff === 87 || rawHDiff === 87) && ow === iw;
      const isZeroOrigin = window.screenX === 0 && window.screenY === 0;

      if (isSyntheticLinuxTop && isZeroOrigin && hasNoTaskbarMargin && (ow <= 800 && oh <= 600)) {
        return true;
      }

      if (hasNoTaskbarMargin && typeof screen !== 'undefined' && screen.width > 0 &&
          iw === screen.width && ih === screen.height && (ow > iw || oh > ih)) {
        return true;
      }

      // Invariant 4: Zero frame insets outside genuine fullscreen
      // Headless-shell and minimal headless render without window chrome.
      // In headed mode outside fullscreen, browser UI ensures oh !== ih.
      if (ow === iw && oh === ih) {
        return true;
      }

      // Invariant 5: Firefox Gecko Headless Synthetic Metrics
      // In Firefox headless, window borders are removed (ow === iw), but fixed header is 84px
      // or virtual screen is smaller than viewport (e.g. 842x474 vs 1280x720)
      const isGecko = !window.chrome && !('webkitRequestFileSystem' in window);
      if (isGecko && ow === iw && (hDiff === 84 || rawHDiff === 84 || (typeof screen !== 'undefined' && screen.width > 0 && screen.width < iw))) {
        return true;
      }
    }

    // 2. Chromium Headless Architecture Invariants (headless-shell / minimal headless)
    const isBlink = Boolean(window.chrome || 'webkitRequestFileSystem' in window);
    if (isBlink && (!window.chrome || (navigator.plugins?.length === 0 && navigator.pdfViewerEnabled === false && ow === iw))) {
      return true;
    }

    return false;
  } catch (_) {
    return false;
  }
};
