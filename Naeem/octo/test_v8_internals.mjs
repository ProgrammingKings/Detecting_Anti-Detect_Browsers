import playwright from 'playwright';

const OCTIUM_BIN = '/Users/n/.Octo Browser/bin/Octium/155.2612.6/Octium.app/Contents/MacOS/Octium';

async function test(name, opts) {
  const b = await playwright.chromium.launch(opts);
  const p = await b.newPage();
  await p.goto('http://127.0.0.1:8765/');

  const res = await p.evaluate(() => {
    const out = {};

    // 1. Check Function.prototype.toString on getters vs methods
    const getter = Object.getOwnPropertyDescriptor(Navigator.prototype, 'platform').get;
    out.getterToString = getter.toString();
    out.getterHasOwnPrototype = Object.prototype.hasOwnProperty.call(getter, 'prototype');
    out.getterProto = Object.getPrototypeOf(getter) === Function.prototype;

    // 2. Performance timing resolution & fast API
    const samples = [];
    for (let i = 0; i < 100; i++) samples.push(performance.now());
    let minDelta = Infinity;
    for (let i = 1; i < samples.length; i++) {
      const d = samples[i] - samples[i - 1];
      if (d > 0 && d < minDelta) minDelta = d;
    }
    out.minPerformanceDelta = minDelta;

    // 3. Math.random / Crypto entropy
    const arr = new Uint32Array(10);
    crypto.getRandomValues(arr);
    out.cryptoRandom = arr.length === 10;

    // 4. Test Error.captureStackTrace / stack traces
    try {
      null.f();
    } catch(e) {
      out.nullErrName = e.name;
      out.nullErrMsg = e.message;
    }

    // 5. Test AbortController error type
    try {
      const ac = new AbortController();
      ac.abort('custom-abort');
      ac.signal.throwIfAborted();
    } catch(e) {
      out.abortThrowType = typeof e;
      out.abortThrowValue = e;
    }

    // 6. Test Navigator / Screen prototype keys count & order
    out.navProtoKeys = Object.getOwnPropertyNames(Navigator.prototype);
    out.screenProtoKeys = Object.getOwnPropertyNames(Screen.prototype);

    return out;
  });

  await b.close();
  return res;
}

async function main() {
  const clean = await test('Clean Chrome', { channel: 'chrome', headless: false });
  const octium = await test('Octium', { executablePath: OCTIUM_BIN, headless: false });

  console.log('Clean navProtoKeys count:', clean.navProtoKeys.length);
  console.log('Octium navProtoKeys count:', octium.navProtoKeys.length);

  const diffNav = octium.navProtoKeys.filter(k => !clean.navProtoKeys.includes(k));
  console.log('Diff navProtoKeys:', diffNav);

  const diffScreen = octium.screenProtoKeys.filter(k => !clean.screenProtoKeys.includes(k));
  console.log('Diff screenProtoKeys:', diffScreen);
}

main().catch(console.error);
