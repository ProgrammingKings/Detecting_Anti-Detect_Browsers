---
title: "Detecting AdsPower: Dual-Engine Spoofing Contradictions and Extension Leaks"
description: "How AdsPower leaks its identity through Gecko vs Blink engine collisions, SpiderMonkey stack traces, and unauthenticated extension stylesheet assets."
slug: "detecting-adspower-dual-engine-contradictions-extension-leaks"
date: "2026-10-26"
author: "Muhammad Naeem Tariq"
category: "Browser Fingerprinting"
tags:
  - "AdsPower"
  - "FlowerBrowser"
  - "SunBrowser"
  - "Extension Leaks"
  - "SpiderMonkey"
  - "Web Security"
layout: "post"
reading_time: "7 min read"
key_takeaways:
  - "FlowerBrowser runs on Gecko but attempts to spoof Chromium, causing CSS and stack trace contradictions."
  - "SpiderMonkey stack traces leak alongside fake window.chrome objects."
  - "SunBrowser exposes an internal extension stylesheet accessible to all webpages in under 20ms."
  - "System speech voices on Windows and macOS are incorrectly marked with localService: false."
---

# Detecting AdsPower: Dual-Engine Spoofing Contradictions and Extension Leaks

AdsPower is one of the most widely used commercial anti-detect browsers in the marketing, multi-accounting, and web scraping industries. To cater to different user preferences, AdsPower maintains two separate browser engines:

1. **SunBrowser**: Based on Chromium
2. **FlowerBrowser**: Based on Mozilla Firefox (Gecko)

AdsPower claims that both engines offer complete protection against fingerprinting and bot detection platforms. However, when you analyze how AdsPower manipulates these engines, you find severe architectural contradictions.

In this deep dive, we will examine how AdsPower leaks its identity through dual-engine spoofing mistakes and unauthenticated browser extension assets.


> [!NOTE]
> **Empirical Research Methodology & Test Scope**
> We evaluated **4 commercial anti-detect browsers** (Dolphin{anty}, AdsPower, Octo Browser, and Multilogin), deploying these 4 browser test suites across **3 host operating systems** (Windows, macOS, and Linux) against **all 3 guest OS profiles** (Windows, macOS, and Linux). Each environment was evaluated in both **headed and headless** modes—resulting in **72 comprehensive test matrix evaluations** (18 distinct environment configurations per browser: 3 hosts × 3 profiles × 2 display modes) over **2 weeks of dedicated research** to discover and validate these findings.

---

## 1. FlowerBrowser: The Dual-Engine Identity Crisis

One common use case in AdsPower is creating a profile that emulates Google Chrome, but running it inside FlowerBrowser (Gecko/Firefox) because Firefox handles certain privacy features differently.

This creates an immediate, fatal contradiction: **you cannot spoof the Blink engine inside the Gecko engine without leaking the difference.**

### CSS Feature Support Leak
Gecko implements Mozilla-specific CSS extensions that Blink will never support. For example:

```javascript
const hasMozAppearance = typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  CSS.supports('-moz-appearance: none');
```

In genuine Google Chrome, `CSS.supports('-moz-appearance: none')` returns `false`. In FlowerBrowser, because the underlying layout engine is still Gecko, it returns `true`.

### JavaScript Engine Error Stack Formatting
Chromium uses Google's V8 JavaScript engine. Firefox uses Mozilla's SpiderMonkey.

When you instantiate `new Error().stack` in JavaScript, the two engines format call stacks completely differently:
* **V8 (Chrome)**: Each stack frame begins with four spaces and the word `at`:
  ```text
  Error
      at myFunction (index.js:10:15)
      at caller (index.js:25:5)
  ```
* **SpiderMonkey (Firefox)**: Each stack frame uses an `@` symbol with no leading spaces:
  ```text
  myFunction@index.js:10:15
  caller@index.js:25:5
  ```

AdsPower cannot easily rewrite SpiderMonkey's internal C++ stack serialization without breaking web compatibility.

### The Contradiction
When AdsPower configures a FlowerBrowser profile to pretend to be Google Chrome:
* The user agent says `Mozilla/5.0 ... Chrome/120.0.0.0 Safari/537.36`
* AdsPower injects a fake `window.chrome` object
* AdsPower injects fake Chromium plugin definitions like `Chrome PDF Viewer` into `navigator.plugins`

Yet, the error stack formatting is SpiderMonkey, and `-moz-appearance` is supported. 

A browser engine that formats stack traces like Firefox, supports Firefox-exclusive CSS properties, and simultaneously exposes `window.chrome` and `Chrome PDF Viewer` is an absolute anomaly. Any fraud engine that checks both properties catches FlowerBrowser immediately.

---

## 2. SunBrowser: The Leaked Extension Asset (WAR)

To provide profile synchronization, proxy integration, and automation helpers, AdsPower automatically injects an internal management extension into every SunBrowser profile:

Extension ID: `gcaiimgaiohlnlflkjjmcohobkpbbnfi`

In Chrome extensions, the `manifest.json` file can declare certain files as Web-Accessible Resources (WAR). If an extension declares a resource accessible to `<all_urls>`, any ordinary webpage can load that resource via `chrome-extension://<id>/path/to/resource`.

AdsPower made the critical mistake of declaring its extension stylesheet as accessible:

`chrome-extension://gcaiimgaiohlnlflkjjmcohobkpbbnfi/dist/contentScripts/style.css`

Because of this, any website can append a `<link rel="stylesheet">` tag to the DOM pointing to that exact URL.
* In a normal browser, the link errors out or fails silently.
* In AdsPower SunBrowser, the file exists locally on disk, and the link fires a successful `onload` event in under 20 milliseconds.

---

## 3. The Synthetic Voice `localService` Anomaly

Just like Dolphin{anty}, AdsPower tampers with the Web Speech API (`speechSynthesis`). However, AdsPower took a different shortcut that breaks native Windows and macOS invariants.

On Windows, all Microsoft voices (SAPI and OneCore voices) run locally on the machine. Therefore, Chrome strictly sets:
`voice.localService === true`

In AdsPower's `StaticConfig TTSEngines`, they inject synthetic Microsoft voices into the list (such as `Microsoft Sapna`, `Microsoft Shruti`, or `Microsoft Siti`), but they set:
`voice.localService === false`

On macOS, all native Apple voices (such as `Alex`, `Samantha`, `Victoria`, `Fred`) are local system synthesizers (`localService: true`). AdsPower injects them with `localService: false`.

Having a Microsoft system voice on Windows or an Apple system voice on macOS that claims to be a remote, non-local network service is an impossible condition in authentic Google Chrome.

---

## Building the AdsPower Detector

By chaining these checks, we can build a lightweight, 100% deterministic detector for AdsPower:

```javascript
window.detect_ads_power = async function () {
  try {
    // 1. Check FlowerBrowser (Gecko engine claiming to be Chromium)
    const hasMozAppearance = typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('-moz-appearance: none');

    const errStack = (new Error()).stack || '';
    const hasGeckoStackFormat = !errStack.includes('at ') && errStack.includes('@');
    const isGecko = hasMozAppearance || hasGeckoStackFormat;

    if (isGecko) {
      const hasChromeGlobal = typeof window !== 'undefined' && typeof window.chrome !== 'undefined';
      const hasUserAgentData = typeof navigator !== 'undefined' && typeof navigator.userAgentData !== 'undefined';
      const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
      const claimsChromium = hasChromeGlobal || hasUserAgentData || (ua.includes('Chrome/') && !ua.includes('Firefox/'));

      const hasChromePdfPlugin = typeof navigator !== 'undefined' && !!navigator.plugins &&
        (navigator.plugins.namedItem('Chrome PDF Viewer') !== null || navigator.plugins.namedItem('Chromium PDF Viewer') !== null);

      if (claimsChromium || hasChromePdfPlugin) {
        return true;
      }
      return false;
    }

    // 2. Check SunBrowser internal extension asset leak
    let hasAssistantExtension = false;
    if (typeof document !== 'undefined' && document.createElement) {
      const root = document.head || document.documentElement;
      if (root) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'chrome-extension://gcaiimgaiohlnlflkjjmcohobkpbbnfi/dist/contentScripts/style.css';
        hasAssistantExtension = await new Promise(resolve => {
          let done = false;
          const cleanup = (val) => {
            if (done) return;
            done = true;
            link.onload = null;
            link.onerror = null;
            try { link.remove(); } catch (_) {}
            resolve(val);
          };
          link.onload = () => cleanup(true);
          link.onerror = () => cleanup(false);
          root.appendChild(link);
          setTimeout(() => cleanup(false), 20);
        });
      }
    }
    if (hasAssistantExtension) {
      return true;
    }

    // 3. Check SunBrowser impossible speech localService values
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      let voices = window.speechSynthesis.getVoices();
      if (Array.isArray(voices) && voices.length > 0) {
        const hasFakeMsVoice = voices.some(v => v && v.name && v.name.startsWith('Microsoft') && v.localService === false);
        const hasFakeAppleVoice = voices.some(v => v && v.name && ['Alex', 'Samantha', 'Victoria', 'Fred'].includes(v.name) && v.localService === false);
        if (hasFakeMsVoice || hasFakeAppleVoice) {
          return true;
        }
      }
    }

    return false;
  } catch (_) {
    return false;
  }
};
```

---

## Conclusion

AdsPower proves a fundamental rule in anti-detection research: **superficial spoofing always introduces secondary contradictions.**

When you attempt to mask one engine as another, or inject extensions to handle profile logistics, you leave traces that advanced bot detection platforms like Verisoul, Cloudflare, and DataDome spot immediately.

If you are running high-value scraping pipelines or managing sensitive accounts, commercial tools will constantly risk your operational security. The only true mitigation is running a clean, native Chromium engine patched at source level where no dual-engine or extension shims are needed.
