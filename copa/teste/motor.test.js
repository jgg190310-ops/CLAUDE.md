/* Testes do motor da copa. Rodar: cd copa/servidor && npm test */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { TIMES } = require('../js/times.js');
const { criarMotor } = require('../js/motor.js');

/* relógio e sorte controlados, para o teste dar sempre o mesmo resultado */
function montar(cfg) {
  let t = 1000000, semente = 7;
  const sorte = () => { semente = (semente * 16807) % 2147483647; return (semente - 1) / 2147483646; };
  const motor = criarMotor({ times: TIMES, agora: () => t, sorte, cfg });
  return { motor, passar: seg => { t += seg * 1000; return motor.tique(); }, agora: () => t };
}
const u = (id, nome) => ({ id, nome: nome || 'pessoa' + id });
const jogosDaVez = e => e.copa.rodadas[e.copa.rodada];

test('acha o time pelo que a pessoa digita', () => {
  const { motor } = montar();
  const acha = (txt, jaTem) => motor.acharTime(txt, jaTem);
  assert.equal(acha('flamengo'), 'bra-fla');
  assert.equal(acha('MENGÃO!!!'), 'bra-fla');
  assert.equal(acha('vai são paulo'), 'bra-sao');
  assert.equal(acha('saopaulo'), 'bra-sao');
  assert.equal(acha('real madrid'), 'esp-rma');
  assert.equal(acha('Atlético de Madrid'), 'esp-atm');
  assert.equal(acha('atletico'), 'bra-cam');
  assert.equal(acha('inter'), 'bra-int');
  assert.equal(acha('inter de milão'), 'ita-int');
  assert.equal(acha('inter miami'), 'mls-mia');
  assert.equal(acha('al hilal'), 'ksa-hil');
  assert.equal(acha('psg'), 'fra-psg');
  // palavra comum não vira time no meio da frase
  assert.equal(acha('como faz pra jogar'), null);
  assert.equal(acha('isso é real'), null);
  assert.equal(acha('real'), 'esp-rma');
  // dois times na mesma frase: não escolhe nenhum
  assert.equal(acha('flamengo ou vasco'), null);
  // frase comprida não conta
  assert.equal(acha('o flamengo nao ganha de ninguem esse ano'), null);
  // quem já tem time só troca com mensagem direta
  assert.equal(acha('chora vasco', true), null);
  assert.equal(acha('sou vasco', true), 'bra-vas');
  assert.equal(acha('vasco', true), 'bra-vas');
});

test('inscrição: os mais votados entram e os fixos têm vaga garantida', () => {
  const { motor, passar } = montar({ tamanho: 8, inscricaoSeg: 30, fixos: ['ger-bay'] });
  motor.comando('iniciar');
  assert.equal(motor.estado().fase, 'inscricao');
  for (let i = 0; i < 5; i++) motor.chat(u('f' + i), 'flamengo');
  for (let i = 0; i < 3; i++) motor.chat(u('v' + i), 'vasco');
  motor.chat(u('x'), 'boca');
  motor.chat(u('x'), 'river'); // trocou: o voto vai junto
  const insc = motor.estado().insc;
  assert.equal(insc.vagas, 8);
  assert.deepEqual(insc.lista.slice(0, 3).map(x => x.t), ['ger-bay', 'bra-fla', 'bra-vas']);
  assert.equal(insc.lista.find(x => x.t === 'arg-riv').v, 1);
  assert.ok(!insc.lista.find(x => x.t === 'arg-boc'));
  passar(31);
  const e = motor.estado();
  assert.equal(e.fase, 'sorteio');
  assert.equal(e.copa.times.length, 8);
  for (const id of ['ger-bay', 'bra-fla', 'bra-vas', 'arg-riv']) assert.ok(e.copa.times.includes(id), id);
  assert.equal(new Set(e.copa.times).size, 8);
});

test('cada presente vale 1 gol para o time de quem mandou', () => {
  const { motor, passar } = montar({ tamanho: 4, inscricaoSeg: 0, fixos: ['bra-fla', 'bra-vas', 'bra-pal', 'bra-cor'] });
  motor.comando('iniciar');
  passar(10); // acabou o sorteio
  let e = motor.estado();
  assert.equal(e.fase, 'jogo');
  motor.chat(u(1, 'Ana'), 'flamengo');
  assert.equal(motor.presente(u(1, 'Ana'), { qtd: 1, moedas: 1, nome: 'Rosa' }), 'gol');
  assert.equal(motor.presente(u(1, 'Ana'), { qtd: 4, moedas: 5, nome: 'Rosa' }), 'gol');
  e = motor.estado();
  const j = jogosDaVez(e).find(x => x.a === 'bra-fla' || x.b === 'bra-fla');
  assert.equal(j.a === 'bra-fla' ? j.pa : j.pb, 5);
  const gols = e.evs.filter(x => x.tipo === 'gol');
  assert.equal(gols.length, 2);
  assert.equal(gols[0].txt, 'Flamengo abre o placar');
  assert.equal(gols[1].nome, 'Ana');
  // ranking de doadores, com o time da pessoa
  assert.deepEqual(e.ranking[0], { nome: 'Ana', foto: '', time: 'bra-fla', v: 21, gols: 5 });
});

test('presente sem time fica guardado e entra quando a pessoa escolhe', () => {
  const { motor, passar } = montar({ tamanho: 4, inscricaoSeg: 0, fixos: ['bra-fla', 'bra-vas', 'bra-pal', 'bra-cor'] });
  motor.comando('iniciar');
  passar(10);
  assert.equal(motor.presente(u(9, 'Zé'), { qtd: 3 }), 'guardado');
  assert.equal(motor.estado().evs.at(-1).motivo, 'semtime');
  motor.chat(u(9, 'Zé'), 'vasco');
  const e = motor.estado();
  const j = jogosDaVez(e).find(x => x.a === 'bra-vas' || x.b === 'bra-vas');
  assert.equal(j.a === 'bra-vas' ? j.pa : j.pb, 3);
});

test('presente no intervalo entra no próximo jogo do time', () => {
  const { motor, passar } = montar({ tamanho: 4, inscricaoSeg: 0, jogoSeg: 60, fixos: ['bra-fla', 'bra-vas', 'bra-pal', 'bra-cor'] });
  motor.comando('iniciar');
  passar(10);
  let e = motor.estado();
  // faz os times "a" ganharem
  for (const j of jogosDaVez(e)) motor.comando('pontos', { time: j.a, pts: 2 });
  const vencedor = jogosDaVez(e)[0].a;
  motor.chat(u(5, 'Bia'), TIMES.find(t => t.id === vencedor).nome);
  passar(61);
  e = motor.estado();
  assert.equal(e.fase, 'resultado');
  assert.equal(motor.presente(u(5, 'Bia'), { qtd: 7 }), 'guardado');
  assert.equal(motor.estado().evs.at(-1).motivo, 'intervalo');
  passar(9); // chave
  assert.equal(motor.estado().fase, 'chave');
  passar(11); // final
  e = motor.estado();
  assert.equal(e.fase, 'jogo');
  assert.equal(e.copa.rodada, 1);
  const fim = jogosDaVez(e)[0];
  assert.equal(fim.a, vencedor);
  assert.equal(fim.pa, 7);
});

test('empate vai para o gol de ouro e, sem gol, para os pênaltis', () => {
  const { motor, passar } = montar({ tamanho: 4, inscricaoSeg: 0, jogoSeg: 60, prorrogacaoSeg: 20, fixos: ['bra-fla', 'bra-vas', 'bra-pal', 'bra-cor'] });
  motor.comando('iniciar');
  passar(10);
  passar(61); // 0 a 0 nos dois jogos
  let e = motor.estado();
  assert.equal(e.fase, 'prorrogacao');
  assert.ok(jogosDaVez(e).every(j => j.est === 'ouro'));
  // gol de ouro no primeiro jogo: fecha na hora
  motor.comando('pontos', { time: jogosDaVez(e)[0].b, pts: 1 });
  e = motor.estado();
  assert.equal(jogosDaVez(e)[0].est, 'fim');
  assert.equal(jogosDaVez(e)[0].v, 'b');
  assert.equal(jogosDaVez(e)[0].ouro, true);
  assert.equal(e.fase, 'prorrogacao');
  passar(21); // o outro vai para os pênaltis
  e = motor.estado();
  assert.equal(e.fase, 'resultado');
  const pen = jogosDaVez(e)[1];
  assert.ok(Array.isArray(pen.pen) && pen.pen[0] !== pen.pen[1]);
  assert.equal(pen.v, pen.pen[0] > pen.pen[1] ? 'a' : 'b');
  // os dois vencedores já aparecem na final
  assert.ok(e.copa.rodadas[1][0].a && e.copa.rodadas[1][0].b);
});

test('gol de ouro em todos os empates encerra a prorrogação antes do tempo', () => {
  const { motor, passar } = montar({ tamanho: 4, inscricaoSeg: 0, jogoSeg: 60, fixos: ['bra-fla', 'bra-vas', 'bra-pal', 'bra-cor'] });
  motor.comando('iniciar');
  passar(10);
  let e = motor.estado();
  motor.comando('pontos', { time: jogosDaVez(e)[0].a, pts: 3 });
  passar(61);
  e = motor.estado();
  assert.equal(e.fase, 'prorrogacao');
  motor.comando('pontos', { time: jogosDaVez(e)[1].a, pts: 1 });
  assert.equal(motor.estado().fase, 'resultado');
});

test('copa inteira: campeão, título, craque e nova copa', () => {
  const { motor, passar } = montar({ tamanho: 8, inscricaoSeg: 0, jogoSeg: 30, finalSeg: 40 });
  motor.comando('iniciar');
  passar(10);
  let voltas = 0;
  for (; voltas < 60; voltas++) {
    const e = motor.estado();
    if (e.fase === 'campeao') break;
    if (e.fase === 'jogo') {
      for (const j of jogosDaVez(e)) {
        motor.chat(u('fan-' + j.a, 'Torcedor ' + j.a), TIMES.find(t => t.id === j.a).apelidos[0].a);
        motor.presente(u('fan-' + j.a, 'Torcedor ' + j.a), { qtd: 2, moedas: 10 });
      }
    }
    passar(41);
  }
  const e = motor.estado();
  assert.equal(e.fase, 'campeao');
  assert.equal(e.copa.rodadas.length, 3);
  const campeao = e.copa.campeao;
  assert.equal(e.titulos[campeao], 1);
  assert.equal(e.copa.craque.nome, 'Torcedor ' + campeao);
  assert.equal(e.copa.craque.pts, 6);
  passar(31);
  const novo = motor.estado();
  assert.equal(novo.numero, 2);
  assert.equal(novo.fase, 'sorteio');
});

test('pausar, continuar e acrescentar tempo', () => {
  const { motor, passar, agora } = montar({ tamanho: 4, inscricaoSeg: 0, jogoSeg: 60 });
  motor.comando('iniciar');
  passar(10);
  passar(20);
  motor.comando('pausar');
  let e = motor.estado();
  assert.equal(e.pausado, true);
  assert.equal(e.restante, 40000);
  passar(500);
  assert.equal(motor.estado().fase, 'jogo');
  motor.comando('tempo', { seg: 30 });
  motor.comando('continuar');
  e = motor.estado();
  assert.equal(e.fimEm - agora(), 70000);
  passar(69);
  assert.equal(motor.estado().fase, 'jogo');
  passar(2);
  assert.notEqual(motor.estado().fase, 'jogo');
});

test('guardar e retomar no meio do jogo', () => {
  const a = montar({ tamanho: 4, inscricaoSeg: 0, jogoSeg: 60, fixos: ['bra-fla', 'bra-vas', 'bra-pal', 'bra-cor'] });
  a.motor.comando('iniciar');
  a.passar(10);
  a.motor.chat(u(1, 'Ana'), 'palmeiras');
  a.motor.presente(u(1, 'Ana'), { qtd: 4 });
  a.passar(15);
  const salvo = JSON.parse(JSON.stringify(a.motor.salvar()));
  const b = montar();
  assert.equal(b.motor.carregar(salvo), true);
  let e = b.motor.estado();
  assert.equal(e.fase, 'jogo');
  assert.equal(e.fimEm - e.agora, 45000);
  assert.equal(e.cfg.tamanho, 4);
  // continua contando gol depois de retomar
  b.motor.presente(u(1, 'Ana'), { qtd: 1 });
  e = b.motor.estado();
  const j = jogosDaVez(e).find(x => x.a === 'bra-pal' || x.b === 'bra-pal');
  assert.equal(j.a === 'bra-pal' ? j.pa : j.pb, 5);
  assert.equal(e.ranking[0].nome, 'Ana');
});

test('só ligas escolhidas entram no sorteio; copa encolhe se faltar time', () => {
  const { motor, passar } = montar({ tamanho: 32, inscricaoSeg: 0, ligas: ['fra'] });
  motor.comando('iniciar');
  const e = motor.estado();
  assert.equal(e.copa.times.length, 16);
  assert.ok(e.copa.times.every(id => id.startsWith('fra-')));
  passar(10);
  assert.equal(jogosDaVez(motor.estado()).length, 8);
});

test('modo moedas e curtidas valendo gol', () => {
  const { motor, passar } = montar({ tamanho: 4, inscricaoSeg: 0, pontos: 'moedas', curtidasPorGol: 100, fixos: ['bra-fla', 'bra-vas', 'bra-pal', 'bra-cor'] });
  motor.comando('iniciar');
  passar(10);
  motor.chat(u(1), 'corinthians');
  motor.presente(u(1), { qtd: 2, moedas: 30 });
  motor.curtida(u(1), 250);
  const e = motor.estado();
  const j = jogosDaVez(e).find(x => x.a === 'bra-cor' || x.b === 'bra-cor');
  assert.equal(j.a === 'bra-cor' ? j.pa : j.pb, 62);
});
