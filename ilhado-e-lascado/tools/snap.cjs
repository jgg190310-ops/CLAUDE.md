// uso: node tools/snap.cjs <arquivo.html> <saida.png> [w] [h] [js-para-avaliar]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [,, src, out, w = '1920', h = '1080', js] = process.argv;
  const url = src.startsWith('http') || src.startsWith('file:') ? src : 'file://' + path.resolve(src);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  page.on('console', m => console.log('[page]', m.text()));
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto(url);
  await page.waitForTimeout(300);
  if (js) await page.evaluate(js);
  await page.waitForTimeout(100);
  await page.screenshot({ path: out });
  await browser.close();
})();
