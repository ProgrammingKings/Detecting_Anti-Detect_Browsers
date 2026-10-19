// Independent Headless Detection (Windows, Linux, macOS)
// Causal engine invariants: window chrome geometry physics and permission subsystem desync.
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

    // In non-fullscreen top-level viewports, zero frame offset (diffH === 0 && diffW === 0) proves headless
    if (ow === iw && oh === ih && !isFullscreen && window.self === window.top) {
      return true;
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
