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

      if (claimsChromium || hasChromePdfPlugin) {
        return true;
      }
      // Genuine Gecko (Firefox) is not SunBrowser (which is Chromium-based).
      return false;
    }

    // -------------------------------------------------------------------------
    // Probe 2: SunBrowser SpeechSynthesis Fake Voices Invariant (Chromium core)
    // -------------------------------------------------------------------------
    // AdsPower's StaticConfig hardcodes synthetic TTSEngines voices across all target OSs
    // (Windows, macOS, Linux) where all injected voices strictly have localService: false.
    // In genuine browsers, the host OS provides native voices that are strictly local:
    // - Windows: Microsoft SAPI/OneCore voices are localService: true.
    // - macOS: Apple system voices (Alex, Samantha, Victoria, Fred) are localService: true.
    // - Linux: Genuine Chrome/Chromium has 0 voices (speechSynthesis.getVoices().length === 0).
    // Genuine browsers never present a non-empty voice list where all voices are non-local.
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      let voices = window.speechSynthesis.getVoices();
      if (!voices.length) {
        await new Promise(resolve => {
          let timer = null;
          const handler = () => {
            if (timer) clearTimeout(timer);
            window.speechSynthesis.onvoiceschanged = null;
            resolve();
          };
          window.speechSynthesis.onvoiceschanged = handler;
          timer = setTimeout(handler, 350);
        });
        voices = window.speechSynthesis.getVoices();
      }
      if (voices.length > 0) {
        const hasFakeMsVoice = voices.some(v => v && v.name && v.name.startsWith('Microsoft') && v.localService === false);
        const hasFakeAppleVoice = voices.some(v => v && v.name && ['Alex', 'Samantha', 'Victoria', 'Fred'].includes(v.name) && v.localService === false);
        if (hasFakeMsVoice || hasFakeAppleVoice) {
          return true;
        }
      }
    }

    return false;
  } catch (_) {
    return false;
  }
};
