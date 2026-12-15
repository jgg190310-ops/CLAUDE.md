// Gera os PNG de 1080 x 1350 de cada slide e confere o que dá para conferir por conta: letras carregadas e texto sem sair do slide.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 1500 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); const erros = [];
  p.on('pageerror', e => erros.push(e.message)); p.on('requestfailed', r => erros.push('falhou ' + r.url().slice(0, 90)));
  await p.goto('file://' + __dirname + '/carrossel.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
  const letras = await p.evaluate(() => ({ archivo: document.fonts.check('800 100px Archivo'), fraunces: document.fonts.check('500 46px Fraunces'), carregadas: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight + ' ' + f.stretch).join(' | ') }));
  console.log('letras:', JSON.stringify(letras));
  const n = await p.locator('.s').count();
  fs.mkdirSync(__dirname + '/saida', { recursive: true });
  for (let i = 1; i <= n; i++) {
    await p.locator('#s' + i).screenshot({ path: `${__dirname}/saida/chave-carrossel-${i}.png` });
    // nada pode passar das margens nem bater no rodapé
    const sobra = await p.evaluate(id => {
      const s = document.querySelector(id), r = s.getBoundingClientRect(), pe = s.querySelector('.pe').getBoundingClientRect(), ruins = [];
      for (const el of s.querySelectorAll('h1, h2, p, li, .cal, .canais, .aparelho, .botao, .aviso, .legenda-tela')) {
        if (el.closest('.pe')) continue;
        const b = el.getBoundingClientRect(); if (!b.width) continue;
        const rot = (el.className || el.tagName) + ': ' + el.textContent.trim().slice(0, 30);
        if (b.left - r.left < 60 || r.right - b.right < 40) ruins.push('margem lateral ' + Math.round(b.left - r.left) + '/' + Math.round(r.right - b.right) + ' ' + rot);
        if (b.bottom > pe.top - 30) ruins.push('encosta no rodapé (' + Math.round(pe.top - b.bottom) + ') ' + rot);
        if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') ruins.push('texto cortado ' + rot);
      }
      return ruins;
    }, '#s' + i);
    console.log('slide ' + i + ':', sobra.length ? sobra.join(' ; ') : 'cabe');
  }
  console.log('erros:', JSON.stringify(erros));
  await browser.close();
})().catch(e => { console.error('FALHOU', e.message.split('\n').slice(0, 6).join('\n')); process.exit(1); });
