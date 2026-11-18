// Camada de interface: HUD de jogo, balão de fala, legenda grande, logo, transições.
const OV = (() => {
  const { g, tr, rect, circ, path, stroke, f, esc, clamp, inv, ease, lerp, noise } = U;
  const W = 1080, H = 1920;
  let ctx;
  const measure = (text, size, family = 'Anton') => {
    ctx = ctx || document.createElement('canvas').getContext('2d');
    ctx.font = `${size}px ${family}`;
    return ctx.measureText(text).width;
  };
  // palavras com *destaque*
  function parseWords(text) {
    const out = []; let hl = false, cur = '', curHl = null;
    for (const ch of text) {
      if (ch === '*') { hl = !hl; continue; }
      if (ch === ' ') { if (cur) out.push({ w: cur, hl: curHl }); cur = ''; curHl = null; continue; }
      if (curHl === null) curHl = hl;
      cur += ch;
    }
    if (cur) out.push({ w: cur, hl: curHl });
    return out;
  }
  function wrap(words, size, maxW, family) {
    const lines = []; let cur = [];
    for (const w of words) {
      const test = [...cur, w].map(x => x.w).join(' ');
      if (cur.length && measure(test, size, family) > maxW) { lines.push(cur); cur = [w]; } else cur.push(w);
    }
    if (cur.length) lines.push(cur);
    return lines;
  }
  // encaixa em até maxLines reduzindo a fonte; tenta linhas equilibradas
  function fit(text, size, maxW, maxLines, family = 'Anton', minSize = 40) {
    const words = parseWords(text);
    let s = size, lines;
    while (true) {
      lines = wrap(words, s, maxW, family);
      if (lines.length <= maxLines || s <= minSize) break;
      s -= 4;
    }
    // equilibra 2 linhas
    if (lines.length === 2) {
      let best = lines, bestD = Infinity;
      for (let k = 1; k < words.length; k++) {
        const a = words.slice(0, k), b = words.slice(k);
        const wa = measure(a.map(x => x.w).join(' '), s, family), wb = measure(b.map(x => x.w).join(' '), s, family);
        if (wa > maxW || wb > maxW) continue;
        const d = Math.abs(wa - wb) + (wa < wb ? 0 : 20);
        if (d < bestD) { bestD = d; best = [a, b]; }
      }
      lines = best;
    }
    const widths = lines.map(l => measure(l.map(x => x.w).join(' '), s, family));
    return { lines, size: s, widths };
  }
  const tspans = (line, hlColor, base) => line.map(w => `<tspan fill="${w.hl ? hlColor : base}">${esc(w.w)}</tspan>`).join(' ');

  function defs() {
    return `
    <filter id="tshadow" x="-10%" y="-30%" width="120%" height="160%"><feDropShadow dx="0" dy="7" stdDeviation="5" flood-color="#000" flood-opacity="0.55"/></filter>
    <filter id="bshadow" x="-10%" y="-20%" width="120%" height="150%"><feDropShadow dx="0" dy="9" stdDeviation="0" flood-color="#000" flood-opacity="0.22"/></filter>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>
    <filter id="soft4" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="freeze"><feColorMatrix type="matrix" values="0.36 0.62 0.12 0 0.02  0.32 0.58 0.1 0 0.0  0.26 0.48 0.1 0 -0.02  0 0 0 1 0"/></filter>
    <radialGradient id="vign" cx="50%" cy="48%" r="75%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.75"/></radialGradient>
    <linearGradient id="logoFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe259"/><stop offset="1" stop-color="#ff9d1c"/></linearGradient>
    `;
  }

  // ------------------------------------------------------------------ HUD
  function clock(x, y, c) {
    return circ(x, y, 18, 'none', { stroke: c, 'stroke-width': 5 }) + stroke(`M${x},${y} L${x},${y - 10} M${x},${y} L${x + 8},${y + 4}`, c, 4.5);
  }
  function crown(x, y, c) {
    return path(`M${x - 20},${y + 12} L${x - 22},${y - 12} L${x - 10},${y - 2} L${x},${y - 18} L${x + 10},${y - 2} L${x + 22},${y - 12} L${x + 20},${y + 12} Z`, c) + rect(x - 20, y + 12, 40, 7, c, { rx: 2 });
  }
  function hud(st, t) {
    if (!st || st.hidden) return '';
    const y = 118, h = 76;
    let s = '';
    // esquerda: tempo
    const lt = st.left || 'DIA 1';
    const lw = measure(lt, 48) + 118;
    const lsh = st.leftFlash ? Math.sin(t * 60) * 4 * st.leftFlash : 0;
    s += g(
      rect(22, y, lw, h, '#161616', { rx: 14, opacity: 0.94 }) + rect(22, y, 12, h, '#f6c400', { rx: 5 }) +
      clock(78, y + h / 2, '#f6c400') +
      `<text x="108" y="${y + 57}" font-family="Anton" font-size="48" fill="#ffffff">${esc(lt)}</text>`,
      { transform: tr(lsh, 0) });
    // direita: dignidade
    const v = Math.round(clamp(st.dig ?? 100, 0, 100));
    const valTxt = `${v}%`;
    const label = 'DIGNIDADE';
    const tw = measure(label + ' ' + valTxt, 46);
    const rw = tw + 104;
    const x0 = W - 22 - rw;
    const low = v <= 25;
    const blink = v === 0 ? (Math.sin(t * 12) > 0 ? 1 : 0.35) : 1;
    const border = low ? '#ff3b30' : (v <= 60 ? '#ffb020' : '#2fd36b');
    const valColor = low ? '#ff5a4f' : (v <= 60 ? '#ffc23d' : '#3ee07a');
    const sh = st.hit ? noise(t * 40) * 9 * st.hit : 0;
    s += g(
      rect(x0, y, rw, h, '#161616', { rx: 14, opacity: 0.94, stroke: border, 'stroke-width': 5 }) +
      crown(x0 + 46, y + h / 2 - 2, '#f6c400') +
      `<text x="${x0 + 80}" y="${y + 56}" font-family="Anton" font-size="46" fill="#ffffff">${label} <tspan fill="${valColor}" opacity="${blink}">${valTxt}</tspan></text>`,
      { transform: tr(sh, 0) });
    // números de "dano"
    (st.pops || []).forEach(p => {
      const k = inv(0, 1.4, p.age);
      if (k <= 0 || k >= 1) return;
      const yy = y + h + 56 + k * 50;
      const sc = p.age < 0.15 ? lerp(0.5, 1.15, p.age / 0.15) : lerp(1.15, 1, inv(0.15, 0.3, p.age));
      s += g(`<text x="0" y="0" text-anchor="middle" font-family="Anton" font-size="64" fill="#ff3b30" stroke="#ffffff" stroke-width="10" paint-order="stroke" stroke-linejoin="round">${esc(p.text)}</text>`,
        { transform: tr(W - 22 - rw / 2 + 60, yy, 0, sc), opacity: f(1 - ease.in(k)) });
    });
    return s;
  }

  // ------------------------------------------------------------------ balão de fala
  function bubble(text, lt, tailX, opt = {}) {
    const y0 = opt.y ?? 286;
    const F = fit(text.toUpperCase(), opt.size || 70, 880, 2);
    const lh = F.size * 1.12;
    const w = Math.max(...F.widths) + 92, h = F.lines.length * lh + 50;
    let x0 = clamp(540 - w / 2, 26, W - 26 - w); const x1 = x0 + w, y1 = y0 + h;
    const tb = clamp(tailX, x0 + 70, x1 - 70);
    const tx = clamp(lerp(tb, tailX, 0.5), x0 + 40, x1 - 40), ty = y1 + 52;
    const r = 28;
    const d = `M${x0 + r},${y0} H${x1 - r} Q${x1},${y0} ${x1},${y0 + r} V${y1 - r} Q${x1},${y1} ${x1 - r},${y1} H${tb + 24} L${tx},${ty} L${tb - 24},${y1} H${x0 + r} Q${x0},${y1} ${x0},${y1 - r} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} Z`;
    let s = path(d, '#ffffff', { stroke: '#151515', 'stroke-width': 7, 'stroke-linejoin': 'round', filter: 'url(#bshadow)' });
    F.lines.forEach((ln, i) => {
      const yy = y0 + 25 + lh * (i + 0.5) + F.size * 0.36;
      s += `<text x="${f((x0 + x1) / 2)}" y="${f(yy)}" text-anchor="middle" font-family="Anton" font-size="${F.size}">${tspans(ln, '#e8401c', '#151515')}</text>`;
    });
    const k = clamp(lt / 0.22);
    const sc = lt < 0 ? 0 : (k < 1 ? lerp(0.4, 1, ease.back(k)) : 1);
    const out = opt.out != null ? clamp(opt.out / 0.15) : 0;
    const sh = opt.shout ? [noise(lt * 30) * 5, noise(lt * 30 + 9) * 5] : [0, 0];
    const ox = tx, oy = ty;
    return g(s, { transform: `translate(${f(ox + sh[0])} ${f(oy + sh[1])}) scale(${f(sc * (1 - out * 0.3))}) translate(${f(-ox)} ${f(-oy)})`, opacity: f(1 - out) });
  }

  // ------------------------------------------------------------------ legenda grande
  function caption(text, lt, opt = {}) {
    const F = fit(text.toUpperCase(), opt.size || 100, opt.maxW || 980, 2);
    const lh = F.size * 1.08;
    const yc = opt.y ?? 1452;
    let s = '';
    F.lines.forEach((ln, i) => {
      const yy = yc + (i - (F.lines.length - 1) / 2) * lh + F.size * 0.36;
      s += `<text x="540" y="${f(yy)}" text-anchor="middle" font-family="Anton" font-size="${F.size}" stroke="#121212" stroke-width="${f(F.size * 0.13)}" stroke-linejoin="round" paint-order="stroke" filter="url(#tshadow)">${tspans(ln, '#ffd23f', '#ffffff')}</text>`;
    });
    const k = clamp(lt / 0.16);
    const sc = k < 1 ? lerp(0.78, 1, ease.back(k)) : 1;
    return g(s, { transform: `translate(540 ${yc}) scale(${f(sc)}) translate(-540 ${-yc})`, opacity: f(clamp(lt / 0.06)) });
  }

  // ------------------------------------------------------------------ logo da série
  function logo(lt, opt = {}) {
    const inK = clamp(lt / 0.5), outK = opt.out != null ? clamp(opt.out / 0.35) : 0;
    const sc = lerp(0.3, 1, ease.back(inK)) * (1 + outK * 0.4);
    const wob = Math.sin(lt * 3) * 2;
    const word = (txt, y, size, rot) => `<text x="540" y="${y}" text-anchor="middle" font-family="Lilita" font-size="${size}" fill="url(#logoFill)" stroke="#3a1a0b" stroke-width="22" stroke-linejoin="round" paint-order="stroke" transform="rotate(${rot} 540 ${y})">${esc(txt)}</text>`;
    let s = '';
    s += g(word('ILHADO', 0, 190, -3) + word('E LASCADO', 160, 150, 2), { filter: 'url(#tshadow)' });
    s += g(rect(-250, 0, 500, 74, '#161616', { rx: 14 }) + rect(-250, 0, 12, 74, '#f6c400', { rx: 5 }) +
      `<text x="10" y="56" text-anchor="middle" font-family="Anton" font-size="46" fill="#ffffff">EPISÓDIO 1</text>`, { transform: tr(540, 220) });
    const cy = opt.y ?? 560;
    return g(s, { transform: `translate(540 ${cy}) rotate(${f(wob)}) scale(${f(sc)}) translate(-540 0)`, opacity: f(1 - outK) });
  }

  // ------------------------------------------------------------------ transições
  const black = a => a > 0 ? rect(0, 0, W, H, '#000', { opacity: f(clamp(a)) }) : '';
  const white = a => a > 0 ? rect(0, 0, W, H, '#fff', { opacity: f(clamp(a)) }) : '';
  function iris(cx, cy, r) {
    if (r <= 0) return rect(0, 0, W, H, '#000');
    return path(`M-10,-10 H${W + 10} V${H + 10} H-10 Z M${f(cx - r)},${f(cy)} a${f(r)},${f(r)} 0 1,0 ${f(2 * r)},0 a${f(r)},${f(r)} 0 1,0 ${f(-2 * r)},0 Z`, '#000', { 'fill-rule': 'evenodd' });
  }
  function eyelids(open) {
    // open: 0 fechado → 1 aberto
    const k = clamp(open);
    if (k >= 1) return '';
    const hgt = (1 - k) * (H / 2 + 120);
    const curve = 160 * (1 - k * 0.5);
    return path(`M-10,-10 H${W + 10} V${f(hgt)} Q540,${f(hgt + curve)} -10,${f(hgt)} Z`, '#000') +
      path(`M-10,${H + 10} H${W + 10} V${f(H - hgt)} Q540,${f(H - hgt - curve)} -10,${f(H - hgt)} Z`, '#000');
  }
  const vignette = a => a > 0 ? rect(0, 0, W, H, 'url(#vign)', { opacity: f(a) }) : '';

  return { defs, hud, bubble, caption, logo, black, white, iris, eyelids, vignette, measure, fit, parseWords, tspans };
})();
