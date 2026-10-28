// High-precision deterministic detector for AdsPower (SunBrowser & FlowerBrowser).
// Causal engine invariants:
// 1. FlowerBrowser (Gecko Engine): Dual-engine spoofing discrepancy where Gecko CSS
//    and stack formatting leak through while emulating Chromium/Blink, or where
//    Chromium PDF viewer plugin shims leak into Gecko's navigator.plugins.
// 2. SunBrowser (Chromium Engine): AdsPower StaticConfig TTSEngines injects
//    impossible non-local Microsoft speech voices (localService: false), which
//    is physically impossible on Windows where all SAPI/OneCore voices are strictly local.
window.detect_ads_power = async function () {
  try {
    // -------------------------------------------------------------------------
    // Probe 1: FlowerBrowser Dual-Engine Spoofing & Plugin Shims (Gecko core)
    // -------------------------------------------------------------------------
    // In genuine Gecko (Firefox), CSS.supports('-moz-appearance: none') is true.
    // In genuine Chromium (Chrome, Edge, Octo, Headless) and WebKit, it is false.
    const hasMozAppearance = typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('-moz-appearance: none');

    // In genuine Gecko (Firefox), error stacks use "function@file:line:col".
    // In genuine V8 (Chromium), error stacks use "    at function (file:line:col)".
    const errStack = (new Error()).stack || '';
    const hasGeckoStackFormat = !errStack.includes('at ') && errStack.includes('@');
    const isGecko = hasMozAppearance || hasGeckoStackFormat;

    if (isGecko) {
      const hasChromeGlobal = typeof window !== 'undefined' && typeof window.chrome !== 'undefined';
      const hasUserAgentData = typeof navigator !== 'undefined' && typeof navigator.userAgentData !== 'undefined';
      const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
      const claimsChromium = hasChromeGlobal || hasUserAgentData || (ua.includes('Chrome/') && !ua.includes('Firefox/'));

      // AdsPower copies Chromium plugin shims into FlowerBrowser:
      const hasChromePdfPlugin = typeof navigator !== 'undefined' && !!navigator.plugins &&
        (navigator.plugins.namedItem('Chrome PDF Viewer') !== null || navigator.plugins.namedItem('Chromium PDF Viewer') !== null);

      if (claimsChromium && hasChromePdfPlugin) {
        return true;
      }
      // Genuine Gecko (Firefox) is not SunBrowser (which is Chromium-based).
      return false;
    }

    // -------------------------------------------------------------------------
    // Probe 2: SunBrowser Bundled Extension Web-Accessible Resource Artifact
    // -------------------------------------------------------------------------
    // AdsPower injects extension gcaiimgaiohlnlflkjjmcohobkpbbnfi across all profiles,
    // exposing dist/contentScripts/style.css to <all_urls>.
    let hasAssistantExtension = false;
    if (typeof document !== 'undefined' && document.createElement) {
      const root = document.head || document.documentElement;
      if (root) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'chrome-extension://gcaiimgaiohlnlflkjjmcohobkpbbnfi/dist/contentScripts/style.css';
        hasAssistantExtension = await new Promise(resolve => {
          let done = false;
          const cleanup = (val) => {
            if (done) return;
            done = true;
            link.onload = null;
            link.onerror = null;
            try { link.remove(); } catch (_) {}
            resolve(val);
          };
          link.onload = () => cleanup(true);
          link.onerror = () => cleanup(false);
          root.appendChild(link);
          setTimeout(() => cleanup(false), 20);
        });
      }
    }
    if (hasAssistantExtension) {
      return true;
    }

    // -------------------------------------------------------------------------
    // Probe 3: SunBrowser SpeechSynthesis Fake Voices Invariant (Chromium core)
    // -------------------------------------------------------------------------
    // AdsPower's StaticConfig hardcodes synthetic TTSEngines voices across target OSs:
    // - Windows target: Injects Microsoft voices (Microsoft Sapna/Shruti/Siti) with localService: false.
    // - macOS target: Injects Apple system voices (Alex, Samantha, Victoria, Fred) with localService: false.
    // - Linux target: Injects Google voices (Google Bahasa Indonesia, etc.) with localService: false.
    // In genuine browsers, host OS voices are localService: true (Windows/macOS) or 0 voices on Linux.
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      let voices = window.speechSynthesis.getVoices();
      if (!voices.length) {
        await new Promise(resolve => {
          let timer = null;
          const handler = () => {
            try {
              if (timer) {
                clearTimeout(timer);
                timer = null;
              }
            } finally {
              try {
                window.speechSynthesis.removeEventListener('voiceschanged', handler);
              } catch (_) {}
              resolve();
            }
          };
          try {
            window.speechSynthesis.addEventListener('voiceschanged', handler);
            timer = setTimeout(handler, 100);
          } catch (_) {
            handler();
          }
        });
        voices = window.speechSynthesis.getVoices();
      }
      if (Array.isArray(voices) && voices.length > 0) {
        const hasFakeMsVoice = voices.some(v => v && v.name && v.name.startsWith('Microsoft') && v.localService === false);
        const hasFakeAppleVoice = voices.some(v => v && v.name && ['Alex', 'Samantha', 'Victoria', 'Fred'].includes(v.name) && v.localService === false);
        const hasFakeLinuxVoice = voices.length === 19 &&
          voices[0]?.name === 'Google Bahasa Indonesia' &&
          voices[0]?.localService === false;
        if (hasFakeMsVoice || hasFakeAppleVoice || hasFakeLinuxVoice) {
          return true;
        }
      }
    }

    return false;
  } catch (_) {
    return false;
  }
};

