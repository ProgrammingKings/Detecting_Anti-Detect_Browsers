# Detecting Anti-Detect Browsers

Anti-detect browsers are commercial tools built to make automated or multi-account traffic look like ordinary, unrelated human visitors. Unlike normal privacy tools, they modify low-level browser internals so a single machine can mimic different devices and operating systems. Fraud, ad-integrity, and account-security teams run into them daily.

This project contains lightweight JavaScript checks that run in a normal webpage and identify whether a visitor is using a commercial anti-detect browser (**Octo Browser**, **Dolphin{anty}**, **AdsPower**, **Multilogin**) or running in **headless** (windowless, automated) mode. They do not fingerprint users or read personal device IDs, and they do not rely on User-Agent strings that are trivial to spoof.

## Detection Scope & Architecture

Each detector is a standalone JavaScript file under 500 lines that exposes a single `window.detect_<name>` function returning `true` or `false` (or a Promise resolving to a boolean). All probes run with ordinary webpage permissions, make no external network calls, and store nothing on the device.

Instead of guessing from generic API tampering, each module checks for specific engine-level behaviors left behind by the browser's own patches:

| Module | Target | Primary Engine Signals | Size | Status |
|---|---|---|---|---|
| [`detectors/octo.js`](detectors/octo.js) | Octo Browser | Windows `FontCache` system font split (`css_windows_system_font`), Client Hints contract mismatches (`octo_variations_spoofer.cc`, `octo_config_tools.cc`), macOS 210-voice `SpeechSynthesis` table, `pasteAsHuman` Blink hook disambiguation | 212 lines | Implemented |
| [`detectors/dolphin_anty.js`](detectors/dolphin_anty.js) | Dolphin{anty} | Zubre `BuildVoiceList` 22-voice signature (`components/zubre/overrides/voices.cc`), fixed OS voice ordering, `\u00a0` Google Cloud TTS strings, bounded async `voiceschanged` check for `--headless=new`, `chrome.app` disambiguation | 117 lines | Implemented |
| [`detectors/ads_power.js`](detectors/ads_power.js) | AdsPower | FlowerBrowser Gecko/SpiderMonkey vs. Chromium/Blink dual-engine contradictions and PDF plugin shims; SunBrowser `localService: false` Microsoft SAPI/OneCore voices on Windows | 128 lines | Implemented |
| [`detectors/multilogin.js`](detectors/multilogin.js) | Multilogin | Stealthfox Gecko PDF plugin shims and impossible `Windows NT 11.0` `oscpu` kernel string; Mimic Blink `pasteAsHuman` command (`clipboard_commands.cc`) and `--ch-add-brand-google-chrome` `fullVersionList` mismatch | 146 lines | Implemented |
| [`detectors/headless.js`](detectors/headless.js) | Headless Mode | UA-free checks using fullscreen-guarded window frame geometry (`HeadlessModeBrowserWindow` insets, `800x600` virtual bounds) and permission subsystem mismatches | 95 lines | Implemented |
| [`detectors/gologin.js`](detectors/gologin.js) | GoLogin | Reserved template (`STARTER_PLACEHOLDER`) | 5 lines | Unimplemented |

### Engineering Discipline

- **Separate product and mode checks**: Headed Octo returns `octo: true, headless: false`. A normal headed browser returns `false` across all six checks.
- **Clean teardown**: Any temporary DOM nodes or listeners are removed in `finally` blocks, and async checks use short timeouts so unresolved environments never hang the page.
- **Automated contract checks**: `tools/validate.mjs` verifies export names, line limits, syntax, and placeholders. `tests/core.test.mjs` ensures human false positives, missed headless runs, vendor collisions, and incomplete outputs cannot pass as clean results.

## Recorded Assessment Results

These numbers come from running `tools/report.mjs` on the annotated test runs in `results/`. They describe the recorded test matrices only and are not a guarantee across every browser version or environment.

| Dataset | Scope | Valid / Attempted | Exact Matches | Collisions | Human FP | Headless Misses | Probe Mean / p95 | What This Means |
|---|---|---|---|---|---|---|---|---|
| [`results/rev-a`](results/rev-a) ([`octo-report-a.json`](results/octo-report-a.json)) | `octo` | 29 / 29 | 29 | 0 | 0 / 1 | 0 / 15 | `1.31 ms` / `2.60 ms` | Caught all 19 Octo runs and all 15 headless runs without flagging the normal Chrome user. |
| [`results/rev-dolphin`](results/rev-dolphin) | `dolphin_anty` | 30 / 30 | 30 | 0 | 0 / 3 | 0 / 12 | `8.22 ms` / `47.00 ms` | Caught all 18 Dolphin{anty} runs and all 12 headless runs with zero false alarms on normal browsers. |
| [`results/rev-adspower`](results/rev-adspower) | `ads_power` | 16 / 16 | 16 | 0 | 0 / 3 | 0 / 3 | `13.84 ms` / `31.70 ms` | Caught all 4 AdsPower runs and all 3 headless runs with zero false alarms on normal browsers. |

> **Note**: [`results/rev-b`](results/rev-b) is an earlier Linux baseline (`7 / 10` exact matches, `3 / 6` headless misses) that was used to diagnose and fix Linux Ozone window geometry checks.

## Quick Start

Requires **Node.js 22+**. No `npm install` is needed for validation, unit tests, or the local lab server.

```sh
npm run check   # Validate detector structure and contracts
npm test        # Run 11 core harness and contract tests (tests/core.test.mjs)
npm start       # Start the local lab at http://127.0.0.1:8765/
```

If you cannot run a local server, open [`offline_lab.html`](offline_lab.html) directly in the browser you want to test (rebuilt from `detectors/` with `node tools/build_offline_lab.mjs`).

### Annotating & Reporting Runs

1. Open the lab in the target browser and download the raw JSON output.
2. Label the ground-truth environment offline in your terminal:

```sh
node tools/annotate.mjs \
  --input observation.json \
  --out results/revision-x/chrome-manual.json \
  --product none --mode headed --interaction manual \
  --os Windows --version 131.0.0.0 --profile clean-01 --split holdout
```

3. Generate a scoped report for that detector revision:

```sh
node tools/report.mjs --dir results/revision-x --scope octo --out results/report-x.json
```

### Bundling & Docker

- `npm run bundle:assessment` exports the six detector files and a SHA-256 manifest into `dist/assessment-*` (allows disclosed placeholders).
- `npm run bundle` runs `--release` validation and rejects any remaining `STARTER_PLACEHOLDER`.
- `docker compose up --build` starts the local lab service on port `8765`.

## Research Write-Ups

Full reverse-engineering notes and architecture write-ups are published on the [ProgrammingKings Blog](https://programmingkings.com/blog):

- [Reverse Engineering Dolphin{anty}: How Blink C++ Voice Hooks Expose Commercial Anti-Detect Browsers](https://programmingkings.com/blog/reverse-engineering-dolphin-anty-speech-synthesis-detection)
- [Detecting AdsPower: Dual-Engine Spoofing Contradictions and Extension Leaks](https://programmingkings.com/blog/detecting-adspower-dual-engine-contradictions-extension-leaks)
- [Catching Octo Browser: FontCache Asymmetries and Client Hints Protocol Violations](https://programmingkings.com/blog/catching-octo-browser-fontcache-asymmetries-client-hints)
- [Beyond User-Agents: Detecting Headless Chrome Through Window Geometry Physics](https://programmingkings.com/blog/detecting-headless-chrome-window-geometry-physics)
- [The Anti-Detect Illusion: Why Commercial Browsers Fail Against Verisoul and Modern Anti-Bot Systems](https://programmingkings.com/blog/why-commercial-anti-detect-browsers-fail-verisoul)
- [Reverse Engineering Multilogin: How 'Paste as Human' and Blink C++ Commits Leak Mimic and Stealthfox](https://programmingkings.com/blog/reverse-engineering-multilogin-mimic-stealthfox-detection)
- [Why Commercial Anti-Detect Browsers Keep Getting Banned (And Why You Need a Custom Engine)](https://programmingkings.com/blog/why-commercial-anti-detect-browsers-fail-custom-engine)
- [How Cloudflare Turnstile and DataDome Detect Anti-Detect Browsers](https://programmingkings.com/blog/how-cloudflare-turnstile-and-datadome-detect-antidetect-browsers)
- [Compiling Chromium With Faster Build Settings (Devlog)](https://programmingkings.com/blog/compiling-chromium-with-faster-build-settings-devlog)

## Repository Layout

- [`detectors/`](detectors): Standalone browser detection modules
- [`web/`](web): Local lab UI and probe runner
- [`tools/`](tools): Lab server (`server.mjs`, `server.py`), validator (`validate.mjs`), annotator (`annotate.mjs`), reporter (`report.mjs`), bundler (`bundle.mjs`), and diagnostic scripts
- [`tests/`](tests): Core contract tests (`core.test.mjs`) and browser smoke tests (`browser.test.mjs`)
- [`results/`](results): Annotated observation datasets and scoped reports
- [`docs/`](docs): Assessment, automation, validation, and setup docs ([`SPECIFICATION.md`](SPECIFICATION.md))
