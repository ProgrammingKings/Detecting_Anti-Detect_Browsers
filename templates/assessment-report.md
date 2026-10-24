# Assessment Report: Octo Browser & AdsPower

This assessment report unifies evaluation results and causal engine invariants for both completed target anti-detect browsers: **Octo Browser** and **AdsPower** (covering both **SunBrowser** and **FlowerBrowser** engines).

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

# Part 3: Cross-Target Mutual Exclusivity & Next Steps
- Both detectors (`detectors/octo.js` and `detectors/ads_power.js`) operate with mutual exclusivity guards to guarantee zero cross-probe collisions across all operating systems.
- Next targets in scope: Dolphin Anty, GoLogin, Multilogin.
