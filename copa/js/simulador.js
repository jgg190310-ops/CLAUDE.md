/* Copa das Torcidas — torcida de mentira.
   Finge pessoas no chat escolhendo time e mandando presente, para testar a copa
   sem estar ao vivo e para a demonstração. Usa o motor igual ao TikTok usaria. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.CopaSimulador = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const NOMES = ('lucas_mt bia.souza rafa10 gui_santos carol.fut pedrinho77 ana.clara vitor_hugo leo.gol mari_torcedora ' +
  'juninho_sp nanda.lima caio.rj bruno_cwb tati.bh dudu_poa isa.ferreira felipe_ne gabi.reis renan_zl lara.m igor.fsa ' +
  'paulinha matheus_gyn sofia.r diego.ctba luan_091 bela.costa kaua_ssa yasmin.a tio_beto vo_zeca dona_cida ' +
  'ze_da_arquibancada professor_ivo careca.do.bar rei_do_churrasco nati.maria joca.pe duda_fut').split(' ');
const PRESENTES = [['Rosa', 1], ['Rosa', 1], ['Rosa', 1], ['Coração', 5], ['Rosquinha', 30], ['Boné', 99]];

function criar(motor, times, opc) {
  const sorte = (opc && opc.sorte) || Math.random;
  const porId = new Map(times.map(t => [t.id, t]));
  const um = lista => lista[Math.floor(sorte() * lista.length)];
  const bots = NOMES.map((nome, i) => ({ id: 'bot-' + i, nome, foto: '', time: null }));
  const calor = new Map(); // quanto a torcida de cada time está animada
  const calorDe = id => { if (!calor.has(id)) calor.set(id, 0.45 + sorte() * 1.4); return calor.get(id); };

  function comPeso(lista, peso) {
    let alvo = sorte() * lista.reduce((s, x) => s + peso(x), 0);
    for (const x of lista) { alvo -= peso(x); if (alvo < 0) return x; }
    return lista[lista.length - 1];
  }
  function dizer(bot, id) {
    const t = porId.get(id);
    const jeitos = t.apelidos.filter(a => !a.fraco);
    if (!jeitos.length) return;
    motor.chat(bot, um(jeitos).a);
    bot.time = id;
  }

  function passo() {
    const r = motor.resumo();
    if (r.fase === 'inscricao') {
      if (sorte() < 0.8) {
        const vale = times.filter(t => !r.ligas.length || r.ligas.includes(t.liga));
        dizer(um(bots), comPeso(vale, t => t.peso * t.peso * t.peso).id);
      }
      return;
    }
    if (r.fase !== 'jogo' && r.fase !== 'prorrogacao') return;
    if (!r.abertos.length) return;
    // na prorrogação quase ninguém marca: o gol de ouro tem de demorar um pouco
    let vezes = r.fase === 'prorrogacao' ? (sorte() < 0.05 ? 1 : 0) : 1 + (sorte() < 0.4 ? 1 : 0);
    while (vezes-- > 0) {
      const bot = um(bots);
      if (!bot.time || !r.abertos.includes(bot.time)) { dizer(bot, comPeso(r.abertos, calorDe)); continue; }
      if (sorte() > calorDe(bot.time) / 1.85) continue;
      const x = sorte();
      const qtd = x < 0.6 ? 1 : x < 0.8 ? 2 : x < 0.93 ? 5 : x < 0.985 ? 10 : 30;
      const [nome, moedas] = um(PRESENTES);
      motor.presente(bot, { qtd, moedas, nome });
    }
  }

  return { passo };
}

return { criar };
});
