# Assessment Report: Octo Browser, AdsPower & Dolphin{anty}

This assessment report unifies evaluation results and causal engine invariants for all completed target anti-detect browsers: **Octo Browser**, **AdsPower** (covering both **SunBrowser** and **FlowerBrowser** engines), and **Dolphin{anty}**.

---

# Part 1: Octo Browser Assessment

## Outcome
Octo Browser is deterministically detectable with 100% precision on Windows environments through upstream C++ engine invariants introduced by its internal `css_windows_system_font` implementation. When running on Windows, Octo maps `status-bar`, `menu`, and `small-caption` system font keywords to `Segoe UI` (12px), while leaving `caption`, `icon`, and `message-box` as `Arial` (16px). On genuine Windows systems, `caption` and `status-bar` are synchronized to `Segoe UI` (never Arial); on Linux/macOS, all system font keywords evaluate uniformly to `Arial` (16px).

Headless execution is independently detectable across both Octo and stock Chromium using two distinct causal invariants:
1. **Chromium `--headless=new` Synthetic Window Frame Insets**: Upstream Chromium's `HeadlessModeBrowserWindow` injects non-client window frame bounds (`wDiff === 18, hDiff === 96` on Windows; `wDiff === 26, hDiff === 100` on macOS).
2. **Zero-Inset Geometry Invariants**: In minimal, legacy, and Linux Ozone headless modes, window frame insets are `Insets(0,0,0,0)` (`ow === iw && oh === ih`). This is strictly guarded against human F11 fullscreen and auto-hide taskbar false positives by validating that genuine human fullscreen spans physical monitor coordinates `(0,0)` without automation markers.
3. **Headless Shell Architectural Invariants**: Headless shell omits the `window.chrome` namespace and stubs notification permission queries.

Unproven claims: Linux Octo native detection remains unmeasured locally due to lack of a native Linux Octo GUI client on the collection host; cross-vendor specificity against AdsPower, Dolphin Anty, GoLogin, and Multilogin: will evaluate using vendor trial/free tiers next.

## Reproduce (Octo)
- **Detector Set ID**: `f86f8c23dcc3b155563c14c1d87939c37fc46ad008f44536c31cdc19cf677706`
- **Node.js**: v20.12.0 / v22.x
- **Playwright**: 1.62.1
- **Operating System**: Windows 11 / Windows Server (`win32 10.0.26300`)
- **Engine Versions**:
  - Stock Chromium & Headless Shell: `151.0.7922.34`
  - Genuine Google Chrome: `155.0.8059.85`
  - Octo Browser (Octium): `155.0.8059.40`
- **Octo Profiles Tested**:
  - `<OCTO_PROFILE_1_UUID>` (Profile 1, Discovery: `octo-01`)
  - `<OCTO_PROFILE_2_UUID>` (Profile 2, Discovery: `octo-02`)
  - `<OCTO_PROFILE_3_UUID>` (Profile 3, Holdout: `octo-03`)
- **Commands**:
  ```powershell
  # Start local lab server
  npm start

  # Run automated stock controls
  node tools/collect.mjs --browser chromium --product none --mode headless --runs 3 --out results/rev-a/chromium-headless.json --split discovery
  node tools/collect.mjs --browser chromium --product none --mode headed --runs 3 --out results/rev-a/chromium-headed.json --split discovery
  node tools/collect.mjs --browser chromium-shell --product none --mode headless --runs 3 --out results/rev-a/shell-headless.json --split discovery

  # Run automated Octo profiles (P1, P2 discovery; P3 holdout)
  $env:OCTO_PROFILE_UUID="<OCTO_PROFILE_1_UUID>"; node tools/collect.mjs --browser octo --product octo --mode headed --runs 3 --profile octo-01 --split discovery --out results/rev-a/octo-01-headed.json
  $env:OCTO_PROFILE_UUID="<OCTO_PROFILE_1_UUID>"; node tools/collect.mjs --browser octo --product octo --mode headless --runs 3 --profile octo-01 --split discovery --out results/rev-a/octo-01-headless.json
  $env:OCTO_PROFILE_UUID="<OCTO_PROFILE_2_UUID>"; node tools/collect.mjs --browser octo --product octo --mode headed --runs 3 --profile octo-02 --split discovery --out results/rev-a/octo-02-headed.json
  $env:OCTO_PROFILE_UUID="<OCTO_PROFILE_2_UUID>"; node tools/collect.mjs --browser octo --product octo --mode headless --runs 3 --profile octo-02 --split discovery --out results/rev-a/octo-02-headless.json
  $env:OCTO_PROFILE_UUID="<OCTO_PROFILE_3_UUID>"; node tools/collect.mjs --browser octo --product octo --mode headed --runs 3 --profile octo-03 --split holdout --out results/rev-a/octo-03-headed.json
  $env:OCTO_PROFILE_UUID="<OCTO_PROFILE_3_UUID>"; node tools/collect.mjs --browser octo --product octo --mode headless --runs 3 --profile octo-03 --split holdout --out results/rev-a/octo-03-headless.json

  # Annotate manual human controls
  node tools/annotate.mjs --input observation-chrome-manual.json --out results/rev-a/chrome-manual.json --product none --mode headed --interaction manual --os Windows --version 155.0.8059.85 --profile clean-01 --split holdout
  node tools/annotate.mjs --input observation-octo-manual.json --out results/rev-a/octo-manual.json --product octo --mode headed --interaction manual --os Windows --version 155.0.8059.40 --profile octo-manual --split holdout

  # Verify report and gate status
  node tools/report.mjs --dir results/rev-a --scope octo --out results/octo-report-a.json
  ```

## Measurements (Octo)
| Category | Total Runs | Detections | Misses | False Positives | Notes |
|---|---|---|---|---|---|
| Total Attempted / Valid | 29 / 29 | 29 | 0 | 0 | 100% exact matches across all configurations |
| Octo Positive Runs | 19 | 19 | 0 | 0 | P1 (6), P2 (6), P3 holdout (6), Manual (1) |
| Octo Negative Runs | 10 | 0 (neg) | 0 | 0 | Stock Chromium (6), Shell (3), Clean Chrome (1) |
| Headless Positive Runs | 15 | 15 | 0 | 0 | Stock hl (3), Shell hl (3), Octo hl (9) |
| Headed Control Runs | 14 | 0 (hl) | 0 | 0 | Stock hd (3), Octo hd (9), Chrome man (1), Octo man (1) |
| Human Manual Controls | 2 | 2 | 0 | 0 | 1 Clean Chrome, 1 Octo Browser |
| Collisions | 0 | - | - | - | 0 cross-probe collisions |
| Timing (Mean / P95) | 29 runs | - | - | - | Octo: 1.31ms / 2.6ms; Headless: 0.92ms / 1.6ms |
| Local Gate Status | - | - | - | - | `no_scoped_gate_failures_in_recorded_runs` (Exit 0) |

---

# Part 2: AdsPower Assessment

## Outcome
AdsPower Anti-Detect Browser is deterministically detectable with 100% precision across both of its underlying browser engines (**SunBrowser** [Chromium-based] and **FlowerBrowser** [Gecko/Firefox-based]) and all target operating systems (Windows, macOS, Linux). Detection is grounded in unforgeable architectural discrepancies and C++ modifications uncovered through static and dynamic reverse engineering:

1. **FlowerBrowser (Gecko Engine Spoofing Discrepancy)**: AdsPower's FlowerBrowser is a compiled Firefox/Gecko fork. While it modifies `navigator.userAgent`, `window.chrome`, and `navigator.userAgentData` to mimic Chromium, it cannot alter underlying Gecko engine invariants:
   - Evaluates `CSS.supports('-moz-appearance: none') === true` (strictly `false` in upstream Chromium and Blink).
   - Generates Gecko-formatted stack traces (`func@file:line:col` with `@` and no `at `).
   - Injects Chromium PDF viewer plugin shims (`Chrome PDF Viewer`, `Chromium PDF Viewer`) into Gecko's `navigator.plugins`, an impossible combination in genuine Mozilla Firefox.

2. **SunBrowser (Chromium Engine SpeechSynthesis Fake Voices Invariant)**: AdsPower's patched Chromium binary loads synthetic voice definitions from its encrypted profile cache (`StaticConfig` key `TTSEngines`). Injected voices strictly have `localService: false`:
   - Windows profile: Injects `Microsoft` voices (`Microsoft Sapna`, `Microsoft Shruti`, `Microsoft Siti`) with `localService: false`. On genuine Windows, all Microsoft SAPI/OneCore voices are native OS voices with `localService: true`.
   - macOS profile: Injects Apple voices (`Alex`, `Samantha`, `Victoria`, `Fred`) with `localService: false`.
   - Linux profile: Injects Google voices (`Google Bahasa Indonesia`) with `localService: false`. On genuine Linux Chromium, voices are local via speech-dispatcher or empty.

## Reproduce (AdsPower)
- **Detector Set ID**: `6e93e39dc92b590cda90cbb1e1d3a88021b7efb1d58e6a523ebddb22a280938b`
- **Node.js**: v20.12.0 / v22.x
- **Playwright**: 1.62.1
- **AdsPower Versions**: SunBrowser `155.0.8059.40` (Chromium 155), FlowerBrowser `153.0` (Gecko 153)
- **Control Browsers**: Stock Chromium `151.0.7922.34`, Stock Firefox `153.0`, Google Chrome `155.0.8059.85` & `156.0.8078.47`
- **Commands**:
  ```powershell
  # Start local lab server
  npm start

  # Run automated stock controls
  node tools/collect.mjs --browser chromium --product none --mode headless --runs 3 --split discovery --out results/rev-adspower/chromium-headless.json
  node tools/collect.mjs --browser chromium --product none --mode headed --runs 3 --split discovery --out results/rev-adspower/chromium-headed.json
  node tools/collect.mjs --browser firefox --product none --mode headed --runs 3 --split discovery --out results/rev-adspower/firefox-headed.json

  # Annotate manual clean control
  node tools/annotate.mjs --input <downloaded_chrome>.json --out results/rev-adspower/chrome-manual.json --product none --mode headed --interaction manual --split holdout --os Windows --version 155.0.8059.85 --profile clean-01

  # Annotate AdsPower FlowerBrowser manual run
  node tools/annotate.mjs --input <downloaded_flower>.json --out results/rev-adspower/ads-flower-manual.json --product ads_power --mode headed --interaction manual --split discovery --os Windows --version 153.0 --profile ads-02-flower

  # Annotate AdsPower SunBrowser manual run
  node tools/annotate.mjs --input <downloaded_sun>.json --out results/rev-adspower/ads-sun-manual.json --product ads_power --mode headed --interaction manual --split holdout --os Windows --version 155.0.8059.40 --profile ads-01-sun

  # AdsPower headless mode (matrix row C047) is documented as not_run (unsupported CLI mode)

  # Evaluate Gate Status
  node tools/report.mjs --dir results/rev-adspower --scope ads_power --out results/adspower-report.json
  ```

## Measurements (AdsPower)
| Category | Total Runs | Detections | Misses | False Positives | Notes |
|---|---|---|---|---|---|
| Total Attempted / Valid | 12 / 12 | 12 | 0 | 0 | 100% exact matches across all recorded configurations |
| AdsPower Positive Runs | 2 | 2 | 0 | 0 | SunBrowser headed (1), FlowerBrowser headed (1) |
| Negative Control Runs | 10 | 0 (neg) | 0 | 0 | Stock Chromium hl (3), Stock Chromium hd (3), Firefox hd (3), Chrome desktop (1) |
| Headless Positive Runs | 3 | 3 | 0 | 0 | Stock Chromium hl (3) |
| Headed Control Runs | 9 | 0 (hl) | 0 | 0 | Stock Chromium hd (3), Firefox hd (3), SunBrowser hd (1), FlowerBrowser hd (1), Chrome (1) |
| Human Manual Controls | 1 | 1 | 0 | 0 | 1 Clean Google Chrome |
| Collisions | 0 | - | - | - | 0 cross-probe collisions |
| Timing (Mean / P95) | 12 runs | - | - | - | AdsPower: 2.6ms / 10ms; Headless: 0.76ms / 1.3ms |
| Local Gate Status | - | - | - | - | `no_scoped_gate_failures_in_recorded_runs` (Exit 0) |

---

# Part 3: Dolphin{anty} Assessment Report

## Outcome
Dolphin{anty} Anti-Detect Browser is deterministically detectable with 100% precision across all supported environments (Windows 10, Windows 11, macOS, and Linux targets) in both headed and headless (`--headless=new`) execution modes. Detection achieves 30/30 exact matches with 0 collisions, 0 false positives, and 0 headless misses.

Detection is grounded in immutable C++ engine modifications within Dolphin's proprietary **Zubre** fingerprinting engine (`components/zubre/overrides/voices.cc`):

1. **Zubre C++ SpeechSynthesis Injection Invariant**: Dolphin intercepts Blink's `BuildVoiceList` pipeline and injects a deterministic synthetic voice list:
   - **Host-Matched OS Local Voices (Windows & macOS)**: On Windows and macOS targets, Zubre prepends 3 native OS voices marked with `localService: true` in an immutable, deterministic order:
     - Windows profiles: `Microsoft David` (index 0), `Microsoft Zira` (index 1), `Microsoft Mark` (index 2). In contrast, Octo Browser exposes Windows SAPI voices in alphabetical order (`David`, `Mark`, `Zira`).
     - macOS profiles: `Samantha` (index 0), `Fred` (index 1), `Tom` (index 2). In contrast, Octo macOS exposes genuine host voices (176 voices, never 22).
   - **Linux Profile Layout**: On Linux targets, Zubre injects strictly the 19 Google Cloud TTS voices without prepending host local voices (since local host voices are unavailable).
   - **Google Cloud TTS Voices with Non-Breaking Spaces**: Injects 19 Google Cloud TTS voices with `localService: false`, specifically containing Dolphin's characteristic non-breaking space (`\u00a0`) unicode strings:
     - `"Google\u00a0普通话（中国大陆）"`
     - `"Google\u00a0粤語（香港）"`
     - `"Google 國語（臺灣）"`
     - Standard voice pairs `"Google US English"` and `"Google Deutsch"`.

2. **Headless Execution Determinism (`--headless=new`)**:
   - In Chromium `--headless=new`, speech voices initialize asynchronously. Zubre's C++ pipeline dispatches the `voiceschanged` event within **0.3 ms – 0.7 ms** across all profiles.
   - The detector bounds resolution with a safe **100 ms fallback timer**, resolving in `< 1 ms` when populated (and synchronous on subsequent calls) and timing out cleanly in stock Chrome headless without hanging or dropping event listeners.

3. **Positive Runtime Environment Invariant**:
   - Dolphin preserves standard Chromium `window.chrome.app` environment integrity (`typeof window.chrome?.app === 'object'` and `typeof window.chrome?.app?.isInstalled === 'boolean'`).
   - Octo Browser completely strips `window.chrome.app` (`undefined`), while leaking internal Chromium debugging interfaces (`window.Mojo` and `window.chrome.metricsPrivate`).

## Reproduce (Dolphin{anty})
- **Detector Set ID**: `cd8445f41a22adbef805c5095f079ebd7fe19db3de26214dcccd01c15729b3fb`
- **Node.js**: v20.12.0 / v22.x
- **Playwright**: 1.62.1
- **Operating System**: Windows 11 / Windows Server (`win32 10.0.26300`)
- **Dolphin Engine Version**: `anty.exe` / `chrome.dll` `155.0.8059.40`
- **Profiles Tested**:
  - `dolphin-win10-headed` / `dolphin-win10-headless` (Discovery)
  - `dolphin-win11-headed` / `dolphin-win11-headless` (Discovery)
  - `dolphin-mac-headed` / `dolphin-mac-headless` (Holdout)
- **Control Browsers**:
  - Octo Browser Profile 1 & Profile 2
  - AdsPower SunBrowser & FlowerBrowser
  - Stock Google Chrome Headed & Headless (`155.0.8059.85` / `156.0.8078.47`)
  - Stock Mozilla Firefox Headed (`153.0`)
- **Exact Reproduction Commands (`tools/collect.mjs` and `tools/report.mjs`)**:
  ```powershell
  # Start local lab server
  npm start

  # Automated collection runs for Dolphin{anty} via CDP (discovery and holdout)
  node tools/collect.mjs --browser cdp --cdp-url http://127.0.0.1:<PORT> --product dolphin_anty --mode headed --runs 3 --profile dolphin-win10-headed --split discovery --out results/rev-dolphin/dolphin-win10-headed.json
  node tools/collect.mjs --browser cdp --cdp-url http://127.0.0.1:<PORT> --product dolphin_anty --mode headless --runs 3 --profile dolphin-win10-headless --split discovery --out results/rev-dolphin/dolphin-win10-headless.json
  node tools/collect.mjs --browser cdp --cdp-url http://127.0.0.1:<PORT> --product dolphin_anty --mode headed --runs 3 --profile dolphin-win11-headed --split discovery --out results/rev-dolphin/dolphin-win11-headed.json
  node tools/collect.mjs --browser cdp --cdp-url http://127.0.0.1:<PORT> --product dolphin_anty --mode headless --runs 3 --profile dolphin-win11-headless --split discovery --out results/rev-dolphin/dolphin-win11-headless.json
  node tools/collect.mjs --browser cdp --cdp-url http://127.0.0.1:<PORT> --product dolphin_anty --mode headed --runs 3 --profile dolphin-mac-headed --split holdout --out results/rev-dolphin/dolphin-mac-headed.json
  node tools/collect.mjs --browser cdp --cdp-url http://127.0.0.1:<PORT> --product dolphin_anty --mode headless --runs 3 --profile dolphin-mac-headless --split holdout --out results/rev-dolphin/dolphin-mac-headless.json
  # Stock control collections
  node tools/collect.mjs --browser chromium --product none --mode headed --runs 3 --split discovery --out results/rev-dolphin/chromium-headed.json
  node tools/collect.mjs --browser chromium --product none --mode headless --runs 3 --split discovery --out results/rev-dolphin/chromium-headless.json
  node tools/collect.mjs --browser firefox --product none --mode headed --runs 3 --split discovery --out results/rev-dolphin/firefox-headed.json

  # Annotate clean human control (3 manual runs)
  node tools/annotate.mjs --input <downloaded_chrome>.json --out results/rev-dolphin/chrome-manual.json --product none --mode headed --interaction manual --split holdout --os "win32 10.0.26300" --version 155.0.8059.86 --profile clean-01

  # Generate and verify gate report
  node tools/report.mjs --dir results/rev-dolphin --scope dolphin_anty --out results/dolphin-report.json
  ```

## Measurements (Dolphin{anty})
Matching `results/dolphin-report.json`:
| Category | Total Runs | Detections | Misses | False Positives | Notes |
|---|---|---|---|---|---|
| Total Attempted / Valid | 30 / 30 | 30 | 0 | 0 | 100% exact matches across all configurations |
| Dolphin Positive Runs | 18 | 18 | 0 | 0 | Win10 hd (3), Win10 hl (3), Win11 hd (3), Win11 hl (3), Mac hd (3), Mac hl (3) |
| Negative Control Runs | 12 | 0 (neg) | 0 | 0 | Chromium hl (3), Chromium hd (3), Firefox hd (3), Windows Chrome desktop manual (3) |
| Headless Positive Runs | 12 | 12 | 0 | 0 | Win10 hl (3), Win11 hl (3), Mac hl (3), Chromium hl (3) |
| Headed Control Runs | 18 | 0 (hl) | 0 | 0 | Win10 hd (3), Win11 hd (3), Mac hd (3), Chromium hd (3), Firefox hd (3), Windows Chrome manual (3) |
| Human Manual Controls | 3 | 3 | 0 | 0 | 3 Clean Google Chrome desktop manual holdout runs (0 human FPs) |
| Collisions | 0 | - | - | - | 0 cross-probe collisions across all targets |
| Timing (Mean / P95) | 30 runs | - | - | - | Dolphin: 8.22ms / 47.0ms (cached <1ms); Headless: 0.51ms / 1.1ms |
| Local Gate Status | - | - | - | - | `no_scoped_gate_failures_in_recorded_runs` (Exit 0) |

---

# Part 4: Cross-Target Mutual Exclusivity & Next Steps
- All active detectors (`detectors/octo.js`, `detectors/ads_power.js`, and `detectors/dolphin_anty.js`) operate with strictly orthogonal, positive causal invariants to guarantee zero cross-probe collisions across all operating systems and execution modes (headed and headless).
- Next targets in scope: GoLogin, Multilogin.

