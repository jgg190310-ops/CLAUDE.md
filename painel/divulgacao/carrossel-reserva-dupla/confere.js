// Regra 3 (contraste): mede a cor de cada texto contra o fundo em que ele está. Mínimo para texto: 4,5 para 1.
// Também lista o menor tamanho de letra de cada slide.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const p = await (await browser.newContext({ viewport: { width: 1180, height: 1500 } })).newPage();
  await p.goto('file://' + __dirname + '/carrossel.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const cor = t => { const m = t.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] === undefined ? 1 : m[3] }; };
    const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
    const razao = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const fundoDe = el => { for (let e = el; e; e = e.parentElement) { const c = cor(getComputedStyle(e).backgroundColor); if (c.a > .99) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
    const out = [];
    for (const s of document.querySelectorAll('.s')) {
      const itens = [];
      const w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const txt = n.textContent.trim(); if (!txt) continue;
        const el = n.parentElement, st = getComputedStyle(el);
        itens.push({ txt: txt.slice(0, 34), r: Math.round(razao(cor(st.color), fundoDe(el)) * 10) / 10, px: parseFloat(st.fontSize), peso: st.fontWeight });
      }
      itens.sort((a, b) => a.r - b.r);
      out.push({ id: s.id, n: itens.length, menor: itens[0], ruins: itens.filter(i => i.r < 4.5), letraMenor: itens.slice().sort((a, b) => a.px - b.px)[0] });
    }
    return out;
  });
  let ruins = 0;
  for (const s of r) {
    ruins += s.ruins.length;
    console.log(`${s.id}: ${s.n} textos · menor contraste ${s.menor.r}:1 ("${s.menor.txt}") · menor letra ${s.letraMenor.px}px ("${s.letraMenor.txt}")${s.ruins.length ? ' · ABAIXO DE 4,5: ' + JSON.stringify(s.ruins) : ''}`);
  }
  console.log(ruins ? `\n${ruins} textos com contraste baixo` : '\ncontraste: todos os textos acima de 4,5 para 1');
  await browser.close();
})().catch(e => { console.error('FALHOU', e.message.split('\n').slice(0, 6).join('\n')); process.exit(1); });
