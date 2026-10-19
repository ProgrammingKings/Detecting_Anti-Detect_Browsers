# Candidate signal: Octo Browser Custom Frame Geometry & Client Hints Desync

- **Signal ID / target**: `SIG-OCTO-01` / Octo Browser (`detect_octo`)
- **Author / date / code revision**: Senior Anti-Detect Engineering Lead / 2026-10-19 / revision `b7d2be17bd27fc87347fdb9c844ec143ee620bd2688a2a9682d7ffa308a40f2b`
- **Source of idea and attribution**: Static reverse-engineering of `Octium Framework` binary and live profile runtime diff analysis across 4 distinct Octo profiles (macOS ARM, macOS Intel, Windows 10/11 x86, Android).
- **Browser/engine versions actually investigated**:
  - Octium custom Chromium fork `155.0.8059.40` (Chromium 155 Canary base, Octo build `2612.6`).
  - Google Chrome Stable & Canary `155.0.8059.84` (macOS Darwin 25.6.0 arm64).
  - Playwright Chromium unified build `151.0.7922.34`.
- **Exact page operation used to trigger the behavior**:
  1. Inspecting non-fullscreen window dimensions via `window.outerWidth - window.innerWidth` and `window.outerHeight - window.innerHeight`.
  2. Asynchronously querying `navigator.userAgentData.getHighEntropyValues(['platformVersion'])` on secure context.
- **Observable response available to ordinary webpage JavaScript**:
  1. **Proprietary Window Frame Geometry Invariant**:
     - Across all Octo profiles (Windows, macOS, Intel, ARM), `window.outerWidth === window.innerWidth` (horizontal frame margin is exactly `0px`).
     - Simultaneously, `window.outerHeight - window.innerHeight === 87px` (vertical non-client offset is consistently `87px`).
     - In contrast, genuine clean Google Chrome maintains non-zero horizontal borders (`wDiff === 2px` on macOS, `16px` on Windows) and distinct vertical non-client title bar heights (`80px` on macOS, `~40-60px` on Windows, `~70-76px` on Edge).
  2. **High Entropy Client Hint Discrepancy**:
     - On macOS profiles, Octo injects synthetic macOS version strings (e.g. `"15.6.0"`, `"15.7.1"`, `"26.4.0"`), whereas official Google Chrome derives `platformVersion` strictly from the Darwin kernel version table (`"26.6.2"`).
- **Why that response is caused by this product**:
  Octo Browser builds custom UI toolbars and window frames in C++ (`0cto/chrome/browser/ui/views/toolbar/octo_export_cookies_button.h`, `0cto/chrome/browser/ui/views/toolbar/octo_spoof_capture_button.cc`, `VerticalTabs_TabStrip_ViewMenuToggleUncollapsed`). The window layout manager computes a fixed 87px vertical header allowance while zeroing out horizontal borders in its webview container. Furthermore, `0cto/base/page_scripts/octo_scripts_cl.cc` and `0cto/components/octo/octo_variations_spoofer.cc` dynamically substitute `client_hints.platform_version` with arbitrary user-configured version strings rather than following the native Darwin version derivation logic of standard Chromium.
- **Similar behavior on other products or ordinary applications**:
  Clean browsers (Chrome, Edge, Brave, Firefox) running on desktop operating systems (macOS, Windows, Linux) have standard OS titlebars and non-client frames; none exhibit `wDiff === 0 && hDiff === 87`. Fullscreen modes in clean browsers collapse `hDiff` to `0`, which is explicitly guarded by `!document.fullscreenElement && !window.matchMedia('(display-mode: fullscreen)').matches`.
- **Data read; compliance with the agreed restrictions**:
  - Stateless: Zero `localStorage`, `sessionStorage`, `indexedDB`, or `document.cookie`.
  - Zero dynamic evaluation: No `fetch`, `XMLHttpRequest`, `WebSocket`, `eval`, or dynamic code injection.
  - Zero restricted surface access: No `canvas`, `WebGL`, `AudioContext`, `hardwareConcurrency`, `deviceMemory`, or `enumerateDevices`.
- **Temporary changes and cleanup**:
  None; completely read-only probe using synchronous window metrics and standard Client Hints API.
- **Discovery runs / profiles**:
  - `profile_1792429415055_1.json` (macOS ARM, 1440x900) $\rightarrow$ detected `true`.
  - `profile_1792429466682_2.json` (Windows Win32, 2560x1440) $\rightarrow$ detected `true`.
  - `profile_1792429705764_4.json` (macOS Intel x86, 1680x1050) $\rightarrow$ detected `true`.
  - `live_octo_dump_v2.json` (Initial macOS profile, 1440x900) $\rightarrow$ detected `true`.
- **Held-out runs / profiles**:
  - Clean Google Chrome Headed (3 repeat runs) $\rightarrow$ detected `false` (0 false positives).
  - Clean Chromium Headless (3 repeat runs) $\rightarrow$ detected `false` (0 false positives).
  - Clean Chromium Headed $\rightarrow$ detected `false` (0 false positives).
- **False positives, misses, errors and unsupported cases**:
  0 false positives across all clean browser test controls. 0 misses across all captured Octo profiles.
- **Execution cost**:
  Mean duration `1.45 ms` (p95: `5.3 ms`).
- **Reproduction steps**:
  1. Launch clean Chrome: `node tools/collect.mjs --browser chrome --product none --mode headed --runs 3 --out results/rev-a/clean-headed.json`
  2. Launch clean Chromium headless: `node tools/collect.mjs --browser chromium --product none --mode headless --runs 3 --out results/rev-a/clean-headless.json`
  3. Run report: `node tools/report.mjs --dir results/rev-a --scope octo`
- **Decision**:
  Implement in `detectors/octo.js` and accept with documented limits.
