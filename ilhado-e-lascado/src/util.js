// Utilidades: matemática, easing, cores, ruído e helpers de SVG (strings).
const U = (() => {
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const inv = (a, b, x) => clamp((x - a) / (b - a));
  const ease = {
    lin: t => t,
    in: t => t * t * t,
    out: t => 1 - Math.pow(1 - t, 3),
    inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    sine: t => -(Math.cos(Math.PI * t) - 1) / 2,
    back: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    elastic: t => (t === 0 || t === 1) ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1,
    bounce: t => {
      const n1 = 7.5625, d1 = 2.75;
      if (t < 1 / d1) return n1 * t * t;
      if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
      if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
      return n1 * (t -= 2.625 / d1) * t + 0.984375;
    },
  };
  // progresso suavizado entre a e b
  const seg = (t, a, b, e = ease.inOut) => e(inv(a, b, t));
  // pulso 0→1→0 entre a e b (com rampas de tamanho r)
  const pulse = (t, a, b, r = 0.15) => Math.min(inv(a, a + r, t), 1 - inv(b - r, b, t));

  // ruído 1D suave e determinístico
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = x => { const i = Math.floor(x), f = x - i; const u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u) * 2 - 1; };
  const rng = seed => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // cores
  const hex2rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgb2hex = ([r, g, b]) => '#' + [r, g, b].map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex([0, 1, 2].map(i => lerp(A[i], B[i], clamp(t)))); };
  const shade = (c, k) => (k >= 0 ? mix(c, '#ffffff', k) : mix(c, '#000000', -k));

  // números curtos para o SVG
  const f = n => (Math.round(n * 10) / 10);

  // helpers de SVG
  const attrs = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => `${k}="${typeof v === 'number' ? f(v) : v}"`).join(' ');
  const g = (content, o = {}) => `<g ${attrs(o)}>${content}</g>`;
  const tr = (x = 0, y = 0, r = 0, sx = 1, sy = sx) => {
    let s = '';
    if (x || y) s += `translate(${f(x)} ${f(y)}) `;
    if (r) s += `rotate(${f(r)}) `;
    if (sx !== 1 || sy !== 1) s += `scale(${Math.round(sx * 1000) / 1000} ${Math.round(sy * 1000) / 1000})`;
    return s.trim() || undefined;
  };
  const rect = (x, y, w, h, fill, o = {}) => `<rect ${attrs({ x, y, width: w, height: h, fill, ...o })}/>`;
  const circ = (cx, cy, r, fill, o = {}) => `<circle ${attrs({ cx, cy, r, fill, ...o })}/>`;
  const ell = (cx, cy, rx, ry, fill, o = {}) => `<ellipse ${attrs({ cx, cy, rx, ry, fill, ...o })}/>`;
  const path = (d, fill, o = {}) => `<path ${attrs({ d, fill, ...o })}/>`;
  const line = (x1, y1, x2, y2, stroke, w, o = {}) => `<line ${attrs({ x1, y1, x2, y2, stroke, 'stroke-width': w, 'stroke-linecap': 'round', ...o })}/>`;
  const stroke = (d, color, w, o = {}) => path(d, 'none', { stroke: color, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...o });
  const poly = (pts, fill, o = {}) => `<polygon ${attrs({ points: pts.map(p => `${f(p[0])},${f(p[1])}`).join(' '), fill, ...o })}/>`;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // caminho suave (Catmull-Rom → Bézier) por pontos; fechado opcional
  const smooth = (pts, closed = false, k = 1) => {
    if (pts.length < 2) return '';
    const P = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
    let d = `M${f(P[1][0])},${f(P[1][1])}`;
    for (let i = 1; i < P.length - 2; i++) {
      const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6 * k, p1[1] + (p2[1] - p0[1]) / 6 * k];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6 * k, p2[1] - (p3[1] - p1[1]) / 6 * k];
      d += ` C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p2[0])},${f(p2[1])}`;
    }
    return d + (closed ? 'Z' : '');
  };
  let uid = 0;
  const id = p => `${p}${++uid}`;
  const resetIds = () => { uid = 0; };

  return { clamp, lerp, inv, ease, seg, pulse, noise, hash, rng, mix, shade, f, attrs, g, tr, rect, circ, ell, path, line, stroke, poly, esc, smooth, id, resetIds };
})();
