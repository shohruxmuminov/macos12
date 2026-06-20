// Injected into every browser <webview> guest page BEFORE it runs.
// Makes the page see real Chrome client-hints / no automation flags, so sites
// (Google, Gmail, ChatGPT, X, etc.) don't reject us as an embedded/automated browser.
(() => {
  const def = (obj, prop, value) => {
    try { Object.defineProperty(obj, prop, { get: () => value, configurable: true }); } catch (e) {}
  };

  // Hide automation marker.
  def(navigator, 'webdriver', false);

  // Spoof navigator.userAgentData (the JS-side of client hints).
  const brands = [
    { brand: 'Not.A/Brand', version: '24' },
    { brand: 'Chromium', version: '126' },
    { brand: 'Google Chrome', version: '126' }
  ];
  const fullVersionList = [
    { brand: 'Not.A/Brand', version: '24.0.0.0' },
    { brand: 'Chromium', version: '126.0.0.0' },
    { brand: 'Google Chrome', version: '126.0.0.0' }
  ];
  const uaData = {
    brands,
    mobile: false,
    platform: 'Windows',
    getHighEntropyValues: () => Promise.resolve({
      architecture: 'x86', bitness: '64', brands, mobile: false, model: '',
      platform: 'Windows', platformVersion: '15.0.0', uaFullVersion: '126.0.0.0', fullVersionList
    }),
    toJSON: () => ({ brands, mobile: false, platform: 'Windows' })
  };
  def(navigator, 'userAgentData', uaData);

  // A couple of realism touches some bot-checks look at.
  try { if (!('chrome' in window)) window.chrome = { runtime: {} }; } catch (e) {}
  def(navigator, 'languages', ['en-US', 'en']);
})();
