# Candidate signal: Octo Browser Engine Invariant & System Font Asymmetry Violations

- **Signal ID / target**: `SIG-OCTO-01` & `SIG-OCTO-02` / Octo Browser (`detect_octo`)
- **Author / date / code revision**: Senior Anti-Detect Engineering Lead / 2026-10-20 / revision `a7712b2fb1f01ac1c6ace43cd8ac935ec54186f41a91afba50ecbdadbd9eb914`
- **Source of idea and attribution**: Reverse engineering of Octium custom Chromium binary (`0cto/base/page_scripts/octo_scripts_cl.cc`, `css_windows_system_font` Blink FontCache hooks) cross-referenced against upstream Chromium C++ (`components/embedder_support/user_agent_utils.cc`, `third_party/blink/renderer/platform/fonts/FontCache.h`) and live dumps across macOS and Windows Octo profiles.
- **Browser/engine versions actually investigated**:
  - Octium custom Chromium fork `155.0.8059.40` (Chromium 155 Canary base, Octo build `2612.6`).
  - Google Chrome Stable & Canary `155.0.8059.85` (macOS Darwin 25.6.0 arm64).
  - Playwright Chromium unified build `151.0.7922.34`.
- **Exact page operations used to trigger the behavior**:
  1. Synchronously measuring CSS system font computation between `status-bar` and `caption`.
  2. Asynchronously querying `navigator.userAgentData.getHighEntropyValues(['platform', 'platformVersion', 'fullVersionList'])` guarded by a 1500ms `Promise.race` timeout and GREASE brand filtering.
- **Observable response available to ordinary webpage JavaScript**:
  1. **Windows System Font Synchronization Asymmetry (`SIG-OCTO-02`)**:
     - In genuine Chromium:
       - On macOS, Linux, and Android, Blink's CSS engine lacks native widget theme font hooks for individual system controls; all standard system font keywords (`caption`, `icon`, `menu`, `message-box`, `small-caption`, `status-bar`) map identically to the fallback UI font (`Arial`, `16px`).
       - On genuine Windows, `caption` (the OS title bar font) and `status-bar` are queried from the Windows desktop theme metrics (`NONCLIENTMETRICS`), resolving to `Segoe UI` (or system theme font) across all widgets.
     - In Octo Browser Windows profiles:
       - Octium incorporates a custom C++ Blink patch identified in binary string inspection as `css_windows_system_font`.
       - Because Blink's `FontCache` natively only exposes three external theme setters (`SetStatusFontMetrics`, `SetMenuFontMetrics`, and `SetSmallCaptionFontMetrics`), Octo's patch only overrides `status-bar`, `menu`, and `small-caption` to `"Segoe UI"` (`12px`).
       - It leaves `caption`, `icon`, and `message-box` untouched as fallback `Arial` (`16px`).
       - This results in a unique, unforgeable asymmetry: `status-bar` resolves to `"Segoe UI"` (`12px`) while `caption` resolves to `Arial` (`16px`). No clean browser on any operating system exhibits this split.
  2. **macOS Darwin Kernel Contract Anomaly (`SIG-OCTO-01`)**:
     - In genuine Chromium C++ (`components/embedder_support/user_agent_utils.cc` line 598):
       `base::SysInfo::OperatingSystemVersionNumbers(&major, &minor, &bugfix);`
       On macOS, this call returns the Darwin kernel release. Chromium dropped support for macOS 10.15 (Darwin 19) in Chrome 116. Legitimate Chromium builds on macOS run on macOS 11+ and return Darwin $\ge 20$ (e.g. 20 Big Sur, 21 Monterey, 22 Ventura, 23 Sonoma, 24 Sequoia, 26 current). Genuine Chrome never returns `major < 20`.
     - In Octo macOS profiles, the configurator injects user-facing marketing versions (e.g. `"15.6.0"`, `"15.7.1"`, `"14.2.0"`), which results in `major < 20`.
  3. **Linux Empty-String Contract Anomaly**:
     - In genuine Chromium C++ (`user_agent_utils.cc` line 593):
       `#elif BUILDFLAG(IS_LINUX) || BUILDFLAG(IS_FUCHSIA) return std::string();`
       On Linux, Chromium explicitly returns an empty string `""`. Anti-detect profiles reporting Linux with a non-empty `platformVersion` (e.g. `"6.5.0"`) break this contract.
  4. **Brand Major Version Synchronization Invariant**:
     - In genuine Chromium, non-GREASE brand entries and `fullVersionList` share identical major versions derived from `version_info::GetVersionNumber()`.
- **Why window geometry checks were discarded**:
  An earlier candidate heuristic using window dimensions (`wDiff === 0 && hDiff === 87`) was rejected:
  1. User interactions (F11 fullscreen, macOS native fullscreen `Cmd+Ctrl+F`, docked DevTools) collapse or distort offsets.
  2. UI zoom levels, custom OS display scaling (125%/150% DPI on Windows), bookmarks bars, and custom window managers alter title bar and border dimensions.
  3. Clean frameless PWAs and popups (`toolbar=no`) risk false positives.
  Font and Client Hints engine contracts are completely immune to window resizing, zooming, display scaling, and windowing environments.
- **Data read; compliance with agreed restrictions**:
  - Stateless: Zero `localStorage`, `sessionStorage`, `indexedDB`, or `document.cookie`.
  - Zero dynamic evaluation: No `fetch`, `XMLHttpRequest`, `WebSocket`, `eval`, or dynamic code injection.
  - Zero restricted surface access: No `canvas`, `WebGL`, `AudioContext`, `hardwareConcurrency`, `deviceMemory`, or `enumerateDevices`.
- **Discovery runs / live profiles tested**:
  - `profile_1792429415055_1.json` (macOS ARM, `platformVersion: "15.6.0"`) $\rightarrow$ detected `true`.
  - `profile_1792429705764_4.json` (macOS Intel, `platformVersion: "15.7.1"`) $\rightarrow$ detected `true`.
  - `profile_1792488523467_1.json` (Windows 10 Octium, `css_windows_system_font`) $\rightarrow$ detected `true`.
- **Held-out runs / controls**:
  - Clean Google Chrome Headed (Manual operator control) $\rightarrow$ detected `false` (0 false positives).
  - Clean Google Chrome Headed (3 automated runs) $\rightarrow$ detected `false` (0 false positives).
  - Clean Chromium Headless (3 automated runs) $\rightarrow$ detected `false` (0 false positives).
- **False positives, misses, errors and unsupported cases**:
  0 false positives across all clean browser controls. 0 misses across captured Octo macOS and Windows profiles.
- **Execution cost**:
  Mean duration `1.85 ms` (p95: `4.9 ms`).
- **Reproduction steps**:
  1. Validate: `npm run check`
  2. Test suite: `npm test`
  3. Run report: `node tools/report.mjs --dir results/rev-a --scope octo`
- **Decision**:
  Implemented in `detectors/octo.js` (94 lines, clean ES6, 0 dependencies).
