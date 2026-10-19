# Anti-detect browser research starter kit

Start here. This is an original local development scaffold, not a finished detector or a copy of the final evaluation service. All six detector files intentionally return false and are marked **UNIMPLEMENTED**. Passing setup checks says nothing about detection accuracy.

The first assessment focuses on **Octo and independent headless detection on Windows and Linux**. The other four products have reserved templates. Broader coverage is agreed separately. No browser licence, private evaluation access, or working detection signature is included.

## 1. Run the local lab

Install Node.js 22 or newer. Unzip this folder, open a terminal inside it, then run:

```sh
node --version
npm run check
npm test
npm start
```

No npm install is needed for these commands. Open http://127.0.0.1:8765/ in the browser you are investigating. The page runs all six probes and displays their outputs, errors and execution times. The starting result should be **Incomplete / UNIMPLEMENTED**, not success.

Edit `detectors/octo.js` and `detectors/headless.js`. Replace the placeholder implementation and remove its `STARTER_PLACEHOLDER` marker only when real research code exists. Reload the page after saving. A fresh page is not a fresh profile: launch separate profiles for independent comparisons.

## 2. Record manual controls

Run the page in an ordinary, manually operated browser. Download the raw JSON using the page button. Add the known environment **afterwards, in the terminal**:

```sh
node tools/annotate.mjs --input observation-EXAMPLE.json --out results/revision-a/chrome-manual.json --product none --mode headed --interaction manual --os Windows --version YOUR_BROWSER_VERSION --profile clean-01 --split holdout
```

Replace the example filename and version. For a manual Octo run, use `--product octo`. Expected labels never belong in the page URL, DOM, storage or detector code.

## 3. Optional automated collection

See `docs/AUTOMATION.md` and `docs/OCTO_SETUP.md`. Automation requires a separate Playwright installation and browser binaries. It is optional for manual use. Puppeteer, Selenium, privacy-extension profiles and stealth tools are not preconfigured by this kit; the developer adds and records those cases as agreed.

## 4. Review measurements

Keep annotated JSON from one unchanged detector revision in its own directory. For the Octo assessment:

```sh
node tools/report.mjs --dir results/revision-a --scope octo --out results/octo-report-a.json
```

This measures Octo plus headless only; the report lists four products as unmeasured. Omit `--scope octo` for all five products after implementing them. Incomplete or malformed observations remain visible and cannot count as clean passes. No official aggregate score is calculated.

## 5. Hand over the code

```sh
npm run bundle:assessment
```

This exports six detector files plus a separate manifest into a new `dist/assessment-*` folder. Four unimplemented templates are acceptable for an assessment if clearly disclosed. The release-oriented `npm run bundle` refuses remaining placeholders. Neither command proves quality or final acceptance: the project owner must run the final validator, lint configuration and independent evaluation.

Read `SPECIFICATION.md`, `docs/ASSESSMENT.md`, and `docs/VALIDATION.md` before research starts. Templates for the test matrix, signal notes and daily updates are under `templates/`.

## What the client provides

The agreed specification, a dedicated licensed Octo account with API access, repository access and a route to independent evaluation feedback. The developer confirms workstation access and prepares the browser profiles. API secrets stay in the desktop client or local environment, never in detector files or commits.

## Optional Docker service

`docker compose up --build` starts the same local page at port 8765, bound to loopback. Docker runs the page service; it does not install or run Octo. To stop it, run `docker compose down`. This image is a development service, not a submission image.
