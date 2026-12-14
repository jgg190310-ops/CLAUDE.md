/* Copa das Torcidas — importar escudos.

   Pega uma pasta cheia de imagens de escudos (baixada por você), descobre de que time
   é cada uma pelo nome do arquivo e pela pasta, e copia para copa/logos/ com o nome certo
   (por exemplo, bra-fla.png). O placar passa a usar essas imagens no lugar dos escudos
   desenhados.

   Uso:   node ferramentas/importar-escudos.js "C:\caminho\da\pasta\de\escudos"
          node ferramentas/importar-escudos.js "pasta" --simular     só mostra, não copia

   Os escudos oficiais são marcas dos clubes: use só na sua própria live e não os
   distribua nem os inclua num produto vendido. A pasta logos/ não vai para o GitHub. */
'use strict';
const fs = require('fs');
const path = require('path');
const { TIMES, limpar } = require('../js/times.js');

const EXT = ['.png', '.webp', '.jpg', '.jpeg', '.svg'];
const RUIDO = new Set(['fc', 'cf', 'sc', 'ac', 'as', 'ssc', 'afc', 'fsv', 'club', 'clube', 'de', 'da', 'do', 'the', 'calcio', 'football', 'futebol',
  'logo', 'logos', 'escudo', 'badge', 'crest', 'png', 'svg', 'webp', 'ud', 'sd', 'cd', 'sv', 'vfl']);
const PAIS = {
  bra: ['brazil', 'brasil', 'brasileirao'], arg: ['argentina', 'profesional'], mls: ['usa', 'united states', 'mls', 'canada', 'major league'],
  esp: ['spain', 'espana', 'laliga', 'la liga', 'espanha'], eng: ['england', 'premier', 'inglaterra'], fra: ['france', 'ligue', 'franca', 'francia'],
  ksa: ['saudi', 'arabia', 'spl'], por: ['portugal', 'primeira liga'], ita: ['italy', 'italia', 'serie a'], ger: ['germany', 'bundesliga', 'alemanha', 'deutschland'],
};

const chaveDe = txt => limpar(txt).split(' ').filter(t => t.length > 1 && !/^\d+$/.test(t) && !RUIDO.has(t));

/* índice: apelido (sem ruído) → times */
function montarIndice() {
  const mapa = new Map();
  for (const t of TIMES) {
    for (const ap of t.apelidos) {
      const tokens = chaveDe(ap.a);
      if (!tokens.length) continue;
      const k = tokens.join(' ');
      if (!mapa.has(k)) mapa.set(k, []);
      const lista = mapa.get(k);
      if (!lista.some(x => x.t === t)) lista.push({ t, tokens, fraco: ap.fraco });
    }
  }
  return mapa;
}

function varrer(pasta) {
  const achados = [];
  (function ir(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const caminho = path.join(d, e.name);
      if (e.isDirectory()) { if (!e.name.startsWith('.') && e.name !== 'node_modules') ir(caminho); }
      else if (EXT.includes(path.extname(e.name).toLowerCase())) achados.push(caminho);
    }
  })(pasta);
  return achados;
}

/* quanto o caminho do arquivo combina com a liga do time (pasta "Brazil", "Serie A"...) */
function pontosDaLiga(caminhoRel, liga) {
  const alvo = ' ' + limpar(caminhoRel) + ' ';
  return (PAIS[liga] || []).some(p => alvo.includes(' ' + limpar(p) + ' ')) ? 1 : 0;
}

/* de que time é este arquivo? devolve { time } ou { ambiguo: [...] } ou null */
function descobrir(arquivo, pastaBase, indice) {
  const rel = path.relative(pastaBase, arquivo);
  const nome = path.basename(arquivo, path.extname(arquivo));
  const tokens = chaveDe(nome);
  if (!tokens.length) return null;
  let cands = [];
  const inteiro = indice.get(tokens.join(' ')) || indice.get(tokens.join(''));
  if (inteiro) cands = inteiro.map(x => ({ t: x.t, peso: 100 }));
  else { // o nome do arquivo tem mais coisa: procura um apelido dentro dele, o mais comprido primeiro
    for (const [, lista] of indice) {
      for (const x of lista) {
        if (x.fraco || (x.tokens.length === 1 && x.tokens[0].length < 4)) continue;
        for (let i = 0; i + x.tokens.length <= tokens.length; i++) {
          if (x.tokens.every((p, j) => p === tokens[i + j])) { cands.push({ t: x.t, peso: x.tokens.length }); break; }
        }
      }
    }
    const melhor = Math.max(0, ...cands.map(c => c.peso));
    cands = cands.filter(c => c.peso === melhor);
  }
  if (!cands.length) return null;
  const unicos = [...new Map(cands.map(c => [c.t.id, c])).values()];
  const comPais = unicos.map(c => ({ ...c, pais: pontosDaLiga(rel, c.t.liga) }));
  const maxPais = Math.max(...comPais.map(c => c.pais));
  const finais = comPais.filter(c => c.pais === maxPais);
  return finais.length === 1 ? { time: finais[0].t, pais: finais[0].pais } : { ambiguo: finais.map(c => c.t.id) };
}

function importar(origem, destino, opc) {
  opc = opc || {};
  const indice = montarIndice();
  const escolhidos = new Map(); // id do time → { arquivo, tamanho, pais }
  const semTime = [], ambiguos = [];
  for (const arq of varrer(origem)) {
    const r = descobrir(arq, origem, indice);
    if (!r) { semTime.push(path.relative(origem, arq)); continue; }
    if (r.ambiguo) { ambiguos.push({ arquivo: path.relative(origem, arq), times: r.ambiguo }); continue; }
    const tam = fs.statSync(arq).size, antes = escolhidos.get(r.time.id);
    // dois arquivos para o mesmo time: fica o que combina com o país e, depois, o maior (mais nítido)
    if (!antes || r.pais > antes.pais || (r.pais === antes.pais && tam > antes.tamanho)) escolhidos.set(r.time.id, { arquivo: arq, tamanho: tam, pais: r.pais });
  }
  if (!opc.simular) {
    fs.mkdirSync(destino, { recursive: true });
    for (const [id, e] of escolhidos) {
      for (const velho of EXT) { try { fs.unlinkSync(path.join(destino, id + velho)); } catch (_) {} }
      fs.copyFileSync(e.arquivo, path.join(destino, id + path.extname(e.arquivo).toLowerCase()));
    }
  }
  const faltam = TIMES.filter(t => !escolhidos.has(t.id));
  return { copiados: escolhidos.size, total: TIMES.length, faltam, semTime, ambiguos };
}

module.exports = { importar, descobrir, montarIndice };

if (require.main === module) {
  const args = process.argv.slice(2);
  const simular = args.includes('--simular');
  const origem = args.find(a => !a.startsWith('--'));
  if (!origem || !fs.existsSync(origem) || !fs.statSync(origem).isDirectory()) {
    console.log('\n  Uso:  node ferramentas/importar-escudos.js "C:\\pasta\\com\\os\\escudos" [--simular]\n  Informe a pasta onde estão as imagens dos escudos.\n');
    process.exit(1);
  }
  const r = importar(path.resolve(origem), path.join(__dirname, '..', 'logos'), { simular });
  console.log(`\n  ${simular ? '[simulação] ' : ''}Escudos encontrados: ${r.copiados} de ${r.total} times.`);
  if (r.faltam.length) {
    console.log(`\n  Times sem escudo (continuam com o desenhado): ${r.faltam.length}`);
    for (const t of r.faltam) console.log(`    ${t.id.padEnd(9)} ${t.nome}`);
  }
  if (r.ambiguos.length) {
    console.log(`\n  Arquivos que servem para mais de um time (ignorados): ${r.ambiguos.length}`);
    for (const a of r.ambiguos.slice(0, 20)) console.log(`    ${a.arquivo}  →  ${a.times.join(', ')}`);
  }
  console.log(`\n  Arquivos que não reconheci: ${r.semTime.length}${r.semTime.length ? ' (ex.: ' + r.semTime.slice(0, 3).join(', ') + ')' : ''}`);
  if (!simular && r.copiados) console.log('\n  Pronto. Feche e abra o servidor da copa de novo para o placar usar as imagens.\n');
}
