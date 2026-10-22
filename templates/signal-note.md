# Candidate Signal Notes

---

## 1. Candidate Signal Note: Octo Browser (`octo`)

- **Signal ID / target**: `SIG-OCTO-FONT-01` / Octo Browser (`detect_octo`)
- **Author / date / code revision**: Muhammad Naeem Tariq / 2026-10-22 / `f86f8c23dcc3b155563c14c1d87939c37fc46ad008f44536c31cdc19cf677706`
- **Source of idea and attribution**: Original reverse-engineering analysis of Octo's Chromium patches (`css_windows_system_font.cc` / `FontCache` subsystem modifications).
- **Browser/engine versions actually investigated**: Octium `155.0.8059.40` (Chromium M130 derivative); Google Chrome `155.0.8059.85`; Stock Chromium `151.0.7922.34`.
- **Exact page operation used to trigger the behavior**:
  Create an off-screen `div` element, set `el.style.font = 'status-bar'`, inspect `window.getComputedStyle(el).fontFamily` and `fontSize`, then set `el.style.font = 'caption'` and inspect corresponding metrics.
- **Observable response available to ordinary webpage JavaScript**:
  `status-bar` resolves to `"Segoe UI"` at `12px`, while `caption` resolves to `"Arial"` at `16px`.
- **Why that response is caused by this product**:
  Upstream Chromium FontCache natively provides `SetStatusFontMetrics`, `SetMenuFontMetrics`, and `SetSmallCaptionFontMetrics`. When running a Windows profile, Octo's `css_windows_system_font` patch forces status-bar, menu, and small-caption to "Segoe UI" (12px), but fails to patch caption, icon, and message-box, which remain default fallback "Arial" (16px). On genuine Windows, caption and status-bar are both Segoe UI; on genuine macOS/Linux, both are Arial.
- **Similar behavior on other products or ordinary applications**:
  None observed. No standard browser or operating system creates an asymmetric font family split between `status-bar` and `caption`.
- **Data read; compliance with the agreed restrictions**:
  Reads computed style properties of an ephemeral DOM node. No storage, fingerprinting, canvas, WebGL, audio, or device identifiers queried.
- **Temporary changes and cleanup**:
  Appends one temporary hidden element, immediately reads styles synchronously, and removes it in a `finally` block (`el.remove()`).
- **Discovery runs / profiles**:
  Octo Profile 1 (UUID `<OCTO_PROFILE_1_UUID>`): 3 headed, 3 headless; Profile 2 (UUID `<OCTO_PROFILE_2_UUID>`): 3 headed, 3 headless. Detections: 12/12.
- **Held-out runs / profiles**:
  Octo Profile 3 (UUID `<OCTO_PROFILE_3_UUID>`): 3 headed, 3 headless; Manual Octo run: 1 headed. Detections: 7/7.
- **False positives, misses, errors and unsupported cases**:
  0 false positives across 10 negative control runs (6 stock Chromium, 3 shell, 1 clean Chrome). 0 errors.
- **Execution cost**:
  Mean 1.31ms, P95 2.6ms.
- **Reproduction steps**:
  Open `http://127.0.0.1:8765/` in any Octo profile under Windows; observe `octo: true` in the output panel.
- **Decision: investigate / reject / implement / accept with documented limits**:
  **Accept for Windows deployment**. Document Linux native Octo testing as a future verification item.

---

## 2. Candidate Signal Note: Headless Browser (`headless`)

- **Signal ID / target**: `SIG-HEADLESS-GEOM-01` / Independent Headless Detection (`detect_headless`)
- **Author / date / code revision**: Muhammad Naeem Tariq / 2026-10-22 / `f86f8c23dcc3b155563c14c1d87939c37fc46ad008f44536c31cdc19cf677706`
- **Source of idea and attribution**: Chromium upstream `HeadlessModeBrowserWindow` synthetic non-client inset implementation and Ozone headless display geometry.
- **Browser/engine versions actually investigated**: Chromium `151.0.7922.34` (headed & headless); Headless Shell `151.0.7922.34`; Octium `155.0.8059.40` (headed & headless); Chrome `155.0.8059.85`.
- **Exact page operation used to trigger the behavior**:
  Compare `window.outerWidth - window.innerWidth` and `window.outerHeight - window.innerHeight`, evaluate DPR scaling, and verify origin coordinates against full monitor bounds.
- **Observable response available to ordinary webpage JavaScript**:
  `--headless=new` exhibits synthetic non-client frame offsets (`wDiff === 18 && hDiff === 96` on Windows; `26/100` on macOS). Legacy/Ozone headless exhibits zero offsets (`ow === iw && oh === ih`).
- **Why that response is caused by this product**:
  Upstream Chromium implements synthetic window frame insets specifically in headless mode to simulate window sizing, but injects constant bounds (`Insets(87, 9, 9, 9)`). Minimal/Ozone platforms omit window frames entirely. In genuine headed browsers, the tab strip and address bar guarantee `hDiff >= 70px`.
- **Similar behavior on other products or ordinary applications**:
  Headed browsers in F11 browser fullscreen also display zero window decorations, but are strictly excluded by verifying full physical monitor coverage (`iw === screen.width && ih === screen.height`) from screen origin `(0,0)` without automation.
- **Data read; compliance with the agreed restrictions**:
  Reads standard `window` geometry properties (`innerWidth`, `innerHeight`, `outerWidth`, `outerHeight`, `screen`). No canvas, media devices, or userAgent strings queried.
- **Temporary changes and cleanup**:
  None; purely non-destructive synchronous reads.
- **Discovery runs / profiles**:
  12 automated headless runs (3 stock Chromium hl, 3 shell hl, 3 Octo P1 hl, 3 Octo P2 hl). Detections: 12/12.
- **Held-out runs / profiles**:
  3 automated Octo P3 headless runs. Detections: 3/3.
- **False positives, misses, errors and unsupported cases**:
  0 false positives across 14 headed runs (3 stock Chromium hd, 9 Octo hd, 1 manual Chrome, 1 manual Octo). 0 misses.
- **Execution cost**:
  Mean 0.92ms, P95 1.6ms.
- **Reproduction steps**:
  Launch any browser in headless mode (`--headless` or `--headless=new`); observe `headless: true`.
- **Decision: investigate / reject / implement / accept with documented limits**:
  **Accept with documented limits**. Confirmed robust across Windows and Linux architectures.
