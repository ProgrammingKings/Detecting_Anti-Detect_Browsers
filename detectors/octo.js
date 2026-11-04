// High-precision deterministic detector for Octo Browser.
// Grounded in Chromium C++ engine invariants and proprietary Blink patches:
//
// 1. Windows System Font Asymmetry (Octo css_windows_system_font C++ patch artifact):
//    Upstream Chromium FontCache natively provides SetStatusFontMetrics, SetMenuFontMetrics,
//    and SetSmallCaptionFontMetrics. When running a Windows profile, Octo's css_windows_system_font
//    patch forces status-bar, menu, and small-caption to "Segoe UI" (12px), but leaves caption, icon,
//    and message-box as Arial (16px).
//    On genuine Windows, caption and status-bar are both Segoe UI (and caption is never Arial).
//    On genuine macOS/Linux, both are Arial.
//    The specific anomaly in Octo on Win32: status-bar is Segoe UI 12px while caption is Arial 16px.
//
// 2. Octo Variations Spoofer & Client Hints Protocol Invariants:
//    - Empty Brand String: In Octo's octo_variations_spoofer.cc, when generating randomized or
//      custom brand tuples, the GREASE/brand entry is emitted with an empty string name (brand === "")
//      while retaining a valid version string (e.g. "24"). In genuine Chromium and all other
//      anti-detect browsers, brand names are strictly non-empty strings.
//    - Linux platformVersion contract violation: In upstream Chromium components/embedder_support/user_agent_utils.cc,
//      platformVersion on Linux is strictly the empty string (""). Octo populates kernel version strings.
//    - Underscore / Marketing macOS Platform Version: In Octo's octo_config_tools.cc, Octo derives
//      client_hints.platform_version from legacy User-Agent formatting containing underscores
//      (e.g. "10_15_3" or "10_15_7"), or marketing versions (< 20). Genuine Chromium on macOS strictly derives
//      platformVersion from the Darwin kernel release (>= 20.0.0 on modern Chrome).
//    - Major Version Alignment Desync: Genuine Chrome builds maintain identical major version
//      alignments across non-GREASE brand entries and fullVersionList tuples. When Octo spoofs
//      fullVersionList, non-matching major version prefixes indicate synthetic injection.
//
// 3. Octo macOS Speech Synthesis Synthetic Voice Table (Octium chrome.dll offset 305508600):
//    Octium injects a proprietary 210-voice table into Blink SpeechSynthesis on macOS profiles,
//    ordered deterministically as Samantha (0), Aaron (1), Albert (2).
//
// 4. Octo Blink Editing Hook Disambiguation:
//    Octo supports "pasteAsHuman" while stripping window.chrome.app or exposing window.chrome.metricsPrivate.
window.detect_octo = async function () {
  try {
    // -------------------------------------------------------------------------
    // Probe 1: Windows System Font Asymmetry (css_windows_system_font C++ patch)
    // -------------------------------------------------------------------------
    if (typeof document !== 'undefined' && document.createElement && typeof window.getComputedStyle === 'function') {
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

          // Octo Windows font asymmetry: status-bar is Segoe UI 12px while caption is Arial 16px.
          // On genuine Windows, caption is Segoe UI (and caption is never Arial).
          // On genuine Mac/Linux, both are Arial.
          // In AdsPower 125% DPI, sbSize is 11px. Octo C++ hardcodes 12px.
          const isOctoWinFont = sbFamily.includes('Segoe UI') &&
            !capFamily.includes('Segoe UI') &&
            capFamily.includes('Arial') &&
            sbSize === '12px' &&
            capSize === '16px';

          if (isOctoWinFont) {
            return true;
          }
        } finally {
          el.remove();
        }
      }
    }

    // -------------------------------------------------------------------------
    // Probe 2: Octo Variations Spoofer & Client Hints Artifacts
    // -------------------------------------------------------------------------
    if (typeof navigator !== 'undefined' && navigator.userAgentData) {
      // Invariant 2A: Empty Brand String in userAgentData.brands
      if (Array.isArray(navigator.userAgentData.brands)) {
        const hasEmptyBrand = navigator.userAgentData.brands.some(b =>
          b && typeof b.brand === 'string' && b.brand.trim() === '' && typeof b.version === 'string' && b.version.length > 0
        );
        if (hasEmptyBrand) {
          return true;
        }
      }

      // Invariant 2B: High-Entropy Values Verification
      if (typeof navigator.userAgentData.getHighEntropyValues === 'function') {
        const hintsPromise = navigator.userAgentData.getHighEntropyValues([
          'platform',
          'platformVersion',
          'fullVersionList',
          'architecture'
        ]);
        const timeoutPromise = new Promise((resolve) => setTimeout(() => resolve(null), 1000));
        const hints = await Promise.race([hintsPromise, timeoutPromise]);

        if (hints) {
          // Empty brand entry in fullVersionList
          if (Array.isArray(hints.fullVersionList)) {
            const hasEmptyFullBrand = hints.fullVersionList.some(b =>
              b && typeof b.brand === 'string' && b.brand.trim() === '' && typeof b.version === 'string' && b.version.length > 0
            );
            if (hasEmptyFullBrand) {
              return true;
            }
          }

          const platform = hints.platform || navigator.userAgentData.platform;

          // Linux Contract Violation: Upstream Chromium user_agent_utils.cc returns empty string ("")
          // on Linux. Octo profile generator populates kernel version strings (e.g. "5.15.0", "6.2.0").
          if (platform === 'Linux' && typeof hints.platformVersion === 'string' && hints.platformVersion.length > 0) {
            return true;
          }

          // macOS Darwin Version Contradiction:
          // Upstream Chromium strictly derives platformVersion from Darwin kernel releases (>= 20.0.0).
          // Octo injects marketing numbers (e.g. 15.7.7, 14.5.0) or legacy underscore format ("10_15_7").
          if (platform === 'macOS' && typeof hints.platformVersion === 'string') {
            if (hints.platformVersion.includes('_')) {
              return true;
            }
            const major = parseInt(hints.platformVersion.split('.')[0], 10);
            if (Number.isFinite(major) && major < 20) {
              return true;
            }
          }

          // FullVersionList brand major version alignment desync
          if (Array.isArray(hints.fullVersionList) && Array.isArray(navigator.userAgentData.brands)) {
            const isGrease = (b) => /Not.?A.?Brand|;\s*GREASE/i.test(b) || b.startsWith(';') || b.trim() === '';
            const brandMap = new Map();
            for (const b of navigator.userAgentData.brands) {
              if (b && b.brand) {
                brandMap.set(b.brand, b.version);
              }
            }
            for (const fv of hints.fullVersionList) {
              if (fv && fv.brand && !isGrease(fv.brand)) {
                const lowMajor = brandMap.get(fv.brand);
                if (lowMajor && !fv.version.startsWith(lowMajor + '.')) {
                  return true;
                }
              }
            }
          }
        }
      }
    }

    // -------------------------------------------------------------------------
    // Probe 3: Octo macOS SpeechSynthesis 210-Voice Table Artifact
    // -------------------------------------------------------------------------
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      let voices = window.speechSynthesis.getVoices();
      if (!voices || !voices.length) {
        await new Promise(resolve => {
          let timer = null;
          const handler = () => {
            try {
              if (timer) clearTimeout(timer);
            } finally {
              try { window.speechSynthesis.removeEventListener('voiceschanged', handler); } catch (_) {}
              resolve();
            }
          };
          try {
            window.speechSynthesis.addEventListener('voiceschanged', handler);
            timer = setTimeout(handler, 250);
          } catch (_) {
            handler();
          }
        });
        voices = window.speechSynthesis.getVoices();
      }

      if (Array.isArray(voices) && voices.length >= 100) {
        const isOctoMacVoiceTable = voices[0]?.name === 'Samantha' &&
          voices[1]?.name === 'Aaron' &&
          voices[2]?.name === 'Albert' &&
          voices[0]?.localService === true &&
          voices[1]?.localService === true;
        if (isOctoMacVoiceTable) {
          return true;
        }
      }
    }

    // -------------------------------------------------------------------------
    // Probe 4: Blink Editing Pipeline Command ("pasteAsHuman") in Octo Environment
    // -------------------------------------------------------------------------
    if (typeof document !== 'undefined' && typeof document.queryCommandSupported === 'function') {
      if (document.queryCommandSupported('pasteAsHuman')) {
        // Octium removes window.chrome.app or exposes metricsPrivate, whereas Mimic maintains standard window.chrome.app
        const isOctoRuntime = typeof window.chrome !== 'undefined' && (
          typeof window.chrome.app === 'undefined' ||
          typeof window.chrome.metricsPrivate !== 'undefined'
        );
        if (isOctoRuntime) {
          return true;
        }
      }
    }

    return false;
  } catch {
    return false;
  }
};
