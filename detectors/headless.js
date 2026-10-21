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

    // 2. Window Chrome Geometry Physics (OS desktop window frame invariants)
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

      // Stock / Linux headless: zero frame offset + unshifted origin or zero taskbar delta
      if (ow === iw && oh === ih) {
        const zeroTaskbar = screen.availWidth === screen.width && screen.availHeight === screen.height;
        const zeroOrigin = (window.screenX === 0 || window.screenLeft === 0) && (window.screenY === 0 || window.screenTop === 0);
        if (zeroTaskbar || zeroOrigin) return true;
      }

      // Chromium --headless=new synthetic window frame invariants:
      // Offscreen window managers inject fixed non-client bounds with unshifted (0,0) screen origin:
      // macOS: 26px width (13px left + 13px right), 100px height (87px toolbar + 13px bottom)
      // Windows: 18px width (9px left + 9px right), 96px height (87px toolbar + 9px bottom)
      const zeroOrigin = (window.screenX === 0 || window.screenLeft === 0) && (window.screenY === 0 || window.screenTop === 0);
      if (zeroOrigin && (ow < screen.availWidth || oh < screen.availHeight)) {
        if ((wDiff === 26 && hDiff === 100) || (rawWDiff === 26 && rawHDiff === 100)) return true;
        if ((wDiff === 18 && hDiff === 96) || (rawWDiff === 18 && rawHDiff === 96)) return true;
      }
    }

    // 3. Chromium Headless Architecture Invariants
    const isBlink = Boolean(window.chrome || 'webkitRequestFileSystem' in window);
    if (isBlink && (!window.chrome || (navigator.plugins?.length === 0 && ow === iw && oh === ih))) {
      return true;
    }

    return false;
  } catch (_) {
    return false;
  }
};
