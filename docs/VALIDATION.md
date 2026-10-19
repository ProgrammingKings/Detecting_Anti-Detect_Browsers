# What the checks establish

`npm run check` checks file names, line count, parseable JavaScript, a direct export assignment and obvious review flags. It does not execute detector code. The export-pattern check is intentionally simple; only a browser run can establish that the export actually exists at runtime.

`npm run check:release` additionally rejects placeholder markers. Removing a marker without replacing the stub is not implementation. The scan is not a complete static security analysis, fingerprinting detector, or the final evaluator's ESLint configuration. Review warnings manually; tokens inside comments can trigger them. The owner runs the actual final validator/lint before submitting.

`npm test` tests contract handling, local HTTP serving and report failure handling. It does not validate commercial browser detection.

`npm run test:browser` is a real Playwright/Chromium harness smoke test when the optional dependency and binaries are installed. It checks placeholder marking and invalid-return/error handling with synthetic fixtures. Those synthetic probes are never exported as product detectors.

The web harness reports a timeout for an asynchronous probe that does not finish. It cannot forcibly cancel an infinite synchronous loop or undo an asynchronous probe that keeps running after its timeout. The automation page wait provides an outer limit; discard the session after timeout/interference. Observe cleanup behavior separately.

The page has fixed markup and a known launch order. Signals must survive changes to those details. There is no user identity collection, external analytics or result database in this server. Raw observations contain booleans, errors, code hashes and timing. Expected labels and launch metadata are added outside the page; operator annotation can be wrong and must be auditable.

Source files should not be edited during a run. The harness compares the source manifest before and after execution and marks changes invalid. Reports reject mixed revisions. This is a development consistency check, not adversarial attestation.

The web server is loopback-only by default and serves a fixed allowlist. It is not an authenticated shared evaluation portal. To provide shared testing, deploy a separate protected service and verify it before distributing access. The Docker recipe is optional and requires Docker verification on the target host.

No official score, paid browser licence, private runner, deployment credential or finished signature is bundled.
