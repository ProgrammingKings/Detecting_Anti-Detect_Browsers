# Daily update: 2026-10-23

## Completed today
- Completed reverse-engineering and deterministic dual-engine detection for **AdsPower** (`detectors/ads_power.js`), covering both **SunBrowser** (custom Chromium) and **FlowerBrowser** (custom Gecko/Firefox).
- Root-caused and permanently eliminated the high-DPI subpixel layout jitter trap (`getBoundingClientRect`) that caused false positives on 125% DPI displays.
- Identified and proved two rock-solid causal engine invariants:
  1. **FlowerBrowser**: Dual-engine spoofing discrepancy (`CSS.supports('-moz-appearance: none')` + stack formatting) and cross-engine leaked Chromium PDF viewer plugins (`Chrome PDF Viewer` present inside Gecko).
  2. **SunBrowser**: StaticConfig `TTSEngines` hardcoded voice injection containing synthetic Microsoft SAPI voices with physically impossible `localService: false` flags.
- Removed fragile window geometry probes (`outerWidth === innerWidth`, `!navigator.webdriver`) to strictly adhere to client operational criteria against brittle window frame hacks.
- Restored the headless zero-inset geometry check in `detectors/headless.js`, fixing headless detection under Playwright automation without touching `navigator.webdriver`.
- Successfully validated syntax, contracts, and core test suite: `node tools/validate.mjs` and `node --test tests/core.test.mjs` (11/11 tests pass).
- Collected and annotated complete discovery and holdout datasets in `results/rev-adspower/` (12 runs total across stock Chrome, Chromium headed/headless, Firefox, FlowerBrowser, and SunBrowser).
- Executed `tools/report.mjs --dir results/rev-adspower --scope ads_power --out results/adspower-report.json`: achieved `local_gate_status: "no_scoped_gate_failures_in_recorded_runs"` with **0 false positives, 0 misses, 0 collisions, 100% exact matches**.
- Generated assessment bundle via `node tools/bundle.mjs --assessment` into `dist/`.
- Updated `Naeem/ADSPOWER_scratchpad.md`, `templates/assessment-report.md`, and `templates/daily-update.md`.

## Blocking issues
- None for AdsPower. Ready for next anti-detect browser vendor (e.g. Dolphin Anty, GoLogin, or Multilogin).

## Next 24 hours
- Begin research and reverse-engineering of the next anti-detect target browser (Dolphin Anty or GoLogin).
- Maintain 0% collision guarantee across previously completed detectors (`octo.js`, `ads_power.js`, `headless.js`).

## Scope / hours update
- Hours spent today: 6.0
- Total hours to date: 26.0
- Remaining hours estimate: 6.0
- Changes to scope: None; AdsPower milestone successfully achieved.
