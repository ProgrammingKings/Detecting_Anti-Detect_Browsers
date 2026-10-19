import { chromium } from 'playwright';

const cleanChromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const octiumPath = '/Users/n/.Octo Browser/bin/Octium/155.2612.6/Octium.app/Contents/MacOS/Octium';

const testScript = `
async function testWorker() {
  const workerCode = \`
    self.onmessage = () => {
      self.postMessage({
        hardwareConcurrency: navigator.hardwareConcurrency,
        deviceMemory: navigator.deviceMemory,
        languages: navigator.languages,
        language: navigator.language,
        platform: navigator.platform,
        userAgent: navigator.userAgent
      });
    };
  \`;
  const blob = new Blob([workerCode], { type: 'application/javascript' });
  const url = URL.createObjectURL(blob);
  const worker = new Worker(url);

  return new Promise((resolve) => {
    worker.onmessage = (e) => {
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        window: {
          hardwareConcurrency: navigator.hardwareConcurrency,
          deviceMemory: navigator.deviceMemory,
          languages: navigator.languages,
          language: navigator.language,
          platform: navigator.platform,
          userAgent: navigator.userAgent
        },
        worker: e.data
      });
    };
    worker.postMessage('start');
  });
}
`;

async function runTest(browserPath, label) {
  const browser = await chromium.launch({ headless: false, executablePath: browserPath });
  const page = await browser.newPage();
  await page.setContent(`<script>${testScript}</script>`);
  const res = await page.evaluate(async () => await testWorker());
  console.log(`\n=== ${label} Worker vs Window ===`);
  console.log(JSON.stringify(res, null, 2));
  await browser.close();
}

async function main() {
  await runTest(cleanChromePath, 'Clean Chrome');
  await runTest(octiumPath, 'Octium (Octo)');
}

main().catch(console.error);
