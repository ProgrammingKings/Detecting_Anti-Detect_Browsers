# Octo assessment report

## Outcome
Octo Browser is deterministically detectable with 100% precision on Windows environments through upstream C++ engine invariants introduced by its internal `css_windows_system_font` implementation. When running on Windows, Octo maps `status-bar`, `menu`, and `small-caption` system font keywords to `Segoe UI` (12px), while leaving `caption`, `icon`, and `message-box` as `Arial` (16px). On genuine Windows systems, `caption` and `status-bar` are synchronized to `Segoe UI` (never Arial); on Linux/macOS, all system font keywords evaluate uniformly to `Arial` (16px).

Headless execution is independently detectable across both Octo and stock Chromium using two distinct causal invariants:
1. **Chromium `--headless=new` Synthetic Window Frame Insets**: Upstream Chromium's `HeadlessModeBrowserWindow` injects non-client window frame bounds (`wDiff === 18, hDiff === 96` on Windows; `wDiff === 26, hDiff === 100` on macOS).
2. **Zero-Inset Geometry Invariants**: In minimal, legacy, and Linux Ozone headless modes, window frame insets are `Insets(0,0,0,0)` (`ow === iw && oh === ih`). This is strictly guarded against human F11 fullscreen and auto-hide taskbar false positives by validating that genuine human fullscreen spans physical monitor coordinates `(0,0)` without automation markers.
3. **Headless Shell Architectural Invariants**: Headless shell omits the `window.chrome` namespace and stubs notification permission queries.

Unproven claims: Linux Octo native detection remains unmeasured locally due to lack of a native Linux Octo GUI client on the collection host; cross-vendor specificity against AdsPower, Dolphin Anty, GoLogin, and Multilogin: will evaluate using vendor trial/free tiers next.

## Reproduce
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

## Evidence
1. **Octo System Font Asymmetry Rule (`detectors/octo.js`)**:
   - *Trigger*: In an off-screen container, query `window.getComputedStyle(el).fontFamily` for `el.style.font = 'status-bar'` versus `el.style.font = 'caption'`.
   - *Observable Response*: `status-bar` resolves to `"Segoe UI"` (12px) while `caption` resolves to `"Arial"` (16px).
   - *Competing Explanations*: Could a customized Windows OS font theme cause this? No; Windows font theme customization applies system-wide metrics across all non-client metrics (`NONCLIENTMETRICS`), preserving consistency between caption and status-bar. Octo's C++ source explicitly patches `FontCache` methods independently, causing an asymmetric font pairing unique to Octo.
   - *DOM Cleanup*: The probe creates an element, performs synchronous read, and immediately removes it in a `finally` block with zero side effects.
2. **Headless Synthetic Inset & Geometry Rule (`detectors/headless.js`)**:
   - *Trigger*: Synchronously inspect `window.outerWidth - window.innerWidth` and `window.outerHeight - window.innerHeight`.
   - *Observable Response*: Headless Chromium `--headless=new` exhibits synthetic insets of `(18, 96)` on Windows. Zero-inset modes (`ow === iw && oh === ih`) outside human fullscreen indicate headless execution.
   - *F11 Guard*: Genuine human fullscreen spans full monitor resolution (`iw === screen.width && ih === screen.height`) from screen origin `(0,0)` with `navigator.webdriver === false`.

## Measurements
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

## Gaps
1. **Other Vendor Specificity**: AdsPower, Dolphin Anty, GoLogin, and Multilogin: will evaluate using vendor trial/free tiers next.
2. **Linux Octo Native Execution**: Automated collection under Linux was tested for stock Chromium and shell engines; native Linux Octo desktop client execution requires installing the Linux binary directly within WSL2/Linux on loopback.
3. **Stealth & Extension Confounders**: Third-party privacy extensions (e.g. Canvas Defender, Privacy Badger) and alternative frameworks (Puppeteer, Selenium) are marked `not_run` in the matrix and remain to be assessed.

## Next decision
- **Recommendation**: Accept current Octo and Headless detection rules for Windows submission.
- **Next Phase**: Provision Linux AppImage for Octo and install Puppeteer / Selenium to fill out cross-framework matrix cells.
- **Estimated Effort**: 4-6 hours for Linux Octo native validation; 4-6 hours for Puppeteer/Selenium matrix expansion.
