// High-precision deterministic detector for Multilogin (Mimic & Stealthfox engines).
// Grounded in Chromium C++ engine invariants and Gecko runtime discrepancies:
//
// 1. Stealthfox (Gecko Engine):
//    - Plugin Shims: Stealthfox injects Chromium-exclusive PDF plugins ("Microsoft Edge PDF Viewer"
//      or "WebKit built-in PDF") into Gecko's navigator.plugins.
//    - Kernel Version Forgery: On Windows profiles, Stealthfox injects impossible "Windows NT 11.0"
//      into navigator.oscpu (genuine Windows 11 kernel is NT 10.0).
//
// 2. Mimic (Chromium Engine):
//    - Blink Editing Pipeline Artifact (Paste as Human): Multilogin modifies Blink's command
//      dispatch table (third_party/blink/renderer/core/editing/commands/clipboard_commands.cc)
//      to register their proprietary "Paste as Human" keystroke typing feature ("pasteAsHuman").
//      Disambiguated from Octo Browser via Chrome app container presence and variations spoofer artifacts.
//    - Client Hints Brand Version Desync: When Multilogin's Mimic engine injects brands via
//      --ch-add-brand-google-chrome, fullVersionList brand tuples end in major-only zeroes (".0.0.0" or ".0.0"),
//      while uaFullVersion retains the real engine build.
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
      if (!hasChromeGlobal && typeof navigator !== 'undefined' && navigator.plugins) {
        const hasEdgePdf = navigator.plugins.namedItem('Microsoft Edge PDF Viewer') !== null;
        const hasWebkitPdf = navigator.plugins.namedItem('WebKit built-in PDF') !== null;
        if (hasEdgePdf || hasWebkitPdf) {
          return true;
        }
      }

      // Discrepancy 1B: Impossible Windows NT 11.0 kernel version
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
    // Disambiguate against Octo Browser (which strips window.chrome.app or exposes Octo-specific artifacts):
    if (typeof document !== 'undefined' && typeof document.queryCommandSupported === 'function') {
      if (document.queryCommandSupported('pasteAsHuman')) {
        let isOcto = false;

        // Octo strips window.chrome.app or exposes metricsPrivate
        if (typeof window.chrome !== 'undefined') {
          if (typeof window.chrome.app === 'undefined' || typeof window.chrome.metricsPrivate !== 'undefined') {
            isOcto = true;
          }
        }

        // Octo Windows FontCache patch (status-bar Segoe UI 12px, caption Arial 16px)
        if (!isOcto && typeof window.getComputedStyle === 'function') {
          const root = document.body || document.documentElement;
          if (root) {
            const el = document.createElement('div');
            el.style.display = 'none';
            root.appendChild(el);
            try {
              el.style.font = 'status-bar';
              const sbStyle = window.getComputedStyle(el);
              const sbFamily = sbStyle.fontFamily || '';
              const sbSize = sbStyle.fontSize || '';
              el.style.font = 'caption';
              const capStyle = window.getComputedStyle(el);
              const capFamily = capStyle.fontFamily || '';
              const capSize = capStyle.fontSize || '';
              if (sbFamily.includes('Segoe UI') && capFamily.includes('Arial') && sbSize === '12px' && capSize === '16px') {
                isOcto = true;
              }
            } finally {
              el.remove();
            }
          }
        }

        // Octo macOS 210 voices
        if (!isOcto && typeof window.speechSynthesis !== 'undefined') {
          const v = window.speechSynthesis.getVoices();
          if (v && v.length >= 100 && v[0]?.name === 'Samantha' && v[1]?.name === 'Aaron') {
            isOcto = true;
          }
        }

        // Octo variations spoofer empty brand entry
        if (!isOcto && typeof navigator !== 'undefined' && navigator.userAgentData && Array.isArray(navigator.userAgentData.brands)) {
          if (navigator.userAgentData.brands.some(b => b && typeof b.brand === 'string' && b.brand.trim() === '')) {
            isOcto = true;
          }
        }

        if (!isOcto) {
          return true;
        }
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
