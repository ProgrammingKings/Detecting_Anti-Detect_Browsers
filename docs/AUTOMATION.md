# Optional automation

Manual tests need only Node and an installed browser. To use the included collector, install Playwright and its browser files:

```sh
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
```

On a Linux machine missing browser libraries, follow Playwright's system-dependency instructions. Pin and record any alternative Playwright version you use. Branded Chrome and Edge must already be installed for their channels; no automatic replacement of those installations is performed by this kit.

Keep `npm start` running in one terminal. In another:

```sh
node tools/collect.mjs --browser chromium --product none --mode headless --runs 3 --out results/revision-a/chromium-headless.json
node tools/collect.mjs --browser chromium --product none --mode headed --runs 3 --out results/revision-a/chromium-headed.json
node tools/collect.mjs --browser chromium-shell --product none --mode headless --runs 3 --out results/revision-a/shell-headless.json
```

`chromium` selects Playwright's full Chromium channel, including unified headless mode. `chromium-shell` selects its separate headless-shell launch path. `chrome`, `msedge` and `firefox` are additional choices. Install Playwright Firefox with `npx playwright install firefox` if needed. These are automated controls, not manual human sessions.

Every stock-browser repeat starts a new browser process and context. Product attachments use an existing product-managed context; opening a new incognito context would risk losing the profile modifications being tested.

For another managed Chromium browser already launched in a known mode:

```sh
node tools/collect.mjs --browser cdp --cdp-url http://127.0.0.1:9222 --product gologin --mode headed --profile test-01 --runs 3 --out results/revision-a/attached.json
```

Use a dedicated test profile. Attached mode/product labels are your launch declaration, not independent verification. The collector writes them outside the webpage. A CDP connection changes the automation condition, so also perform manual runs without it. Never use a page-visible flag for the expected answer.

`--split holdout` records held-out runs; it does not enforce a discovery/holdout split. `--url` accepts a lab address without query strings or fragments. Raw errors are retained. Existing output files are not overwritten. Exit 2 means incomplete observations were saved, including expected starter placeholders. A scoped Octo report may still use completed Octo/headless probes when four other modules remain placeholders.

Automation results remain in memory until the batch is saved; use small batches to limit loss if interrupted. The script closes pages/connections it opens. Its Octo path stops only a profile it successfully started; a failed or already-running-profile start does not authorize stopping a pre-existing profile.

References: [Playwright browsers](https://playwright.dev/docs/browsers), [CDP connections](https://playwright.dev/docs/api/class-browsertype#browser-type-connect-over-cdp).
