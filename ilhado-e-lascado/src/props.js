// Cenários e objetos em vetor chapado.
const PR = (() => {
  const { g, tr, rect, circ, ell, path, stroke, poly, f, mix, lerp, clamp, noise, smooth, rng, inv, ease } = U;
  const W = 1080, H = 1920;
  const BULBS = ['#ff5b5b', '#ffd23f', '#5fd3ff', '#7dff7a', '#ff7ae0'];

  // --------------------------------------------------------------- céu + mar (pôr do sol → tempestade)
  function skyGrad(id, top, mid, low) {
    return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="0.6" stop-color="${mid}"/><stop offset="1" stop-color="${low}"/></linearGradient>`;
  }
  // k: 0 = pôr do sol, 1 = tempestade. hz = linha do horizonte.
  function sunsetSky(k, t, hz, o = {}) {
    const top = mix('#33246a', '#14171f', k), mid = mix('#d9577a', '#2c3240', k), low = mix('#ffb35c', '#454d5c', k);
    let s = `<defs>${skyGrad('skyG', top, mid, low)}</defs>`;
    s += rect(-600, -800, W + 1200, hz + 800 + 4, 'url(#skyG)');
    // estrelas aparecendo no topo
    const R = rng(11);
    for (let i = 0; i < 26; i++) { const x = R() * W, y = R() * hz * 0.45; s += circ(x, y, 2 + R() * 2.4, '#fff', { opacity: f((0.5 + 0.5 * Math.sin(t * 2 + i)) * 0.7 * (1 - k)) }); }
    // sol
    const sunA = clamp(1 - k * 1.6);
    if (sunA > 0) {
      const sx = o.sunX ?? 300;
      s += circ(sx, hz - 10, 230, '#ffcf6b', { opacity: f(0.22 * sunA), filter: 'url(#soft)' });
      s += circ(sx, hz - 6, 120, '#ffd88a', { opacity: f(sunA) }) + circ(sx, hz - 6, 92, '#fff0b8', { opacity: f(sunA * 0.6) });
    }
    // nuvens rosadas do pôr do sol
    const cl = (x, y, sc, c, a) => g(ell(0, 0, 120, 34, c) + ell(-70, 8, 80, 26, c) + ell(80, 10, 90, 24, c) + ell(10, -18, 70, 30, c), { transform: tr(x, y, 0, sc), opacity: f(a) });
    s += cl(((t * 8 + 760) % 1500) - 200, hz - 520, 1.2, mix('#f28aa0', '#3b4150', k), 0.75);
    s += cl(((t * 5 + 240) % 1500) - 200, hz - 330, 0.9, mix('#ffb48a', '#3b4150', k), 0.65);
    s += cl(((t * 6 + 1100) % 1500) - 200, hz - 690, 0.8, mix('#c87aa8', '#30353f', k), 0.6);
    return s;
  }
  function stormClouds(k, t, hz) {
    if (k <= 0) return '';
    let s = '';
    const R = rng(5);
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1;
      const x0 = side < 0 ? -500 : W + 500;
      const xt = 60 + R() * 960;
      const x = lerp(x0, xt, ease.out(clamp(k * 1.3 - i * 0.05))) + Math.sin(t * 0.5 + i) * 30;
      const y = hz - 640 + R() * 520;
      const sc = 1.2 + R() * 1.2;
      const c = mix('#4a5160', '#2a2f3a', R());
      s += g(ell(0, 0, 160, 60, c) + ell(-110, 20, 110, 50, c) + ell(120, 22, 120, 46, c) + ell(20, -40, 110, 60, c) + ell(-40, 30, 160, 40, mix(c, '#000', 0.25)),
        { transform: tr(x, y, 0, sc), opacity: f(clamp(k * 2) * 0.95) });
    }
    return s;
  }
  function lightningBolt(x, y, len, seed, a) {
    const R = rng(seed); let pts = [[x, y]]; let cx = x, cy = y;
    for (let i = 0; i < 7; i++) { cx += (R() - 0.5) * 90; cy += len / 7; pts.push([cx, cy]); }
    const d = 'M' + pts.map(p => `${f(p[0])},${f(p[1])}`).join(' L');
    return g(stroke(d, '#cfe8ff', 18, { opacity: 0.5, filter: 'url(#soft4)' }) + stroke(d, '#ffffff', 6), { opacity: f(a) });
  }
  function rain(t, a, ang = 18, dens = 90) {
    if (a <= 0) return '';
    const R = rng(21); let d = '';
    const dx = Math.tan(ang * Math.PI / 180);
    for (let i = 0; i < dens; i++) {
      const x0 = R() * (W + 400) - 200, sp = 1600 + R() * 600, ph = R();
      const y = ((t * sp + ph * 2400) % 2400) - 300;
      const x = x0 - (y + 300) * dx;
      d += `M${f(x)},${f(y)} l${f(-36 * dx)},36 `;
    }
    return path(d, 'none', { stroke: '#cfe3ff', 'stroke-width': 3, opacity: f(0.55 * a), 'stroke-linecap': 'round' });
  }
  function wind(t, a) {
    if (a <= 0) return '';
    const R = rng(33); let s = '';
    for (let i = 0; i < 12; i++) {
      const y = 200 + R() * 1500, sp = 1400 + R() * 900, len = 120 + R() * 200;
      const x = W + 300 - ((t * sp + R() * 3000) % 3000);
      s += stroke(`M${f(x)},${f(y)} q${f(-len / 2)},${f(-14)} ${f(-len)},0`, '#ffffff', 4, { opacity: f(0.35 * a) });
    }
    return s;
  }
  // mar com reflexo do sol e ondas
  function sea(k, t, hz, y1, o = {}) {
    const top = mix('#6b4c8f', '#1f2c3b', k), bot = mix('#24375f', '#0f1822', k);
    let s = `<defs><linearGradient id="seaG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bot}"/></linearGradient></defs>`;
    s += rect(-600, hz, W + 1200, y1 - hz + 400, 'url(#seaG)');
    // reflexo do sol
    const sunA = clamp(1 - k * 1.6);
    const sx = o.sunX ?? 300;
    for (let i = 0; i < 9; i++) {
      const yy = hz + 14 + i * 22 + i * i * 2;
      const w = (150 - i * 9) * (0.7 + 0.3 * Math.sin(t * 3 + i * 1.7));
      s += rect(sx - w / 2 + Math.sin(t * 2 + i) * 12, yy, w, 7 + i * 0.6, i % 2 ? '#ffd27a' : '#ffb35c', { rx: 4, opacity: f(sunA * (0.9 - i * 0.06)) });
    }
    // cristas de onda
    const R = rng(4);
    const amp = lerp(1, 3.2, k);
    for (let i = 0; i < 22; i++) {
      const yy = hz + 20 + R() * (y1 - hz);
      const sp = (20 + R() * 30) * (1 + k * 2);
      const xx = ((R() * W + t * sp) % (W + 200)) - 100;
      const w = (40 + R() * 70) * (0.6 + (yy - hz) / (y1 - hz + 1));
      s += stroke(`M${f(xx - w / 2)},${f(yy)} q${f(w / 2)},${f(-10 * amp)} ${f(w)},0`, k > 0.5 ? '#c9d6e2' : '#8f7ab8', 4 + k * 2, { opacity: f(0.55) });
    }
    return s;
  }

  // --------------------------------------------------------------- iate (vista lateral)
  function figureMini(x, y, c, t, ph, sc = 1, dance = 1) {
    const b = Math.abs(Math.sin(t * 7 + ph)) * 6 * dance;
    const arm = Math.sin(t * 7 + ph) * 30 * dance;
    return g(
      rect(-7, -26, 6, 26, '#2b2b2b', { rx: 3 }) + rect(1, -26, 6, 26, '#2b2b2b', { rx: 3 }) +
      rect(-10, -52, 20, 30, c, { rx: 6 }) +
      g(rect(-3, 0, 6, 22, c, { rx: 3 }), { transform: tr(-10, -48, 150 + arm) }) + g(rect(-3, 0, 6, 22, c, { rx: 3 }), { transform: tr(10, -48, -150 - arm) }) +
      circ(0, -64, 11, '#e0a77d'),
      { transform: tr(x, y - b, 0, sc) });
  }
  function stringLights(x1, y1, x2, y2, sag, t, o = {}) {
    const n = o.n || 16, on = o.on ?? 1, sway = o.sway || 0;
    let d = '', bulbs = '';
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = lerp(x1, x2, u) + Math.sin(u * Math.PI) * sway;
      const y = lerp(y1, y2, u) + Math.sin(u * Math.PI) * sag;
      pts.push([x, y]);
    }
    d = smooth(pts);
    let s = stroke(d, '#2a2320', 3);
    pts.forEach(([x, y], i) => {
      if (i === 0 || i === n) return;
      const c = BULBS[(i + (o.seed || 0)) % BULBS.length];
      const tw = 0.75 + 0.25 * Math.sin(t * 5 + i * 1.3);
      const lit = on * tw;
      const col = mix('#3a3a3a', c, clamp(on));
      if (lit > 0.05) bulbs += circ(x, y + 10, 18 * (o.r || 1), c, { opacity: f(0.35 * lit), filter: 'url(#glow)' });
      bulbs += rect(x - 3, y, 6, 6, '#2a2320') + ell(x, y + 12, 7 * (o.r || 1), 9 * (o.r || 1), col);
    });
    return s + bulbs;
  }
  function notes(t, x, y, a = 1, spread = 200, n = 6) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const ph = (t * 0.45 + i / n) % 1;
      const xx = x + Math.sin(i * 2.1) * spread * 0.5 + Math.sin(t * 2 + i) * 18;
      const yy = y - ph * 340;
      const c = BULBS[i % BULBS.length];
      const note = i % 2 ? path('M0,0 L0,-34 L24,-40 L24,-8', 'none', { stroke: c, 'stroke-width': 6 }) + ell(-6, 2, 9, 7, c) + ell(18, -6, 9, 7, c)
        : path('M0,0 L0,-36 Q14,-30 18,-18', 'none', { stroke: c, 'stroke-width': 6 }) + ell(-6, 2, 9, 7, c);
      s += g(note, { transform: tr(xx, yy, Math.sin(t * 3 + i) * 15, 1.1), opacity: f(a * Math.sin(ph * Math.PI)) });
    }
    return s;
  }
  function lasers(t, x, y, a = 1) {
    if (a <= 0) return '';
    let s = '';
    const cols = ['#ff4fd8', '#4fe3ff', '#7dff6a'];
    for (let i = 0; i < 3; i++) {
      const ang = -90 + Math.sin(t * (0.9 + i * 0.3) + i * 2) * 45;
      const r = ang * Math.PI / 180;
      const L = 1400;
      const ex = x + Math.cos(r) * L, ey = y + Math.sin(r) * L;
      const nx = -Math.sin(r) * 18, ny = Math.cos(r) * 18;
      s += poly([[x, y], [ex + nx, ey + ny], [ex - nx, ey - ny]], cols[i], { opacity: f(0.22 * a) });
      s += stroke(`M${f(x)},${f(y)} L${f(ex)},${f(ey)}`, cols[i], 3, { opacity: f(0.5 * a) });
    }
    return s;
  }
  function yacht(t, o = {}) {
    // origem: centro na linha d'água; ~900px de comprimento
    const on = o.lights ?? 1;
    let s = '';
    // reflexos coloridos na água
    for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) {
      const x = -400 + i * 72 + Math.sin(t * 2 + i + j) * 10, y = 46 + j * 24;
      s += rect(x, y, 26 - j * 6, 5, BULBS[i % 5], { opacity: f(0.45 * on * (1 - j * 0.28)), rx: 3 });
    }
    // casco
    s += path('M-440,-74 L380,-74 Q446,-76 486,-100 L440,-20 Q408,26 340,30 L-420,30 Q-448,24 -440,-74 Z', '#ffffff');
    s += path('M-440,-8 L452,-8 L440,-20 Q408,26 340,30 L-420,30 Q-448,24 -440,-8 Z', '#d7dde6');
    s += path('M-436,-42 L446,-48 L438,-34 L-436,-28 Z', '#1d2b4f');
    for (let i = 0; i < 9; i++) s += circ(-300 + i * 70, -56, 7, '#22314f');
    // cabine principal
    s += path('M-330,-74 L-300,-170 L230,-170 Q300,-168 340,-74 Z', '#f4f6f8');
    s += path('M-300,-140 L220,-140 Q270,-138 300,-96 L-310,-96 Z', '#22314f');
    for (let i = 0; i < 6; i++) s += path(`M${-260 + i * 90},-138 L${-240 + i * 90},-98`, 'none', { stroke: '#5f7aa8', 'stroke-width': 5, opacity: 0.6 });
    // deck superior
    s += path('M-220,-170 L-190,-240 L120,-240 Q170,-238 200,-170 Z', '#ffffff');
    s += path('M-190,-222 L110,-222 Q150,-220 172,-186 L-200,-186 Z', '#22314f');
    // arco do radar
    s += path('M-120,-240 L-90,-330 L-40,-330 L-10,-240 Z', '#f4f6f8') + rect(-110, -346, 80, 18, '#d7dde6', { rx: 8 }) + ell(-70, -360, 26, 16, '#ffffff');
    // pessoas na festa
    const cols = ['#ff5f9e', '#ffd23f', '#5fd3ff', '#7dff7a', '#ff8a3d', '#c77dff'];
    for (let i = 0; i < 7; i++) s += figureMini(-420 + i * 26, -74, cols[i % 6], t, i * 1.3, 1);
    for (let i = 0; i < 5; i++) s += figureMini(-150 + i * 50, -240, cols[(i + 2) % 6], t, i * 0.9, 0.9);
    // varal de luzes
    s += stringLights(-70, -360, 470, -96, 40, t, { n: 14, on, r: 0.8 });
    s += stringLights(-70, -360, -436, -80, 40, t, { n: 10, on, r: 0.8, seed: 2 });
    // esteira de espuma
    for (let i = 0; i < 6; i++) {
      const x = -460 - i * 70 - ((t * 60) % 70);
      s += stroke(`M${f(x)},${f(20 + i * 4)} q-30,-8 -60,0`, '#ffffff', 5, { opacity: f(0.7 - i * 0.1) });
    }
    return s;
  }

  // --------------------------------------------------------------- deck do iate (cena principal da festa)
  function deckFloor(y0, k) {
    let s = '';
    const c1 = mix('#c98f55', '#5d4a3a', k), c2 = mix('#b98048', '#544233', k);
    for (let i = 0; i < 14; i++) s += rect(-600, y0 + i * 70, W + 1200, 70, i % 2 ? c1 : c2);
    for (let i = 0; i < 14; i++) for (let j = 0; j < 5; j++) s += rect(-400 + ((i * 173 + j * 397) % 1900), y0 + i * 70, 4, 70, mix(c2, '#000', 0.2), { opacity: 0.35 });
    return s;
  }
  function railing(y0, k, x0 = -600, x1 = W + 600) {
    const c = mix('#e9eef2', '#9aa3ad', k * 0.7);
    let s = rect(x0, y0, x1 - x0, 14, c, { rx: 7 }) + rect(x0, y0 + 56, x1 - x0, 10, c, { rx: 5 });
    for (let x = x0 + 40; x < x1; x += 150) s += rect(x, y0, 12, 130, c, { rx: 6 });
    s += rect(x0, y0 + 124, x1 - x0, 24, mix('#ffffff', '#8b949e', k), {});
    return s;
  }
  function flamingo(t, x, y, sc = 1, rot = 0) {
    const b = Math.sin(t * 2.2) * 6;
    const c = '#ff7eb6', d = '#e85d9b';
    let s = ell(0, 0, 90, 34, c) + ell(0, -4, 52, 16, mix(c, '#fff', 0.35));
    s += ell(0, 0, 90, 34, 'none', { stroke: d, 'stroke-width': 5 });
    s += path('M60,-10 Q100,-30 88,-90 Q84,-120 106,-126 Q128,-128 130,-110 L116,-104 Q104,-110 104,-96 Q112,-36 76,4 Z', c);
    s += path('M126,-118 L150,-110 L132,-100 Z', '#2a2a2a') + circ(114, -116, 4, '#2a2a2a');
    s += path('M-90,-6 Q-120,-30 -112,-50 Q-96,-36 -84,-20 Z', d);
    return g(s, { transform: tr(x, y + b, rot + Math.sin(t * 1.7) * 3, sc) });
  }
  function pool(t, x, y, w, h, k, slosh = 0) {
    let s = rect(x - 16, y - 16, w + 32, h + 32, mix('#eaf6f8', '#8d9aa5', k), { rx: 10 });
    s += rect(x, y, w, h, mix('#43c6e0', '#2d5a6b', k), { rx: 4 });
    const R = rng(8);
    for (let i = 0; i < 7; i++) {
      const yy = y + 18 + R() * (h - 36), xx = x + 20 + ((R() * w + t * 30) % (w - 80));
      s += stroke(`M${f(xx)},${f(yy)} q20,${f(-8 - slosh * 10)} 40,0`, '#bff3ff', 4, { opacity: 0.7 });
    }
    return s;
  }
  function djBooth(t, x, y, k, on) {
    // mesa + caixas de som pulsando
    let s = '';
    const beat = Math.pow(Math.abs(Math.sin(t * Math.PI * 130 / 60)), 6) * on;
    const box = (bx, by, w, h) => {
      let q = rect(bx, by, w, h, mix('#1f1f24', '#141418', k), { rx: 10 });
      q += circ(bx + w / 2, by + h * 0.62, w * 0.34 * (1 + beat * 0.08), '#2f2f36') + circ(bx + w / 2, by + h * 0.62, w * 0.16, '#55555f');
      q += circ(bx + w / 2, by + h * 0.2, w * 0.13, '#2f2f36');
      return q;
    };
    s += box(x - 150, y - 250, 120, 250);
    s += box(x - 140, y - 400, 100, 150);
    s += rect(x - 10, y - 120, 260, 120, mix('#2b2b33', '#1a1a1f', k), { rx: 8 });
    s += rect(x - 10, y - 130, 260, 18, mix('#3a3a44', '#222', k), { rx: 6 });
    s += rect(x + 10, y - 100, 220, 10, mix(BULBS[Math.floor(t * 4) % 5], '#333', 1 - on), { rx: 5 });
    s += ell(x + 60, y - 136, 34, 8, '#111') + ell(x + 180, y - 136, 34, 8, '#111');
    return s;
  }
  function confetti(t, a, n = 40) {
    if (a <= 0) return '';
    const R = rng(77); let s = '';
    for (let i = 0; i < n; i++) {
      const x0 = R() * W, sp = 120 + R() * 140, ph = R() * 2000;
      const y = ((t * sp + ph) % 2100) - 100;
      const x = x0 + Math.sin(t * 2 + i) * 40;
      s += rect(-7, -4, 14, 8, BULBS[i % 5], { transform: `translate(${f(x)} ${f(y)}) rotate(${f(t * 200 + i * 40)})`, opacity: f(a) });
    }
    return s;
  }

  // --------------------------------------------------------------- onda gigante
  function giantWave(x, base, hgt, t, o = {}) {
    // parede d'água com crista enrolando para a direita (base em y=base)
    const w = o.w || 1900, h = hgt;
    const sw = Math.sin(t * 2) * 8;
    const X = u => x + u * w, Y = v => base - v * h;
    let s = `<defs><linearGradient id="gwG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fa3d8"/><stop offset="0.45" stop-color="#2b6fa5"/><stop offset="1" stop-color="#173f66"/></linearGradient></defs>`;
    // corpo
    s += path(`M${X(-0.5)},${base} L${X(-0.5)},${Y(0.5)} C${X(-0.35)},${Y(0.62)} ${X(-0.12)},${Y(0.95)} ${X(0.06)},${Y(1.0) + sw} C${X(0.2)},${Y(1.04)} ${X(0.3)},${Y(0.95)} ${X(0.33)},${Y(0.82)} C${X(0.34)},${Y(0.74)} ${X(0.3)},${Y(0.68)} ${X(0.26)},${Y(0.7)} C${X(0.3)},${Y(0.55)} ${X(0.42)},${Y(0.38)} ${X(0.5)},${Y(0.3)} L${X(0.5)},${base} Z`, 'url(#gwG)');
    // tubo (sombra sob a crista)
    s += path(`M${X(0.12)},${Y(0.88)} C${X(0.2)},${Y(0.94)} ${X(0.3)},${Y(0.9)} ${X(0.31)},${Y(0.8)} C${X(0.31)},${Y(0.74)} ${X(0.28)},${Y(0.7)} ${X(0.25)},${Y(0.71)} C${X(0.22)},${Y(0.64)} ${X(0.16)},${Y(0.7)} ${X(0.12)},${Y(0.88)} Z`, '#0f3152', { opacity: 0.85 });
    // faixas claras na face
    for (let i = 0; i < 7; i++) {
      const u = -0.45 + i * 0.13;
      s += stroke(`M${f(X(u))},${f(Y(0.12))} C${f(X(u + 0.02))},${f(Y(0.35))} ${f(X(u + 0.06))},${f(Y(0.55))} ${f(X(u + 0.1))},${f(Y(0.7 + i * 0.03))}`, '#7cc3ee', 7, { opacity: 0.35 });
    }
    // espuma da crista (lábio branco)
    let foam = path(`M${X(-0.3)},${Y(0.7)} C${X(-0.15)},${Y(0.92)} ${X(0.0)},${Y(1.06) + sw} ${X(0.12)},${Y(1.07)} C${X(0.25)},${Y(1.08)} ${X(0.36)},${Y(0.96)} ${X(0.35)},${Y(0.82)} C${X(0.34)},${Y(0.72)} ${X(0.29)},${Y(0.66)} ${X(0.25)},${Y(0.7)} C${X(0.29)},${Y(0.76)} ${X(0.3)},${Y(0.86)} ${X(0.22)},${Y(0.93)} C${X(0.12)},${Y(0.99)} ${X(-0.05)},${Y(0.92)} ${X(-0.3)},${Y(0.7)} Z`, '#f2fbff');
    const R = rng(9);
    for (let i = 0; i < 22; i++) {
      const u = -0.3 + R() * 0.62, v = 0.9 + R() * 0.25;
      foam += circ(X(u), Y(v) + Math.sin(t * 5 + i) * 6, 12 + R() * 26, '#ffffff', { opacity: f(0.65 + R() * 0.35) });
    }
    for (let i = 0; i < 16; i++) foam += circ(X(-0.5 + R() * 1.0), base - 10 - R() * 40, 18 + R() * 26, '#e6f4ff');
    return s + foam;
  }
  function splash(x, y, k, sc = 1) {
    // respingo branco (k: 0..1)
    if (k <= 0 || k >= 1) return '';
    const R = rng(31); let s = '';
    for (let i = 0; i < 18; i++) {
      const a = -Math.PI * (0.1 + 0.8 * R());
      const d = (120 + R() * 260) * ease.out(k);
      const r = (16 + R() * 28) * (1 - k * 0.7);
      s += circ(x + Math.cos(a) * d, y + Math.sin(a) * d + k * k * 200, r, '#eef8ff');
    }
    s += ell(x, y, 160 * ease.out(k), 40, '#ffffff', { opacity: f(1 - k) });
    return g(s, { transform: `translate(${x} ${y}) scale(${sc}) translate(${-x} ${-y})` });
  }

  // --------------------------------------------------------------- objetos voando
  function lifebuoy() { return circ(0, 0, 48, 'none', { stroke: '#ff3b30', 'stroke-width': 26 }) + [0, 90, 180, 270].map(r => path('M-14,-61 L14,-61 L14,-35 L-14,-35 Z', '#ffffff', { transform: `rotate(${r + 45})` })).join(''); }
  function chair() { return rect(-40, -10, 80, 14, '#ffffff', { rx: 6 }) + rect(-40, -70, 14, 70, '#ffffff', { rx: 6 }) + rect(-34, 0, 10, 50, '#d7dde6') + rect(24, 0, 10, 50, '#d7dde6') + rect(-40, -70, 80, 30, '#3dc1ff', { rx: 6 }); }
  function speaker() { return rect(-45, -70, 90, 140, '#1f1f24', { rx: 10 }) + circ(0, 20, 30, '#2f2f36') + circ(0, 20, 14, '#55555f') + circ(0, -40, 13, '#2f2f36'); }
  function fish() { return ell(0, 0, 46, 24, '#ffb020') + path('M40,0 L74,-24 L70,24 Z', '#ff8a1f') + circ(-24, -6, 6, '#fff') + circ(-24, -6, 3, '#222') + stroke('M-6,-18 Q4,0 -6,18', '#ff8a1f', 4); }
  function cupObj() { return CH.drink(); }
  function shades() { return path('M-60,-14 L-6,-14 L-10,10 Q-12,20 -28,20 L-46,20 Q-60,20 -60,8 Z M60,-14 L6,-14 L10,10 Q12,20 28,20 L46,20 Q60,20 60,8 Z', '#151515') + rect(-8, -14, 16, 6, '#151515'); }
  function suitcase() { return rect(-60, -40, 120, 84, '#c0392b', { rx: 10 }) + rect(-20, -56, 40, 18, 'none', { stroke: '#7b241c', 'stroke-width': 8, rx: 6 }) + rect(-60, -6, 120, 8, '#7b241c') + rect(-30, -30, 26, 16, '#f1c40f', { rx: 3 }); }
  function beachball() { return circ(0, 0, 40, '#ffffff') + path('M0,-40 A40,40 0 0,1 34,20 L0,0 Z', '#ff4f4f') + path('M34,20 A40,40 0 0,1 -34,20 L0,0 Z', '#3dc1ff') + path('M-34,20 A40,40 0 0,1 0,-40 L0,0 Z', '#ffd23f') + circ(0, 0, 8, '#fff'); }
  const OBJ = { lifebuoy, chair, speaker, fish, cup: cupObj, shades, suitcase, beachball, flamingo: () => flamingo(0, 0, 0, 0.8) };
  function flyer(name, x, y, rot, sc = 1) { return g(OBJ[name](), { transform: tr(x, y, rot, sc) }); }

  // --------------------------------------------------------------- mar revolto noturno (cena na água)
  function roughWave(t, y, amp, color, ph, speed, foam = true) {
    const pts = [];
    for (let x = -200; x <= W + 200; x += 40) {
      const yy = y + Math.sin(x * 0.006 + t * speed + ph) * amp + Math.sin(x * 0.017 - t * speed * 1.3 + ph * 2) * amp * 0.35;
      pts.push([x, yy]);
    }
    const d = smooth(pts) + ` L${W + 200},${H + 400} L-200,${H + 400} Z`;
    let s = path(d, color);
    if (foam) s += stroke(smooth(pts), '#cfe6ff', 6, { opacity: 0.45 });
    return s;
  }
  const waveY = (x, t, y, amp, ph, speed) => y + Math.sin(x * 0.006 + t * speed + ph) * amp + Math.sin(x * 0.017 - t * speed * 1.3 + ph * 2) * amp * 0.35;

  // --------------------------------------------------------------- praia / ilha
  function daySky(t, hz, o = {}) {
    const k = o.dusk || 0, dark = o.dark || 0;
    const top = mix(mix('#3fa9f0', '#5b3a8a', k), '#0f1a2a', dark), low = mix(mix('#c8eeff', '#ffb36b', k), '#24384a', dark);
    let s = `<defs><linearGradient id="daySkyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient></defs>`;
    s += rect(-800, -1200, W + 1600, hz + 1200 + 10, 'url(#daySkyG)');
    if (!o.noSun) s += circ(o.sunX ?? 860, o.sunY ?? 330, 80, mix('#fff6c9', '#ffcf6b', k), { opacity: f(1 - dark) }) + circ(o.sunX ?? 860, o.sunY ?? 330, 140, '#fff6c9', { opacity: f(0.25 * (1 - dark)), filter: 'url(#soft)' });
    const cloud = (x, y, sc) => g(ell(0, 0, 110, 46, '#ffffff') + ell(-80, 16, 70, 36, '#ffffff') + ell(84, 14, 76, 34, '#ffffff') + ell(10, -30, 66, 44, '#ffffff') + ell(0, 30, 150, 18, '#e3f3ff'),
      { transform: tr(x, y, 0, sc), opacity: f(0.95 - dark * 0.6) });
    s += cloud(((t * 10 + 200) % 1600) - 260, hz - 560, 1.1) + cloud(((t * 7 + 900) % 1600) - 260, hz - 380, 0.8) + cloud(((t * 5 + 1400) % 1600) - 260, hz - 720, 0.9);
    return s;
  }
  function tropicalSea(t, hz, y1) {
    let s = `<defs><linearGradient id="tseaG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f8fc4"/><stop offset="0.5" stop-color="#25b5c9"/><stop offset="1" stop-color="#5fe0d0"/></linearGradient></defs>`;
    s += rect(-800, hz, W + 1600, y1 - hz + 10, 'url(#tseaG)');
    const R = rng(14);
    for (let i = 0; i < 26; i++) {
      const yy = hz + 10 + Math.pow(R(), 1.4) * (y1 - hz - 20), w = 30 + (yy - hz) * 0.25;
      const xx = ((R() * W + t * (8 + R() * 10)) % (W + 200)) - 100;
      s += stroke(`M${f(xx)},${f(yy)} q${f(w / 2)},-6 ${f(w)},0`, '#bdf6ff', 4, { opacity: 0.7 });
    }
    return s;
  }
  function sand(y0, y1, o = {}) {
    const c = o.color || '#f3d6a0';
    let s = rect(-800, y0, W + 1600, y1 - y0 + 600, c);
    const R = rng(o.seed || 3);
    for (let i = 0; i < 90; i++) s += circ(-200 + R() * (W + 400), y0 + 20 + R() * (y1 - y0 + 400), 2 + R() * 3, mix(c, '#b98a4a', 0.4), { opacity: 0.5 });
    return s;
  }
  function shoreFoam(t, y, o = {}) {
    // espuma das ondas indo e voltando
    const k = (Math.sin(t * 1.1) + 1) / 2;
    const yy = y + k * (o.reach || 40);
    let s = rect(-800, y - 300, W + 1600, yy - y + 300, '#e8d1a0', { opacity: 0.0 });
    const pts = []; for (let x = -200; x <= W + 200; x += 60) pts.push([x, yy + Math.sin(x * 0.02 + t * 2) * 10]);
    s += path(smooth(pts) + ` L${W + 200},${y - 400} L-200,${y - 400} Z`, '#5fe0d0', { opacity: 0.85 });
    s += stroke(smooth(pts), '#ffffff', 12, { opacity: 0.9 });
    s += path(smooth(pts.map(([x, yv]) => [x, yv + 26])), 'none', { stroke: '#e0c48c', 'stroke-width': 18, opacity: 0.5 });
    return s;
  }
  function palm(x, y, h, t, o = {}) {
    // coqueiro: tronco curvo + folhas balançando
    const lean = o.lean ?? 0.25, sway = Math.sin(t * 1.3 + (o.ph || 0)) * 4;
    const tx = x + h * lean, ty = y - h;
    const segs = 9; let trunk = '';
    for (let i = 0; i < segs; i++) {
      const u0 = i / segs, u1 = (i + 1) / segs;
      const p = u => [x + h * lean * Math.pow(u, 1.6), y - h * u];
      const [ax, ay] = p(u0), [bx, by] = p(u1);
      const w0 = lerp(26, 14, u0), w1 = lerp(26, 14, u1);
      trunk += poly([[ax - w0, ay], [ax + w0, ay], [bx + w1, by], [bx - w1, by]], i % 2 ? '#9c6b3f' : '#8a5b33');
    }
    let leaves = '';
    const angs = [-160, -125, -90, -55, -20, 15, -180, 40];
    angs.forEach((a, i) => {
      const r = (a + sway * (1 + i * 0.1)) * Math.PI / 180;
      const L = (o.leaf || 220) * (0.85 + (i % 3) * 0.1);
      const ex = Math.cos(r) * L, ey = Math.sin(r) * L * 0.75 + L * 0.35;
      const mx = ex * 0.5, my = ey * 0.5 - L * 0.28;
      const c = i % 2 ? '#2f9e44' : '#3cb054';
      leaves += path(`M0,0 Q${f(mx - ey * 0.15)},${f(my + ex * 0.08)} ${f(ex)},${f(ey)} Q${f(mx + ey * 0.12)},${f(my - ex * 0.02 + 26)} 0,0 Z`, c);
      leaves += stroke(`M0,0 Q${f(mx)},${f(my + 6)} ${f(ex)},${f(ey)}`, '#25803a', 3);
    });
    leaves += circ(-14, 14, 15, '#6b4a2b') + circ(12, 18, 15, '#7a5634') + circ(0, 30, 14, '#6b4a2b');
    return trunk + g(leaves, { transform: tr(tx, ty) });
  }
  function bush(x, y, sc, c, t, rustle = 0) {
    const sh = rustle ? Math.sin(t * 40) * 8 * rustle : 0;
    const d = mix(c, '#000', 0.2);
    return g(ell(-60, 0, 80, 60, d) + ell(50, 4, 86, 58, d) + ell(0, -30, 90, 70, c) + ell(-80, -6, 50, 40, c) + ell(90, -6, 56, 40, c) + ell(20, -60, 50, 40, mix(c, '#fff', 0.12)),
      { transform: `translate(${f(x + sh)} ${f(y)}) rotate(${f(sh * 0.5)}) scale(${f(sc)})` });
  }
  function jungle(t, o = {}) {
    // parede de floresta (fundo da praia). gap = abertura escura
    const dark = o.dark || 0;
    const gx = o.gapX ?? 720, gy = o.gapY ?? 860;
    const shade = c => mix(c, '#0a1a12', dark * 0.6);
    let s = '';
    // montanha ao fundo
    s += path(`M-300,820 L120,420 Q200,330 280,420 L420,560 L560,300 Q620,220 690,300 L1000,640 L1400,820 Z`, shade('#5d9c84'));
    s += path(`M560,300 Q620,220 690,300 L760,380 Q690,340 640,360 Q600,330 560,300 Z`, shade('#7fb8a0'));
    // copas ao fundo
    const R = rng(12);
    for (let i = 0; i < 16; i++) s += circ(-120 + i * 85, 640 + R() * 60, 90 + R() * 30, shade(i % 2 ? '#2f7d4a' : '#2a7344'));
    // interior escuro
    s += rect(-400, 660, W + 800, 520, shade('#123d26'));
    // abertura escura (onde algo se mexe)
    s += ell(gx, gy + 20, 190, 230, mix('#071a10', '#000', dark * 0.5));
    // troncos
    const trunks = [[-40, 40], [120, 34], [300, 46], [470, 30], [560, 38], [880, 44], [1000, 36], [1150, 40]];
    trunks.forEach(([x, w], i) => { s += rect(x - w / 2, 640 + (i % 3) * 20, w, 520, shade(i % 2 ? '#5c3d24' : '#4d321d')); s += rect(x - w / 2, 640 + (i % 3) * 20, w * 0.3, 520, shade('#3b2615'), { opacity: 0.5 }); });
    // cipós
    for (let i = 0; i < 9; i++) { const x = -20 + i * 140 + R() * 30; s += stroke(`M${f(x)},600 q${f(20 + R() * 20)},${f(140 + R() * 60)} ${f(-10 + R() * 30)},${f(260 + R() * 120)}`, shade('#2f7d3a'), 7); }
    // copas da frente (topo)
    for (let i = 0; i < 14; i++) s += circ(-160 + i * 100, 560 + R() * 70, 110 + R() * 40, shade(['#3f9a55', '#348a4a', '#2c7c42'][i % 3]));
    for (let i = 0; i < 10; i++) s += circ(-100 + i * 130, 500 + R() * 60, 70 + R() * 20, shade('#4fb064'), { opacity: 0.9 });
    // samambaias e arbustos da borda
    const bushes = [[-60, 1100, 1.2], [150, 1110, 1.0], [360, 1105, 1.1], [600, 1118, 0.9], [830, 1108, 1.15], [1060, 1104, 1.2], [1250, 1110, 1.0]];
    bushes.forEach(([x, y, sc], i) => { s += bush(x, y, sc, shade(i % 2 ? '#3a9a50' : '#46ab5b'), t, (o.rustle && Math.abs(x - gx) < 200) ? o.rustle : 0); });
    // olhos na escuridão
    if (o.eyes) {
      const e = o.eyes; // {open:0..1, glow}
      const blinkK = e.open;
      if (blinkK > 0) {
        const ry = 14 * blinkK;
        const eye = (x) => ell(x, 0, 28, 18 * blinkK + 2, '#ffe14d', { filter: 'url(#glow)' }) + ell(x, 0, 6, Math.max(1, ry), '#1a1200');
        s += g(eye(-46) + eye(46), { transform: tr(gx + (e.dx || 0), gy + (e.dy || 0), e.tilt || 0, e.sc || 1) });
      }
    }
    return s;
  }
  function crab(x, y, t, sc = 1, walking = true) {
    const st = walking ? Math.sin(t * 18) : 0;
    let s = '';
    for (let i = 0; i < 3; i++) {
      s += stroke(`M-30,${-4 + i * 8} L${-56 - st * 6 * (i % 2 ? 1 : -1)},${10 + i * 10}`, '#d93d2b', 6) + stroke(`M30,${-4 + i * 8} L${56 + st * 6 * (i % 2 ? -1 : 1)},${10 + i * 10}`, '#d93d2b', 6);
    }
    s += ell(0, 0, 40, 26, '#ff5a3c') + ell(-6, -8, 18, 8, '#ff8a6a', { opacity: 0.7 });
    s += stroke('M-14,-20 L-18,-40 M14,-20 L18,-40', '#d93d2b', 5) + circ(-18, -44, 8, '#fff') + circ(18, -44, 8, '#fff') + circ(-17, -44, 4, '#222') + circ(19, -44, 4, '#222');
    s += path(`M-40,-14 Q-70,-50 -54,-60 Q-40,-${f(54 + st * 6)} -48,-36 Z`, '#ff5a3c') + path(`M40,-14 Q70,-50 54,-60 Q40,-${f(54 - st * 6)} 48,-36 Z`, '#ff5a3c');
    return g(s, { transform: tr(x, y - Math.abs(st) * 3, 0, sc) });
  }
  function seagull(x, y, t, sc = 1, ph = 0) {
    const fl = Math.sin(t * 8 + ph);
    const wing = (m) => path(`M0,0 Q${m * 40},${-30 * fl - 10} ${m * 86},${-10 * fl - 6} Q${m * 50},${4} 0,8 Z`, '#ffffff', { stroke: '#cfd6dd', 'stroke-width': 2 });
    return g(wing(-1) + wing(1) + ell(0, 4, 26, 12, '#ffffff') + circ(20, -2, 10, '#ffffff') + path('M28,-2 L44,2 L28,6 Z', '#ffb020') + circ(22, -4, 2.5, '#222') + path('M-24,2 L-40,-4 L-36,10 Z', '#cfd6dd'),
      { transform: tr(x, y, 0, sc) });
  }
  function starfish(x, y, sc = 1, rot = 0) {
    let d = '';
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const r = i % 2 ? 14 : 36; d += (i ? 'L' : 'M') + f(Math.cos(a) * r) + ',' + f(Math.sin(a) * r); }
    return g(path(d + 'Z', '#ff8a4c', { 'stroke-linejoin': 'round', stroke: '#ff8a4c', 'stroke-width': 8 }) + circ(0, -14, 3, '#ffd0a8') + circ(10, 2, 3, '#ffd0a8') + circ(-10, 2, 3, '#ffd0a8'), { transform: tr(x, y, rot, sc) });
  }
  function shell(x, y, sc = 1, rot = 0) {
    return g(path('M0,0 L-22,-30 Q0,-44 22,-30 Z', '#ffd8e4') + stroke('M0,0 L-12,-34 M0,0 L0,-38 M0,0 L12,-34', '#f2a7bd', 3) + ell(0, 0, 8, 4, '#f2a7bd'), { transform: tr(x, y, rot, sc) });
  }
  function seaweedBall(x, y, t, sc = 1) {
    const r = t * 260;
    let s = circ(0, 0, 40, '#4b7a2e');
    for (let i = 0; i < 8; i++) s += stroke(`M0,0 L${f(Math.cos(i) * 52)},${f(Math.sin(i) * 52)}`, '#3c6624', 6);
    s += circ(0, 0, 26, '#5d9238');
    return g(s, { transform: tr(x, y - Math.abs(Math.sin(t * 6)) * 20, r, sc) });
  }

  // --------------------------------------------------------------- mapa da ilha
  function islandMap(t, o = {}) {
    let s = rect(-1500, -1500, W + 3000, H + 3000, '#2b8fd6');
    const R = rng(40);
    for (let i = 0; i < 60; i++) { const x = -800 + R() * 2700, y = -600 + R() * 3100; s += stroke(`M${f(x)},${f(y)} q14,-10 28,0 q14,10 28,0`, '#5fb3ea', 5, { opacity: 0.8 }); }
    // ilha
    const isl = [[540, 560], [700, 600], [860, 700], [930, 880], [900, 1080], [960, 1240], [880, 1380], [700, 1440], [540, 1400], [380, 1450], [220, 1360], [170, 1180], [210, 980], [160, 820], [260, 660], [400, 590]];
    s += path(smooth(isl, true), '#7fd8e6', { transform: 'translate(540 1000) scale(1.12) translate(-540 -1000)' });
    s += path(smooth(isl, true), '#f3d6a0');
    s += path(smooth(isl.map(([x, y]) => [540 + (x - 540) * 0.84, 1000 + (y - 1000) * 0.84]), true), '#4caf50');
    // floresta
    for (let i = 0; i < 46; i++) { const a = R() * Math.PI * 2, r = R() * 280; const x = 540 + Math.cos(a) * r * 1.0, y = 1000 + Math.sin(a) * r * 1.2; s += circ(x, y, 26 + R() * 12, i % 2 ? '#2e8b43' : '#3a9d50'); }
    // montanha
    s += path('M440,900 L540,700 L640,900 Z', '#8d7b68') + path('M540,700 L580,780 L560,770 L540,800 L520,770 L500,780 Z', '#b9a894');
    // rio
    s += stroke('M560,880 Q620,980 560,1080 Q500,1180 560,1300 Q600,1370 640,1420', '#5fc0f0', 14);
    // olhos misteriosos
    const bl = (Math.sin(t * 2.4) > 0.9) ? 0.15 : 1;
    s += g(ell(-14, 0, 9, 6 * bl, '#ffe14d') + ell(14, 0, 9, 6 * bl, '#ffe14d'), { transform: tr(380, 1000) });
    // destroços / flamingo na costa
    s += g(flamingo(t, 0, 0, 0.25), { transform: tr(860, 1460) });
    // pin do Robson
    const px = o.pinX ?? 660, py = o.pinY ?? 1405;
    const bounce = Math.abs(Math.sin(t * 4)) * 14;
    s += ell(px, py + 6, 24, 9, '#000', { opacity: 0.25 });
    s += g(path('M0,0 C-10,-20 -34,-40 -34,-66 C-34,-88 -18,-104 0,-104 C18,-104 34,-88 34,-66 C34,-40 10,-20 0,0 Z', '#ff3b30', { stroke: '#ffffff', 'stroke-width': 6 }) + circ(0, -66, 14, '#ffffff'), { transform: tr(px, py - bounce) });
    // rosa dos ventos
    s += g(path('M0,-60 L12,-12 L60,0 L12,12 L0,60 L-12,12 L-60,0 L-12,-12 Z', '#ffffff', { opacity: 0.9 }) + circ(0, 0, 10, '#ff3b30') + `<text x="0" y="-70" text-anchor="middle" font-family="Anton" font-size="36" fill="#fff">N</text>`, { transform: tr(890, 560) });
    return s;
  }

  return {
    sunsetSky, stormClouds, lightningBolt, rain, wind, sea, yacht, stringLights, notes, lasers, deckFloor, railing, flamingo, pool, djBooth, confetti,
    giantWave, splash, flyer, roughWave, waveY, daySky, tropicalSea, sand, shoreFoam, palm, bush, jungle, crab, seagull, starfish, shell, seaweedBall, islandMap, figureMini, BULBS,
  };
})();
