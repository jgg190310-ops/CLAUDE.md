/* Copa das Torcidas — servidor.

   Roda no computador da live. Faz três coisas:
   1. escuta a live do TikTok (chat, presentes, curtidas) e entrega tudo ao motor da copa;
   2. serve o placar (http://localhost:3000) e o painel de controle (/painel);
   3. manda o estado da copa para as telas abertas, na hora, por WebSocket.

   Uso:  npm start            só este computador acessa
         npm run rede         libera o painel para o celular na mesma rede Wi-Fi
   Variáveis opcionais: PORTA (padrão 3000), COPA_SENHA (senha do painel),
   EULER_API_KEY (chave do serviço de conexão, se o TikTok limitar). */
'use strict';
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { WebSocketServer } = require('ws');
const { TIMES } = require('../js/times.js');
const { criarMotor } = require('../js/motor.js');
const Simulador = require('../js/simulador.js');
const Presentes = require('../js/presentes.js');
const { pessoa, criarLeitorDePresentes, presentesDaSala } = require('./tiktok.js');

const RAIZ = path.join(__dirname, '..');
const DADOS = path.join(__dirname, 'dados');
const ARQUIVO = path.join(DADOS, 'estado.json');
const PORTA = Number(process.env.PORTA || process.env.PORT) || 3000;
const REDE = process.argv.includes('--rede') || process.env.COPA_REDE === '1';
const SENHA = process.env.COPA_SENHA || '';
const ABRIR = process.argv.includes('--abrir'); // abre o painel no navegador quando o servidor estiver no ar
const porId = new Map(TIMES.map(t => [t.id, t]));
const log = (...a) => console.log(new Date().toLocaleTimeString('pt-BR'), ...a);

/* ---------- motor e o que fica guardado em disco ---------- */
const motor = criarMotor({ times: TIMES, presentes: Presentes });
const tk = { usuario: '', chave: process.env.EULER_API_KEY || '', estado: 'desligado', msg: '', con: null, quer: false, tentativa: 0, relogio: null, publico: 0 };

try {
  const salvo = JSON.parse(fs.readFileSync(ARQUIVO, 'utf8'));
  if (salvo.motor) motor.carregar(salvo.motor);
  if (salvo.tiktok) { tk.usuario = salvo.tiktok.usuario || ''; tk.chave = tk.chave || salvo.tiktok.chave || ''; }
  log('Copa retomada de onde parou.');
} catch (_) { /* primeira vez: começa do zero */ }

let revSalva = -1;
function salvar() {
  if (motor.rev === revSalva) return;
  try {
    fs.mkdirSync(DADOS, { recursive: true });
    fs.writeFileSync(ARQUIVO + '.tmp', JSON.stringify({ motor: motor.salvar(), tiktok: { usuario: tk.usuario, chave: tk.chave } }));
    fs.renameSync(ARQUIVO + '.tmp', ARQUIVO);
    revSalva = motor.rev;
  } catch (e) { log('Não consegui salvar a copa:', e.message); }
}
setInterval(salvar, 5000);

/* ---------- arquivos do placar e do painel ---------- */
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4' };
const PASTAS = ['js', 'fontes', 'logos', 'musica'];
const SOLTOS = ['index.html', 'painel.html', 'copa.css', 'painel.css'];
const AO_VIVO = '<script>window.COPA_AO_VIVO=true</script>';

function logos() {
  const mapa = {};
  try {
    for (const f of fs.readdirSync(path.join(RAIZ, 'logos'))) {
      const ext = path.extname(f).toLowerCase(), id = path.basename(f, path.extname(f));
      if (['.png', '.webp', '.jpg', '.jpeg', '.svg'].includes(ext) && porId.has(id)) mapa[id] = 'logos/' + encodeURIComponent(f);
    }
  } catch (_) {}
  return mapa;
}

function musicas() {
  try {
    return fs.readdirSync(path.join(RAIZ, 'musica'))
      .filter(f => ['.mp3', '.ogg', '.wav', '.m4a'].includes(path.extname(f).toLowerCase()) && !f.startsWith('.'))
      .sort().map(f => 'musica/' + encodeURIComponent(f));
  } catch (_) { return []; }
}

function servir(req, res) {
  let rota;
  try { rota = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (_) { rota = '/'; }
  if (rota === '/api/estado') {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(JSON.stringify(motor.estado()));
  }
  let rel = rota === '/' ? 'index.html' : rota === '/painel' || rota === '/painel/' ? 'painel.html' : rota.replace(/^\/+/, '');
  const partes = rel.split('/');
  const pode = partes.every(p => p && !p.startsWith('.')) &&
    ((partes.length === 1 && SOLTOS.includes(rel)) || (partes.length === 2 && PASTAS.includes(partes[0])));
  const tipo = TIPOS[path.extname(rel).toLowerCase()];
  if (!pode || !tipo) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Não encontrado'); }
  fs.readFile(path.join(RAIZ, rel), (erro, dados) => {
    if (erro) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Não encontrado'); }
    if (tipo.startsWith('text/html')) dados = Buffer.from(String(dados).replace('<!--COPA_CONFIG-->', AO_VIVO));
    res.writeHead(200, { 'content-type': tipo, 'cache-control': partes[0] === 'fontes' ? 'max-age=86400' : 'no-cache' });
    res.end(dados);
  });
}

const servidor = http.createServer(servir);
const wss = new WebSocketServer({ noServer: true });

servidor.on('upgrade', (req, soquete, cabeca) => {
  let url;
  try { url = new URL(req.url, 'http://x'); } catch (_) { return soquete.destroy(); }
  if (url.pathname !== '/ws') return soquete.destroy();
  const painel = url.searchParams.get('papel') === 'painel';
  if (painel) {
    // o painel só aceita conexão vinda da própria página dele
    let origem = '';
    try { origem = new URL(req.headers.origin || '').host; } catch (_) {}
    if (!origem || origem !== req.headers.host) return soquete.destroy();
  }
  wss.handleUpgrade(req, soquete, cabeca, ws => {
    ws.painel = painel;
    ws.liberado = painel && !SENHA;
    ws.on('message', bruto => { if (ws.painel) recado(ws, bruto); });
    ws.on('error', () => {});
    mandar(ws, { t: 'ola', logos: logos(), musicas: musicas() });
    mandar(ws, { t: 'estado', e: motor.estado() });
    if (painel) mandar(ws, infoPainel(ws));
  });
});

function mandar(ws, obj) { if (ws.readyState === 1) ws.send(JSON.stringify(obj)); }

let sujo = false, ultimoEnvio = 0;
motor.aoMudar = () => { sujo = true; };
setInterval(() => {
  motor.tique();
  const t = Date.now();
  if (!sujo && t - ultimoEnvio < 4000) return; // sem novidade, manda só de vez em quando, para acertar o relógio
  sujo = false;
  ultimoEnvio = t;
  if (!wss.clients.size) return;
  const txt = JSON.stringify({ t: 'estado', e: motor.estado() });
  for (const ws of wss.clients) if (ws.readyState === 1) ws.send(txt);
}, 125);

/* ---------- painel ---------- */
function enderecos() {
  const lista = [];
  const redes = os.networkInterfaces();
  for (const nome of Object.keys(redes)) for (const r of redes[nome] || []) if (r.family === 'IPv4' && !r.internal) lista.push(r.address);
  return lista;
}
function infoPainel(ws) {
  return {
    t: 'painel', liberado: ws.liberado, pedeSenha: !!SENHA, simulando: !!simulacao, rede: REDE, porta: PORTA, ips: REDE ? enderecos() : [],
    tiktok: { usuario: tk.usuario, estado: tk.estado, msg: tk.msg, temChave: !!tk.chave, publico: tk.publico, presentes: tk.presentes || 0 },
    fila: motor.fila(),
  };
}
function avisarPainel() { for (const ws of wss.clients) if (ws.painel) mandar(ws, infoPainel(ws)); }

let simulacao = null, sim = null, numTeste = 0;
function recado(ws, bruto) {
  let d;
  try { d = JSON.parse(String(bruto)); } catch (_) { return; }
  if (!d || typeof d !== 'object') return;
  if (d.c === 'entrar') { ws.liberado = !SENHA || d.senha === SENHA; return mandar(ws, infoPainel(ws)); }
  if (!ws.liberado) return mandar(ws, infoPainel(ws));
  switch (d.c) {
    case 'cmd': motor.comando(String(d.nome || ''), d.dados && typeof d.dados === 'object' ? d.dados : {}); break;
    case 'tiktok':
      tk.usuario = String(d.usuario || '').trim().replace(/^.*@/, '').replace(/[/?].*$/, '').slice(0, 40);
      if (typeof d.chave === 'string') tk.chave = d.chave.trim().slice(0, 200);
      revSalva = -1;
      if (tk.usuario) ligarTikTok(); else desligarTikTok('Informe o seu @ do TikTok.');
      break;
    case 'desconectar': desligarTikTok(''); break;
    case 'simular':
      if (d.ligado && !simulacao) { sim = sim || Simulador.criar(motor, TIMES); simulacao = setInterval(() => sim.passo(), 280); }
      else if (!d.ligado && simulacao) { clearInterval(simulacao); simulacao = null; }
      break;
    case 'teste': { // um presente de mentira, para conferir a tela
      const t = porId.get(d.time);
      if (!t) break;
      const u = { id: 'teste-' + (numTeste++ % 6), nome: String(d.nome || 'Teste').slice(0, 30) };
      const mimo = motor.resumo().presentes[t.id];
      if (mimo && !d.grande) motor.presente(u, { qtd: Number(d.qtd) || 1, moedas: mimo.moedas, nome: mimo.api || mimo.nome, id: mimo.id || undefined });
      else { // sem presente do time (ou teste de presente grande): escolhe o time pelo chat
        motor.chat(u, t.apelidos.find(a => !a.fraco).a);
        motor.presente(u, { qtd: Number(d.qtd) || 1, moedas: d.grande ? 100 : 1, nome: d.grande ? 'Mãos em coração' : 'Rosa' });
      }
      break;
    }
    default: return;
  }
  avisarPainel();
}

/* ---------- TikTok ---------- */
const leitor = criarLeitorDePresentes();
setInterval(leitor.faxina, 30000);
const presentesVistos = new Set();
function presenteTikTok(d) {
  const p = leitor.ler(d);
  if (p && !presentesVistos.has(p.id + p.nome)) { // uma linha por presente diferente, para saber o que o TikTok manda
    presentesVistos.add(p.id + p.nome);
    log(`Presente recebido: ${p.nome} (número ${p.id || '?'}, ${p.moedas} moedas, ${p.icone ? 'com figura' : 'SEM figura'})`);
  }
  if (p) motor.presente(p.u, { qtd: p.qtd, moedas: p.moedas, nome: p.nome, id: p.id, icone: p.icone });
}

function explicar(e) {
  const nome = (e && e.constructor && e.constructor.name) || '', msg = String((e && e.message) || e || '');
  if (/offline/i.test(nome) || /isn't online|not online|offline/i.test(msg)) return `@${tk.usuario} não está ao vivo agora. Assim que a live abrir, eu conecto sozinho.`;
  if (/rate.?limit/i.test(nome + msg)) return 'O serviço de conexão pediu uma pausa (muitas tentativas). Tento de novo em instantes; se repetir, cadastre uma chave grátis em eulerstream.com e cole no painel.';
  if (/not found|user_not_found|19881007/i.test(msg)) return `Não achei o perfil @${tk.usuario}. Confira o nome.`;
  if (/ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|network|socket hang up/i.test(msg)) return 'Sem resposta do TikTok (confira a internet deste computador). Tento de novo em instantes.';
  return 'Não consegui conectar: ' + msg.split('\n')[0].slice(0, 160);
}

function desligarTikTok(msg) {
  tk.quer = false;
  clearTimeout(tk.relogio);
  const con = tk.con;
  tk.con = null;
  if (con) Promise.resolve().then(() => con.disconnect()).catch(() => {});
  tk.estado = 'desligado';
  tk.msg = msg || '';
  avisarPainel();
}

function tentarDeNovo() {
  if (!tk.quer) return;
  clearTimeout(tk.relogio);
  const espera = Math.min(60, 6 * Math.pow(2, Math.min(tk.tentativa++, 4)));
  tk.relogio = setTimeout(ligarTikTok, espera * 1000);
}

async function ligarTikTok() {
  clearTimeout(tk.relogio);
  const velha = tk.con;
  tk.con = null;
  if (velha) Promise.resolve().then(() => velha.disconnect()).catch(() => {});
  tk.quer = true;
  tk.estado = 'conectando';
  tk.msg = `Procurando a live de @${tk.usuario}…`;
  avisarPainel();
  let lib;
  try { lib = await import('tiktok-live-connector'); }
  catch (e) { tk.quer = false; tk.estado = 'erro'; tk.msg = 'Falta instalar a conexão com o TikTok: rode "npm install" na pasta copa/servidor.'; return avisarPainel(); }
  const { TikTokLiveConnection, WebcastEvent, ControlEvent } = lib;
  const opc = { enableExtendedGiftInfo: true, processInitialData: false };
  if (tk.chave) opc.apiKey = tk.chave;
  let con;
  try { con = new TikTokLiveConnection(tk.usuario, opc); }
  catch (e) { tk.estado = 'erro'; tk.msg = explicar(e); return avisarPainel(); }
  tk.con = con;
  const minha = () => tk.con === con;
  con.on(WebcastEvent.CHAT, d => { if (!minha()) return; const u = pessoa(d.user); if (u) motor.chat(u, d.comment || d.content || ''); });
  con.on(WebcastEvent.GIFT, d => { if (minha()) presenteTikTok(d); });
  con.on(WebcastEvent.LIKE, d => { if (!minha()) return; const u = pessoa(d.user); if (u) motor.curtida(u, Number(d.likeCount || d.count) || 1); });
  con.on(WebcastEvent.ROOM_USER, d => { if (minha()) tk.publico = Number(d.viewerCount || d.total) || tk.publico; });
  con.on(WebcastEvent.STREAM_END, () => { if (!minha()) return; tk.estado = 'conectando'; tk.msg = 'A live terminou. Quando abrir outra, eu conecto sozinho.'; avisarPainel(); tentarDeNovo(); });
  con.on(ControlEvent.DISCONNECTED, () => { if (!minha() || !tk.quer || tk.estado !== 'conectado') return; tk.estado = 'conectando'; tk.msg = 'A conexão caiu. Tentando de novo…'; avisarPainel(); tentarDeNovo(); });
  con.on(ControlEvent.ERROR, e => log('Aviso do TikTok:', (e && (e.info || (e.exception && e.exception.message))) || e));
  try {
    const sala = await con.connect();
    if (!minha()) return;
    tk.estado = 'conectado';
    tk.tentativa = 0;
    tk.msg = `Conectado à live de @${tk.usuario}` + (sala && sala.roomId ? ` (sala ${sala.roomId})` : '');
    log(tk.msg);
    // a lista de presentes desta live: é dela que saem os presentes dos times, já com as figuras
    let lista = presentesDaSala((sala && sala.availableGifts) || con.availableGifts);
    if (!lista.length) { // o TikTok não mandou na conexão: pede de novo
      try { lista = presentesDaSala(await con.fetchAvailableGifts()); }
      catch (e) { log('Lista de presentes da live indisponível:', String((e && e.message) || e).split('\n')[0].slice(0, 160)); }
    }
    tk.presentes = lista.length;
    if (lista.length) { motor.comando('presentesDaLive', { lista }); log(`Presentes da live: ${lista.length}.`); }
    else log('O TikTok não mandou a lista de presentes; sigo com a lista gravada.');
  } catch (e) {
    if (!minha()) return;
    tk.estado = 'erro';
    tk.msg = explicar(e);
    log(tk.msg);
    tentarDeNovo();
  }
  avisarPainel();
}

/* ---------- liga ---------- */
function fechar() { salvar(); process.exit(0); }
process.on('SIGINT', fechar);
process.on('SIGTERM', fechar);

servidor.on('error', e => {
  if (e.code === 'EADDRINUSE') console.error(`\nA porta ${PORTA} já está em uso. Feche a outra janela da copa, ou rode com outra porta (PORTA=3001 npm start).\n`);
  else console.error(e);
  process.exit(1);
});
servidor.listen(PORTA, REDE ? '0.0.0.0' : '127.0.0.1', () => {
  console.log('\n  COPA DAS TORCIDAS no ar\n');
  console.log(`  Painel de controle   http://localhost:${PORTA}/painel`);
  console.log(`  Placar para a live   http://localhost:${PORTA}/      (fonte de navegador, 1080 x 1920)`);
  if (REDE) for (const ip of enderecos()) console.log(`  Painel pelo celular  http://${ip}:${PORTA}/painel`);
  console.log('\n  Deixe esta janela aberta durante a live. Para fechar: Ctrl+C.\n');
  if (ABRIR) abrirNavegador(`http://localhost:${PORTA}/painel`);
  if (tk.usuario) ligarTikTok();
});

function abrirNavegador(endereco) {
  const { spawn } = require('child_process');
  const [prog, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', endereco]]
    : process.platform === 'darwin' ? ['open', [endereco]] : ['xdg-open', [endereco]];
  try {
    const p = spawn(prog, args, { stdio: 'ignore', detached: true });
    p.on('error', () => {}); // sem navegador para abrir: segue a vida, o endereço está na tela
    p.unref();
  } catch (_) {}
}
