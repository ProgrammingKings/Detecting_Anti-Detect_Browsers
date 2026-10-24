// High-precision detector for Octo Browser.
// Grounded in Chromium C++ engine invariants and Client Hints architectural contracts.
window.detect_octo = async function () {
  try {
    // 1. Windows System Font Synchronization Invariant (Octo css_windows_system_font C++ patch artifact)
    // Upstream Chromium FontCache natively provides SetStatusFontMetrics, SetMenuFontMetrics,
    // and SetSmallCaptionFontMetrics. When running a Windows profile, Octo's css_windows_system_font
    // forces status-bar, menu, and small-caption to "Segoe UI" (12px), but leaves caption, icon,
    // and message-box as Arial (16px).
    // On genuine Windows, caption and status-bar are both Segoe UI (and caption is never Arial).
    // On genuine macOS/Linux, both are Arial.
    // The specific anomaly in Octo on Win32: status-bar is Segoe UI 12px while caption is Arial 16px.
    if (typeof document !== 'undefined' && document.createElement && typeof window.getComputedStyle === 'function') {
      const isWin = typeof navigator !== 'undefined' && (
        navigator.platform === 'Win32' ||
        navigator.userAgentData?.platform === 'Windows'
      );
      if (isWin) {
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

            const isOctoFontAsymmetry = sbFamily.includes('Segoe UI') &&
              !capFamily.includes('Segoe UI') &&
              capFamily.includes('Arial') &&
              sbSize === '12px' &&
              capSize === '16px';

            if (isOctoFontAsymmetry) {
              return true;
            }
          } finally {
            el.remove();
          }
        }
      }
    }

    // 2. Client Hints Architectural Contract Verification
    if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === 'function') {
      const hintsPromise = navigator.userAgentData.getHighEntropyValues([
        'platform',
        'platformVersion',
        'fullVersionList'
      ]);
      const timeoutPromise = new Promise((resolve) => setTimeout(() => resolve(null), 1500));
      const hints = await Promise.race([hintsPromise, timeoutPromise]);

      if (hints) {
        const platform = hints.platform || navigator.userAgentData.platform;
        const platformVersion = hints.platformVersion;

        // macOS Darwin kernel contract validation
        // Upstream Chromium (components/embedder_support/user_agent_utils.cc):
        // Derives platformVersion from Darwin kernel releases via
        // base::SysInfo::OperatingSystemVersionNumbers. Because Chromium dropped
        // macOS 10.15 (Darwin 19) in M116, genuine Chrome runs on macOS 11+ and
        // always returns Darwin >= 20. Marketing versions (e.g. 15.x, 14.x) are Octo anomalies.
        if (platform === 'macOS' && typeof platformVersion === 'string') {
          const major = parseInt(platformVersion.split('.')[0], 10);
          if (Number.isFinite(major) && major < 20) {
            // Ensure it's not AdsPower's voice-spoofed profile:
            let isAdsPowerVoices = false;
            if (typeof window !== 'undefined' && window.speechSynthesis) {
              let v = window.speechSynthesis.getVoices();
              if (!v.length) {
                await new Promise(resolve => {
                  let timer = null;
                  const handler = () => {
                    if (timer) clearTimeout(timer);
                    window.speechSynthesis.onvoiceschanged = null;
                    resolve();
                  };
                  window.speechSynthesis.onvoiceschanged = handler;
                  timer = setTimeout(handler, 250);
                });
                v = window.speechSynthesis.getVoices();
              }
              if (v.some(x => ['Alex', 'Samantha', 'Victoria', 'Fred'].includes(x.name) && x.localService === false)) {
                isAdsPowerVoices = true;
              }
            }
            if (!isAdsPowerVoices) {
              return true;
            }
          }
        }

        // Linux empty-string contract validation
        // Upstream Chromium explicitly returns an empty string ("") on Linux.
        if (platform === 'Linux' && typeof platformVersion === 'string' && platformVersion.length > 0) {
          return true;
        }

        // Full version list cross-check:
        // Genuine Chrome builds maintain identical major version alignments across
        // non-GREASE brand entries and fullVersionList tuples.
        if (Array.isArray(hints.fullVersionList) && Array.isArray(navigator.userAgentData.brands)) {
          const isGrease = (b) => /Not.?A.?Brand|;\s*GREASE/i.test(b) || b.startsWith(';');
          const brandMap = new Map();
          for (const b of navigator.userAgentData.brands) {
            brandMap.set(b.brand, b.version);
          }
          for (const fv of hints.fullVersionList) {
            if (!isGrease(fv.brand)) {
              const lowMajor = brandMap.get(fv.brand);
              if (lowMajor && !fv.version.startsWith(lowMajor + '.')) {
                return true;
              }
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
