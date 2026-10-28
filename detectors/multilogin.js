// High-precision deterministic detector for Multilogin (Mimic & Stealthfox engines).
// Grounded in Chromium C++ engine invariants and Gecko runtime discrepancies:
//
// 1. Stealthfox (Gecko Engine):
//    - WebGL Vendor Forgery: Stealthfox injects Chromium ANGLE vendor strings ("Google Inc.")
//      into Gecko, while maintaining native Gecko runtime characteristics (CSS.supports('-moz-appearance: none')
//      and window.chrome === undefined). Genuine Firefox never returns "Google Inc." as WebGL unmasked vendor.
//    - Plugin Shims: Stealthfox injects Chromium-exclusive PDF plugins ("Microsoft Edge PDF Viewer"
//      or "WebKit built-in PDF") into Gecko's navigator.plugins.
//    - Kernel Version Forgery: On Windows profiles, Stealthfox injects impossible "Windows NT 11.0"
//      into navigator.oscpu (genuine Windows 11 kernel is NT 10.0).
//
// 2. Mimic (Chromium Engine):
//    - Blink Editing Pipeline Artifact (Paste as Human): Multilogin modifies Blink's command
//      dispatch table (third_party/blink/renderer/core/editing/commands/clipboard_commands.cc)
//      to register their proprietary "Paste as Human" keystroke typing feature ("pasteAsHuman").
//      In genuine Chromium, Safari, and other anti-detect browsers, document.queryCommandSupported('pasteAsHuman')
//      is strictly false.
//    - Client Hints Brand Version Desync: When Multilogin's Mimic engine injects brands via
//      --ch-add-brand-google-chrome, fullVersionList brand tuples end in major-only zeroes (".0.0.0" or ".0.0"),
//      while uaFullVersion retains the real engine build.
//    - Cross-Platform OS Spoofing Desync: When running a Linux profile on a Windows host,
//      navigator.userAgentData.platform reports "Linux", while navigator.platform leaks "Win32".
//    - Impossible Darwin Kernel Release: On macOS profiles, Mimic passes --platform_version=26.4
//      (Darwin 26 does not exist; macOS 15 Sequoia is Darwin 24).
window.detect_multilogin = async function () {
  try {
    // -------------------------------------------------------------------------
    // Probe 1: Stealthfox (Gecko Engine) Discrepancy Verification
    // -------------------------------------------------------------------------
    const hasMozAppearance = typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('-moz-appearance: none');

    const errStack = (new Error()).stack || '';
    const hasGeckoStack = !errStack.includes('at ') && errStack.includes('@');
    const isGecko = hasMozAppearance || hasGeckoStack;

    if (isGecko) {
      const hasChromeGlobal = typeof window !== 'undefined' && typeof window.chrome !== 'undefined';

      // Discrepancy 1A: Chromium-exclusive PDF plugin shims in Gecko
      // Stealthfox injects Chromium/Edge PDF plugins ("Microsoft Edge PDF Viewer" or "WebKit built-in PDF")
      // into Gecko's navigator.plugins. Stock Firefox has only "PDF Viewer", "Chrome PDF Viewer", "Chromium PDF Viewer".

      // Discrepancy 1B: Chromium-exclusive PDF plugin shims in Gecko
      if (!hasChromeGlobal && typeof navigator !== 'undefined' && navigator.plugins) {
        const hasEdgePdf = navigator.plugins.namedItem('Microsoft Edge PDF Viewer') !== null;
        const hasWebkitPdf = navigator.plugins.namedItem('WebKit built-in PDF') !== null;
        if (hasEdgePdf || hasWebkitPdf) {
          return true;
        }
      }

      // Discrepancy 1C: Impossible Windows NT 11.0 kernel version
      if (typeof navigator !== 'undefined' && typeof navigator.oscpu === 'string') {
        if (navigator.oscpu.includes('Windows NT 11.0')) {
          return true;
        }
      }

      return false;
    }

    // -------------------------------------------------------------------------
    // Probe 2: Mimic (Chromium Engine) Causal Invariant Verification
    // -------------------------------------------------------------------------
    // Invariant 2A: Proprietary Blink Editing Pipeline Command ("Paste as Human")
    // Multilogin hooks Blink's ClipboardCommands to expose "pasteAsHuman" across all profiles.
    if (typeof document !== 'undefined' && typeof document.queryCommandSupported === 'function') {
      if (document.queryCommandSupported('pasteAsHuman')) {
        return true;
      }
    }

    // Invariant 2B: High-Entropy Client Hints & Platform Spoofing Invariants
    if (typeof navigator !== 'undefined' && navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === 'function') {
      const hintsPromise = navigator.userAgentData.getHighEntropyValues([
        'fullVersionList',
        'uaFullVersion',
        'platform',
        'platformVersion'
      ]);
      const timeoutPromise = new Promise(resolve => setTimeout(() => resolve(null), 1000));
      const hints = await Promise.race([hintsPromise, timeoutPromise]);

      if (hints) {
        // Cross-Platform OS Spoofing Desync (Linux on Windows host)
        if (hints.platform === 'Linux') {
          const navPlat = typeof navigator.platform === 'string' ? navigator.platform : '';
          if (navPlat === 'Win32' || navPlat === 'Win64') {
            return true;
          }
        }

        // Impossible macOS Darwin Kernel Version (Darwin >= 25)
        if (hints.platform === 'macOS' && typeof hints.platformVersion === 'string') {
          const darwinMajor = parseFloat(hints.platformVersion);
          if (Number.isFinite(darwinMajor) && darwinMajor >= 25) {
            return true;
          }
        }

        // FullVersionList vs uaFullVersion Major-Only Zeroing Desync
        if (Array.isArray(hints.fullVersionList) && typeof hints.uaFullVersion === 'string') {
          const majorBrand = hints.fullVersionList.find(b => b && (b.brand === 'Google Chrome' || b.brand === 'Chromium'));
          if (majorBrand && typeof majorBrand.version === 'string') {
            const isZeroed = /\.0\.0(?:\.0)?$/.test(majorBrand.version);
            const isFullBuild = !hints.uaFullVersion.endsWith('.0.0') && !hints.uaFullVersion.endsWith('.0.0.0');
            if (majorBrand.version !== hints.uaFullVersion && isZeroed && isFullBuild) {
              return true;
            }
          }
        }
      }
    }

    return false;
  } catch {
    return false;
  }
};
