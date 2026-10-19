// High-precision detector for Octo Browser.
// Combines physical frame geometry metrics with high-entropy client hint validation.
window.detect_octo = async function () {
  try {
    const isFullscreen = Boolean(
      document.fullscreenElement ||
      (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches)
    );

    if (!isFullscreen) {
      const wDiff = window.outerWidth - window.innerWidth;
      const hDiff = window.outerHeight - window.innerHeight;
      // Octo Browser renders a proprietary C++ toolbar/tab-strip layout with
      // exactly 87px vertical offset and 0px horizontal frame borders.
      if (wDiff === 0 && hDiff === 87) {
        return true;
      }
    }

    // Secondary causal probe: Client Hints platformVersion spoofing seam
    if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === 'function') {
      const he = await navigator.userAgentData.getHighEntropyValues(['platformVersion']);
      const isMac = navigator.userAgentData.platform === 'macOS' || navigator.platform === 'MacIntel';
      if (isMac && he && typeof he.platformVersion === 'string') {
        // Genuine Chromium on macOS derives platformVersion from Darwin kernel (e.g. 26.x.x),
        // whereas Octo profile engine injects synthetic macOS version strings (e.g. 15.x.x or 26.4.0).
        if (/^15\./.test(he.platformVersion) || he.platformVersion === '26.4.0') {
          return true;
        }
      }
    }

    return false;
  } catch {
    return false;
  }
};
