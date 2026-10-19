# Detector interface and research requirements

| File | Required global function |
|---|---|
| ads_power.js | window.detect_ads_power |
| dolphin_anty.js | window.detect_dolphin_anty |
| gologin.js | window.detect_gologin |
| multilogin.js | window.detect_multilogin |
| octo.js | window.detect_octo |
| headless.js | window.detect_headless |

Each file is self-contained browser JavaScript, at most 500 lines. Use a boolean or Promise resolving to a boolean. The local harness deliberately rejects truthy strings or objects. Keep the direct `window.detect_NAME = ...` assignment form used by the templates. Code runs with ordinary webpage permissions.

Product and execution mode are separate decisions. For headed Octo: only Octo is true, headless is false. For headless Octo: Octo and headless are true. For a normal headed browser: all six outputs are false. Automation does not establish headless mode or a vendor.

Fingerprinting is prohibited even without storage. Investigate product artifacts, not device identities. Execution is stateless. Headless evidence must extend beyond UA; this initial assessment uses no UA in the headless detector. GPU and media-device checks are excluded from the initial scope. Propose any change before implementing it.

The final evaluation has strict human and headless gates: a human false positive or missed headless case yields zero. Multiple vendor positives are penalized. The local report is not that evaluator.

## Implementation discipline

- Base a vendor rule on a causal, reproducible behavior that distinguishes the product. General API tampering alone is not sufficient evidence of which vendor is present.
- Do not inspect this lab's filenames, URL, labels, result object or test scripts to decide a result. Ground truth is provided offline by the launcher/operator.
- No external service, result collection, storage or cross-file dependency belongs in a detector.
- Temporary hooks must retain calling behavior and be restored in a `finally` path. Remove temporary nodes and listeners. Record unavoidable interference as a limitation.
- A timeout or error is an unresolved case, not evidence that the target is absent. The 3-second per-probe timeout here is a local diagnostic setting, not an official budget.
- Track the origin of ideas, third-party references and dependencies. Public research can inform investigation; delivered detector code and claimed experiments must be represented accurately.

The owner confirms any updated final contract before submission. The starter kit does not reveal the private evaluator's versions, patches, OS distribution, page fixture, launch flags or timing.
