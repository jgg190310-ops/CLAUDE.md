/* Copa das Torcidas — escudos.
   Desenha um escudo próprio para cada time, com as cores e o desenho da camisa
   (listras, faixas, banda...) e a sigla no meio. Não usa os escudos oficiais.
   Se existir uma imagem em copa/logos/ com o id do time, ela entra no lugar. */
(function (raiz) {
'use strict';

const FORMAS = {
  e: 'M50 3 L89 14 V50 C89 74 71 89 50 97 C29 89 11 74 11 50 V14 Z',       // escudo clássico
  b: 'M13 8 Q13 4 17 4 H83 Q87 4 87 8 V60 L50 97 L13 60 Z',                 // bandeira
  c: 'M50 4 A46 46 0 1 1 49.99 4 Z',                                        // redondo
};
const ESCURO = '#0A0E1A';
let seq = 0;

function rgb(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/* luminância: 0 = preto, 1 = branco */
function lum(hex) {
  const [r, g, b] = rgb(hex).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function saturacao(hex) {
  const [r, g, b] = rgb(hex);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return mx ? (mx - mn) / mx : 0;
}

/* a cor do time que aparece bem sobre fundo escuro (barras, brilhos) */
function corViva(t) {
  const c = (t && t.c) || [];
  if (!c.length) return '#FFFFFF';
  if (lum(c[0]) >= 0.035) return c[0];
  const outras = c.slice(1).filter(x => lum(x) >= 0.035).sort((x, y) => saturacao(y) - saturacao(x));
  return outras[0] || '#FFFFFF';
}
const trio = hex => rgb(hex).join(',');

function desenho(t) {
  const [c1, c2 = '#FFFFFF', c3] = t.c;
  const r = (x, y, w, h, cor) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${cor}"/>`;
  switch (t.desenho) {
    case 'listras': return r(10, 0, 16, 100, c2) + r(42, 0, 16, 100, c2) + r(74, 0, 16, 100, c2);
    case 'faixas': return r(0, 18, 100, 15, c2) + r(0, 48, 100, 15, c2) + r(0, 78, 100, 15, c2);
    case 'metade': return r(50, 0, 50, 100, c2);
    case 'quartos': return r(50, 0, 50, 50, c2) + r(0, 50, 50, 50, c2);
    case 'faixa': return r(0, 36, 100, c3 ? 17 : 26, c2) + (c3 ? r(0, 53, 100, 11, c3) : '');
    case 'pala': return (c3 ? r(33, 0, 34, 100, c3) : '') + r(38, 0, 24, 100, c2);
    case 'banda': return `<path d="M-6 14 L14 -6 L106 86 L86 106 Z" fill="${c2}"/>` + (c3 ? `<path d="M2 6 L6 2 L98 94 L94 98 Z" fill="${c3}"/>` : '');
    case 'diagonal': return `<path d="M100 0 V100 H0 Z" fill="${c2}"/>`;
    case 'chevron': return `<path d="M4 22 L50 60 L96 22 V42 L50 80 L4 42 Z" fill="${c2}"/>`;
    case 'cruz': return r(41, 0, 18, 100, c2) + r(0, 34, 100, 18, c2);
    case 'tri': return r(37, 0, 26, 100, c2) + r(63, 0, 37, 100, c3 || c2);
    case 'topo': return r(0, 0, 100, 32, c2);
    case 'estrela': return `<path d="M50 12 l4.4 9 9.9 1.400 -7.200 7 1.700 9.900 -8.800 -4.700 -8.800 4.700 1.700 -9.900 -7.200 -7 9.900 -1.400z" fill="${c2}"/>`;
    default: // liso: um friso por dentro na segunda cor
      return `<path d="${FORMAS[t.forma] || FORMAS.e}" transform="translate(50 50) scale(.8) translate(-50 -50)" fill="none" stroke="${c2}" stroke-width="3.2"/>` +
        (c3 ? r(0, 74, 100, 7, c3) : '');
  }
}

function svg(t) {
  if (!t) return vazio();
  const d = FORMAS[t.forma] || FORMAS.e;
  const [c1, c2 = '#FFFFFF'] = t.c;
  const misto = !['liso', 'estrela', 'topo', 'chevron', 'banda'].includes(t.desenho);
  const base = misto ? Math.min(lum(c1), lum(c2)) : lum(c1);
  const claro = base > 0.36;
  const letra = claro ? ESCURO : '#FFFFFF';
  const contorno = claro ? '#FFFFFF' : ESCURO;
  const borda = misto ? (Math.max(lum(c1), lum(c2)) > 0.6 && Math.min(lum(c1), lum(c2)) > 0.3 ? (lum(c1) < lum(c2) ? c1 : c2) : '#FFFFFF')
    : (Math.abs(lum(c1) - lum(c2)) > 0.12 ? c2 : (lum(c1) > 0.5 ? ESCURO : '#FFFFFF'));
  const sigla = String(t.sigla || '').slice(0, 4);
  const corpo = { 1: 44, 2: 40, 3: 34, 4: 27 }[sigla.length] || 30;
  const y = t.desenho === 'estrela' ? 61 : t.forma === 'c' ? 52 : 49;
  const id = 'esc' + (++seq);
  return `<svg class="escudo" viewBox="-5 -5 110 110" aria-hidden="true">` +
    `<defs><clipPath id="${id}"><path d="${d}"/></clipPath></defs>` +
    `<path d="${d}" fill="${c1}" stroke="${ESCURO}" stroke-width="9" stroke-linejoin="round"/>` +
    `<g clip-path="url(#${id})">${desenho(t)}` +
    `<ellipse cx="28" cy="14" rx="58" ry="34" fill="#fff" opacity=".14"/><rect x="0" y="66" width="100" height="40" fill="#000" opacity=".13"/></g>` +
    `<path d="${d}" fill="none" stroke="${borda}" stroke-width="4.4" stroke-linejoin="round"/>` +
    `<text x="50" y="${y}" text-anchor="middle" dominant-baseline="central" font-family="'Big Shoulders Display','Barlow Condensed',Impact,sans-serif" font-weight="900" font-size="${corpo}" fill="${letra}" stroke="${contorno}" stroke-width="5.5" stroke-linejoin="round" paint-order="stroke" letter-spacing=".5">${sigla}</text>` +
    `</svg>`;
}

function vazio() {
  return `<svg class="escudo vago" viewBox="-5 -5 110 110" aria-hidden="true"><path d="${FORMAS.e}" fill="rgba(255,255,255,.04)" stroke="rgba(255,255,255,.22)" stroke-width="3" stroke-dasharray="6 7" stroke-linejoin="round"/></svg>`;
}

const api = {
  logos: {},          // id do time → endereço da imagem (o servidor preenche)
  svg, vazio, corViva, trio, lum,
  html(t) {
    if (t && api.logos[t.id]) return `<img class="escudo foto" src="${api.logos[t.id]}" alt="">`;
    return svg(t);
  },
};
raiz.CopaEscudos = api;
})(typeof self !== 'undefined' ? self : this);
