// Cenas (planos) do episódio. Cada plano recebe o tempo local (lt) e devolve o SVG do mundo.
const SC = (() => {
  const { g, tr, rect, circ, ell, path, stroke, f, mix, lerp, clamp, inv, ease, seg, pulse, noise, rng } = U;
  const W = 1080, H = 1920;
  const LK = CH.LOOKS, RW = CH.wetLook(CH.LOOKS.robson);
  const P = CH.person;
  const BEAT = 60 / 130;

  // ------------------------------------------------------------------ câmera
  const camT = (c, p = 1) => {
    const x = 540 + ((c.x ?? 540) - 540) * p, y = 960 + ((c.y ?? 960) - 960) * p, z = 1 + ((c.z ?? 1) - 1) * p;
    return `translate(${f(540 + (c.sx || 0))} ${f(960 + (c.sy || 0))}) rotate(${f(c.rot || 0)}) scale(${Math.round(z * 1000) / 1000}) translate(${f(-x)} ${f(-y)})`;
  };
  const layer = (content, c, p = 1, extra = {}) => g(content, { transform: camT(c, p), ...extra });
  const shake = (t, a) => ({ sx: noise(t * 23) * a, sy: noise(t * 23 + 50) * a });
  const lerpCam = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) });

  // ------------------------------------------------------------------ poses
  function dance(t, style, ph = 0, amp = 1) {
    const b = t / BEAT + ph;
    const bounce = Math.abs(Math.sin(Math.PI * b)) * 16 * amp;
    const sw = Math.sin(Math.PI * b) * amp;
    const sw2 = Math.sin(Math.PI * b / 2) * amp;
    switch (style) {
      case 'roof': {
        const pump = Math.abs(Math.sin(Math.PI * b)) * amp;
        return { bounce, arms: { l: [150 - pump * 22, 24 - pump * 26], r: [150 - pump * 22, 24 - pump * 26] }, legs: { l: 7 + sw * 4, r: 7 - sw * 4 }, lean: sw2 * 4, headTilt: sw2 * 7 };
      }
      case 'point': {
        const side = Math.floor(b / 2) % 2 ? 1 : -1;
        const up = [158, 8], hip = [40, -120];
        return { bounce, arms: { l: side > 0 ? up : hip, r: side > 0 ? hip : up }, legs: { l: 6 + side * 6, r: 6 - side * 6 }, lean: side * 6, headTilt: side * 8 };
      }
      case 'sway':
        return { bounce, arms: { l: [70 + sw2 * 45, -30], r: [70 - sw2 * 45, -30] }, lean: sw2 * 7, headTilt: -sw2 * 6, legs: { l: 8 + sw2 * 6, r: 8 - sw2 * 6 } };
      case 'wave':
        return { bounce, arms: { l: [150 + sw2 * 18, -10], r: [150 - sw2 * 18, -10] }, lean: sw2 * 5, headTilt: sw2 * 5, legs: { l: 7, r: 7 } };
      case 'cup': { // Robson com copo: braço direito brindando, esquerdo para cima
        const pump = Math.abs(Math.sin(Math.PI * b)) * amp;
        return { bounce, arms: { l: [150 - pump * 20, 20 - pump * 20], r: [120 - pump * 15, -50 + pump * 10] }, legs: { l: 7 + sw * 4, r: 7 - sw * 4 }, lean: sw2 * 5, headTilt: sw2 * 7 };
      }
    }
    return {};
  }
  const merge = (...o) => Object.assign({}, ...o);

  // ------------------------------------------------------------------ 1. iate visto de longe
  function yachtWide(lt) {
    const hz = 1150;
    const c = { x: 540, y: lerp(1020, 1080, ease.inOut(lt / 6)), z: lerp(1.0, 1.22, ease.inOut(lt / 6)) };
    const bob = Math.sin(lt * 1.2) * 6;
    let bg = PR.sunsetSky(0, lt + 4, hz, { sunX: 600 }) + PR.sea(0, lt, hz, 2100, { sunX: 600 });
    let fg = PR.lasers(lt, 480, 1000 + bob, 1);
    fg += g(PR.yacht(lt), { transform: tr(540, 1250 + bob, Math.sin(lt * 0.9) * 1.2, 1.1) });
    fg += PR.notes(lt, 420, 1000, 1, 600, 8);
    return layer(bg, c, 0.6) + layer(fg, c, 1);
  }

  // ------------------------------------------------------------------ deck do iate (base para vários planos)
  // st: {k, on, tilt, sway, rainA, windA, flash, wave:{h}, deckRot, water, chars(fn), flyers:[...], dark}
  function deck(lt, st, c) {
    const k = st.k || 0, on = st.on ?? 1;
    const hz = 830;
    // fundo: céu + mar (inclina com o balanço)
    let bg = PR.sunsetSky(k, lt + 8, hz, { sunX: 300 }) + PR.stormClouds(k, lt, hz);
    if (st.bolt) bg += PR.lightningBolt(st.bolt.x, -60, hz - 40, st.bolt.seed || 3, st.bolt.a);
    bg += PR.sea(k, lt, hz, 1150, { sunX: 300 });
    if (st.wave && st.wave.h > 40) bg += PR.giantWave(st.wave.x ?? 640, hz + 120, st.wave.h, lt, { w: st.wave.w || 2000 });
    const bgG = g(bg, { transform: `rotate(${f(st.tilt || 0)} 540 960)` });
    // deck
    let d = '';
    d += PR.stringLights(-120, 330, 1200, 380, 150 + (st.sway || 0) * 0.3, lt, { n: 18, on, sway: st.sway || 0, seed: 1 });
    d += PR.stringLights(-120, 500, 1200, 540, 90 + (st.sway || 0) * 0.2, lt, { n: 16, on, sway: (st.sway || 0) * 0.8, seed: 3 });
    d += PR.railing(890, k);
    d += PR.deckFloor(1034, k);
    d += PR.pool(lt, 640, 1048, 520, 80, k, st.slosh || 0);
    d += PR.flamingo(lt, st.flamX ?? 900, 1078 + (st.flamDY || 0), 0.5, st.flamRot || 0);
    // DJ + cabine
    if (st.dj !== false) {
      d += st.djChar || '';
      d += PR.djBooth(lt, 60, 1120, k, on * (st.music ?? 1));
    }
    d += st.chars || '';
    if (st.water) d += PR.roughWave(lt, 1900 - st.water, 30, '#2a6f9e', 0, 3) + PR.roughWave(lt, 1940 - st.water, 24, '#1f5a85', 2, 3.5);
    d += st.front || '';
    const deckG = g(d, { transform: `rotate(${f(st.deckRot || 0)} 540 1300)` });
    let s = layer(bgG, c, 0.55) + layer(deckG, c, 1);
    // efeitos de tela
    s += PR.wind(lt, st.windA || 0) + PR.rain(lt, st.rainA || 0, 22, 110);
    if (st.confetti) s += PR.confetti(lt, st.confetti, 46);
    if (st.notes) s += PR.notes(lt, 540, 840, st.notes, 900, 8);
    if (st.dark) s += rect(0, 0, W, H, '#05070d', { opacity: f(st.dark) });
    if (st.flash) s += rect(0, 0, W, H, '#eaf4ff', { opacity: f(st.flash) });
    return s;
  }

  // personagens da festa
  function partyChars(lt, o = {}) {
    const amp = o.amp ?? 1;
    const k = o.k || 0;
    const scared = o.scared || 0;
    let s = '';
    const dd = o.dudu || merge(dance(lt, 'sway', 0.3, amp), { face: { mouth: 'grin', eyes: 'happy' } });
    const mm = o.mari || merge(dance(lt, 'wave', 0.7, amp), { face: { mouth: 'grin', blush: true } });
    s += P(merge({ look: LK.dudu, x: 330, y: 1185, s: 0.64, t: lt, blinkSeed: 2, props: { sunglasses: o.duduShades ?? 'eyes', earrings: true } }, dd));
    s += P(merge({ look: LK.mari, x: 850, y: 1195, s: 0.64, t: lt, blinkSeed: 3 }, mm));
    return s;
  }
  function djChar(lt, o = {}) {
    const b = lt / BEAT;
    const nod = o.still ? 0 : Math.sin(Math.PI * b) * 6;
    const face = o.face || { mouth: 'smirk', eyes: 'happy' };
    return P({ look: LK.kaique, x: 190, y: 1110, s: 0.62, t: lt, blinkSeed: 4, headTilt: nod, props: { headphones: true },
      arms: o.arms || { l: { ik: [-60, -520] }, r: [40 + Math.sin(lt * 9) * 10, -90] }, face, shadow: false });
  }
  function robsonParty(lt, o = {}) {
    const pose = o.pose || merge(dance(lt, 'cup', 0, o.amp ?? 1), { face: { eyes: 'happy', mouth: 'laugh', brows: [-8, 4] } });
    return P(merge({ look: LK.robson, x: 540, y: 1300, s: 0.86, t: lt, blinkSeed: 0, props: { chain: true, sunglasses: 'head', cup: o.cup === false ? undefined : 'r' } }, pose, o.extra || {}));
  }

  // ------------------------------------------------------------------ 2. festa no deck
  function party(lt, dur) {
    const shout0 = 6.0;
    const c = lt < shout0 ? { x: lerp(500, 560, lt / shout0), y: 960, z: lerp(1.0, 1.06, lt / shout0) }
      : lerpCam({ x: 560, y: 960, z: 1.06 }, { x: 540, y: 840, z: 1.32 }, seg(lt, shout0, shout0 + 0.6));
    let rob;
    if (lt >= shout0) {
      const k = lt - shout0;
      const pump = Math.abs(Math.sin(k * 9)) * 10;
      rob = robsonParty(lt, { pose: { bounce: Math.abs(Math.sin(Math.PI * lt / BEAT)) * 10, arms: { l: [140 + pump, 10], r: [165 - pump, 0] }, legs: { l: 10, r: 10 }, headTilt: -6, face: { eyes: 'happy', mouth: 'laugh', brows: [-10, 8], blush: true } } });
    } else rob = robsonParty(lt);
    return deck(lt, { k: 0, on: 1, chars: partyChars(lt) + rob, djChar: djChar(lt), confetti: 0.9, notes: 0.8 }, c);
  }

  // ------------------------------------------------------------------ 3. freeze frame (ele não fazia ideia...)
  function freeze(lt, dur) {
    const tf = 0.45;
    const tt = Math.min(lt, tf) + 20;
    const c = lt < tf ? { x: 540, y: 810, z: 1.5 } : { x: 540, y: lerp(810, 770, seg(lt, tf, dur)), z: lerp(1.6, 1.85, seg(lt, tf, dur, ease.out)) };
    const rob = robsonParty(tt, { pose: { bounce: 6, arms: { l: [165, 30], r: [100, -40] }, legs: { l: 16, r: 4 }, lean: -6, headTilt: 10, face: { eyes: 'squint', mouth: 'tongue', brows: [-12, 6] } } });
    let s = deck(tt, { k: 0, on: 1, chars: partyChars(tt) + rob, djChar: djChar(tt), confetti: 0.9, notes: 0.8 }, c);
    if (lt >= tf) {
      s = g(s, { filter: 'url(#freeze)' });
      // seta "ELE" estilo meme
      const k = seg(lt, tf + 0.5, tf + 0.8, ease.back);
      if (k > 0) {
        s += g(stroke('M0,0 Q60,-40 120,-20', '#ff3b30', 12) + path('M120,-20 L96,-44 L134,-12 L100,4 Z', '#ff3b30') +
          `<text x="-20" y="10" text-anchor="end" font-family="Anton" font-size="78" fill="#ff3b30" stroke="#ffffff" stroke-width="10" paint-order="stroke">ELE</text>`,
          { transform: `translate(250 760) scale(${f(k)})` });
      }
      s += rect(0, 0, W, H, '#fff', { opacity: f(1 - seg(lt, tf, tf + 0.25, ease.out)) });
    }
    return s;
  }

  // ------------------------------------------------------------------ 4. a tempestade chega
  function storm(lt, dur) {
    const k = seg(lt, 0.0, 4.6, ease.inOut);
    const stop = 5.85; // a música parou
    const playing = lt < stop;
    const c = merge({ x: 540, y: lerp(960, 900, k), z: lerp(1.0, 0.94, k) }, shake(lt, k * 6));
    const tilt = Math.sin(lt * 1.3) * 3.5 * k;
    const fl = Math.max(pulse(lt, 4.05, 4.35, 0.04), 0.6 * pulse(lt, 4.45, 4.6, 0.03));
    let amp = playing ? lerp(1, 0.6, k) : 0;
    const frozen = playing ? lt : stop;
    let charsStr, robStr, djStr;
    if (playing) {
      const worried = k > 0.55;
      charsStr = partyChars(lt, { amp, dudu: worried ? merge(dance(lt, 'sway', 0.3, amp * 0.5), { face: { mouth: 'wavy', eyes: 'dot', brows: [14, 4], pupil: [0, -1] } }) : null, mari: worried ? merge(dance(lt, 'wave', 0.7, amp * 0.5), { face: { mouth: 'o', brows: [16, 6], pupil: [0, -1] } }) : null, duduShades: worried ? 'head' : 'eyes' });
      robStr = robsonParty(lt, { amp: 1 });
      djStr = djChar(lt, worried ? { face: { mouth: 'flat', eyes: 'dot', brows: [10, 2], pupil: [0, -1] } } : {});
    } else {
      const sk = seg(lt, stop, stop + 0.25);
      charsStr = partyChars(frozen, { amp: 0, dudu: { arms: { l: [20, -10], r: [20, -10] }, face: { mouth: 'O', eyes: 'wide', brows: [18, 8], pupil: [0, -1] } }, mari: { arms: { l: [30, -100], r: [30, -100] }, face: { mouth: 'O', eyes: 'wide', brows: [18, 8], pupil: [0, -1] } }, duduShades: 'head' });
      robStr = robsonParty(frozen, { pose: { arms: { l: [150, 20], r: [120, -50] }, legs: { l: 8, r: 8 }, face: { eyes: 'dot', mouth: 'flat', brows: [8, 4], sweat: sk } } });
      djStr = djChar(frozen, { still: true, arms: { l: [30, -20], r: [30, -20] }, face: { mouth: 'O', eyes: 'wide', brows: [16, 6], pupil: [0, -1] } });
    }
    return deck(lt, { k, on: 1, tilt, sway: Math.sin(lt * 2.6) * 50 * k, rainA: seg(lt, 2.6, 4.2), windA: seg(lt, 2.0, 3.4), flash: fl * 0.85, bolt: fl > 0 ? { x: 780, a: fl, seed: 7 } : null,
      chars: charsStr + robStr, djChar: djStr, confetti: clamp(1 - k * 2.5) * 0.9, notes: playing ? clamp(1 - k * 1.5) * 0.8 : 0, slosh: k, music: playing ? 1 : 0, flamDY: Math.sin(lt * 3) * 10 * k }, c);
  }

  // ------------------------------------------------------------------ 5. amigo grita
  function shout(lt, dur) {
    const k = 1;
    const c = merge({ x: 330, y: lerp(890, 870, lt / dur), z: 2.05 }, shake(lt, 5));
    const tilt = Math.sin((lt + 8) * 1.3) * 3.5;
    const point = { arms: { l: [20, -10], r: { ik: [150, -760], bend: 1 } } };
    const jit = Math.sin(lt * 30) * 2;
    const dud = P(merge({ look: LK.dudu, x: 330 + jit, y: 1185, s: 0.64, t: lt, blinkSeed: 2, props: { sunglasses: 'head', earrings: true }, headTilt: -6, lean: -4, face: { eyes: 'shock', mouth: 'scream', brows: [20, 10], lines: true } }, point));
    const others = P({ look: LK.robson, x: 540, y: 1300, s: 0.86, t: lt, props: { chain: true, sunglasses: 'head' }, arms: { l: [10, -6], r: [10, -6] }, lookX: -0.6, face: { mouth: 'o', eyes: 'dot', brows: [10, 4], pupil: [-1, 0] } });
    return deck(lt + 8, { k, on: 1, tilt, sway: Math.sin((lt + 8) * 2.6) * 50, rainA: 1, windA: 1, chars: others + dud, djChar: djChar(lt, { still: true, arms: { l: [30, -20], r: [30, -20] }, face: { mouth: 'O', eyes: 'wide', brows: [16, 6], pupil: [1, -1] } }), music: 0, slosh: 1 }, c);
  }

  // ------------------------------------------------------------------ 6/7. Robson vira, revela a onda, "ih... deu ruim"
  function turnReveal(lt, dur) {
    const T = lt + 12;
    const tilt = Math.sin(T * 1.3) * 3.5;
    // câmera: close → abre e sobe para mostrar a onda → volta para o Robson
    const c0 = { x: 540, y: 790, z: 1.75 }, c1 = { x: 540, y: 700, z: 0.82 }, c2 = { x: 540, y: 750, z: 1.32 };
    let c = lt < 1.9 ? c0 : (lt < 4.2 ? lerpCam(c0, c1, seg(lt, 1.9, 3.2)) : lerpCam(c1, c2, seg(lt, 4.2, 4.7, ease.out)));
    c = merge(c, shake(lt, lt > 2.3 ? 6 : 3));
    // giro (frente → costas → frente)
    const turn1 = seg(lt, 0.5, 1.6, ease.inOut);   // vira de costas
    const turn2 = seg(lt, 4.0, 4.3, ease.inOut);   // volta para a câmera
    let facing = 'front', sx = 1, lookX = 0;
    if (lt < 4.0) {
      if (turn1 < 0.5) { facing = 'front'; sx = 1 - turn1 * 2; lookX = turn1 * 2; } else { facing = 'back'; sx = (turn1 - 0.5) * 2; }
    } else {
      if (turn2 < 0.5) { facing = 'back'; sx = 1 - turn2 * 2; } else { facing = 'front'; sx = (turn2 - 0.5) * 2; lookX = -0.3 * (1 - turn2); }
    }
    sx = Math.max(sx, 0.04);
    const deadpan = lt >= 4.0;
    const face = deadpan ? { eyes: 'wide', mouth: lt > 5.0 ? 'wavy' : 'flat', brows: [4, 2], pupil: [0, 0], sweat: 1, blink: false } : { eyes: 'dot', mouth: lt < 0.6 ? 'smile' : 'flat', brows: [4, 2] };
    const rob = P({ look: LK.robson, x: 540, y: 1300, s: 0.86, sx, facing, lookX, t: lt, props: { chain: true, sunglasses: 'head' }, arms: { l: [10, -6], r: [10, -6] }, legs: { l: 6, r: 6 }, face });
    // amigos de costas olhando a onda
    const fr = P({ look: LK.dudu, x: 330, y: 1185, s: 0.64, t: lt, facing: lt > 1.2 ? 'back' : 'front', props: { sunglasses: 'head' }, arms: { l: [20, -10], r: [20, -10] }, face: { eyes: 'shock', mouth: 'scream', brows: [20, 10] } }) +
      P({ look: LK.mari, x: 850, y: 1195, s: 0.64, t: lt, facing: lt > 1.4 ? 'back' : 'front', arms: { l: [30, -100], r: [30, -100] }, face: { eyes: 'wide', mouth: 'O' } });
    const wh = lerp(0, 1000, seg(lt, 1.6, 3.6, ease.out)) + Math.sin(lt * 2) * 10;
    const shadow = seg(lt, 2.0, 3.6) * 0.25;
    return deck(T, { k: 1, on: 1, tilt, sway: Math.sin(T * 2.6) * 50, rainA: 1, windA: 0.7, chars: fr + rob, djChar: '', dj: true, music: 0, slosh: 1, wave: { h: wh, x: 620 }, dark: shadow }, c);
  }

  // ------------------------------------------------------------------ 8. a onda atinge o iate
  function crash(lt, dur) {
    const T = lt + 18;
    // 0-0.7: onda cobre a tela; 0.7-1.2: tudo água; depois caos
    const cover = seg(lt, 0, 0.7, ease.in), recede = seg(lt, 1.0, 1.7, ease.out);
    const tiltDeck = lerp(0, 9, seg(lt, 1.0, 1.8)) + Math.sin(lt * 1.6) * 4 * seg(lt, 1.6, 2.4);
    const c = merge({ x: 540, y: 980, z: 1.0 }, shake(lt, lt < 1.6 ? 22 : 9));
    const lightsOut = 6.6;
    const flick = lt > lightsOut - 0.6 && lt < lightsOut ? (Math.sin(lt * 70) > 0 ? 1 : 0.15) : 1;
    const on = lt < lightsOut ? flick : 0;
    const dark = lt < lightsOut ? 0 : seg(lt, lightsOut, lightsOut + 0.3) * 0.62;
    const fl = 0.8 * Math.max(pulse(lt, 3.1, 3.3, 0.03), pulse(lt, 7.2, 7.45, 0.04));
    // personagens em pânico
    const run = (x0, amp, sp, ph) => x0 + Math.sin(lt * sp + ph) * amp;
    const scream = { eyes: 'shock', mouth: 'scream', brows: [22, 12], lines: true };
    const legsRun = ph => ({ l: 10 + Math.sin(lt * 18 + ph) * 22, r: 10 - Math.sin(lt * 18 + ph) * 22 });
    let ch = '';
    ch += P({ look: LK.dudu, x: run(330, 140, 2.6, 0), y: 1185, s: 0.64, t: lt, props: { sunglasses: 'head' }, arms: { l: [160 + Math.sin(lt * 20) * 12, 0], r: [160 - Math.sin(lt * 20) * 12, 0] }, legs: legsRun(0), bounce: Math.abs(Math.sin(lt * 18)) * 20, face: scream });
    ch += P({ look: LK.mari, x: run(850, 120, 2.2, 2), y: 1195, s: 0.64, t: lt, arms: { l: [165, 10], r: [165, 10] }, legs: legsRun(1), bounce: Math.abs(Math.sin(lt * 18 + 1)) * 20, face: scream });
    ch += P({ look: LK.robson, x: run(540, 60, 3, 1), y: 1300, s: 0.86, t: lt, props: { chain: true }, arms: { l: [165 + Math.sin(lt * 22) * 10, 0], r: [165 - Math.sin(lt * 22) * 10, 0] }, legs: legsRun(2), bounce: Math.abs(Math.sin(lt * 18 + 2)) * 22, face: { ...scream, sweat: 1 } });
    const dj = P({ look: LK.kaique, x: 190 + Math.sin(lt * 3) * 20, y: 1110, s: 0.62, t: lt, props: { headphones: true }, arms: { l: [165, 0], r: [165, 0] }, face: scream, shadow: false });
    // objetos voando
    const fly = [
      ['flamingo', 2.0, 1.3, -1], ['chair', 2.4, 1.1, 1], ['speaker', 3.0, 1.0, -1], ['lifebuoy', 3.6, 1.2, 1], ['fish', 4.0, 1.4, -1],
      ['cup', 4.3, 1.4, 1], ['beachball', 4.7, 1.2, -1], ['shades', 5.1, 1.5, 1], ['suitcase', 5.5, 1.1, -1], ['cup', 5.9, 1.4, -1],
    ];
    let flyers = '';
    fly.forEach(([name, t0, sc, dir], i) => {
      const u = (lt - t0) / 1.5;
      if (u < 0 || u > 1) return;
      const x = dir > 0 ? lerp(-200, 1300, u) : lerp(1300, -200, u);
      const y = 700 + i * 50 - Math.sin(u * Math.PI) * 260;
      flyers += PR.flyer(name, x, y, u * 720 * dir, sc);
    });
    let s = deck(T, { k: 1, on, tilt: Math.sin(T * 1.3) * 8, deckRot: tiltDeck, sway: Math.sin(T * 3) * 90, rainA: 1, windA: 1, chars: ch, djChar: dj, music: 0, slosh: 2, water: 260 + Math.sin(lt * 2) * 40, flamX: -9999, dark, flash: fl, bolt: fl > 0 ? { x: 300, a: fl, seed: 13 } : null, front: '' }, c);
    s += flyers;
    // a parede d'água caindo
    if (lt < 1.7) {
      const yTop = lerp(-1500, -200, cover) - recede * 2600;
      let wv = rect(-100, yTop, W + 200, 2600, '#1d4f7a') + rect(-100, yTop + 2200, W + 200, 400, '#173f63');
      const R = rng(3);
      for (let i = 0; i < 30; i++) wv += circ(R() * W, yTop + 2560 + R() * 80, 40 + R() * 60, '#eef8ff');
      for (let i = 0; i < 40; i++) wv += circ(R() * W, yTop + R() * 2400, 6 + R() * 22, '#ffffff', { opacity: 0.55 });
      s += wv;
    }
    return s;
  }

  // ------------------------------------------------------------------ 9. Robson se segura (bandeira) e é jogado no mar
  function hold(lt, dur) {
    const T = lt + 28;
    const k = 1;
    const fl = Math.max(0.85 * pulse(lt, 0.9, 1.1, 0.03), 0.5 * pulse(lt, 3.75, 3.95, 0.03));
    const c = merge({ x: 600, y: 880, z: 1.32 }, shake(lt, 8));
    const release = 4.4;
    let s = '';
    // fundo: mar noturno inclinado + nuvens
    let bg = PR.sunsetSky(1, T, 980) + PR.stormClouds(1, T, 980) + PR.sea(1, T, 980, 1400);
    if (fl > 0) bg += PR.lightningBolt(260, -60, 900, 21, fl);
    s += layer(g(bg, { transform: `rotate(${f(Math.sin(lt * 1.4) * 9)} 540 960)` }), c, 0.5);
    // grade (poste vertical à direita)
    let rail = rect(830, 420, 52, 1500, '#c5ccd3', { rx: 20 }) + rect(838, 420, 14, 1500, '#eef2f5', { rx: 7 }) + rect(-300, 1180, 1500, 26, '#c5ccd3', { rx: 13 }) + rect(-300, 1330, 1500, 18, '#c5ccd3', { rx: 9 });
    rail += rect(-300, 1460, 1500, 600, '#4a3b2f');
    // Robson na horizontal, segurando
    let rob = '', screamTxt = '';
    const gripY = 860;
    if (lt < release) {
      const flap = Math.sin(lt * 26);
      const flap2 = Math.sin(lt * 26 + 1.3);
      const wob = Math.sin(lt * 13) * 14;
      rob = P({ look: LK.robson, x: 856 - 690 * 0.78, y: gripY + wob, rot: 90 + flap * 3, s: 0.78, t: lt, shadow: false, props: { chain: true },
        arms: { l: [178, 0], r: [178, 0] }, legs: { l: 10 + flap * 22, r: 10 + flap2 * 22 }, sy: 1 + flap * 0.03,
        face: { eyes: 'squint', mouth: 'puff', brows: [-10, 0], blink: false }, hairWobble: 20 });
      // mãos no poste
      rob += circ(856, gripY - 24 + wob, 19, LK.robson.skin) + circ(856, gripY + 24 + wob, 19, LK.robson.skin) + rect(838, gripY - 50 + wob, 36, 10, LK.robson.skinShade, { rx: 5, opacity: 0.5 });
      // linhas de vento no corpo
      for (let i = 0; i < 4; i++) rob += stroke(`M${f(200 - i * 30)},${f(gripY - 120 + i * 80 + wob)} l-140,0`, '#ffffff', 5, { opacity: 0.5 });
    } else {
      // voando e girando para o mar
      const u = clamp((lt - release) / 1.25);
      const x = lerp(560, 330, ease.out(u)), y = lerp(860, 520, ease.out(u)) + u * u * 140;
      rob = P({ look: LK.robson, x, y, rot: u * 900, s: lerp(0.78, 0.12, ease.out(u)), t: lt, shadow: false, arms: { l: [160, 20], r: [140, -30] }, legs: { l: 30, r: -10 }, face: { eyes: 'shock', mouth: 'scream', brows: [20, 10] } });
      if (u < 0.85) screamTxt = `<text x="${f(540 + (x + 60 - c.x) * c.z)}" y="${f(960 + (y - 150 - c.y) * c.z)}" font-family="Anton" font-size="${f(lerp(96, 40, u))}" fill="#fff" stroke="#111" stroke-width="9" paint-order="stroke" opacity="${f(1 - u * 0.8)}">AAAAAH!</text>`;
    }
    s += layer(rail + rob, c, 1);
    // segunda onda (água branca varrendo)
    const w2 = seg(lt, 3.6, 4.3, ease.in), w2o = seg(lt, 4.4, 5.0);
    if (w2 > 0 && w2o < 1) {
      const x = lerp(1500, -200, w2) - w2o * 1600;
      let wv = rect(x, -200, 2200, 2400, '#2a6f9e', { opacity: 0.95 });
      const R = rng(8);
      for (let i = 0; i < 26; i++) wv += circ(x + R() * 80, -200 + i * 95, 50 + R() * 50, '#eef8ff');
      for (let i = 0; i < 40; i++) wv += circ(x + 100 + R() * 1200, R() * H, 8 + R() * 24, '#ffffff', { opacity: 0.6 });
      s += wv;
    }
    // respingo distante
    const sp = seg(lt, 5.6, 6.6);
    if (sp > 0 && sp < 1) s += layer(PR.splash(330, 740, sp, 0.7), c, 1);
    s += PR.wind(T, 1) + PR.rain(T, 1, 30, 130);
    s += rect(0, 0, W, H, '#05070d', { opacity: 0.45 });
    if (fl) s += rect(0, 0, W, H, '#eaf4ff', { opacity: f(fl) });
    return s + screamTxt;
  }

  // ------------------------------------------------------------------ 10. no mar revolto
  function water(lt, dur) {
    const T = lt + 40;
    const c = merge({ x: 540, y: 980, z: lerp(1.0, 1.25, seg(lt, 0, dur)) }, shake(lt, 4));
    const fl = 0.7 * pulse(lt, 1.6, 1.8, 0.03);
    let s = '';
    let bg = PR.sunsetSky(1, T, 900) + PR.stormClouds(1, T, 900);
    if (fl > 0) bg += PR.lightningBolt(820, -60, 850, 29, fl);
    s += layer(bg, c, 0.4);
    let w = PR.roughWave(T, 860, 70, '#1d3550', 0, 1.2) + PR.roughWave(T, 1000, 90, '#18304a', 1.5, 1.5);
    // Robson boiando
    const rx = 540;
    const wy = PR.waveY(rx, T, 1140, 110, 3, 1.7);
    const under = pulse(lt, 2.4, 3.0, 0.15);
    const flail = Math.sin(lt * 9);
    const rob = P({ look: CH.wetLook(LK.robson), x: rx, y: wy + 300 + under * 260, s: 0.95, t: lt, shadow: false, props: { seaweed: false },
      arms: { l: [150 + flail * 25, 30 + flail * 30], r: [150 - flail * 25, 30 - flail * 30] }, headTilt: flail * 8,
      face: { eyes: lt % 1.2 < 0.6 ? 'squint' : 'shock', mouth: lt % 1.2 < 0.6 ? 'puff' : 'scream', brows: [20, 10], blink: false } });
    w += rob;
    // jato de água da boca
    const squirt = pulse(lt, 1.0, 1.5, 0.1);
    if (squirt > 0) w += g(path('M0,0 Q40,-120 120,-160 Q60,-90 10,10 Z', '#9fd6ff', { opacity: f(squirt) }), { transform: tr(rx + 10, wy + 300 - 600 * 0.95 + 80 + under * 260) });
    w += PR.roughWave(T, 1140, 110, '#122a42', 3, 1.7) + PR.roughWave(T, 1320, 90, '#0e2236', 4.2, 2.0);
    s += layer(w, c, 1);
    s += PR.rain(T, 1, 24, 120) + PR.wind(T, 0.6);
    s += rect(0, 0, W, H, '#05070d', { opacity: 0.3 });
    if (fl) s += rect(0, 0, W, H, '#eaf4ff', { opacity: f(fl) });
    // íris fechando no rosto
    const ir = seg(lt, dur - 1.7, dur - 0.35, ease.in);
    if (ir > 0) {
      const z = c.z;
      const hx = 540 + (rx - c.x) * z + (c.sx || 0), hy = 960 + (wy + 300 + under * 260 - 0.95 * 600 - c.y) * z + (c.sy || 0);
      s += OV.iris(hx, hy, lerp(1400, 0, ir));
    }
    return s;
  }

  return { yachtWide, party, freeze, storm, shout, turnReveal, crash, hold, water, camT, layer, shake, lerpCam, dance, merge, deck };
})();
