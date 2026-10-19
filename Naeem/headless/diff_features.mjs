import { chromium } from 'playwright';

async function diffEnvironments() {
  const headed = await chromium.launch({ headless: false });
  const headless = await chromium.launch({ headless: true });

  const headedPage = await headed.newPage();
  const headlessPage = await headless.newPage();

  const getFeatures = () => {
    const f = {};
    // permissions
    f.notificationPermission = typeof Notification !== 'undefined' ? Notification.permission : null;
    f.hasNotification = typeof Notification !== 'undefined';
    // plugins
    f.pluginsLen = navigator.plugins.length;
    // window geometry
    f.outerH = window.outerHeight;
    f.innerH = window.innerHeight;
    f.diffH = window.outerHeight - window.innerHeight;
    f.diffW = window.outerWidth - window.innerWidth;
    f.screenX = window.screenX;
    f.screenY = window.screenY;
    // screen
    f.screenH = screen.height;
    f.screenW = screen.width;
    f.availH = screen.availHeight;
    f.availW = screen.availWidth;
    f.availTop = screen.availTop;
    // chrome
    f.hasChrome = 'chrome' in window;
    f.hasCsi = Boolean(window.chrome && typeof window.chrome.csi === 'function');
    f.hasApp = Boolean(window.chrome && typeof window.chrome.app === 'object');
    // document
    f.compatMode = document.compatMode;
    return f;
  };

  const headedRes = await headedPage.evaluate(getFeatures);
  const headlessRes = await headlessPage.evaluate(getFeatures);

  console.log('Headed features:\n', headedRes);
  console.log('Headless features:\n', headlessRes);

  await headed.close();
  await headless.close();
}

diffEnvironments().catch(console.error);
