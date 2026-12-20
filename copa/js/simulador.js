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
/* presentes maiores, que valem mais gols para o time de quem manda */
const GRANDES = [['Mãos fazendo coração', 5], ['Perfume', 20], ['Rosquinha', 30], ['Rosquinha', 30], ['Chapéu e Bigode', 99], ['Mãos em coração', 100], ['Pistola de dinheiro', 500]];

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
    if (r.fase === 'jogo' && sorte() < 0.35) { // comentários no chat, que também valem gol
      const quem = bots.filter(b => b.time && r.abertos.includes(b.time));
      if (quem.length) motor.chat(um(quem), um(['vamos', 'bora', 'gol', 'vai time', 'forca']));
    }
    // na prorrogação quase ninguém marca: o gol de ouro tem de demorar um pouco
    let vezes = r.fase === 'prorrogacao' ? (sorte() < 0.05 ? 1 : 0) : 1 + (sorte() < 0.4 ? 1 : 0);
    while (vezes-- > 0) {
      const bot = um(bots);
      const time = bot.time && r.abertos.includes(bot.time) && sorte() < 0.85 ? bot.time : comPeso(r.abertos, calorDe);
      if (sorte() > calorDe(time) / 1.85) continue;
      const mimo = r.presentes[time];
      if (!mimo) { // sem presente do time: escolhe pelo chat, como antes
        if (bot.time !== time) dizer(bot, time);
        motor.presente(bot, { qtd: 1, moedas: 1, nome: 'presente' });
        continue;
      }
      if (bot.time === time && sorte() < 0.07) { // de vez em quando, um presente maior
        const [nome, moedas] = um(GRANDES);
        motor.presente(bot, { qtd: 1, moedas, nome });
        continue;
      }
      const x = sorte();
      const qtd = x < 0.55 ? 1 : x < 0.78 ? 2 : x < 0.92 ? 5 : x < 0.985 ? 10 : 30;
      motor.presente(bot, { qtd, moedas: mimo.moedas, nome: mimo.api || mimo.nome, id: mimo.id || undefined });
      bot.time = time;
    }
  }

  return { passo };
}

return { criar };
});
