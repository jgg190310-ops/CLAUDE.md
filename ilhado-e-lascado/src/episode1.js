// EPISÓDIO 1 — O PIOR DIA DA VIDA DO ROBSON
// Linha do tempo: planos, legendas (narração), balões (falas), HUD e trilha/efeitos.
const EP = (() => {
  const { clamp, lerp, ease, seg, inv } = U;
  const S = SC, B = SB;

  // caps: [início, texto]  (termina no início da próxima legenda ou no fim do plano)
  // bubbles: [início, fim, texto, xDoRabicho, opções]
  // sfx: [tempo, nome, ganho_dB, extras]
  const SHOTS = [
    { id: 'yacht', dur: 6.0, fn: S.yachtWide,
      caps: [[0.35, 'ROBSON, UM *PLAYBOY* DE 24 ANOS,'], [2.95, 'ESTAVA VIVENDO A *MELHOR NOITE* DA SUA VIDA.']],
      logo: [0.0, 2.7], sfx: [[0.0, 'logo_hit', -4], [2.45, 'whoosh', -10]] },
    { id: 'party', dur: 9.2, fn: S.party,
      caps: [[0.1, 'UM *IATE DE LUXO*, MÚSICA ALTA, BEBIDAS, PISCINA'], [3.2, 'E UMA FESTA ABSURDA NO MEIO DO OCEANO.'], [6.15, 'ISSO AQUI É VIDA, MEU PARCEIRO!']],
      bubbles: [[6.1, 9.2, 'ISSO AQUI É *VIDA*, MEU PARCEIRO!', 540, { shout: true }]], sfx: [[6.1, 'pop', -6]] },
    { id: 'freeze', dur: 5.9, fn: S.freeze,
      caps: [[0.7, 'ELE NÃO FAZIA IDEIA DE QUE AQUELA SERIA'], [3.2, 'A *ÚLTIMA FESTA* POR UM BOM TEMPO.']],
      sfx: [[0.45, 'shutter', -4], [0.95, 'whoosh', -12]] },
    { id: 'storm', dur: 7.6, fn: S.storm,
      caps: [[0.1, 'DE REPENTE, O CÉU COMEÇOU A ESCURECER.'], [2.6, 'O VENTO AUMENTOU.'], [4.1, 'AS ONDAS FICARAM GIGANTES.'], [5.9, 'A MÚSICA *PAROU*.']],
      sfx: [[4.05, 'thunder', -2], [5.85, 'record_scratch', -1]] },
    { id: 'shout', dur: 3.3, fn: S.shout,
      caps: [[0.15, 'ROBSON! OLHA O TAMANHO DESSA ONDA!']],
      bubbles: [[0.1, 3.3, 'ROBSON! OLHA O TAMANHO DESSA *ONDA*!', 540, { shout: true }]], sfx: [[0.1, 'pop', -6]] },
    { id: 'turn', dur: 6.6, fn: S.turnReveal,
      caps: [[0.1, 'ROBSON VIROU LENTAMENTE.'], [4.35, 'IH... DEU RUIM.']],
      bubbles: [[4.3, 6.6, 'IH... DEU *RUIM*.', 540]], sfx: [[0.5, 'whoosh', -16], [2.0, 'sting_dun', -1], [4.0, 'boing', -14], [4.3, 'pop', -6]] },
    { id: 'crash', dur: 8.4, fn: S.crash,
      caps: [[0.25, 'UMA *ONDA GIGANTESCA* ATINGIU O IATE.'], [2.6, 'AS PESSOAS COMEÇARAM A GRITAR.'], [4.6, 'OBJETOS VOAVAM POR TODOS OS LADOS.'], [6.7, 'AS LUZES *APAGARAM*.']],
      sfx: [[0.0, 'wave_crash', 0], [2.0, 'whoosh', -8], [2.4, 'whoosh', -10], [3.0, 'whoosh', -8], [3.1, 'thunder', -4], [3.6, 'whoosh', -10], [4.3, 'whoosh', -10], [5.1, 'whoosh', -10], [5.5, 'whoosh', -9], [6.05, 'power_down', -3], [7.2, 'thunder', -5]] },
    { id: 'hold', dur: 6.8, fn: S.hold,
      caps: [[0.1, 'ROBSON TENTOU SE SEGURAR EM UMA DAS LATERAIS DO BARCO,'], [3.8, 'MAS OUTRA ONDA VEIO E O JOGOU NO MAR.']],
      sfx: [[0.0, 'cloth_flap', -6, { dur: 4.1 }], [0.9, 'thunder', -5], [3.6, 'wave_crash', -2], [4.4, 'falling_whistle', -5], [5.6, 'splash', -3]] },
    { id: 'water', dur: 6.0, fn: S.water,
      caps: [[0.1, 'ELE TENTOU NADAR, MAS A FORÇA DAS ONDAS ERA ENORME.'], [3.9, 'ATÉ QUE TUDO FICOU *PRETO*.']],
      sfx: [[0.3, 'bubbles', -8, { dur: 1.2 }], [1.6, 'thunder', -6], [2.4, 'bubbles', -6, { dur: 1.4 }], [4.6, 'iris_out', -3]] },
    { id: 'wake', dur: 4.6, fn: B.wake, hud: false,
      caps: [[1.75, 'ROBSON ABRIU OS OLHOS *LENTAMENTE*.']],
      sfx: [[0.6, 'seagull', -8], [2.6, 'seagull', -6]] },
    { id: 'lying', dur: 6.6, fn: B.lying,
      caps: [[0.1, 'ESTAVA DEITADO NA AREIA, COM A ROUPA TODA MOLHADA'], [3.5, 'E O CABELO PARECENDO UM *NINHO DE PASSARINHO*.']],
      sfx: [[0.8, 'crab_steps', -10, { dur: 2.2 }], [4.35, 'pop', -6], [4.5, 'chirp', -4], [5.3, 'chirp', -6]] },
    { id: 'standup', dur: 7.0, fn: B.standUp,
      caps: [[0.1, 'ELE SE LEVANTOU, OLHOU AO REDOR E GRITOU:'], [2.85, 'ALÔ?! TEM ALGUÉM AÍ?!'], [5.2, 'NADA.']],
      bubbles: [[2.8, 5.1, 'ALÔ?! TEM *ALGUÉM* AÍ?!', 470, { shout: true }]], sfx: [[0.6, 'boing', -12], [2.8, 'pop', -6], [5.2, 'crickets', -6, { dur: 1.8 }], [5.4, 'whoosh', -16]] },
    { id: 'ocean', dur: 5.4, fn: B.ocean,
      caps: [[0.1, 'OLHOU PARA O OCEANO.'], [1.75, 'O IATE HAVIA *DESAPARECIDO*.'], [3.6, 'SEUS AMIGOS TAMBÉM.']],
      sfx: [[1.0, 'seagull', -10]] },
    { id: 'facepalm', dur: 4.0, fn: B.facepalm,
      caps: [[0.25, 'NÃO É POSSÍVEL... EU SÓ QUERIA CURTIR MINHAS FÉRIAS.']],
      bubbles: [[0.2, 4.0, 'NÃO É POSSÍVEL... EU SÓ QUERIA CURTIR MINHAS *FÉRIAS*.', 455]], sfx: [[0.2, 'pop', -6], [0.55, 'slap', -4]] },
    { id: 'forest', dur: 6.2, fn: B.forest,
      caps: [[0.1, 'ELE OLHOU PARA A FLORESTA À SUA FRENTE.'], [3.0, 'UM LUGAR *ENORME*, DESCONHECIDO E APARENTEMENTE DESERTO.']],
      sfx: [[3.2, 'whoosh', -14]] },
    { id: 'dignity', dur: 5.0, fn: B.dignity,
      caps: [[0.1, 'ROBSON TINHA PERDIDO O IATE, OS AMIGOS'], [2.75, 'E, PROVAVELMENTE, A *DIGNIDADE*.']],
      sfx: [[2.75, 'sad_trombone', -3], [3.5, 'chirp', -10]] },
    { id: 'map', dur: 3.6, fn: B.islandMap,
      caps: [[0.1, 'E AGORA PRECISAVA DESCOBRIR COMO *SOBREVIVER* NAQUELA ILHA.']],
      sfx: [[0.15, 'whoosh', -10], [0.5, 'pin_drop', -4]] },
    { id: 'closeup', dur: 3.6, fn: B.closeUp,
      caps: [[0.1, 'MAS HAVIA UM DETALHE QUE ELE AINDA NÃO SABIA...']],
      sfx: [[0.0, 'heartbeat', -6, { dur: 3.6 }], [2.4, 'rustle', -8, { dur: 1.0 }]] },
    { id: 'eyes', dur: 6.0, fn: B.eyes,
      caps: [[0.9, 'ELE *NÃO ESTAVA SOZINHO*.', 4.6]], hudUntil: 4.6,
      sfx: [[0.2, 'rustle', -4, { dur: 1.4 }], [2.05, 'horror_sting', -1], [5.0, 'logo_hit', -10]] },
    { id: 'next', dur: 8.0, fn: B.endCard, hud: false,
      caps: [[2.6, 'COMENTA AÍ: *A*, *B* OU *C*?']], capY: 1520,
      sfx: [[0.15, 'whoosh', -10], [0.9, 'ui_click', -4], [1.3, 'ui_click', -4], [1.7, 'ui_click', -4], [2.6, 'pop', -8]] },
  ];

  // tempos absolutos
  let acc = 0;
  SHOTS.forEach(s => { s.start = acc; acc += s.dur; });
  const DUR = acc;
  const at = (id, lt = 0) => { const s = SHOTS.find(x => x.id === id); return s.start + lt; };

  // legendas absolutas
  const CAPS = [];
  SHOTS.forEach(s => (s.caps || []).forEach((c, i) => {
    const next = s.caps[i + 1];
    CAPS.push({ t0: s.start + c[0], t1: s.start + (c[2] ?? (next ? next[0] - 0.05 : s.dur)), text: c[1], y: s.capY });
  }));
  const BUBS = [];
  SHOTS.forEach(s => (s.bubbles || []).forEach(b => BUBS.push({ t0: s.start + b[0], t1: s.start + b[1], text: b[2], x: b[3], o: b[4] || {} })));

  // HUD: dignidade cai a cada vexame
  const DIG = [
    [at('turn', 4.5), 90], [at('crash', 2.8), 75], [at('hold', 1.4), 50], [at('hold', 4.7), 30],
    [at('water', 1.1), 20], [at('lying', 4.5), 5], [at('dignity', 3.05), 0],
  ];
  const WAKE = at('wake', 1.6);
  function hudState(t) {
    let v = 100, prev = 100, last = null;
    const pops = [];
    DIG.forEach(([tt, val]) => {
      if (t >= tt) { const age = t - tt; const k = clamp(age / 0.45); const before = v; v = lerp(before, val, ease.out(k)); prev = before; pops.push({ age, text: `-${Math.round(before - val)}%` }); last = tt; }
    });
    const hit = last !== null ? clamp(1 - (t - last) / 0.5) : 0;
    const left = t < WAKE + 1.0 ? 'FÉRIAS • DIA 5' : 'ILHA • DIA 1';
    const leftFlash = t >= WAKE + 1.0 ? clamp(1 - (t - WAKE - 1.0) / 0.6) : 0;
    return { left, dig: v, pops, hit, leftFlash };
  }

  // trilha (camas contínuas) — tempos absolutos
  const BEDS = [
    { name: 'party_funk', t0: 0, t1: at('storm', 5.85), gain_db: -7, fade_in: 0.05, fade_out: 0.03, muffle: [[at('freeze', 0.45), at('freeze', 5.9)]] },
    { name: 'sea_calm', t0: 0, t1: at('storm', 2.0), gain_db: -20, fade_in: 0.5, fade_out: 1.5 },
    { name: 'wind', t0: at('storm', 1.5), t1: at('water', 6.0), gain_db: -13, fade_in: 2.0, fade_out: 0.3, ramp: [0.3, 1.0] },
    { name: 'rain', t0: at('storm', 2.6), t1: at('water', 6.0), gain_db: -15, fade_in: 1.5, fade_out: 0.3 },
    { name: 'storm_tension', t0: at('storm', 6.2), t1: at('water', 5.6), gain_db: -11, fade_in: 0.8, fade_out: 0.6, ramp: [0.4, 1.0] },
    { name: 'ocean_rough', t0: at('crash', 0.5), t1: at('water', 6.0), gain_db: -12, fade_in: 0.5, fade_out: 0.3 },
    { name: 'beach_waves', t0: at('wake', 0.0), t1: at('forest', 6.2), gain_db: -15, fade_in: 1.2, fade_out: 1.0 },
    { name: 'island_ukulele', t0: at('lying', 0.3), t1: at('forest', 0.5), gain_db: -15, fade_in: 0.8, fade_out: 1.0 },
    { name: 'jungle', t0: at('forest', 0.0), t1: at('eyes', 4.5), gain_db: -16, fade_in: 1.0, fade_out: 1.5 },
    { name: 'island_ukulele', t0: at('dignity', 3.8), t1: at('map', 3.6), gain_db: -15, fade_in: 0.4, fade_out: 0.5 },
    { name: 'mystery_drone', t0: at('forest', 1.5), t1: at('eyes', 5.2), gain_db: -11, fade_in: 2.0, fade_out: 0.8, ramp: [0.2, 1.0] },
    { name: 'outro_tune', t0: at('next', 0.1), t1: DUR, gain_db: -11, fade_in: 0.3, fade_out: 0.8 },
  ];
  function cues() {
    const sfx = [];
    SHOTS.forEach(s => (s.sfx || []).forEach(([t, name, gain, ex]) => sfx.push({ name, t: +(s.start + t).toFixed(3), gain_db: gain ?? 0, ...(ex || {}) })));
    DIG.forEach(([t]) => sfx.push({ name: 'damage', t: +t.toFixed(3), gain_db: -6 }));
    sfx.push({ name: 'glitch', t: +(WAKE + 1.0).toFixed(3), gain_db: -10 });
    return { duration: +DUR.toFixed(3), beds: BEDS.map(b => ({ ...b, t0: +b.t0.toFixed(3), t1: +b.t1.toFixed(3) })), sfx: sfx.sort((a, b) => a.t - b.t) };
  }
  // legendas .srt (para dublagem / CapCut)
  function srt() {
    const ts = x => { const ms = Math.round(x * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60, r = ms % 1000; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(r).padStart(3, '0')}`; };
    return CAPS.map((c, i) => `${i + 1}\n${ts(c.t0)} --> ${ts(c.t1)}\n${c.text.replace(/\*/g, '')}\n`).join('\n');
  }

  function shotAt(t) {
    for (const s of SHOTS) if (t < s.start + s.dur) return s;
    return SHOTS[SHOTS.length - 1];
  }

  function frame(t) {
    t = clamp(t, 0, DUR - 1e-4);
    const sh = shotAt(t), lt = t - sh.start;
    let s = `<defs>${OV.defs()}</defs>`;
    s += sh.fn(lt, sh.dur, t);
    if (sh.logo && lt >= sh.logo[0] && lt < sh.logo[1]) s += OV.logo(lt - sh.logo[0], { out: lt > sh.logo[1] - 0.35 ? lt - (sh.logo[1] - 0.35) : null, y: 520 });
    BUBS.forEach(b => { if (t >= b.t0 && t < b.t1) s += OV.bubble(b.text, t - b.t0, b.x, { ...b.o, out: t > b.t1 - 0.15 ? t - (b.t1 - 0.15) : null }); });
    if ((sh.hud !== false || (sh.id === 'wake' && lt > 1.6)) && !(sh.hudUntil && lt > sh.hudUntil)) s += OV.hud(hudState(t), t);
    CAPS.forEach(c => { if (t >= c.t0 && t < c.t1) s += OV.caption(c.text, t - c.t0, { y: c.y }); });
    return s;
  }

  return { SHOTS, DUR, frame, cues, srt, at, CAPS, BUBS };
})();
