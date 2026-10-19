# Initial assessment: Octo

Initial coverage: Windows and Linux, Octo vendor detection, independent headless detection, and ordinary-browser controls. Other operating systems and stealth configurations are outside the initial estimate unless agreed in writing. The developer's estimate is for research; it is not a guarantee that a usable signature will be found.

## First deliverables

1. Confirm the local page runs, show the expected unimplemented baseline, and record tool/browser versions.
2. Run Octo manually and via its API. Record the profile's actual headed/headless launch mode, separately from whether its management app has a window.
3. Investigate a small number of candidate signals. For each, explain the trigger, observation, causal interpretation, alternative explanations and rejected hypotheses.
4. Implement promising probes in the two detector files. Include repeat runs across separate profiles, not just repeated reloads of one profile.
5. Test ordinary browsers and headed automation. A Playwright-controlled visible browser must remain headed. DevTools open/closed is a useful confounder control.
6. Freeze the rule before trying held-out profiles/configurations. Keep their results separate from discovery runs.
7. Deliver source, raw and annotated results, exact reproduction steps and a short recommendation on continuing.

Use the test matrix template to list the promised Playwright, Puppeteer and Selenium combinations, plus clean/privacy-extension browser controls. Fill in actual extension names and versions. Mark cases not yet run as `not_run`; failed launch or unsupported mode is not a passing detection result.

## Specificity and limits

Negative results on Chrome do not prove an Octo rule is unique. When the other four commercial products are available, run the unchanged Octo rule against them. Until then, describe cross-vendor specificity as untested.

The headless-shell and full Chromium headless paths are distinct. The provided Playwright collector supports both, but it does not automatically cover every tool/version combination. Establish the actual browser/engine version used by each framework.

## Measurement requirements

For each configuration: attempted runs, completed runs, correct detections, false positives, headless errors, collisions, probe timing and limitations. Report denominators. Zero observed false positives in a small sample is not a population false-positive guarantee. Group correlated repeat runs by profile.

The local report supports `--scope octo`: it evaluates only Octo and headless. It cannot certify full five-product coverage or final gates while the other modules are placeholders. Keep a record of all failures, including startup errors.

## Working arrangement

Hourly work, regular source commits, and a short daily written update. Agree on account access and any paid resources before use. Report changes to the estimate when discoveries change the remaining work.
