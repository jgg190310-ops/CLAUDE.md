// Rig dos personagens em vetor chapado (estilo do vídeo de referência).
// Origem local = centro entre os pés; y negativo para cima. Altura ~720 em escala 1.
const CH = (() => {
  const { g, tr, rect, circ, ell, path, stroke, f, mix, lerp, noise, clamp } = U;
  const INK = '#1e1a19';
  const MOUTH = '#5e211d';
  const TONGUE = '#e8706c';
  const TEETH = '#ffffff';
  const G = { hipY: -228, waistY: -305, shoulderY: -468, headY: -598, shX: 80, legX: 31, L1: 110, L2: 102, legLen: 200 };

  // ---------------------------------------------------------------- visuais
  const LOOKS = {
    robson: {
      skin: '#dba57c', skinShade: '#c3875f', brow: '#2b170d',
      hair: { style: 'robson', color: '#3d2417', light: '#583423' },
      top: { type: 'hoodie', color: '#f58a24', shade: '#dd7015', dark: '#c7600d' },
      bottom: { type: 'shorts', color: '#2fa35a', shade: '#23854a', stripe: '#ffffff' },
      shoes: { color: '#ffffff', sole: '#d9d9d9', accent: '#f58a24' }, socks: '#ffffff',
    },
    dudu: {
      skin: '#8d5a3b', skinShade: '#74462c', brow: '#140c08',
      hair: { style: 'fade', color: '#151212', light: '#3a2c26' },
      top: { type: 'tank', color: '#ff5f9e', shade: '#e14a86' },
      bottom: { type: 'shorts', color: '#ffd23f', shade: '#e8b923' },
      shoes: { color: '#222222', sole: '#ffffff', accent: '#ff5f9e' }, socks: null,
    },
    mari: {
      skin: '#f2c49e', skinShade: '#dca57c', brow: '#4a1f1a',
      hair: { style: 'long', color: '#7a2e2a', light: '#93403a' },
      top: { type: 'dress', color: '#18b6a6', shade: '#109585' },
      bottom: { type: 'none' },
      shoes: { color: '#f4d35e', sole: '#e0b93a', accent: '#f4d35e' }, socks: null,
    },
    kaique: {
      skin: '#f6d2b2', skinShade: '#e2b18c', brow: '#a8781f',
      hair: { style: 'swoop', color: '#f2c64b', light: '#ffe08a' },
      top: { type: 'tee', color: '#62c3ff', shade: '#45a8e6', pattern: 'flowers' },
      bottom: { type: 'shorts', color: '#e8423a', shade: '#c9322b' },
      shoes: { color: '#ffffff', sole: '#d9d9d9', accent: '#e8423a' }, socks: '#ffffff',
    },
  };
  // versões molhadas
  const wetLook = L => ({
    ...L,
    top: { ...L.top, color: mix(L.top.color, '#000', 0.16), shade: mix(L.top.shade, '#000', 0.18), dark: mix(L.top.dark || L.top.shade, '#000', 0.2) },
    bottom: { ...L.bottom, color: mix(L.bottom.color, '#000', 0.16), shade: mix(L.bottom.shade, '#000', 0.18) },
    hair: { ...L.hair, style: L.hair.style === 'robson' ? 'nest' : L.hair.style },
    shoes: { ...L.shoes, color: '#eeeeea', sole: '#cfcfc6' },
  });

  // ---------------------------------------------------------------- cinemática
  const dirAngle = (dx, dy) => Math.atan2(-dx, dy) * 180 / Math.PI; // ângulo a partir de "para baixo"
  const dirVec = a => { const r = a * Math.PI / 180; return [-Math.sin(r), Math.cos(r)]; };
  function ik(sx, sy, tx, ty, L1, L2, bend) {
    let dx = tx - sx, dy = ty - sy; let D = Math.hypot(dx, dy);
    D = clamp(D, Math.abs(L1 - L2) + 1, L1 + L2 - 0.5);
    const base = dirAngle(dx, dy);
    const cosA = clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1);
    const A = Math.acos(cosA) * 180 / Math.PI;
    const a1 = base + bend * A;
    const [ex, ey] = dirVec(a1);
    const Ex = sx + ex * L1, Ey = sy + ey * L1;
    const a2abs = dirAngle(tx - Ex, ty - Ey);
    return [a1, a2abs - a1];
  }
  // spec do braço → ângulos absolutos [ombro, cotovelo relativo]
  function armAngles(spec, side) {
    const m = side === 'l' ? 1 : -1;
    const sx = m * -G.shX, sy = G.shoulderY;
    if (!spec) spec = [8, -4];
    if (Array.isArray(spec)) return [spec[0] * m, spec[1] * m];
    if (spec.ik) return ik(sx, sy, spec.ik[0], spec.ik[1], G.L1, G.L2 + 10, (spec.bend || 1) * m);
    return [0, 0];
  }
  function handPos(spec, side) {
    const m = side === 'l' ? 1 : -1;
    const [a1, a2] = armAngles(spec, side);
    const [ux, uy] = dirVec(a1), [vx, vy] = dirVec(a1 + a2);
    return [m * -G.shX + ux * G.L1 + vx * (G.L2 + 10), G.shoulderY + uy * G.L1 + vy * (G.L2 + 10), a1 + a2];
  }

  // ---------------------------------------------------------------- partes
  function arm(L, spec, side, o) {
    const m = side === 'l' ? 1 : -1;
    const [a1, a2] = armAngles(spec, side);
    const t = L.top.type;
    const sleeve = (t === 'hoodie') ? L.top.color : L.skin;
    const sleeveShade = (t === 'hoodie') ? L.top.shade : L.skinShade;
    const w = 19;
    let up = rect(-w, -16, w * 2, G.L1 + 30, sleeve, { rx: w });
    if (t === 'tee') up += rect(-w - 3, -18, w * 2 + 6, 62, L.top.color, { rx: 14 }) + rect(-w - 3, 34, w * 2 + 6, 10, L.top.shade, { rx: 4 });
    if (t === 'dress') up = rect(-w + 2, -16, w * 2 - 4, G.L1 + 30, L.skin, { rx: w - 2 });
    let fore = rect(-w + 1, -14, w * 2 - 2, G.L2 + 12, sleeve, { rx: w - 1 });
    fore += rect(-w + 1, 0, 9, G.L2 - 8, sleeveShade, { rx: 4, opacity: 0.35 });
    if (t === 'hoodie') fore += rect(-w + 1, G.L2 - 22, w * 2 - 2, 20, L.top.dark, { rx: 6 });
    const hand = circ(0, G.L2 + 12, 21, L.skin) + circ(m * -9, G.L2 + 4, 9, L.skin);
    const foreG = g(fore + hand + (o.handExtra || ''), { transform: tr(0, G.L1, a2) });
    return g(up + foreG, { transform: tr(m * -G.shX, G.shoulderY, a1) });
  }

  function leg(L, ang, side, o) {
    const m = side === 'l' ? 1 : -1;
    const a = (ang || 0) * m;
    const len = G.legLen + (o.legStretch || 0);
    let s = rect(-17, 0, 34, len - 18, L.skin, { rx: 6 });
    s += rect(4 * m, 30, 8, len - 60, L.skinShade, { rx: 4, opacity: 0.35 });
    if (L.socks) s += rect(-18, len - 46, 36, 30, L.socks, { rx: 5 });
    // tênis (vista frontal, levemente para fora)
    const sx = m * -8;
    s += g(
      rect(-30, -14, 64, 34, L.shoes.color, { rx: 16 }) +
      rect(-30, 9, 64, 11, L.shoes.sole, { rx: 5 }) +
      rect(-20, -2, 30, 6, L.shoes.accent, { rx: 3 }),
      { transform: tr(sx, len - 6) });
    // perna do short
    if (L.bottom.type === 'shorts') {
      s += rect(-37, -18, 74, 76, L.bottom.color, { rx: 8 });
      s += rect(-37, 46, 74, 12, L.bottom.shade, { rx: 5 });
      if (L.bottom.stripe) s += rect(m * -33 - 3, -10, 6, 60, L.bottom.stripe, { opacity: 0.9 });
    }
    return g(s, { transform: tr(m * -G.legX, G.hipY, a) });
  }

  function sitLegs(L) {
    // pernas cruzadas (sentado no chão)
    let s = '';
    const shin = (y, dir) => g(
      rect(-95, -17, 190, 34, L.skin, { rx: 16 }) +
      (L.bottom.type === 'shorts' ? rect(dir > 0 ? -98 : 30, -24, 70, 48, L.bottom.color, { rx: 12 }) : '') +
      g(rect(-34, -16, 62, 34, L.shoes.color, { rx: 16 }) + rect(-34, 8, 62, 10, L.shoes.sole, { rx: 5 }), { transform: tr(dir * 105, 4, dir * 90) }),
      { transform: tr(0, y, dir * 8) });
    s += shin(-40, 1) + shin(-22, -1);
    return s;
  }

  function torso(L, o) {
    const t = L.top;
    let s = '';
    if (t.type === 'hoodie') {
      s += path('M-88,-296 L-92,-440 Q-92,-486 -50,-488 L50,-488 Q92,-486 92,-440 L88,-296 Z', t.color);
      s += path('M62,-486 Q92,-484 92,-440 L88,-296 L66,-296 Z', t.shade, { opacity: 0.55 });
      s += rect(-89, -320, 178, 26, t.dark, { rx: 8 });
      s += path('M-54,-398 L54,-398 Q60,-398 62,-390 L70,-334 L-70,-334 L-62,-390 Q-60,-398 -54,-398 Z', t.shade);
      s += path('M-54,-398 L54,-398', 'none', { stroke: t.dark, 'stroke-width': 4, opacity: 0.6 });
    } else if (t.type === 'tank') {
      s += path('M-80,-296 L-82,-430 Q-80,-470 -58,-482 L-42,-482 Q-30,-440 0,-438 Q30,-440 42,-482 L58,-482 Q80,-470 82,-430 L80,-296 Z', t.color);
      s += path('M60,-470 Q80,-462 82,-430 L80,-296 L62,-296 Z', t.shade, { opacity: 0.6 });
    } else if (t.type === 'tee') {
      s += path('M-90,-296 L-93,-440 Q-92,-486 -50,-488 L50,-488 Q92,-486 93,-440 L90,-296 Z', t.color);
      s += path('M62,-486 Q93,-484 93,-440 L90,-296 L68,-296 Z', t.shade, { opacity: 0.55 });
      s += path('M-30,-488 L0,-440 L30,-488 Z', L.skin);
      s += path('M-30,-488 L0,-440 L-6,-488 Z', t.shade) + path('M30,-488 L0,-440 L6,-488 Z', t.shade);
      s += stroke('M0,-440 L0,-300', t.shade, 3);
      if (t.pattern === 'flowers') {
        const pts = [[-60, -450], [-30, -380], [-70, -340], [40, -460], [60, -390], [20, -330], [-10, -420], [70, -320]];
        pts.forEach(([x, y], i) => {
          s += g([0, 72, 144, 216, 288].map(r => ell(0, -7, 5, 8, i % 2 ? '#fff6c2' : '#ffffff', { transform: `rotate(${r})` })).join('') + circ(0, 0, 4, '#ffb347'), { transform: tr(x, y) });
        });
      }
    } else if (t.type === 'dress') {
      s += path('M-70,-300 L-74,-440 Q-72,-474 -52,-480 L-40,-480 Q-28,-446 0,-446 Q28,-446 40,-480 L52,-480 Q72,-474 74,-440 L70,-300 Z', t.color);
      s += path('M-70,-310 L70,-310 L104,-150 Q0,-136 -104,-150 Z', t.color);
      s += path('M50,-310 L70,-310 L104,-150 L78,-146 Z', t.shade, { opacity: 0.6 });
      s += rect(-72, -316, 144, 16, t.shade, { rx: 6 });
      s += [-60, -20, 20, 60].map((x, i) => circ(x + (i % 2) * 10, -220 + (i % 2) * 30, 7, '#fff3b0', { opacity: 0.9 })).join('');
    }
    return s;
  }

  function pelvis(L) {
    if (L.bottom.type !== 'shorts') return '';
    return rect(-80, G.waistY, 160, 96, L.bottom.color, { rx: 10 }) + rect(-80, G.waistY, 160, 16, L.bottom.shade, { rx: 6 }) +
      rect(52, G.waistY + 10, 28, 80, L.bottom.shade, { opacity: 0.5 });
  }

  function neck(L, o) {
    let s = rect(-23, -520, 46, 50, L.skin) + rect(-23, -500, 46, 10, L.skinShade, { opacity: 0.4 });
    if (L.top.type === 'hoodie') {
      // capuz em volta do pescoço + cordões
      s += path('M-74,-492 Q-70,-520 -30,-512 Q0,-494 30,-512 Q70,-520 74,-492 Q40,-466 0,-468 Q-40,-466 -74,-492 Z', L.top.dark);
      s += path('M-30,-506 Q0,-488 30,-506 Q24,-484 0,-480 Q-24,-484 -30,-506 Z', L.top.shade);
      s += stroke('M-16,-484 L-20,-412', '#ffffff', 5) + stroke('M16,-484 L20,-412', '#ffffff', 5);
      s += rect(-24, -416, 8, 16, '#ffffff', { rx: 3 }) + rect(16, -416, 8, 16, '#ffffff', { rx: 3 });
    }
    if (o.props && o.props.chain) {
      s += stroke('M-34,-482 Q-30,-444 0,-436 Q30,-444 34,-482', '#f7c548', 5);
      s += circ(0, -430, 11, '#f7c548') + circ(0, -430, 6, '#e0a922');
    }
    if (o.props && o.props.headphones) {
      s += stroke('M-46,-478 Q0,-444 46,-478', '#2b2b2b', 9);
      s += rect(-62, -500, 28, 40, '#2b2b2b', { rx: 10 }) + rect(34, -500, 28, 40, '#2b2b2b', { rx: 10 });
      s += rect(-58, -494, 10, 28, '#ff5f9e', { rx: 4 }) + rect(48, -494, 10, 28, '#ff5f9e', { rx: 4 });
    }
    return s;
  }

  // ---------------------------------------------------------------- cabeça
  const HEAD = 'M0,-104 C62,-104 96,-70 96,-14 C96,46 70,101 0,104 C-70,101 -96,46 -96,-14 C-96,-70 -62,-104 0,-104 Z';

  function eye(type, ex, ey, side, o) {
    const m = side; // -1 esquerda, +1 direita
    const [px, py] = o.pupil || [0, 0];
    switch (type) {
      case 'happy': return stroke(`M${f(ex - 14)},${f(ey + 6)} Q${f(ex)},${f(ey - 13)} ${f(ex + 14)},${f(ey + 6)}`, INK, 7);
      case 'closed': return stroke(`M${f(ex - 14)},${f(ey - 1)} Q${f(ex)},${f(ey + 10)} ${f(ex + 14)},${f(ey - 1)}`, INK, 6.5);
      case 'line': return stroke(`M${f(ex - 13)},${f(ey + 2)} L${f(ex + 13)},${f(ey + 2)}`, INK, 6.5);
      case 'squint': return stroke(m < 0 ? `M${f(ex - 12)},${f(ey - 10)} L${f(ex + 10)},${f(ey)} L${f(ex - 12)},${f(ey + 10)}` : `M${f(ex + 12)},${f(ey - 10)} L${f(ex - 10)},${f(ey)} L${f(ex + 12)},${f(ey + 10)}`, INK, 6.5);
      case 'x': return stroke(`M${f(ex - 11)},${f(ey - 11)} L${f(ex + 11)},${f(ey + 11)} M${f(ex + 11)},${f(ey - 11)} L${f(ex - 11)},${f(ey + 11)}`, INK, 6);
      case 'spiral': {
        let d = ''; for (let i = 0; i <= 28; i++) { const a = i * 0.55 + (o.t || 0) * 6 * m, r = 1 + i * 0.62; d += (i ? 'L' : 'M') + f(ex + Math.cos(a) * r) + ',' + f(ey + Math.sin(a) * r); }
        return circ(ex, ey, 19, '#ffffff', { stroke: INK, 'stroke-width': 3 }) + stroke(d, INK, 3.5);
      }
      case 'wide': return circ(ex, ey, 19, '#ffffff', { stroke: INK, 'stroke-width': 3.5 }) + circ(ex + px * 6, ey + py * 6, 9, INK) + circ(ex + px * 6 + 3, ey + py * 6 - 3, 3, '#fff');
      case 'shock': return circ(ex, ey, 23, '#ffffff', { stroke: INK, 'stroke-width': 3.5 }) + circ(ex + px * 5, ey + py * 5, 5.5, INK);
      case 'half': return ell(ex, ey + 3, 11, 11, INK) + path(`M${f(ex - 16)},${f(ey - 16)} L${f(ex + 16)},${f(ey - 16)} L${f(ex + 16)},${f(ey + 2)} Q${f(ex)},${f(ey - 3)} ${f(ex - 16)},${f(ey + 2)} Z`, o.L.skin) + stroke(`M${f(ex - 14)},${f(ey + 1)} Q${f(ex)},${f(ey - 4)} ${f(ex + 14)},${f(ey + 1)}`, INK, 4);
      default: // 'dot'
        return ell(ex + px * 3, ey + py * 3, 11, 14.5, INK) + circ(ex + px * 3 + 4, ey + py * 3 - 5, 3.8, '#ffffff');
    }
  }

  function mouth(type, mx, my, o) {
    const p = (d, fill, extra) => path(d, fill, extra);
    switch (type) {
      case 'smile': return stroke(`M${mx - 22},${my - 6} Q${mx},${my + 14} ${mx + 22},${my - 6}`, INK, 6);
      case 'smirk': return stroke(`M${mx - 18},${my + 2} Q${mx + 4},${my + 8} ${mx + 22},${my - 8}`, INK, 6);
      case 'flat': return stroke(`M${mx - 17},${my + 2} L${mx + 17},${my + 2}`, INK, 6);
      case 'frown': return stroke(`M${mx - 20},${my + 8} Q${mx},${my - 10} ${mx + 20},${my + 8}`, INK, 6);
      case 'wavy': return stroke(`M${mx - 26},${my + 2} Q${mx - 19},${my - 7} ${mx - 13},${my + 2} Q${mx - 6},${my + 10} ${mx},${my + 2} Q${mx + 7},${my - 7} ${mx + 13},${my + 2} Q${mx + 19},${my + 10} ${mx + 26},${my + 2}`, INK, 5.5);
      case 'o': return ell(mx, my + 4, 9, 11, MOUTH);
      case 'grin': return p(`M${mx - 30},${my - 8} Q${mx},${my - 2} ${mx + 30},${my - 8} Q${mx + 26},${my + 26} ${mx},${my + 28} Q${mx - 26},${my + 26} ${mx - 30},${my - 8} Z`, MOUTH) +
        p(`M${mx - 27},${my - 6} Q${mx},${my - 1} ${mx + 27},${my - 6} L${mx + 25},${my + 4} Q${mx},${my + 8} ${mx - 25},${my + 4} Z`, TEETH) + ell(mx + 2, my + 20, 13, 6, TONGUE);
      case 'laugh': return p(`M${mx - 36},${my - 12} Q${mx},${my - 6} ${mx + 36},${my - 12} Q${mx + 32},${my + 38} ${mx},${my + 40} Q${mx - 32},${my + 38} ${mx - 36},${my - 12} Z`, MOUTH) +
        p(`M${mx - 33},${my - 10} Q${mx},${my - 4} ${mx + 33},${my - 10} L${mx + 31},${my + 2} Q${mx},${my + 7} ${mx - 31},${my + 2} Z`, TEETH) + ell(mx + 3, my + 28, 17, 9, TONGUE);
      case 'tongue': return p(`M${mx - 30},${my - 8} Q${mx},${my - 2} ${mx + 30},${my - 8} Q${mx + 26},${my + 22} ${mx},${my + 24} Q${mx - 26},${my + 22} ${mx - 30},${my - 8} Z`, MOUTH) +
        p(`M${mx - 27},${my - 6} Q${mx},${my - 1} ${mx + 27},${my - 6} L${mx + 25},${my + 3} Q${mx},${my + 7} ${mx - 25},${my + 3} Z`, TEETH) +
        p(`M${mx - 6},${my + 12} Q${mx - 8},${my + 44} ${mx + 9},${my + 44} Q${mx + 24},${my + 42} ${mx + 18},${my + 10} Z`, TONGUE) + stroke(`M${mx + 6},${my + 18} L${mx + 7},${my + 34}`, '#c9524f', 3);
      case 'O': return ell(mx, my + 10, 19, 26, MOUTH) + ell(mx, my + 26, 11, 7, TONGUE);
      case 'scream': return p(`M${mx - 30},${my - 10} Q${mx},${my - 18} ${mx + 30},${my - 10} Q${mx + 34},${my + 46} ${mx},${my + 52} Q${mx - 34},${my + 46} ${mx - 30},${my - 10} Z`, MOUTH) +
        p(`M${mx - 26},${my - 9} Q${mx},${my - 15} ${mx + 26},${my - 9} L${mx + 25},${my} Q${mx},${my - 5} ${mx - 25},${my} Z`, TEETH) + ell(mx, my + 38, 16, 9, TONGUE) + ell(mx, my + 4, 4, 7, '#c9524f');
      case 'grimace': return rect(mx - 30, my - 8, 60, 28, TEETH, { rx: 10, stroke: INK, 'stroke-width': 4 }) +
        stroke(`M${mx - 28},${my + 6} L${mx + 28},${my + 6} M${mx - 14},${my - 7} L${mx - 14},${my + 19} M${mx},${my - 7} L${mx},${my + 19} M${mx + 14},${my - 7} L${mx + 14},${my + 19}`, INK, 3);
      case 'puff': return ell(mx, my + 4, 14, 8, MOUTH) + ell(mx - 34, my - 6, 16, 14, o.L.skinShade, { opacity: 0.45 }) + ell(mx + 34, my - 6, 16, 14, o.L.skinShade, { opacity: 0.45 });
      default: return stroke(`M${mx - 22},${my - 6} Q${mx},${my + 14} ${mx + 22},${my - 6}`, INK, 6);
    }
  }

  function hairFront(L, o) {
    const H = L.hair; const c = H.color, li = H.light;
    const t = o.t || 0;
    const wob = k => noise(t * 3 + k) * (o.hairWobble || 0);
    switch (H.style) {
      case 'robson': {
        let s = path(`M-99,-2 C-106,-58 -84,-116 -26,-126 L-14,${-154 + wob(1)} L4,-127 L30,${-150 + wob(2)} L44,-120 C88,-110 108,-58 99,-2 L92,-30 C86,-56 76,-72 62,-74 L56,-58 L42,-78 L26,-60 L12,-82 L-6,-62 L-22,-82 L-40,-64 L-50,-80 C-70,-78 -86,-58 -92,-30 Z`, c);
        s += path(`M-60,-100 Q-30,-116 0,-112 L-10,-100 Q-36,-102 -60,-92 Z`, li, { opacity: 0.7 });
        s += path(`M-99,-2 L-104,-40 L-112,${-30 + wob(3)} L-100,-64 Z`, c) + path(`M99,-2 L104,-40 L113,${-34 + wob(4)} L100,-66 Z`, c);
        return s;
      }
      case 'nest': {
        // cabelo de ninho de passarinho + alga
        let s = '';
        const R = U.rng(7);
        const pts = [];
        for (let i = 0; i <= 26; i++) {
          const a = Math.PI + (i / 26) * Math.PI; const r = (i % 2 ? 128 : 112) + R() * 22;
          pts.push([Math.cos(a) * r * 1.02, -18 + Math.sin(a) * r * 1.0 + wob(i) * 0.5]);
        }
        let d = `M-102,6 ` + pts.map(p => `L${f(p[0])},${f(p[1])}`).join(' ') + ` L102,6 L92,-30 C84,-54 72,-70 60,-72 L50,-56 L38,-78 L22,-58 L8,-82 L-8,-60 L-22,-82 L-40,-62 L-52,-78 C-72,-76 -86,-56 -92,-28 Z`;
        s += path(d, c);
        // gravetos / mechas soltas
        for (let i = 0; i < 9; i++) {
          const x = -90 + i * 22 + R() * 8, y = -110 - R() * 26;
          s += stroke(`M${f(x)},${f(y + 20)} L${f(x + (R() - 0.5) * 50)},${f(y - 14 - R() * 16)}`, i % 3 ? li : '#8a5a2b', 4);
        }
        s += stroke('M-60,-112 Q-20,-140 30,-118 Q60,-104 80,-120', '#8a5a2b', 3.5);
        if (o.props && o.props.seaweed !== false) {
          const sw = wob(9) * 0.3;
          s += path(`M-74,-90 Q-96,-56 -88,-24 Q-82,0 -98,${26 + sw} L-90,${28 + sw} Q-74,0 -80,-26 Q-86,-58 -64,-88 Z`, '#3c9a3a');
          s += path(`M50,-110 Q78,-90 70,-60 L62,-62 Q68,-88 44,-104 Z`, '#4bb04a');
        }
        return s;
      }
      case 'fade': {
        let s = path('M-96,-20 C-98,-80 -76,-112 0,-114 C76,-112 98,-80 96,-20 L88,-40 C84,-64 70,-72 50,-70 L-50,-70 C-70,-72 -84,-64 -88,-40 Z', c);
        s += path('M-96,-20 L-88,-40 C-86,-52 -82,-58 -76,-60 L-80,-4 Z', H.light, { opacity: 0.6 }) + path('M96,-20 L88,-40 C86,-52 82,-58 76,-60 L80,-4 Z', H.light, { opacity: 0.6 });
        return s;
      }
      case 'long': {
        let s = path('M-100,0 C-104,-70 -66,-116 0,-116 C66,-116 104,-70 100,0 L94,-20 C86,-60 60,-80 10,-74 Q-20,-60 -50,-76 C-80,-70 -92,-40 -94,-20 Z', c);
        s += path('M-50,-96 Q-10,-112 30,-104 Q0,-98 -50,-86 Z', H.light, { opacity: 0.7 });
        // flor
        s += g([0, 72, 144, 216, 288].map(r => ell(0, -15, 11, 16, '#ff6b8b', { transform: `rotate(${r})` })).join('') + circ(0, 0, 8, '#ffd23f'), { transform: tr(82, -70) });
        return s;
      }
      case 'swoop': {
        let s = path('M-98,-10 C-104,-70 -70,-118 -6,-118 C50,-120 96,-96 100,-30 L92,-44 C84,-62 70,-66 56,-62 C30,-50 -10,-50 -40,-74 C-62,-62 -84,-46 -92,-28 Z', c);
        s += path('M-40,-74 C-10,-50 30,-50 56,-62 C40,-92 -6,-100 -40,-74 Z', H.light, { opacity: 0.6 });
        return s;
      }
    }
    return '';
  }

  function hairBack(L, o) {
    // camadas atrás da cabeça (cabelo longo)
    if (L.hair.style === 'long') return path('M-104,-20 C-112,60 -120,120 -96,160 L96,160 C120,120 112,60 104,-20 Z', L.hair.color);
    return '';
  }

  function backHead(L, o) {
    // nuca: cabeça coberta de cabelo
    const c = L.hair.color;
    let s = circ(-93, 4, 19, L.skin) + circ(93, 4, 19, L.skin);
    s += path(HEAD, L.skin);
    if (L.hair.style === 'long') s += path('M-100,40 C-104,-80 -60,-116 0,-116 C60,-116 104,-80 100,40 L108,150 Q0,180 -108,150 Z', c);
    else if (L.hair.style === 'nest' || L.hair.style === 'robson') {
      const nest = L.hair.style === 'nest';
      const k = nest ? 1.12 : 1;
      let d = `M-99,30 C-106,-58 -84,-116 -26,-126 L-14,-154 L4,-127 L30,-150 L44,-120 C88,-110 108,-58 99,30 L80,50 L64,40 L46,58 L28,44 L10,60 L-8,44 L-26,60 L-44,44 L-62,56 L-80,42 Z`;
      s += g(path(d, c) + path('M-99,30 L-104,-40 L-113,-30 L-100,-64 Z', c) + path('M99,30 L104,-40 L113,-34 L100,-66 Z', c), { transform: nest ? 'scale(1.1 1.05)' : undefined });
      s += path('M-44,-80 Q0,-100 44,-82 Q0,-90 -44,-70 Z', L.hair.light, { opacity: 0.6 });
      if (nest) s += path('M-30,-96 Q-50,-40 -40,10 L-32,10 Q-40,-40 -22,-94 Z', '#3c9a3a') + stroke('M-60,-118 L-40,-150 M10,-124 L24,-170 M60,-110 L84,-140 M-20,-120 L-34,-160', '#8a5a2b', 4);
    } else s += path('M-96,30 C-100,-70 -70,-110 0,-112 C70,-110 100,-70 96,30 Q50,60 0,58 Q-50,60 -96,30 Z', c);
    return s;
  }

  function head(L, o) {
    const fc = o.face || {};
    const lx = (o.lookX || 0) * 20, ly = (o.lookY || 0) * 10;
    const t = o.t || 0;
    let s = hairBack(L, o);
    if (o.props && o.props.pencil) s += pencil();
    // orelhas
    s += circ(-93 + lx * 0.15, 4, 19, L.skin) + circ(93 + lx * 0.15, 4, 19, L.skin);
    s += circ(-93 + lx * 0.15, 4, 9, L.skinShade, { opacity: 0.6 }) + circ(93 + lx * 0.15, 4, 9, L.skinShade, { opacity: 0.6 });
    if (o.props && o.props.earrings) s += circ(-95, 26, 5, '#d9d9d9') + circ(95, 26, 5, '#d9d9d9');
    s += path(HEAD, L.skin);
    s += path('M70,-60 C90,-30 96,10 80,60 C70,84 50,98 30,103 C64,84 84,40 82,-4 C82,-30 78,-48 70,-60 Z', L.skinShade, { opacity: 0.25 });
    // olhos (com piscada)
    let et = fc.eyes || 'dot';
    const blinkable = (et === 'dot' || et === 'wide') && fc.blink !== false;
    if (blinkable) {
      const ph = (o.blinkSeed || 0) * 1.7;
      const cyc = (t + ph) % 3.7;
      if (cyc > 3.56) et = 'closed';
    }
    const ey = -4 + ly;
    if (!(o.props && o.props.sunglasses === 'eyes')) {
      s += eye(fc.eyeL || et, -37 + lx, ey, -1, { ...fc, L, t }) + eye(fc.eyeR || et, 37 + lx, ey, 1, { ...fc, L, t });
    }
    // nariz
    s += stroke(`M${f(-7 + lx * 1.2)},${f(24 + ly)} Q${f(lx * 1.2)},${f(33 + ly)} ${f(9 + lx * 1.2)},${f(25 + ly)}`, L.skinShade, 5);
    // boca
    s += mouth(fc.mouth || 'smile', f(lx * 0.9), f(56 + ly), { ...fc, L });
    // bochechas
    if (fc.blush) s += ell(-58 + lx, 32, 15, 9, '#ff7a7a', { opacity: 0.35 }) + ell(58 + lx, 32, 15, 9, '#ff7a7a', { opacity: 0.35 });
    // cabelo
    s += hairFront(L, o);
    // sobrancelhas
    const [ba, br] = fc.brows || [0, 0];
    const bw = fc.browW || 46;
    const by = -44 - br + ly + ((et === 'wide' || et === 'shock') ? -8 : 0);
    const [dl, dr] = fc.browDY || [0, 0];
    s += rect(-37 + lx - bw / 2, by - 6.5 + dl, bw, 13, L.brow, { rx: 6.5, transform: `rotate(${f(-ba)} ${f(-37 + lx)} ${f(by + dl)})` });
    s += rect(37 + lx - bw / 2, by - 6.5 + dr, bw, 13, L.brow, { rx: 6.5, transform: `rotate(${f(ba)} ${f(37 + lx)} ${f(by + dr)})` });
    // acessórios
    const P = o.props || {};
    if (P.sunglasses) {
      const y = P.sunglasses === 'eyes' ? ey - 4 : -118;
      const sg = path(`M-74,${y - 14} L-6,${y - 14} L-10,${y + 10} Q-12,${y + 22} -30,${y + 22} L-52,${y + 22} Q-70,${y + 22} -72,${y + 8} Z`, '#151515') +
        path(`M74,${y - 14} L6,${y - 14} L10,${y + 10} Q12,${y + 22} 30,${y + 22} L52,${y + 22} Q70,${y + 22} 72,${y + 8} Z`, '#151515') +
        rect(-8, y - 14, 16, 7, '#151515') + path(`M-62,${y - 9} L-48,${y - 9} L-58,${y + 6} Z`, '#ffffff', { opacity: 0.5 }) + path(`M18,${y - 9} L32,${y - 9} L22,${y + 6} Z`, '#ffffff', { opacity: 0.5 });
      s += g(sg, { transform: P.sunglasses === 'eyes' ? tr(lx, 0) : `translate(${f(lx * 0.3)} -6) rotate(-6) scale(0.86)` });
    }
    if (P.capelo) s += capelo(t);
    if (P.bird) s += bird(P.bird, t);
    // extras
    if (fc.sweat) {
      const k = typeof fc.sweat === 'number' ? fc.sweat : 1;
      s += path('M0,-20 Q12,0 8,10 Q0,20 -8,10 Q-12,0 0,-20 Z', '#7fd3ff', { transform: tr(84 + lx * 0.3, -40 + ((t * 40) % 30) * k, 0, 1.1) });
    }
    if (fc.tears) s += path(`M${-37 + lx},10 Q${-44 + lx},50 ${-40 + lx},90 L${-30 + lx},90 Q${-32 + lx},50 ${-30 + lx},10 Z`, '#7fd3ff', { opacity: 0.85 }) + path(`M${37 + lx},10 Q${44 + lx},50 ${40 + lx},90 L${30 + lx},90 Q${32 + lx},50 ${30 + lx},10 Z`, '#7fd3ff', { opacity: 0.85 });
    if (fc.lines) {
      const k = 1 + Math.sin(t * 30) * 0.08;
      s += g([[-130, -60, -170, -90], [-136, -10, -184, -14], [-126, 40, -166, 66], [130, -60, 170, -90], [136, -10, 184, -14], [126, 40, 166, 66]]
        .map(([a, b, c2, d]) => stroke(`M${a},${b} L${c2},${d}`, INK, 7)).join(''), { transform: `scale(${f(k)})` });
    }
    if (fc.drips) {
      for (let i = 0; i < 4; i++) {
        const ph = ((t * 0.9 + i * 0.37) % 1);
        s += path('M0,-10 Q7,0 5,6 Q0,11 -5,6 Q-7,0 0,-10 Z', '#8fd8ff', { transform: tr(-70 + i * 46, 40 + ph * 120), opacity: f(1 - ph) });
      }
    }
    return g(s, { transform: tr(o.headX || 0, G.headY + (o.headY || 0), o.headTilt || 0) });
  }

  function bird(b, t) {
    // passarinho amarelo morando no cabelo
    const pop = typeof b === 'object' ? (b.pop ?? 1) : 1;
    const chirp = typeof b === 'object' ? b.chirp : false;
    const y = -112 - pop * 46;
    const hop = chirp ? Math.abs(Math.sin(t * 14)) * 8 : 0;
    let s = ell(0, 18, 26, 22, '#ffd23f') + ell(-10, 22, 14, 10, '#f4b400') + circ(8, 0, 17, '#ffd23f');
    s += circ(13, -3, 4, INK) + circ(14.5, -4.5, 1.4, '#fff');
    s += chirp ? path('M22,2 L42,-6 L26,8 L42,14 L22,12 Z', '#ff8a1f') : path('M22,2 L40,6 L22,12 Z', '#ff8a1f');
    s += path('M-4,-14 Q2,-30 10,-16 Z', '#f4b400');
    return g(s, { transform: tr(26, y - hop) });
  }

  // ---------------------------------------------------------------- escola
  function pencil() {
    return g(
      rect(-12, -70, 24, 122, '#ffcc33', { rx: 3 }) + rect(-4, -70, 8, 122, '#ffe08a') + rect(6, -70, 6, 122, '#e6a800') +
      rect(-12, -86, 24, 18, '#c7c7c7') + rect(-12, -80, 24, 4, '#9a9a9a') +
      path('M-12,-86 L-12,-100 Q-12,-108 0,-108 Q12,-108 12,-100 L12,-86 Z', '#ff8fa3') +
      path('M-12,52 L12,52 L0,86 Z', '#f2c792') + path('M-4,74 L4,74 L0,86 Z', '#333333'),
      { transform: 'translate(112 -20) rotate(32)' });
  }
  function capelo(t) {
    const sw = Math.sin(t * 3) * 4;
    let s = path('M-82,-112 Q-84,-150 -40,-158 L40,-158 Q84,-150 82,-112 Q0,-100 -82,-112 Z', '#1d1d1d');
    s += path('M-160,-160 L0,-198 L160,-160 L0,-124 Z', '#232323') + path('M-160,-160 L0,-198 L160,-160 L0,-188 Z', '#353535');
    s += circ(0, -161, 8, '#ffd23f');
    s += stroke(`M0,-161 Q80,-170 132,-158 L${f(134 + sw * 0.3)},-96`, '#ffd23f', 6);
    s += g(path('M-10,0 L10,0 L16,34 L-16,34 Z', '#ffd23f') + stroke('M-10,34 L-12,44 M-4,34 L-4,46 M4,34 L4,46 M10,34 L12,44', '#f0b400', 3) + rect(-11, -6, 22, 10, '#f0b400', { rx: 3 }),
      { transform: tr(134 + sw * 0.3, -96, sw) });
    return g(s, { transform: 'rotate(-9 0 -150)' });
  }

  // ---------------------------------------------------------------- objetos de mão
  function drink() {
    return g(
      path('M-20,-62 L20,-62 L14,-6 Q12,4 0,4 Q-12,4 -14,-6 Z', '#ffffff', { opacity: 0.85 }) +
      path('M-17,-40 L17,-40 L14,-6 Q12,2 0,2 Q-12,2 -14,-6 Z', '#ff7a45') +
      path('M-18,-50 L18,-50 L17,-40 L-17,-40 Z', '#ffb84d') +
      stroke('M6,-56 L20,-92', '#ff4f7b', 5) +
      path('M2,-96 Q20,-118 40,-96 Z', '#3dc1ff') + stroke('M21,-104 L21,-78', '#ffffff', 2) +
      circ(-8, -58, 7, '#ffd23f') + circ(-8, -58, 3, '#9ccc3b'),
      { transform: tr(0, -4) });
  }

  // ---------------------------------------------------------------- personagem completo
  function person(o) {
    const L = o.look;
    const P = o.props || {};
    const fx = o.flip ? -1 : 1;
    let body = '';
    if (o.facing === 'back') {
      const legs = leg(L, o.legs?.l, 'l', o) + leg(L, o.legs?.r, 'r', o);
      body += legs + pelvis(L) + torso(L, o);
      if (L.top.type === 'hoodie') {
        body += path('M-70,-484 Q-76,-420 -40,-400 Q0,-388 40,-400 Q76,-420 70,-484 Q0,-500 -70,-484 Z', L.top.shade) + path('M-60,-480 Q-60,-430 -30,-416 Q0,-410 30,-416 Q60,-430 60,-480 Z', L.top.dark, { opacity: 0.5 });
      }
      body += rect(-23, -520, 46, 40, L.skin);
      body += g(backHead(L, o), { transform: tr(o.headX || 0, G.headY + (o.headY || 0), o.headTilt || 0) });
      body += arm(L, o.arms?.l, 'l', o) + arm(L, o.arms?.r, 'r', o);
    } else {
      let legs;
      if (o.legs === 'sit') legs = '';
      else legs = leg(L, o.legs?.l, 'l', o) + leg(L, o.legs?.r, 'r', o);
      const upper = pelvis(L) + torso(L, o) + neck(L, o) + head(L, o);
      // mão com copo
      let ex = { l: '', r: '' };
      if (P.cup) ex[P.cup] = g(drink(), { transform: tr(0, G.L2 + 4, -handPos(o.arms?.[P.cup], P.cup)[2]) });
      const arms = arm(L, o.arms?.l, 'l', { ...o, handExtra: ex.l }) + arm(L, o.arms?.r, 'r', { ...o, handExtra: ex.r });
      if (o.legs === 'sit') {
        body += g(upper + arms, { transform: tr(0, 230) }) + g(sitLegs(L), { transform: tr(0, 0) });
      } else {
        body += legs + g(upper, { transform: tr(0, 0, o.lean || 0) }) + g(arms, { transform: tr(0, 0, o.lean || 0) });
      }
    }
    // água pingando da roupa
    if (P.wet && o.t !== undefined) {
      for (let i = 0; i < 5; i++) {
        const ph = ((o.t * 0.8 + i * 0.29) % 1);
        body += path('M0,-10 Q7,0 5,6 Q0,11 -5,6 Q-7,0 0,-10 Z', '#8fd8ff', { transform: tr(-70 + i * 35, -290 + ph * 150), opacity: f(0.9 * (1 - ph)) });
      }
    }
    const sh = o.shadow === false ? '' : ell(0, 4, 120 * (o.shadowK || 1), 18, '#000000', { opacity: o.shadowOpacity ?? 0.18 });
    return g(sh + g(body, { transform: tr(0, -(o.bounce || 0), o.rot || 0, (o.sx || 1) * fx, o.sy || 1) }), { transform: tr(o.x || 0, o.y || 0, 0, o.s || 1) });
  }

  return { person, LOOKS, wetLook, G, INK, handPos, drink, bird, HEAD };
})();
