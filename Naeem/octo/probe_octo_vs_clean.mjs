import { chromium } from 'playwright';

const cleanChromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const octiumPath = '/Users/n/.Octo Browser/bin/Octium/155.2612.6/Octium.app/Contents/MacOS/Octium';

async function extractArtifacts(page) {
  return await page.evaluate(async () => {
    const report = {};

    // 1. Prototype Property Descriptors on navigator vs Navigator.prototype
    report.navigatorProps = {};
    const navPropsToCheck = [
      'platform', 'languages', 'language', 'vendor', 'productSub',
      'webdriver', 'hardwareConcurrency', 'deviceMemory', 'cookieEnabled', 'pdfViewerEnabled'
    ];

    for (const prop of navPropsToCheck) {
      const onInstance = Object.prototype.hasOwnProperty.call(navigator, prop);
      const onProto = Object.prototype.hasOwnProperty.call(Navigator.prototype, prop);
      const descInstance = Object.getOwnPropertyDescriptor(navigator, prop);
      const descProto = Object.getOwnPropertyDescriptor(Navigator.prototype, prop);

      let illegalInvocationError = null;
      let getterStr = null;
      let getterName = null;

      const getter = (descProto && descProto.get) || (descInstance && descInstance.get);
      if (getter) {
        getterName = getter.name;
        getterStr = Function.prototype.toString.call(getter);
        try {
          getter.call({});
          illegalInvocationError = 'NONE_DID_NOT_THROW';
        } catch (e) {
          illegalInvocationError = `${e.name}: ${e.message}`;
        }
      }

      report.navigatorProps[prop] = {
        onInstance,
        onProto,
        hasValueInstance: Boolean(descInstance && 'value' in descInstance),
        hasValueProto: Boolean(descProto && 'value' in descProto),
        getterName,
        getterStr,
        illegalInvocationError
      };
    }

    // 2. Execution Context Divergence (Iframe vs Top)
    report.iframeDivergence = {};
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    document.body.appendChild(iframe);
    try {
      const subNav = iframe.contentWindow.navigator;
      for (const prop of navPropsToCheck) {
        const topVal = navigator[prop];
        const subVal = subNav[prop];
        const topSerialized = JSON.stringify(topVal);
        const subSerialized = JSON.stringify(subVal);
        const match = topSerialized === subSerialized;
        report.iframeDivergence[prop] = {
          match,
          topVal: topSerialized,
          subVal: subSerialized
        };
      }
      report.iframeProtoMatch = Object.getPrototypeOf(subNav) === iframe.contentWindow.Navigator.prototype;
    } finally {
      iframe.remove();
    }

    // 3. Global properties & Chrome runtime
    report.hasChrome = 'chrome' in window;
    report.chromeKeys = window.chrome ? Object.keys(window.chrome) : [];
    report.windowCustomKeys = Object.getOwnPropertyNames(window).filter(k => 
      k.toLowerCase().includes('octo') || 
      k.toLowerCase().includes('opip') || 
      k.toLowerCase().includes('anti')
    );

    // 4. Native Function ToString & Prototype Integrity
    report.toStringIntegrity = {
      fnToString: Function.prototype.toString.call(Function.prototype.toString),
      hasOwnToStringOnNavGetters: navPropsToCheck.some(prop => {
        const desc = Object.getOwnPropertyDescriptor(Navigator.prototype, prop);
        return desc && desc.get && Object.prototype.hasOwnProperty.call(desc.get, 'toString');
      })
    };

    // 5. Error stack inspection
    try {
      null.f();
    } catch (e) {
      report.errorStackFormat = e.stack ? e.stack.split('\n')[0] : 'none';
    }

    // 6. Intl vs Date offset
    try {
      const date = new Date();
      report.dateOffset = date.getTimezoneOffset();
      report.resolvedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      report.dateString = date.toString();
    } catch (e) {
      report.dateError = e.message;
    }

    return report;
  });
}

async function run() {
  console.log('Extracting artifacts from Clean Chrome...');
  const cleanBrowser = await chromium.launch({
    headless: false,
    executablePath: cleanChromePath
  });
  const cleanPage = await cleanBrowser.newPage();
  const cleanData = await extractArtifacts(cleanPage);
  await cleanBrowser.close();

  console.log('Extracting artifacts from Octium (Octo Browser)...');
  const octoBrowser = await chromium.launch({
    headless: false,
    executablePath: octiumPath
  });
  const octoPage = await octoBrowser.newPage();
  const octoData = await extractArtifacts(octoPage);
  await octoBrowser.close();

  console.log('\n======================================================');
  console.log('--- COMPARING CLEAN CHROME VS OCTIUM (OCTO BROWSER) ---');
  console.log('======================================================\n');

  // Compare Navigator Props
  console.log('1. Navigator Property Descriptors & Ownership:');
  for (const [prop, octoProp] of Object.entries(octoData.navigatorProps)) {
    const cleanProp = cleanData.navigatorProps[prop];
    const diffs = [];
    if (octoProp.onInstance !== cleanProp.onInstance) diffs.push(`onInstance: octo=${octoProp.onInstance} vs clean=${cleanProp.onInstance}`);
    if (octoProp.onProto !== cleanProp.onProto) diffs.push(`onProto: octo=${octoProp.onProto} vs clean=${cleanProp.onProto}`);
    if (octoProp.illegalInvocationError !== cleanProp.illegalInvocationError) {
      diffs.push(`illegalInvocation: octo="${octoProp.illegalInvocationError}" vs clean="${cleanProp.illegalInvocationError}"`);
    }
    if (octoProp.getterStr !== cleanProp.getterStr) {
      diffs.push(`getterStr: octo="${octoProp.getterStr}" vs clean="${cleanProp.getterStr}"`);
    }
    if (diffs.length > 0) {
      console.log(`  [SEAM DETECTED] ${prop}:`);
      diffs.forEach(d => console.log(`     - ${d}`));
    }
  }

  // Compare Iframe Divergence
  console.log('\n2. Iframe Execution Context Divergence:');
  for (const [prop, octoDiv] of Object.entries(octoData.iframeDivergence)) {
    const cleanDiv = cleanData.iframeDivergence[prop];
    if (!octoDiv.match) {
      console.log(`  [OCTO IFRAME LEAK] ${prop}: top=${octoDiv.topVal} vs sub=${octoDiv.subVal}`);
    }
    if (!cleanDiv.match) {
      console.log(`  [CLEAN IFRAME DIVERGENCE] ${prop}: top=${cleanDiv.topVal} vs sub=${cleanDiv.subVal}`);
    }
  }

  // Compare Window/Chrome keys
  console.log('\n3. Chrome & Window Keys:');
  console.log('  Clean chromeKeys:', cleanData.chromeKeys);
  console.log('  Octo chromeKeys:', octoData.chromeKeys);
  console.log('  Octo custom keys matching octo/opip/anti:', octoData.windowCustomKeys);

  // Compare toString integrity
  console.log('\n4. Native Integrity & Error format:');
  console.log('  Clean toString on getters:', cleanData.toStringIntegrity);
  console.log('  Octo toString on getters:', octoData.toStringIntegrity);
}

run().catch(console.error);
