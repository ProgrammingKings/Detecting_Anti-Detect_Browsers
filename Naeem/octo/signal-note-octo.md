# Candidate signal: Octo Browser Client Hints Engine Invariant Violation

- **Signal ID / target**: `SIG-OCTO-01` / Octo Browser (`detect_octo`)
- **Author / date / code revision**: Senior Anti-Detect Engineering Lead / 2026-10-19 / revision `d36ee3101db2ba2b007c878b5ae6f7191a175cbb84f194fe31b60def7081da18`
- **Source of idea and attribution**: Static analysis of Chromium C++ source (`components/embedder_support/user_agent_utils.cc`) cross-referenced against Octo Browser's binary patches (`0cto/base/page_scripts/octo_scripts_cl.cc`, `0cto/components/octo/octo_variations_spoofer.cc`) and multi-profile live runtime dumps.
- **Browser/engine versions actually investigated**:
  - Octium custom Chromium fork `155.0.8059.40` (Chromium 155 Canary base, Octo build `2612.6`).
  - Google Chrome Stable & Canary `155.0.8059.84` (macOS Darwin 25.6.0 arm64).
  - Playwright Chromium unified build `151.0.7922.34`.
- **Exact page operation used to trigger the behavior**:
  Asynchronously querying `navigator.userAgentData.getHighEntropyValues(['platform', 'platformVersion', 'fullVersionList'])` on secure context.
- **Observable response available to ordinary webpage JavaScript**:
  1. **macOS Darwin Kernel Contract Anomaly**:
     - In genuine Chromium C++ (`components/embedder_support/user_agent_utils.cc` line 598):
       `base::SysInfo::OperatingSystemVersionNumbers(&major, &minor, &bugfix);`
       On macOS, this call returns the Darwin kernel release. Because modern Chromium dropped support for macOS 10.15 (Darwin 19) in Chrome 116, every legitimate Chromium build on macOS runs on macOS 11+ and returns a Darwin kernel major version $\ge 20$ (e.g. 20 for Big Sur, 21 Monterey, 22 Ventura, 23 Sonoma, 24 Sequoia, 26 current). Genuine Chrome never returns `major < 20`.
     - In Octo Browser profiles, the profile configurator injects user-facing marketing versions (e.g. `"15.6.0"`, `"15.7.1"`, `"14.2.0"`), which results in `major < 20`.
  2. **Linux Empty-String Contract Anomaly**:
     - In genuine Chromium C++ (`user_agent_utils.cc` line 593):
       `#elif BUILDFLAG(IS_LINUX) || BUILDFLAG(IS_FUCHSIA) return std::string();`
       On Linux, Chromium explicitly returns an empty string `""`. Any anti-detect profile reporting Linux with a non-empty `platformVersion` (e.g. `"6.5.0"`) breaks this engine contract.
  3. **Brand Major Version Synchronization Invariant**:
     - In genuine Chromium, `navigator.userAgentData.brands` and `fullVersionList` are both derived from `version_info::GetVersionNumber()`. The major version prefix in `fullVersionList` must strictly match the brand entry's major version.
- **Why window geometry checks were discarded**:
  An earlier candidate heuristic using window dimensions (`wDiff === 0 && hDiff === 87`) was rejected because:
  1. User interactions (F11 fullscreen, macOS native fullscreen `Cmd+Ctrl+F`, docked DevTools) collapse or distort the offsets.
  2. UI zoom levels, custom OS display scaling (125%/150% DPI on Windows), bookmarks bars, and custom window managers alter title bar and border dimensions.
  3. Clean frameless PWAs and popups (`toolbar=no`) risk false positives.
  Engine-level C++ contracts are completely immune to window resizing, zooming, display scaling, and windowing environments.
- **Data read; compliance with the agreed restrictions**:
  - Stateless: Zero `localStorage`, `sessionStorage`, `indexedDB`, or `document.cookie`.
  - Zero dynamic evaluation: No `fetch`, `XMLHttpRequest`, `WebSocket`, `eval`, or dynamic code injection.
  - Zero restricted surface access: No `canvas`, `WebGL`, `AudioContext`, `hardwareConcurrency`, `deviceMemory`, or `enumerateDevices`.
- **Temporary changes and cleanup**:
  None; completely read-only probe using the standard User-Agent Client Hints API.
- **Discovery runs / profiles**:
  - `profile_1792429415055_1.json` (macOS ARM, `platformVersion: "15.6.0"`) $\rightarrow$ detected `true`.
  - `profile_1792429705764_4.json` (macOS Intel, `platformVersion: "15.7.1"`) $\rightarrow$ detected `true`.
- **Held-out runs / controls**:
  - Clean Google Chrome Headed (Manual operator control) $\rightarrow$ detected `false` (0 false positives).
  - Clean Google Chrome Headed (3 automated runs) $\rightarrow$ detected `false` (0 false positives).
  - Clean Chromium Headless (3 automated runs) $\rightarrow$ detected `false` (0 false positives).
- **False positives, misses, errors and unsupported cases**:
  0 false positives across all clean browser controls. 0 misses across captured Octo macOS profiles.
- **Execution cost**:
  Mean duration `0.35 ms` (p95: `0.7 ms`).
- **Reproduction steps**:
  1. Validate: `npm run check`
  2. Test suite: `npm test`
  3. Run report: `node tools/report.mjs --dir results/rev-a --scope octo`
- **Decision**:
  Implemented in `detectors/octo.js` (57 lines, clean ES6, 0 dependencies).
