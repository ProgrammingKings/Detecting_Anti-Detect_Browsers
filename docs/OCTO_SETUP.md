# Octo testing access

Use a dedicated licensed account and test profiles. Octo documents API access for Base and higher plans. Confirm current availability before purchase. Install the desktop client on the same machine as the collector and sign in normally. The kit does not create accounts, buy subscriptions or install Octo.

The included launcher calls the desktop client's local API. It does not need your cloud API token in the detector page. Default local address: `http://127.0.0.1:58888`. If your local port differs, set `OCTO_LOCAL_URL` to the actual loopback address.

Create a disposable **test** profile in the client and copy its UUID. Close the profile before automated collection. Keep the desktop client running.

Windows PowerShell:

```powershell
$env:OCTO_PROFILE_UUID = "YOUR_TEST_PROFILE_UUID"
node tools/collect.mjs --browser octo --product octo --mode headed --profile octo-01 --runs 3 --out results/revision-a/octo-headed.json
node tools/collect.mjs --browser octo --product octo --mode headless --profile octo-01 --runs 3 --out results/revision-a/octo-headless.json
```

Linux:

```sh
export OCTO_PROFILE_UUID='YOUR_TEST_PROFILE_UUID'
node tools/collect.mjs --browser octo --product octo --mode headed --profile octo-01 --runs 3 --out results/revision-a/octo-headed.json
node tools/collect.mjs --browser octo --product octo --mode headless --profile octo-01 --runs 3 --out results/revision-a/octo-headless.json
```

These commands need the optional Playwright dependency and the lab server. The profile must be able to reach the lab URL. For a test on another host, supply its reachable address with `--url` and arrange private network access to the page service; loopback addresses always refer to the machine running the browser.

The adapter starts a profile using its UUID, requested headless mode, a local debug port and no custom engine flags. It attaches Playwright to the returned endpoint, collects results, and requests stop afterwards. This is an API integration scaffold: test it against your installed Octo version before relying on it. Credentials and actual Octo sessions were not available when this kit was built.

Repeating one UUID restarts the same persistent profile. Create several separate profiles and use different labels/UUIDs for independent coverage. The report keeps labels, not UUIDs or API tokens. The Octo management application's hidden-window setting is distinct from the browser profile's headless mode.

References: [API access](https://docs.octobrowser.net/en/api/start-api/), [local client API](https://github.com/octobrowser/documentation/blob/main/api/local-client.md).
