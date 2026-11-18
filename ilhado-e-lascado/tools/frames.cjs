// Gera quadros de teste: node tools/frames.cjs <saida_dir> t1 t2 t3 ...   (ou "shot:id:lt")
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [,, outDir, ...times] = process.argv;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto('file://' + path.resolve(__dirname, '../player.html') + '?render=1');
  await page.evaluate(() => window.ready);
  const shots = await page.evaluate(() => window.EPISODE.shots);
  for (const spec of times) {
    let t = parseFloat(spec), name = spec;
    if (spec.includes(':')) { const [id, lt] = spec.split(':'); const s = shots.find(x => x.id === id); t = s.start + parseFloat(lt); name = `${id}_${lt}`; }
    await page.evaluate(t => window.renderFrame(t), t);
    await page.screenshot({ path: path.join(outDir, `f_${name}.png`), type: 'png' });
  }
  if (errs.length) console.log('ERROS:', errs.slice(0, 5).join('\n'));
  console.log('dur', await page.evaluate(() => window.EPISODE.duration));
  await browser.close();
})();
