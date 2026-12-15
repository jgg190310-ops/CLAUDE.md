/* Testes da ferramenta que importa os escudos. Rodar: cd copa/servidor && npm test */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { importar } = require('../ferramentas/importar-escudos.js');

function montar(arquivos) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'escudos-'));
  for (const [rel, tam] of Object.entries(arquivos)) {
    const p = path.join(base, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, Buffer.alloc(tam || 10, 1));
  }
  return { origem: path.join(base, 'origem'), destino: path.join(base, 'logos'), base };
}
const rodar = arquivos => {
  const m = montar(Object.fromEntries(Object.entries(arquivos).map(([k, v]) => ['origem/' + k, v])));
  const r = importar(m.origem, m.destino);
  return { r, lista: fs.existsSync(m.destino) ? fs.readdirSync(m.destino).sort() : [] };
};

test('acha o time pelo nome do arquivo, com variações comuns', () => {
  const { lista } = rodar({
    'Brazil/Flamengo.png': 0, 'Spain/Real Madrid CF.png': 0, 'England/Manchester City FC.png': 0,
    'Germany/Borussia Dortmund.webp': 0, 'Brazil/Atletico Mineiro.png': 0, 'Saudi/Al-Hilal SFC.png': 0, 'France/Paris Saint-Germain.png': 0,
  });
  assert.deepEqual(lista, ['bra-cam.png', 'bra-fla.png', 'eng-mci.png', 'esp-rma.png', 'fra-psg.png', 'ger-bvb.webp', 'ksa-hil.png']);
});

test('a pasta do país desempata nomes iguais (Inter, Atlético)', () => {
  const { lista } = rodar({ 'Italy/Inter.png': 0, 'Brazil/Internacional.png': 0, 'USA/Inter Miami CF.png': 0 });
  assert.deepEqual(lista, ['bra-int.png', 'ita-int.png', 'mls-mia.png']);
});

test('sem pista do país, o nome ambíguo é ignorado em vez de chutar', () => {
  const { r, lista } = rodar({ 'Inter.png': 0 });
  assert.deepEqual(lista, []);
  assert.equal(r.ambiguos.length, 1);
});

test('duas imagens do mesmo time: fica a maior', () => {
  const { lista, r } = rodar({ 'Brazil/Flamengo.png': 10, 'Brazil/Flamengo 2.png': 5000 });
  assert.deepEqual(lista, ['bra-fla.png']);
  assert.equal(r.copiados, 1);
});

test('nomes que não são de time ficam de fora e os times sem imagem são listados', () => {
  const { r } = rodar({ 'Brazil/Flamengo.png': 0, 'leia-me.png': 0, 'Brazil/Time Que Nao Existe.png': 0 });
  assert.equal(r.copiados, 1);
  assert.equal(r.semTime.length, 2);
  assert.ok(r.faltam.length === r.total - 1 && r.faltam.some(t => t.id === 'bra-pal'));
});

test('"Manchester City" e "Manchester United" não se confundem', () => {
  const { lista } = rodar({ 'England/Manchester United.png': 0, 'England/Manchester City.png': 0 });
  assert.deepEqual(lista, ['eng-mci.png', 'eng-mun.png']);
});
