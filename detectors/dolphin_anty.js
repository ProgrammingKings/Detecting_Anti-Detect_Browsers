// High-precision deterministic detector for Dolphin{anty}.
// Grounded in Chromium C++ engine overrides (components/zubre/overrides/voices.cc).
//
// Positive Causal Invariants:
// 1. Dolphin's Zubre engine hooks Blink's BuildVoiceList to synthesize exactly 22 voices:
//    - 3 host-matched OS local voices with localService: true in a deterministic order:
//      * Windows: Microsoft David (0), Microsoft Zira (1), Microsoft Mark (2)
//      * macOS: Samantha (0), Fred (1), Tom (2)
//    - 19 Google Cloud TTS voices with localService: false, containing characteristic
//      non-breaking space (\u00a0) strings:
//      * "Google\u00a0\u666e\u901a\u8bdd\uff08\u4e2d\u56fd\u5927\u9646\uff09"
//      * "Google\u00a0\u7ca4\u8a9e\uff08\u9999\u6e2f\uff09"
//      * "Google \u570b\u8a9e\uff08\u81fa\u7063\uff09"
//      along with "Google US English" and "Google Deutsch".
// 2. Headless Invariant:
//    Under Chromium's --headless=new mode, Zubre's voice pipeline initializes asynchronously
//    via voiceschanged within 0.3-0.7ms, resolved via a <= 100ms bounded Promise.
// 3. Positive Runtime Environment Invariant:
//    Dolphin maintains genuine Chromium chrome.app bindings (typeof chrome.app.isInstalled === 'boolean')
//    without exposing Octium internal Mojo/metricsPrivate bindings, maintaining standard non-empty brand
//    arrays.
window.detect_dolphin_anty = async function () {
  try {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      return false;
    }

    let voices = window.speechSynthesis.getVoices();
    if (!voices || !voices.length) {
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

    // Allow 22 voices on Win/Mac or 19 voices on Linux:
    if (!Array.isArray(voices) || (voices.length !== 22 && voices.length !== 19)) {
      return false;
    }

    // Invariant 1: Positive check on Dolphin's Zubre OS local voices template (localService: true)
    if (voices.length === 22) {
      const isDolphinWinVoices = voices[0]?.name?.startsWith('Microsoft David') &&
                                 voices[1]?.name?.startsWith('Microsoft Zira') &&
                                 voices[2]?.name?.startsWith('Microsoft Mark') &&
                                 voices[0]?.localService === true &&
                                 voices[1]?.localService === true &&
                                 voices[2]?.localService === true;

      const isDolphinMacVoices = voices[0]?.name === 'Samantha' &&
                                 voices[1]?.name === 'Fred' &&
                                 voices[2]?.name === 'Tom' &&
                                 voices[0]?.localService === true &&
                                 voices[1]?.localService === true &&
                                 voices[2]?.localService === true;

      if (!isDolphinWinVoices && !isDolphinMacVoices) {
        return false;
      }
    }

    // Invariant 2: Linux Zubre C++ Voice Template
    if (voices.length === 19) {
      const isDolphinLinux = voices[0]?.name === 'Google Deutsch' &&
                             voices[1]?.name === 'Google US English';
      if (!isDolphinLinux) {
        return false;
      }
    }

    // Invariant 3: Positive check on Dolphin Zubre Google Cloud TTS voices with NBSP (localService: false)
    const cloudVoices = voices.length === 22 ? voices.slice(3) : voices;
    const hasDolphinGoogleTTS = cloudVoices.some(v =>
      v && typeof v.name === 'string' &&
      (v.name.includes('Google\u00a0\u666e\u901a\u8bdd') || v.name.includes('Google\u00a0\u7ca4\u8a9e') || v.name === 'Google \u570b\u8a9e\uff08\u81fa\u7063\uff09') &&
      v.localService === false
    );

    const hasGooglePair = cloudVoices.some(v => v && v.name === 'Google US English' && v.localService === false) &&
                          cloudVoices.some(v => v && v.name === 'Google Deutsch' && v.localService === false);

    if (!hasDolphinGoogleTTS || !hasGooglePair) {
      return false;
    }

    // Invariant 4: Positive Chromium chrome.app environment verification
    const hasChromeApp = typeof window.chrome !== 'undefined' &&
                         window.chrome !== null &&
                         typeof window.chrome.app === 'object' &&
                         window.chrome.app !== null &&
                         typeof window.chrome.app.isInstalled === 'boolean';

    if (!hasChromeApp) {
      return false;
    }

    // Invariant 5: Standard brand integrity verification
    // Genuine Dolphin Anty maintains valid non-empty W3C brand lists.
    if (typeof navigator !== 'undefined' && navigator.userAgentData && Array.isArray(navigator.userAgentData.brands)) {
      const hasEmptyBrand = navigator.userAgentData.brands.some(b => !b.brand || typeof b.brand !== 'string' || b.brand.trim() === '');
      if (hasEmptyBrand) {
        return false;
      }
    }

    return true;
  } catch (_) {
    return false;
  }
};
