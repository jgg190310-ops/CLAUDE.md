// Cenas da ilha (praia, floresta, mapa, final e enquete).
const SB = (() => {
  const { g, tr, rect, circ, ell, path, stroke, f, mix, lerp, clamp, inv, ease, seg, pulse, noise, rng, esc } = U;
  const W = 1080, H = 1920;
  const LK = CH.LOOKS, RW = CH.wetLook(CH.LOOKS.robson);
  const P = CH.person;
  const { layer, shake, lerpCam, merge } = SC;

  const rob = o => P(merge({ look: RW, t: o.t, blinkSeed: 0, props: Object.assign({ wet: true, bird: o.bird }, o.props || {}) }, o));

  // ------------------------------------------------------------------ cenário A: praia olhando para a ilha
  // o: {dusk, dark, rustle, eyes, gapX, gapY, extra}
  function beachA(t, o = {}) {
    let s = PR.daySky(t, 900, { dusk: o.dusk || 0, dark: o.dark || 0, sunX: 900, sunY: 260 });
    s += PR.sand(1120, 1920, { color: mix(mix('#f3d6a0', '#e8a777', o.dusk || 0), '#3a3430', (o.dark || 0) * 0.7), seed: 5 });
    s += PR.jungle(t, { dark: o.dark || 0, rustle: o.rustle || 0, eyes: o.eyes, gapX: o.gapX ?? 700, gapY: o.gapY ?? 860 });
    s += PR.palm(-40, 1300, 980, t, { lean: 0.22, leaf: 250, ph: 1 });
    s += PR.palm(1130, 1330, 900, t, { lean: -0.24, leaf: 240, ph: 2.5 });
    // detalhes na areia
    s += PR.starfish(880, 1700, 1.1, 20) + PR.shell(160, 1780, 1.2, -10) + PR.shell(980, 1530, 0.9, 30) + PR.shell(260, 1500, 0.8, 15);
    s += g(PR.flyer('cup', 0, 0, 80, 0.9), { transform: tr(840, 1380) });
    s += g(PR.flyer('shades', 0, 0, -12, 0.8), { transform: tr(170, 1610) });
    if (o.dark) s += rect(-800, -1200, W + 1600, H + 2400, '#04080c', { opacity: f(o.dark * 0.45) });
    return s;
  }

  // ------------------------------------------------------------------ 11. acordando (POV)
  function wake(lt, dur) {
    if (lt < 1.6) return rect(0, 0, W, H, '#000');
    const k = lt - 1.6;
    const blur = lerp(16, 0, seg(k, 0, 1.8));
    let pov = PR.daySky(lt, 2100, { sunX: 760, sunY: 420 });
    // folhas de coqueiro emoldurando
    const leaf = (x, y, r, sc) => g(path('M0,0 Q160,-40 360,30 Q170,10 0,40 Z', '#1f6b35') + path('M0,0 Q160,-40 360,30', 'none', { stroke: '#174f28', 'stroke-width': 6 }) +
      [60, 120, 180, 240, 300].map(x => path(`M${x},${-x * 0.04 + 10} q30,40 70,60 q-40,0 -76,-40 Z`, '#1f6b35')).join(''), { transform: tr(x, y, r, sc) });
    pov += leaf(-60, 140, 20, 1.6) + leaf(1140, 260, 160, 1.5) + leaf(-80, 1700, -30, 1.7) + leaf(1160, 1640, 200, 1.6);
    // gaivota olhando para baixo
    const gx = lerp(1250, 520, seg(k, 0.2, 2.4, ease.out)), gy = lerp(500, 820, seg(k, 0.2, 2.4, ease.out));
    pov += PR.seagull(gx, gy, lt, 3.2);
    let s = g(pov, { filter: blur > 0.5 ? `url(#wblur)` : undefined });
    s = `<defs><filter id="wblur" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${f(blur)}"/></filter></defs>` + s;
    // pálpebras: abre, pisca, abre
    let open = 0;
    if (k < 0.5) open = seg(k, 0.05, 0.5) * 0.35;
    else if (k < 0.75) open = lerp(0.35, 0.05, seg(k, 0.5, 0.65));
    else open = seg(k, 0.8, 1.6, ease.out);
    s += OV.eyelids(open);
    return s;
  }

  // ------------------------------------------------------------------ 12. deitado na areia (visto de cima)
  function lying(lt, dur) {
    const head = { x: 308, y: 852 };
    const c0 = { x: 330, y: 860, z: 2.0 }, c1 = { x: 560, y: 1000, z: 1.0 }, c2 = { x: 250, y: 800, z: 1.85 };
    const c = lt < 3.4 ? lerpCam(c0, c1, seg(lt, 0.2, 2.6)) : lerpCam(c1, c2, seg(lt, 3.4, 4.3));
    let s = rect(-800, -800, W + 1600, H + 1600, '#f1d39b');
    const R = rng(51);
    for (let i = 0; i < 140; i++) s += circ(-300 + R() * 1700, -300 + R() * 2500, 2 + R() * 3, '#c9a067', { opacity: 0.45 });
    // onda chegando por cima
    const wv = (Math.sin(lt * 1.2) + 1) / 2;
    const pts = []; for (let x = -400; x <= W + 400; x += 60) pts.push([x, 280 + wv * 60 + Math.sin(x * 0.02 + lt * 2) * 12]);
    s += path(U.smooth(pts) + ` L${W + 400},-800 L-400,-800 Z`, '#3fd0d4', { opacity: 0.9 }) + stroke(U.smooth(pts), '#ffffff', 14);
    s += rect(-400, 300, W + 800, 160, '#d9b680', { opacity: 0.35 });
    s += PR.starfish(840, 1500, 1.3, 15) + PR.shell(220, 1560, 1.3, 20) + PR.shell(900, 640, 1.0, -30) + PR.shell(120, 1180, 0.9, 50);
    // Robson deitado (rotação -78°)
    const dizzy = lt < 3.2;
    const birdPop = seg(lt, 4.35, 4.75, ease.back);
    const face = dizzy ? { eyes: 'spiral', mouth: 'wavy', brows: [10, 0], blink: false } : { eyes: lt < 4.4 ? 'half' : 'wide', mouth: lt < 4.4 ? 'flat' : 'o', brows: [10, 4], pupil: [-1, 0] };
    s += rob({ x: 900, y: 1000, rot: -76, s: 1.02, t: lt, shadow: false, arms: { l: [105, 20], r: [100, -10] }, legs: { l: 14, r: 8 }, face, props: { seaweed: true } });
    if (birdPop > 0) s += g(CH.bird({ pop: birdPop, chirp: lt > 4.5 }, lt), { transform: `translate(124 ${f(958 - 20)}) scale(1.1)` });
    // marquinha de areia em volta
    s += PR.crab(lerp(1300, -200, seg(lt, 0.6, 3.2, ease.lin)), 1230, lt, 1.0);
    // estrelinhas de tontura
    if (dizzy) for (let i = 0; i < 3; i++) { const a = lt * 3 + i * 2.1; s += g(path('M0,-16 L5,-5 L16,-5 L7,2 L10,14 L0,7 L-10,14 L-7,2 L-16,-5 L-5,-5 Z', '#ffd23f'), { transform: tr(240 + Math.cos(a) * 130, 840 + Math.sin(a) * 60, a * 40) }); }
    if (lt > 4.5 && lt < 6.2) s += `<text x="${head.x - 250}" y="${head.y - 220}" font-family="Lilita" font-size="70" fill="#ffd23f" stroke="#3a1a0b" stroke-width="10" paint-order="stroke" transform="rotate(-8 ${head.x - 250} ${head.y - 220})">PIU!</text>`;
    return layer(s, c, 1);
  }

  // ------------------------------------------------------------------ 13. levanta, olha em volta e grita
  function standUp(lt, dur) {
    const c = merge({ x: 470, y: lerp(1080, 1060, lt / dur), z: 1.25 });
    let bg = beachA(lt + 2);
    const rx = 420, ry = 1460;
    let ch;
    if (lt < 0.6) {
      ch = rob({ x: rx, y: ry, s: 0.9, t: lt, legs: 'sit', arms: { l: [30, -30], r: [30, -30] }, face: { eyes: 'spiral', mouth: 'wavy', blink: false }, bird: { pop: 1 } });
    } else {
      const k = lt - 0.6;
      const sy = k < 0.5 ? 1 + Math.sin(k * 18) * 0.12 * (1 - k / 0.5) : 1;
      let look = 0, arms = { l: [12, -6], r: [12, -6] }, face = { eyes: 'dot', mouth: 'flat', brows: [8, 2] }, headTilt = 0;
      if (lt < 2.8) { look = Math.sin((lt - 0.8) * 3.2) * clamp((lt - 0.8) * 2); face = { eyes: 'dot', mouth: 'o', brows: [12, 4], pupil: [look, 0] }; }
      else if (lt < 5.1) {
        // mãos em volta da boca
        arms = { l: { ik: [-36, -532], bend: 1 }, r: { ik: [36, -532], bend: 1 } };
        face = { eyes: 'squint', mouth: 'scream', brows: [-6, 8] }; headTilt = Math.sin(lt * 20) * 2;
      } else { face = { eyes: 'dot', mouth: lt < 5.8 ? 'smile' : 'flat', brows: [16, 6], pupil: [0.6, -0.3], sweat: 1 }; }
      ch = rob({ x: rx, y: ry, s: 0.9, sy, t: lt, lookX: look * 0.8, arms, face, headTilt, bird: { pop: 0.0 } });
    }
    // eco
    let echo = '';
    if (lt > 3.3 && lt < 6.2) {
      for (let i = 0; i < 3; i++) {
        const u = clamp((lt - 3.3 - i * 0.55) / 1.6);
        if (u <= 0 || u >= 1) continue;
        echo += `<text x="${f(lerp(560, 820, u))}" y="${f(lerp(860, 700, u))}" text-anchor="middle" font-family="Anton" font-size="${f(lerp(70, 34, u))}" fill="#ffffff" stroke="#1e1a19" stroke-width="7" paint-order="stroke" opacity="${f(0.85 * (1 - u))}">...AÍ?!</text>`;
      }
    }
    // bola de alga rolando (silêncio)
    let tw = '';
    if (lt > 5.2) tw = PR.seaweedBall(lerp(1300, -200, seg(lt, 5.25, 7.0, ease.lin)), 1560, lt, 0.9);
    // gaivota
    const gull = PR.seagull(lerp(-150, 1250, seg(lt, 0, dur, ease.lin)), 420 + Math.sin(lt * 2) * 30, lt, 0.8);
    return layer(bg + gull + ch + tw + echo, c, 1);
  }

  // ------------------------------------------------------------------ 14. olhou para o oceano (vazio)
  function ocean(lt, dur) {
    const c = { x: lerp(560, 600, lt / dur), y: lerp(1000, 960, lt / dur), z: lerp(1.0, 1.1, ease.inOut(lt / dur)) };
    let bg = PR.daySky(lt + 5, 900, { sunX: 300, sunY: 300 }) + PR.tropicalSea(lt, 900, 1340);
    bg += g(PR.flamingo(lt, 0, 0, 0.36), { transform: tr(lerp(730, 800, lt / dur), 1060) });
    bg += PR.seagull(lerp(900, 300, lt / dur), 560 + Math.sin(lt) * 20, lt, 0.7, 1);
    let fg = PR.sand(1300, 1920, { seed: 9 }) + PR.shoreFoam(lt, 1300, { reach: 40 });
    fg += PR.shell(820, 1700, 1.2, 10) + PR.starfish(150, 1820, 1.0, -20);
    const look = lt > 1.7 ? Math.sin((lt - 1.7) * 2.5) * 0.6 : 0;
    fg += rob({ x: 330, y: 1740, s: 1.0, t: lt, facing: 'back', headTilt: look * 12, arms: { l: [10, -4], r: [10, -4] } });
    return layer(bg, c, 0.6) + layer(fg, c, 1);
  }

  // ------------------------------------------------------------------ 15. "não é possível..."
  function facepalm(lt, dur) {
    const c = { x: 470, y: 1000, z: lerp(1.7, 1.85, lt / dur) };
    const bg = beachA(lt + 9);
    const k = seg(lt, 0.35, 0.6, ease.out), drag = seg(lt, 0.9, 3.4, ease.inOut);
    // mão desce pelo rosto
    const handY = lerp(-660, -540, drag);
    const arms = { l: [10, -6], r: lt < 0.35 ? [10, -6] : { ik: [lerp(60, 20, k), lerp(-480, handY, k)], bend: 1 } };
    const face = { eyes: lt < 0.6 ? 'dot' : (drag < 1 ? 'half' : 'closed'), mouth: lt < 2.4 ? 'frown' : 'wavy', brows: [18, 6], pupil: [0, 0.6], blink: false };
    const ch = rob({ x: 420, y: 1460, s: 0.9, t: lt, arms, face, headTilt: lerp(0, -6, drag), lean: -2 });
    return layer(bg + ch, c, 1);
  }

  // ------------------------------------------------------------------ 16. a floresta enorme
  function forest(lt, dur) {
    const c = { x: 540, y: lerp(1350, 860, seg(lt, 0.2, dur - 0.4, ease.inOut)), z: lerp(1.15, 1.0, seg(lt, 0, dur)) };
    let s = beachA(lt + 14, { dark: 0.1 });
    // pássaros saindo da copa
    for (let i = 0; i < 5; i++) {
      const u = clamp((lt - 2.8 - i * 0.18) / 2.4);
      if (u <= 0 || u >= 1) continue;
      const x = 640 + i * 40 + u * (i % 2 ? 420 : -460), y = 520 - u * 520 + Math.sin(u * 9 + i) * 20;
      const fl = Math.sin(lt * 18 + i) * 10;
      s += stroke(`M${f(x - 22)},${f(y - fl)} Q${f(x - 10)},${f(y - 12)} ${f(x)},${f(y)} Q${f(x + 10)},${f(y - 12)} ${f(x + 22)},${f(y - fl)}`, '#1d2a22', 6);
    }
    const ch = rob({ x: 540, y: 1700, s: 1.05, t: lt, facing: 'back', arms: { l: [12, -6], r: [12, -6] }, headTilt: Math.sin(lt * 0.8) * 4 });
    return layer(s, c, 1) + layer(ch, c, 1.25);
  }

  // ------------------------------------------------------------------ 17. perdeu até a dignidade
  function dignity(lt, dur) {
    const c = { x: 470, y: lerp(1180, 1150, lt / dur), z: 1.45 };
    const bg = beachA(lt + 20);
    const sad = lt > 2.75;
    const sigh = sad ? Math.sin(seg(lt, 2.75, 3.6) * Math.PI) * 14 : 0;
    const ch = rob({ x: 420, y: 1500, s: 0.9, t: lt, legs: 'sit', bounce: -sigh, arms: { l: [22, -40], r: [22, -40] },
      face: { eyes: sad ? 'closed' : 'half', mouth: 'frown', brows: [20, 4], tears: sad && lt > 3.4, blink: false }, bird: { pop: 1, chirp: lt > 3.5 && lt < 4.2 }, headTilt: sad ? -8 : 0 });
    // nuvenzinha de chuva em cima da cabeça
    let cl = '';
    const ck = seg(lt, 2.9, 3.3, ease.back);
    if (ck > 0) {
      const cx = 420, cy = 790;
      let rain = '';
      for (let i = 0; i < 7; i++) { const ph = (lt * 1.6 + i * 0.37) % 1; rain += stroke(`M${f(cx - 70 + i * 23)},${f(cy + 40 + ph * 130)} l-4,22`, '#7fb6ff', 5, { opacity: f(1 - ph) }); }
      cl = g(rain + ell(0, 0, 100, 40, '#8a95a5') + ell(-60, 10, 60, 32, '#8a95a5') + ell(60, 10, 64, 30, '#8a95a5') + ell(0, -26, 60, 36, '#97a2b2'), { transform: `translate(${cx} ${cy}) scale(${f(ck)}) translate(${-cx} ${-cy})` });
      cl = g(rain, {}) + g(ell(0, 0, 100, 40, '#8a95a5') + ell(-60, 10, 60, 32, '#8a95a5') + ell(60, 10, 64, 30, '#8a95a5') + ell(0, -26, 60, 36, '#97a2b2'), { transform: `translate(${cx} ${cy}) scale(${f(ck)})` });
    }
    return layer(bg + ch + cl, c, 1);
  }

  // ------------------------------------------------------------------ 18. mapa da ilha
  function islandMap(lt, dur) {
    const k = seg(lt, 0.0, 2.6, ease.inOut);
    const c = lerpCam({ x: 660, y: 1340, z: 2.8 }, { x: 540, y: 1010, z: 0.98 }, k);
    let s = layer(PR.islandMap(lt), c, 1);
    // etiqueta do pin
    const px = 540 + (660 - c.x) * c.z, py = 960 + (1405 - 104 - c.y) * c.z;
    const lw = OV.measure('ROBSON', 40) + 40;
    s += g(rect(-lw / 2, -60, lw, 56, '#161616', { rx: 12 }) + `<text x="0" y="-16" text-anchor="middle" font-family="Anton" font-size="40" fill="#fff">ROBSON</text>`, { transform: tr(px, py - 20 - Math.abs(Math.sin(lt * 4)) * 14 * c.z) });
    return s;
  }

  // ------------------------------------------------------------------ 19. close no rosto
  function closeUp(lt, dur) {
    const c = { x: 520, y: 900, z: lerp(2.0, 2.35, seg(lt, 0, dur, ease.inOut)) };
    const dark = lerp(0.15, 0.6, seg(lt, 0, dur));
    const bg = beachA(lt + 30, { dark, rustle: lt > 2.4 ? 0.6 : 0 });
    const k = seg(lt, 1.6, 2.6);
    const face = lt < 1.6 ? { eyes: 'half', mouth: 'flat', brows: [10, 2] } : { eyes: k < 1 ? 'dot' : 'wide', mouth: 'wavy', brows: [18, 8], pupil: [1, 0], sweat: 1, blink: false };
    const ch = rob({ x: 380, y: 1460, s: 0.92, t: lt, face, lookX: k * 0.3, arms: { l: [14, -6], r: [14, -6] } });
    return layer(bg, c, 1) + layer(ch, c, 1) + OV.vignette(dark);
  }

  // ------------------------------------------------------------------ 20. algo na floresta
  function eyes(lt, dur) {
    const push = seg(lt, 0, 3.0, ease.inOut);
    const c = { x: lerp(520, 700, push), y: lerp(900, 880, push), z: lerp(2.35, 3.3, push) };
    const open = lt < 2.0 ? 0 : (lt < 3.3 ? seg(lt, 2.0, 2.25, ease.out) : (lt < 3.45 ? 0.08 : (lt < 4.0 ? seg(lt, 3.45, 3.6) : lerp(1, 0.55, seg(lt, 4.0, 4.3)))));
    const bg = beachA(lt + 40, { dark: 0.75, rustle: lt < 1.8 ? 1 : 0.15, eyes: { open, sc: 1.1, tilt: lt > 4.0 ? 0 : 0 } });
    // Robson sai pela esquerda (primeiro plano)
    const ch = rob({ x: 380, y: 1460, s: 0.92, t: lt, face: { eyes: 'shock', mouth: 'grimace', brows: [22, 10], sweat: 1, lines: lt > 2.2, pupil: [1, 0], blink: false }, lookX: 0.3, arms: { l: [14, -6], r: [14, -6] } });
    let s = layer(bg, c, 1) + layer(ch, merge(c, { x: c.x + (c.x - 520) * 0.9 }), 1.35) + OV.vignette(0.9);
    // fim: escurece e "FIM DO EPISÓDIO 1"
    const fb = seg(lt, 4.55, 4.95);
    s += OV.black(fb);
    if (lt > 5.0) {
      const k = seg(lt, 5.0, 5.3, ease.back);
      s += g(`<text x="540" y="940" text-anchor="middle" font-family="Anton" font-size="96" fill="#ffffff">FIM DO EPISÓDIO 1</text>` +
        `<text x="540" y="1030" text-anchor="middle" font-family="Lilita" font-size="56" fill="url(#logoFill)" stroke="#3a1a0b" stroke-width="10" paint-order="stroke">ILHADO E LASCADO</text>`,
        { transform: `translate(540 960) scale(${f(k)}) translate(-540 -960)` });
    }
    return s;
  }

  // ------------------------------------------------------------------ 21. enquete do próximo episódio
  function endCard(lt, dur) {
    const c = { x: 540, y: 1000, z: 1.0 };
    let s = layer(beachA(lt + 50, { dusk: 0.85 }), c, 1);
    s += rect(0, 0, W, H, '#0c0a18', { opacity: 0.35 });
    // Robson coçando a cabeça
    const scratch = Math.sin(lt * 14) * 10;
    s += rob({ x: 540, y: 1180, s: 0.78, t: lt, arms: { l: [10, -6], r: { ik: [100 + scratch * 0.3, -660 + scratch], bend: 1 } }, face: { eyes: 'dot', mouth: 'wavy', brows: [14, 8], pupil: [0.6, -0.8] }, headTilt: 6, bird: { pop: 1, chirp: false } });
    // "?" pulando
    const qk = seg(lt, 0.3, 0.6, ease.back);
    s += g(`<text x="0" y="0" text-anchor="middle" font-family="Lilita" font-size="150" fill="#ffd23f" stroke="#3a1a0b" stroke-width="14" paint-order="stroke">?</text>`, { transform: tr(700, 610 - Math.abs(Math.sin(lt * 4)) * 20, 12, qk) });
    // chip "PRÓXIMO EPISÓDIO"
    const ck = seg(lt, 0.05, 0.35, ease.back);
    const tw = OV.measure('PRÓXIMO EPISÓDIO', 50) + 60;
    s += g(rect(-tw / 2, -40, tw, 80, '#f6c400', { rx: 16 }) + `<text x="0" y="20" text-anchor="middle" font-family="Anton" font-size="50" fill="#161616">PRÓXIMO EPISÓDIO</text>`, { transform: tr(540, 170, 0, ck) });
    s += OV.bubble('O QUE ROBSON DEVE FAZER *PRIMEIRO*?', lt - 0.25, 560, { y: 250, size: 78 });
    // opções
    const opts = [['A', 'ENTRAR NA FLORESTA PARA PROCURAR COMIDA', '#ff8a1f'], ['B', 'EXPLORAR A PRAIA EM BUSCA DE SOBREVIVENTES', '#18b6a6'], ['C', 'CONSTRUIR UM ABRIGO ANTES QUE ANOITEÇA', '#2fd36b']];
    opts.forEach(([L, txt, col], i) => {
      const t0 = 0.9 + i * 0.4;
      const k = seg(lt, t0, t0 + 0.3, ease.back);
      if (k <= 0) return;
      const y = 940 + i * 146;
      const F = OV.fit(txt, 52, 790, 2);
      const lh = F.size * 1.08;
      const hgt = 130;
      const hl = lt > 2.6 ? Math.max(0, Math.sin((lt - 2.6 - i * 0.35) * 5)) * 0 : 0;
      let o = rect(-500, 0, 1000, hgt, '#161616', { rx: 22, opacity: 0.94, stroke: col, 'stroke-width': 6 });
      o += circ(-430, hgt / 2, 42, col) + `<text x="-430" y="${hgt / 2 + 22}" text-anchor="middle" font-family="Anton" font-size="62" fill="#161616">${L}</text>`;
      F.lines.forEach((ln, j) => { o += `<text x="-365" y="${f(hgt / 2 + (j - (F.lines.length - 1) / 2) * lh + F.size * 0.36)}" font-family="Anton" font-size="${F.size}" fill="#ffffff">${OV.tspans(ln, col, '#ffffff')}</text>`; });
      s += g(o, { transform: `translate(${f(540 + (1 - k) * 300)} ${y}) scale(${f(lerp(0.8, 1, k))})`, opacity: f(clamp(k)) });
    });
    // dedo apontando para os comentários
    if (lt > 2.8) s += `<text x="540" y="${f(1640 + Math.abs(Math.sin(lt * 5)) * 18)}" text-anchor="middle" font-size="90">👇</text>`;
    return s;
  }

  return { wake, lying, standUp, ocean, facepalm, forest, dignity, islandMap, closeUp, eyes, endCard, beachA };
})();
