/* Testes da leitura dos presentes do TikTok. Rodar: cd copa/servidor && npm test */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { pessoa, criarLeitorDePresentes, presentesDaSala } = require('../servidor/tiktok.js');

const quem = { id: '42', nickname: 'Ana', displayId: 'ana.fut', avatarThumb: { urlList: ['https://cdn.exemplo/ana.jpg'] } };
const rosa = { name: 'Rose', diamondCount: 1, type: 1 };

test('pessoa: aceita os formatos novo e antigo da biblioteca', () => {
  assert.deepEqual(pessoa(quem), { id: '42', nome: 'Ana', foto: 'https://cdn.exemplo/ana.jpg' });
  assert.deepEqual(pessoa({ userId: '7', uniqueId: 'ze', profilePicture: { url: ['https://cdn.exemplo/ze.jpg'] } }), { id: '7', nome: 'ze', foto: 'https://cdn.exemplo/ze.jpg' });
  assert.equal(pessoa(null), null);
  assert.equal(pessoa({ nickname: 'sem id' }), null);
  // foto que não é https fica de fora
  assert.equal(pessoa({ id: '1', nickname: 'x', avatarThumb: { urlList: ['javascript:alert(1)'] } }).foto, '');
});

test('sequência de rosas conta cada rosa uma vez só', () => {
  const { ler } = criarLeitorDePresentes();
  const aviso = (repeatCount, repeatEnd) => ler({ user: quem, giftId: '5655', groupId: 'g1', gift: rosa, repeatCount, repeatEnd });
  assert.equal(aviso(1, 0).qtd, 1);
  assert.equal(aviso(2, 0).qtd, 1);
  assert.equal(aviso(5, 0).qtd, 3); // pulou avisos: conta a diferença
  assert.equal(aviso(5, 1), null);  // aviso de fim, sem rosa nova
  // sequência nova da mesma pessoa
  assert.equal(aviso(1, 0).qtd, 1);
  assert.equal(aviso(3, 1).qtd, 2);
});

test('sequência que perdeu o aviso de fim não some com os presentes seguintes', () => {
  const { ler } = criarLeitorDePresentes();
  const aviso = (repeatCount, repeatEnd) => ler({ user: quem, giftId: '5655', gift: rosa, repeatCount, repeatEnd });
  assert.equal(aviso(4, 0).qtd, 4);
  assert.equal(aviso(1, 0).qtd, 1); // voltou para 1: é outra sequência
  assert.equal(aviso(2, 1).qtd, 1);
});

test('presente grande chega uma vez e vale a quantidade enviada', () => {
  const { ler } = criarLeitorDePresentes();
  const p = ler({ user: quem, giftId: '1', repeatCount: 1, repeatEnd: 1, gift: { name: 'Lion', diamondCount: 29999, type: 2 } });
  assert.deepEqual({ qtd: p.qtd, moedas: p.moedas, nome: p.nome }, { qtd: 1, moedas: 29999, nome: 'Lion' });
  // formato antigo (giftDetails) e lista de presentes da sala (extendedGiftInfo)
  assert.equal(ler({ user: quem, giftId: '2', repeatCount: 1, giftDetails: { giftName: 'Cap', diamondCount: 99, giftType: 2 } }).moedas, 99);
  assert.equal(ler({ user: quem, giftId: '3', repeatCount: 1, extendedGiftInfo: { name: 'Donut', diamond_count: 30, type: 2 } }).nome, 'Donut');
  assert.equal(ler({ giftId: '3', repeatCount: 1 }), null); // sem remetente
});

test('pessoas diferentes na mesma sequência não se misturam', () => {
  const { ler } = criarLeitorDePresentes();
  const de = (id, n) => ler({ user: { id, nickname: 'p' + id }, giftId: '5655', groupId: 'g', gift: rosa, repeatCount: n, repeatEnd: 0 });
  assert.equal(de('1', 3).qtd, 3);
  assert.equal(de('2', 1).qtd, 1);
  assert.equal(de('1', 4).qtd, 1);
});

test('o presente lido leva o número e a figura', () => {
  const { ler } = criarLeitorDePresentes();
  const p = ler({ user: quem, giftId: '5655', repeatCount: 1, repeatEnd: 1, gift: { name: 'Rose', diamondCount: 1, type: 1, image: { urlList: ['https://cdn.exemplo/rose.png'] } } });
  assert.equal(p.id, '5655');
  assert.equal(p.icone, 'https://cdn.exemplo/rose.png');
  const antigo = ler({ user: quem, giftId: '7', repeatCount: 1, giftDetails: { giftName: 'Cap', diamondCount: 99, giftType: 2, giftImage: { url: ['https://cdn.exemplo/cap.png'] } } });
  assert.equal(antigo.icone, 'https://cdn.exemplo/cap.png');
});

test('lista de presentes da sala: aceita o formato do TikTok e descarta o que vem quebrado', () => {
  const lista = presentesDaSala([
    { id: 5655, name: 'Rose', diamond_count: 1, image: { url_list: ['https://cdn.exemplo/rose.png'] } },
    { id: 6064, name: 'GG', diamond_count: 1, icon: { url_list: ['https://cdn.exemplo/gg.png'] } },
    { id: 1, name: 'Sem preço' },
    { name: 'Sem número', diamond_count: 5 },
    null,
  ]);
  assert.deepEqual(lista, [
    { id: '5655', nome: 'Rose', moedas: 1, icone: 'https://cdn.exemplo/rose.png' },
    { id: '6064', nome: 'GG', moedas: 1, icone: 'https://cdn.exemplo/gg.png' },
  ]);
  assert.deepEqual(presentesDaSala(null), []);
});

test('figura com endereço http é aceita e sobe para https', () => {
  const { ler } = criarLeitorDePresentes();
  const p = ler({ user: quem, giftId: '9', repeatCount: 1, repeatEnd: 1, gift: { name: 'Rose', diamondCount: 1, type: 2, image: { urlList: ['http://cdn.exemplo/rose.webp'] } } });
  assert.equal(p.icone, 'https://cdn.exemplo/rose.webp');
});
