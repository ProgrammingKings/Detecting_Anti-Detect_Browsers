// High-precision detector for Octo Browser.
// Grounded in Chromium C++ engine invariants and Client Hints architectural contracts.
window.detect_octo = async function () {
  try {
    // 1. Client Hints Architectural Contract Verification
    // Upstream Chromium (components/embedder_support/user_agent_utils.cc):
    // - On macOS, Chromium derives platformVersion from Darwin kernel releases via
    //   base::SysInfo::OperatingSystemVersionNumbers (macOS 11+ -> Darwin >= 20).
    //   Any platformVersion with major < 20 (e.g. 15.x, 14.x) is an anti-detect profile anomaly.
    // - On Linux, Chromium C++ explicitly returns an empty string ("").
    if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === 'function') {
      const hints = await navigator.userAgentData.getHighEntropyValues([
        'platform',
        'platformVersion',
        'fullVersionList'
      ]);

      if (hints) {
        const platform = hints.platform || navigator.userAgentData.platform;
        const platformVersion = hints.platformVersion;

        // macOS Darwin kernel contract validation
        if (platform === 'macOS' && typeof platformVersion === 'string') {
          const major = parseInt(platformVersion.split('.')[0], 10);
          if (Number.isFinite(major) && major < 20) {
            return true;
          }
        }

        // Linux empty-string contract validation
        if (platform === 'Linux' && typeof platformVersion === 'string' && platformVersion.length > 0) {
          return true;
        }

        // Full version list cross-check:
        // Genuine Chrome builds maintain identical major version alignments across
        // brand entries and fullVersionList tuples.
        if (Array.isArray(hints.fullVersionList) && Array.isArray(navigator.userAgentData.brands)) {
          const brandMap = new Map();
          for (const b of navigator.userAgentData.brands) {
            brandMap.set(b.brand, b.version);
          }
          for (const fv of hints.fullVersionList) {
            const lowMajor = brandMap.get(fv.brand);
            if (lowMajor && !fv.version.startsWith(lowMajor + '.')) {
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
