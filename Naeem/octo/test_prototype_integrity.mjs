import playwright from 'playwright';

const OCTIUM_BIN = '/Users/n/.Octo Browser/bin/Octium/155.2612.6/Octium.app/Contents/MacOS/Octium';

async function testEngine(name, launchOpts) {
  console.log(`\n================== TESTING: ${name} ==================`);
  const b = await playwright.chromium.launch(launchOpts);
  const p = await b.newPage();
  await p.goto('http://127.0.0.1:8765/');

  const report = await p.evaluate(async () => {
    const out = {
      illegalInvocations: {},
      descriptorFlags: {},
      getterToString: {},
      getterNames: {},
      errorFormatting: {},
      workerDivergence: {}
    };

    const navProps = [
      'platform', 'userAgent', 'appVersion', 'vendor',
      'languages', 'language', 'webdriver', 'cookieEnabled'
    ];

    for (const prop of navProps) {
      const desc = Object.getOwnPropertyDescriptor(Navigator.prototype, prop);
      if (!desc) {
        out.descriptorFlags[prop] = 'NO_DESCRIPTOR';
        continue;
      }

      out.descriptorFlags[prop] = {
        configurable: desc.configurable,
        enumerable: desc.enumerable,
        hasGet: typeof desc.get === 'function',
        hasSet: typeof desc.set === 'function'
      };

      if (desc.get) {
        out.getterNames[prop] = desc.get.name;
        try {
          out.getterToString[prop] = Function.prototype.toString.call(desc.get);
        } catch (e) {
          out.getterToString[prop] = 'ERROR: ' + e.message;
        }

        // Test Illegal invocation behavior
        try {
          desc.get.call({});
          out.illegalInvocations[prop] = 'FAILED_TO_THROW';
        } catch (err) {
          out.illegalInvocations[prop] = {
            name: err.name,
            message: err.message,
            stack: err.stack ? err.stack.split('\n')[0] : null
          };
        }
      }
    }

    // Screen prototype descriptors
    const screenProps = ['width', 'height', 'availWidth', 'availHeight', 'colorDepth', 'pixelDepth'];
    out.screenDescriptors = {};
    for (const sp of screenProps) {
      const desc = Object.getOwnPropertyDescriptor(Screen.prototype, sp);
      if (desc && desc.get) {
        try {
          desc.get.call({});
          out.screenDescriptors[sp] = 'FAILED_TO_THROW';
        } catch (err) {
          out.screenDescriptors[sp] = {
            name: err.name,
            message: err.message
          };
        }
      }
    }

    // SharedWorker or Blob Worker
    try {
      const blob = new Blob([`
        self.onmessage = () => {
          self.postMessage({
            platform: navigator.platform,
            userAgent: navigator.userAgent,
            languages: navigator.languages,
            protoKeys: Object.getOwnPropertyNames(Navigator.prototype),
            platformDesc: (() => {
              const d = Object.getOwnPropertyDescriptor(Navigator.prototype, 'platform');
              return d ? { configurable: d.configurable, enumerable: d.enumerable } : null;
            })()
          });
        };
      `], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      const w = new Worker(url);
      out.workerDivergence = await new Promise((res) => {
        const timeout = setTimeout(() => { w.terminate(); res({ error: 'timeout' }); }, 1500);
        w.onmessage = (e) => {
          clearTimeout(timeout);
          w.terminate();
          URL.revokeObjectURL(url);
          res(e.data);
        };
        w.postMessage('ping');
      });
    } catch(e) {
      out.workerDivergence = { error: e.message };
    }

    return out;
  });

  await b.close();
  return report;
}

async function main() {
  const clean = await testEngine('Clean Chrome', { channel: 'chrome', headless: false });
  const octium = await testEngine('Octium Headed', { executablePath: OCTIUM_BIN, headless: false });

  console.log('\n--- DIFF REPORT ---');
  for (const key of Object.keys(clean)) {
    const cStr = JSON.stringify(clean[key]);
    const oStr = JSON.stringify(octium[key]);
    if (cStr !== oStr) {
      console.log(`[DIFF in ${key}]:`);
      console.log('  Clean :', cStr);
      console.log('  Octium:', oStr);
    } else {
      console.log(`[MATCH in ${key}]`);
    }
  }
}

main().catch(console.error);
