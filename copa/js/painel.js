/* Copa das Torcidas — painel de controle.
   Conversa com o servidor por WebSocket: conecta a live, começa e pausa a copa,
   muda a configuração e manda presentes de teste. Não guarda nada no navegador. */
(() => {
'use strict';

const { TIMES, LIGAS, limpar } = CopaTimes;
const { nomeDaRodada } = CopaMotor;
const Esc = CopaEscudos;
const porId = new Map(TIMES.map(t => [t.id, t]));
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => (Number(n) || 0).toLocaleString('pt-BR');

if (!window.COPA_AO_VIVO) { // aberto sem o servidor (por exemplo, direto do arquivo)
  $('#sem-servidor').hidden = false;
  $('#p-servidor').textContent = 'Sem servidor';
  $('#p-servidor').dataset.e = 'erro';
  return;
}

let ws = null, E = null, P = null, desvio = 0;
let cfgLida = false, fixos = [], revJogos = '';
let foraDaFila = new Set(), filaVista = '';
let arquivosMusica = [], musicaAqui = false;

const enviar = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
const cmd = (nome, dados) => enviar({ c: 'cmd', nome, dados: dados || {} });

function ligar() {
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws?papel=painel');
  ws.onopen = () => { $('#p-servidor').textContent = 'Servidor ligado'; $('#p-servidor').dataset.e = 'ok'; };
  ws.onmessage = m => {
    let d;
    try { d = JSON.parse(m.data); } catch (_) { return; }
    if (d.t === 'ola') { Esc.logos = d.logos || {}; arquivosMusica = d.musicas || []; }
    else if (d.t === 'estado') { E = d.e; desvio = E.agora - Date.now(); copa(); }
    else if (d.t === 'painel') { P = d; painel(); }
  };
  ws.onclose = () => {
    $('#p-servidor').textContent = 'Servidor desligado';
    $('#p-servidor').dataset.e = 'erro';
    setTimeout(ligar, 1500);
  };
  ws.onerror = () => { try { ws.close(); } catch (_) {} };
}

/* botão que pede um segundo clique antes de fazer algo sem volta */
function comCerteza(botao, fazer) {
  const rotulo = botao.textContent;
  let relogio = null;
  botao.addEventListener('click', () => {
    if (botao.classList.contains('certeza')) {
      clearTimeout(relogio);
      botao.classList.remove('certeza');
      botao.textContent = rotulo;
      return fazer();
    }
    botao.classList.add('certeza');
    botao.textContent = 'Clique de novo para confirmar';
    relogio = setTimeout(() => { botao.classList.remove('certeza'); botao.textContent = rotulo; }, 3500);
  });
}

/* ---------- conexão com o TikTok e testes ---------- */
function painel() {
  $('#senha').hidden = P.liberado;
  $('#tudo').hidden = !P.liberado;
  if (!P.liberado) return;
  const t = P.tiktok, campo = $('#tk-usuario');
  if (document.activeElement !== campo && t.usuario && !campo.value) campo.value = '@' + t.usuario;
  const est = $('#tk-estado');
  est.dataset.e = t.estado;
  est.textContent = t.msg || { desligado: 'Desconectado.', conectando: 'Conectando…', conectado: 'Conectado.', erro: 'Não conectou.' }[t.estado] || '';
  if (t.estado === 'conectado' && t.publico) est.textContent += ` · ${num(t.publico)} assistindo`;
  $('#tk-desligar').disabled = t.estado === 'desligado';
  $('#tk-temchave').textContent = t.temChave ? 'Já existe uma chave salva.' : '';
  const sim = $('#b-simular');
  sim.classList.toggle('ligado', P.simulando);
  sim.textContent = P.simulando ? 'Desligar torcida de mentira' : 'Ligar torcida de mentira';
  $('#l-placar').value = `http://localhost:${P.porta}/`;
  $('#l-rede').innerHTML = P.rede && P.ips.length
    ? 'Painel pelo celular (mesma rede Wi-Fi): ' + P.ips.map(ip => `<b>http://${esc(ip)}:${P.porta}/painel</b>`).join(' ou ')
    : 'Para controlar pelo celular, feche o servidor e abra de novo com <code>npm run rede</code> (ou <b>iniciar-rede.bat</b>).';
  desenharFila();
  const quadro = $('#previa');
  if (!quadro.src && getComputedStyle(quadro.closest('.lateral')).display !== 'none') quadro.src = './?previa=1';
}

$('#tk-form').addEventListener('submit', ev => {
  ev.preventDefault();
  enviar({ c: 'tiktok', usuario: $('#tk-usuario').value, chave: $('#tk-chave').value || undefined });
  $('#tk-chave').value = '';
});
$('#tk-desligar').addEventListener('click', () => enviar({ c: 'desconectar' }));
$('#senha-form').addEventListener('submit', ev => { ev.preventDefault(); enviar({ c: 'entrar', senha: $('#senha-campo').value }); });
$('#b-simular').addEventListener('click', () => enviar({ c: 'simular', ligado: !(P && P.simulando) }));
$('#teste').addEventListener('submit', ev => {
  ev.preventDefault();
  enviar({ c: 'teste', time: $('#t-time').value, qtd: Number($('#t-qtd').value) || 1, nome: 'Teste' });
});
$('#t-grande').addEventListener('click', () => enviar({ c: 'teste', time: $('#t-time').value, qtd: 1, grande: true, nome: 'Teste' }));

/* presentes que vão para os times: clique tira ou devolve */
function desenharFila() {
  if (!P || !P.fila) return;
  const chave = JSON.stringify(P.fila) + [...foraDaFila].join();
  if (chave === filaVista) return;
  filaVista = chave;
  $('#fila-fonte').textContent = P.fila.daLive
    ? `Usando a lista de presentes da sua live (${P.tiktok.presentes} presentes), com as figuras de verdade.`
    : 'Usando a lista gravada da tela de presentes. Ao conectar à live, entra a lista de verdade, com as figuras.';
  $('#fila').innerHTML = P.fila.lista.map(p => {
    const fig = p.icone ? `<img src="${esc(p.icone)}" alt="" referrerpolicy="no-referrer">` : esc(p.emoji || '🎁');
    return `<button type="button" class="ficha${foraDaFila.has(limpar(p.nome)) ? ' fora' : ''}" data-mimo="${esc(p.nome)}"><span class="fig">${fig}</span>${esc(p.nome)} <small>${p.moedas}</small></button>`;
  }).join('');
}
$('#fila').addEventListener('click', ev => {
  const b = ev.target.closest('[data-mimo]');
  if (!b) return;
  const k = limpar(b.dataset.mimo);
  if (foraDaFila.has(k)) foraDaFila.delete(k); else foraDaFila.add(k);
  desenharFila();
});

$('#l-copiar').addEventListener('click', () => {
  const campo = $('#l-placar');
  campo.select();
  const ok = () => { $('#l-copiar').textContent = 'Copiado'; setTimeout(() => { $('#l-copiar').textContent = 'Copiar'; }, 1500); };
  if (navigator.clipboard) navigator.clipboard.writeText(campo.value).then(ok, () => {});
  else if (document.execCommand('copy')) ok();
});

/* ---------- a copa agora ---------- */
const FASES = { espera: 'Parada', inscricao: 'Inscrições', sorteio: 'Sorteio', jogo: 'Jogo', prorrogacao: 'Gol de ouro', resultado: 'Resultado', chave: 'Chaveamento', campeao: 'Campeão' };

function copa() {
  const e = E, c = e.copa;
  const n = c && c.rodada >= 0 ? c.rodadas[c.rodada].length : 0;
  const emJogo = e.fase === 'jogo' || e.fase === 'prorrogacao' || e.fase === 'resultado';
  $('#a-fase').textContent = (emJogo ? nomeDaRodada(n) + (e.fase === 'jogo' ? '' : ' · ' + FASES[e.fase].toLowerCase()) : FASES[e.fase]) + (e.pausado ? ' (pausada)' : '');
  $('#a-copa').textContent = e.numero ? 'nº ' + e.numero : '—';
  $('#a-torc').textContent = num(e.torcedores);
  const parada = e.fase === 'espera';
  $('#b-iniciar').hidden = !parada;
  $('#b-sortear').hidden = e.fase !== 'inscricao';
  for (const id of ['#b-pausar', '#b-avancar', '#b-mais', '#b-menos', '#b-encerrar']) $(id).disabled = parada;
  $('#b-pausar').textContent = e.pausado ? 'Continuar' : 'Pausar';
  $('#b-pausar').classList.toggle('ligado', e.pausado);

  // jogos da rodada, com botões para dar gol na mão
  const lista = emJogo && c ? c.rodadas[c.rodada] : [];
  const chave = JSON.stringify(lista.map(j => [j.a, j.b, j.pa, j.pb, j.est, j.v]));
  if (chave !== revJogos) {
    revJogos = chave;
    $('#a-jogos').innerHTML = lista.map(j => {
      const a = porId.get(j.a), b = porId.get(j.b), aberto = j.est === 'vivo' || j.est === 'ouro';
      const mais = (t, q) => `<button class="b mais${q === 5 ? ' cinco' : ''}" data-time="${t.id}" data-pts="${q}" ${aberto ? '' : 'disabled'} title="${q} gol para ${esc(t.nome)}">+${q}</button>`;
      return `<div class="jg${j.est === 'fim' ? ' fim' : ''}">` +
        `<div class="lado casa${j.v === 'b' ? ' perdeu' : ''}">${mais(a, 5)}${mais(a, 1)}<span class="nome">${esc(a.nome)}</span><span class="esc">${Esc.html(a)}</span></div>` +
        `<span class="pl">${num(j.pa)} × ${num(j.pb)}${j.pen ? ` <small>(${j.pen[0]}×${j.pen[1]})</small>` : ''}</span>` +
        `<div class="lado fora${j.v === 'a' ? ' perdeu' : ''}"><span class="esc">${Esc.html(b)}</span><span class="nome">${esc(b.nome)}</span>${mais(b, 1)}${mais(b, 5)}</div></div>`;
    }).join('');
    // times para o presente de teste: os que estão em campo, ou todos da copa
    const ids = lista.length ? lista.flatMap(j => [j.a, j.b]) : (c ? c.times : TIMES.filter(t => t.peso >= 4).map(t => t.id));
    const sel = $('#t-time'), antes = sel.value;
    sel.innerHTML = ids.map(id => `<option value="${id}">${esc(porId.get(id).nome)}</option>`).join('');
    if (ids.includes(antes)) sel.value = antes;
  }

  const tit = Object.keys(e.titulos).sort((x, y) => e.titulos[y] - e.titulos[x]);
  $('#titulos').innerHTML = tit.length
    ? tit.map(id => `<span class="ficha parada"><span class="esc">${Esc.html(porId.get(id))}</span>${esc((porId.get(id) || {}).nome || id)} <b>${e.titulos[id]}</b></span>`).join('')
    : '<span class="nota">Nenhuma copa terminou ainda.</span>';

  if (!cfgLida) { cfgLida = true; lerCfg(e.cfg); }
  if (document.activeElement !== $('#f-vol2')) $('#f-vol2').value = e.cfg.volumeMusica;
  CopaMusica.volume(e.cfg.volumeMusica / 100);
  relogio();
}

function relogio() {
  if (!E) return;
  const ms = E.pausado ? E.restante : (E.fimEm == null ? null : E.fimEm - (Date.now() + desvio));
  if (ms == null) return void ($('#a-tempo').textContent = '--:--');
  const s = Math.ceil(Math.max(0, ms) / 1000);
  $('#a-tempo').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
setInterval(relogio, 250);

$('#b-iniciar').addEventListener('click', () => cmd('iniciar'));
$('#b-sortear').addEventListener('click', () => cmd('sortear'));
$('#b-pausar').addEventListener('click', () => cmd(E && E.pausado ? 'continuar' : 'pausar'));
$('#b-avancar').addEventListener('click', () => cmd('avancar'));
$('#b-mais').addEventListener('click', () => cmd('tempo', { seg: 30 }));
$('#b-menos').addEventListener('click', () => cmd('tempo', { seg: -30 }));
comCerteza($('#b-encerrar'), () => cmd('encerrar'));
comCerteza($('#b-zt'), () => cmd('zerarTitulos'));
comCerteza($('#b-zr'), () => cmd('zerarRanking'));
$('#a-jogos').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-time]');
  if (b) cmd('pontos', { time: b.dataset.time, pts: Number(b.dataset.pts) });
});

/* ---------- configuração ---------- */
$('#f-ligas').innerHTML = LIGAS.map(l =>
  `<label class="ficha" for="f-liga-${l.id}"><input type="checkbox" id="f-liga-${l.id}" value="${l.id}"> ${esc(l.nome)} <small>${TIMES.filter(t => t.liga === l.id).length}</small></label>`).join('');

function lerCfg(c) {
  $('#f-titulo').value = c.titulo;
  $('#f-tamanho').value = c.tamanho;
  $('#f-insc').value = c.inscricaoSeg;
  $('#f-jogo').value = c.jogoSeg;
  $('#f-final').value = c.finalSeg;
  $('#f-prorr').value = c.prorrogacaoSeg;
  $('#f-pontos').value = c.pontos;
  $('#f-curtidas').value = c.curtidasPorGol;
  $('#f-ranking').value = c.ranking;
  $('#f-auto').checked = c.novaCopaAuto;
  $('#f-bonus').checked = c.bonus;
  $('#f-chat').value = c.chatPontos;
  $('#f-chatint').value = c.chatIntervaloSeg;
  $('#f-mimo').checked = c.presenteDoTime;
  $('#f-preco').value = c.precoPresente;
  foraDaFila = new Set(c.semPresente);
  desenharFila();
  for (const l of LIGAS) $('#f-liga-' + l.id).checked = !c.ligas.length || c.ligas.includes(l.id);
  fixos = c.fixos.slice();
  desenharFixos();
}

function desenharFixos() {
  $('#f-fixos').innerHTML = fixos.length
    ? fixos.map(id => `<button type="button" class="ficha on" data-tira="${id}" title="Tirar a vaga garantida"><span class="esc">${Esc.html(porId.get(id))}</span>${esc(porId.get(id).nome)} ×</button>`).join('')
    : '<span class="nota">Nenhum. A copa é montada pelos votos do chat e, se sobrar vaga, por sorteio.</span>';
  buscar();
}
function buscar() {
  const q = limpar($('#f-busca').value);
  const achados = q.length < 2 ? [] : TIMES.filter(t => !fixos.includes(t.id) && t.apelidos.some(a => a.a.includes(q))).slice(0, 12);
  $('#f-achados').innerHTML = achados.map(t => `<button type="button" class="ficha" data-poe="${t.id}"><span class="esc">${Esc.html(t)}</span>${esc(t.nome)} +</button>`).join('');
}
$('#f-busca').addEventListener('input', buscar);
$('#cfg').addEventListener('click', ev => {
  const poe = ev.target.closest('[data-poe]'), tira = ev.target.closest('[data-tira]');
  if (poe && fixos.length < 32) { fixos.push(poe.dataset.poe); $('#f-busca').value = ''; desenharFixos(); }
  if (tira) { fixos = fixos.filter(id => id !== tira.dataset.tira); desenharFixos(); }
});
$('#cfg').addEventListener('submit', ev => {
  ev.preventDefault();
  cmd('cfg', {
    titulo: $('#f-titulo').value, tamanho: Number($('#f-tamanho').value),
    inscricaoSeg: Number($('#f-insc').value), jogoSeg: Number($('#f-jogo').value), finalSeg: Number($('#f-final').value),
    prorrogacaoSeg: Number($('#f-prorr').value), pontos: $('#f-pontos').value, curtidasPorGol: Number($('#f-curtidas').value),
    chatPontos: Number($('#f-chat').value), chatIntervaloSeg: Number($('#f-chatint').value),
    bonus: $('#f-bonus').checked, presenteDoTime: $('#f-mimo').checked, precoPresente: Number($('#f-preco').value) || 1, semPresente: [...foraDaFila],
    ranking: $('#f-ranking').value, novaCopaAuto: $('#f-auto').checked,
    ligas: LIGAS.filter(l => $('#f-liga-' + l.id).checked).map(l => l.id), fixos,
  });
  const aviso = $('#cfg-aviso'), antes = aviso.textContent;
  aviso.textContent = 'Salvo.';
  setTimeout(() => { aviso.textContent = antes; if (E) lerCfg(E.cfg); }, 1400);
});

/* ---------- música de fundo: toca neste painel, depois do clique no botão ---------- */
function pintarMusica() {
  const b = $('#b-musica');
  b.classList.toggle('ligado', musicaAqui);
  b.textContent = musicaAqui ? '♪ Música ligada' : '♪ Ligar música';
  b.title = musicaAqui ? 'Clique para desligar' : 'Clique para ligar a música de fundo da live';
}
$('#b-musica').addEventListener('click', () => {
  musicaAqui = !musicaAqui;
  if (musicaAqui) { CopaMusica.volume(Number($('#f-vol2').value) / 100); CopaMusica.ligar(arquivosMusica); CopaMusica.desbloquear(); }
  else CopaMusica.desligar();
  pintarMusica();
});
$('#f-vol2').addEventListener('input', ev => CopaMusica.volume(Number(ev.target.value) / 100));
$('#f-vol2').addEventListener('change', ev => cmd('cfg', { volumeMusica: Number(ev.target.value) }));
pintarMusica();

ligar();
})();
