/* Copa das Torcidas — o placar que vai para a live.
   Só desenha: recebe o estado pronto do motor (pelo servidor, ao vivo, ou de um motor
   local com torcida de mentira, na demonstração) e mostra inscrições, jogos,
   chaveamento, campeão, ranking de doadores e o lance a lance. */
(() => {
'use strict';

const { TIMES } = CopaTimes;
const { nomeDaRodada } = CopaMotor;
const Esc = CopaEscudos;
const porId = new Map(TIMES.map(t => [t.id, t]));
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => (Number(n) || 0).toLocaleString('pt-BR');
const plural = (n, um, varios) => `${num(n)} ${n === 1 ? um : varios}`;
const qs = new URLSearchParams(location.search);
const AO_VIVO = !!window.COPA_AO_VIVO && !qs.has('demo');

const palco = $('#palco'), miolo = $('#miolo');
const TACA = '<svg viewBox="0 0 64 64"><path d="M18 6h28v6h10c0 12-5 19-13 20-2 5-5 8-8 9v7h7a3 3 0 0 1 3 3v7H19v-7a3 3 0 0 1 3-3h7v-7c-3-1-6-4-8-9C13 31 8 24 8 12h10zm0 12h-4c.8 4 2.200 6.600 4.600 8-.4-2.500-.6-5.200-.6-8zm28 0c0 2.800-.2 5.500-.6 8 2.400-1.400 3.800-4 4.600-8z"/></svg>';
const VISTAS = { espera: 'espera', inscricao: 'insc', sorteio: 'chave', chave: 'chave', jogo: 'jogos', prorrogacao: 'jogos', resultado: 'jogos', campeao: 'campeao' };

let E = null;          // último estado recebido
let desvio = 0;        // relógio do servidor menos o relógio daqui
let ultimoEv = 0, primeira = true, vistaAtual = '';
const feito = { jogos: '', insc: '', chave: '', campeao: '', doadores: '', espera: '' };

/* ---------- palco: escala para caber na janela ---------- */
function ajustar() {
  const s = Math.min(innerWidth / 1080, innerHeight / 1920) || 1;
  palco.style.transform = `translate(-50%,-50%) scale(${s})`;
}
addEventListener('resize', ajustar);
ajustar();

/* encolhe a letra até o texto caber na largura que tem */
function caber(el) {
  if (!el) return;
  el.style.fontSize = '';
  const larg = el.clientWidth, tem = el.scrollWidth;
  if (!larg || tem <= larg + 1) return;
  const base = parseFloat(getComputedStyle(el).fontSize);
  el.style.fontSize = Math.max(base * 0.5, base * larg / tem * 0.98) + 'px';
}
function texto(sel, txt, ajusta) {
  const el = typeof sel === 'string' ? $(sel) : sel;
  if (el.textContent === txt) return;
  el.textContent = txt;
  if (ajusta) caber(el);
}

/* a figura do presente: a do TikTok quando o servidor já sabe qual é; senão, um emoji parecido */
function figura(p) {
  const e = esc(p.emoji || '🎁');
  return p.icone ? `<img src="${esc(p.icone)}" alt="" referrerpolicy="no-referrer" data-e="${e}" onerror="this.replaceWith(this.dataset.e)">` : e;
}

function rosto(p) {
  const nome = String(p.nome || '?');
  const letra = (nome.match(/[a-z0-9À-ÿ]/i) || ['?'])[0];
  let h = 0;
  for (let i = 0; i < nome.length; i++) h = (h * 31 + nome.charCodeAt(i)) % 360;
  const foto = p.foto ? `<img src="${esc(p.foto)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  return `<span class="rosto" style="background:hsl(${h},52%,36%)">${esc(letra)}${foto}</span>`;
}

/* ---------- barra de cima ---------- */
function cabecalho(e) {
  texto('#titulo', e.cfg.titulo, true);
  texto('#edicao', e.numero ? 'Copa nº ' + e.numero : 'Copa das torcidas');
  texto('#regra', e.cfg.pontos === 'moedas' ? '1 moeda = 1 gol' : 'Cada presente = 1 gol');
  // recados da faixa amarela: revezam a cada poucos segundos
  const jogando = (e.fase === 'jogo' || e.fase === 'prorrogacao') && e.copa && Object.keys(e.copa.presentes || {}).length > 0;
  const lista = [jogando ? 'Mande o presente ao lado do escudo do seu time' : 'Digite o nome do seu time no chat'];
  if (e.cfg.chatPontos > 0) lista.push(e.cfg.chatPontos === 1 ? 'Comentar no chat também vale gol para o seu time' : `Cada comentário no chat vale ${e.cfg.chatPontos} gols para o seu time`);
  if (e.cfg.pontos === 'moedas') lista.push(e.cfg.bonus ? 'Presente maior vale mais: 100+ moedas 1,5× · 1000+ 2×' : 'Presente maior vale mais gols para o seu time');
  if (lista.join('|') !== recados.join('|')) { recados = lista; recadoVez = 0; texto('#recado', recados[0], true); }
  const c = e.copa;
  const n = c && c.rodada >= 0 ? c.rodadas[c.rodada].length : 0;
  const rodada = n === 1 ? 'Grande final' : nomeDaRodada(n);
  let etapa = 'Em instantes', sit = 'Aguarde', cls = '';
  if (e.fase === 'inscricao') { etapa = 'Inscrições'; sit = 'Vote no chat'; cls = 'vivo'; }
  else if (e.fase === 'sorteio') { etapa = 'Sorteio'; sit = 'Chaves definidas'; }
  else if (e.fase === 'jogo') { etapa = rodada; sit = 'Ao vivo'; cls = 'vivo'; }
  else if (e.fase === 'prorrogacao') { etapa = rodada; sit = 'Gol de ouro'; cls = 'ouro'; }
  else if (e.fase === 'resultado') { etapa = rodada; sit = 'Fim de jogo'; }
  else if (e.fase === 'chave' && c) { const prox = c.rodadas[c.rodada + 1]; etapa = 'Chaveamento'; sit = 'A seguir: ' + (prox && prox.length === 1 ? 'final' : nomeDaRodada(prox ? prox.length : 0).toLowerCase()); }
  else if (e.fase === 'campeao') { etapa = 'Campeão'; sit = 'Fim da copa'; }
  if (e.pausado) { sit = 'Pausado'; cls = ''; }
  texto('#etapa', etapa, true);
  const s = $('#situacao');
  texto(s, sit);
  s.className = cls;

  const total = c ? c.rodadas.length : Math.round(Math.log2(e.cfg.tamanho));
  const vez = c ? c.rodada : -1;
  const acabou = e.fase === 'resultado' || e.fase === 'chave' || e.fase === 'campeao';
  let trilha = '';
  for (let i = 0; i < total; i++) trilha += `<i class="${i < vez || (i === vez && acabou) ? 'feita' : i === vez ? 'vez' : ''}"></i>`;
  const tr = $('#trilha');
  if (tr.innerHTML !== trilha) tr.innerHTML = trilha;
}

let recados = [], recadoVez = 0;
setInterval(() => {
  if (recados.length < 2) return;
  recadoVez = (recadoVez + 1) % recados.length;
  const el = $('#recado');
  texto(el, recados[recadoVez], true);
  if (el.animate) el.animate([{ opacity: 0, transform: 'translateY(60%)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'ease-out' });
}, 5500);

function relogio() {
  const e = E;
  if (!e) return;
  let ms = e.pausado ? e.restante : (e.fimEm == null ? null : e.fimEm - (Date.now() + desvio));
  const box = $('#relogio');
  let txt = '--:--', seg = null;
  if (ms != null) {
    ms = Math.max(0, ms);
    seg = Math.ceil(ms / 1000);
    txt = String(Math.floor(seg / 60)).padStart(2, '0') + ':' + String(seg % 60).padStart(2, '0');
  }
  texto('#tempo', txt);
  $('#tempo-barra').style.transform = `scaleX(${ms == null || !e.duracao ? 0 : Math.min(1, ms / e.duracao)})`;
  const corre = !e.pausado && (e.fase === 'jogo' || e.fase === 'prorrogacao' || e.fase === 'inscricao');
  box.classList.toggle('urgente', corre && seg != null && seg <= 10 && seg > 0);
  box.classList.toggle('parado', !!e.pausado || ms == null);
}
setInterval(relogio, 100);

function trocarVista(v) {
  if (v === vistaAtual) return;
  vistaAtual = v;
  for (const s of miolo.children) s.classList.toggle('on', s.id === 'v-' + v);
}

/* ---------- espera ---------- */
function espera(e) {
  if (feito.espera === e.cfg.titulo) return;
  feito.espera = e.cfg.titulo;
  $('#v-espera').innerHTML = `<div class="espera">${TACA}<h2>${esc(e.cfg.titulo)}</h2>` +
    `<p>A copa já vai começar</p><p><b>Digite o nome do seu time no chat</b></p></div>`;
}

/* ---------- inscrições ---------- */
function inscricao(e) {
  const i = e.insc;
  if (!i) return;
  const chave = JSON.stringify(i);
  if (chave === feito.insc) return;
  feito.insc = chave;
  const c4 = i.vagas >= 32, colunas = c4 ? 4 : 2, linhas = Math.ceil(i.vagas / colunas);
  const lh = Math.min(108, (miolo.clientHeight - 96 - 6 * (linhas - 1)) / linhas);
  let vagas = '';
  for (let k = 0; k < i.vagas; k++) {
    const it = i.lista[k], t = it && porId.get(it.t);
    if (!t) { vagas += `<div class="vaga vazia"><span class="nome">${c4 ? 'Vaga' : 'Vaga aberta'}</span></div>`; continue; }
    const garantido = it.fixo && !it.v;
    vagas += `<div class="vaga" style="--ca:${Esc.trio(Esc.corViva(t))}"><span class="pos">${k + 1}</span><div class="esc">${Esc.html(t)}</div>` +
      `<span class="nome">${esc(c4 ? t.sigla : t.nome)}</span><span class="v${garantido ? ' fixo' : ''}">${garantido ? 'garantido' : num(it.v)}</span></div>`;
  }
  const fora = Math.max(0, i.lista.length - i.vagas);
  $('#v-insc').innerHTML = `<div class="insc"><div class="cab"><h2>Qual é o <em>seu time?</em></h2>` +
    `<p>Os <b>${i.vagas} mais pedidos</b> entram<br><b>${plural(i.total, 'voto', 'votos')}</b>${fora ? ` · ${fora}${fora >= 6 ? '+' : ''} na briga` : ''}</p></div>` +
    `<div class="vagas${c4 ? ' c4' : ''}" style="--lh:${lh}px">${vagas}</div></div>`;
  if (!c4) for (const el of document.querySelectorAll('#v-insc .vaga .nome')) caber(el);
}

/* ---------- jogos ---------- */
const jg = { els: [] };

function htmlJogo(j, i, tam) {
  const a = porId.get(j.a), b = porId.get(j.b);
  const nome = t => esc(tam === 'xs' ? t.sigla : t.nome);
  const info = t => `<div class="info"><span class="nome">${nome(t)}</span><span class="fas"></span><span class="meta"></span><div class="craques"></div></div>`;
  // camisa clara pede uma luz mais fraca, para o nome branco continuar legível
  const luz = t => (0.62 - 0.4 * Esc.lum(Esc.corViva(t))).toFixed(2);
  // escudo e, colado nele, o presente do time
  const escudo = t => `<div class="esc">${Esc.html(t)}<span class="tacas"></span><span class="mimo-mini"></span></div>`;
  const dupla = (t, l) => `<div class="dupla">${l === 'a' ? '<div class="mimo"></div>' + escudo(t) : escudo(t) + '<div class="mimo"></div>'}</div>`;
  return `<div class="jogo t-${tam}" style="--ca:${Esc.trio(Esc.corViva(a))};--cb:${Esc.trio(Esc.corViva(b))};--la:${luz(a)};--lb:${luz(b)}">` +
    (tam === 'xl' ? '<div class="faixa-final">Grande final</div>' : '') +
    `<div class="luz a"></div><div class="luz b"></div><div class="clarao a"></div><div class="clarao b"></div>` +
    `<div class="lado a"><span class="selo"></span>${info(a)}${dupla(a, 'a')}</div>` +
    `<div class="placar"><b class="pa" data-n="1">0</b><i>×</i><b class="pb" data-n="1">0</b></div>` +
    `<div class="lado b">${dupla(b, 'b')}${info(b)}<span class="selo"></span></div>` +
    `<div class="forca"><i class="fa"></i><i class="fb"></i><u></u></div></div>`;
}

function montarJogos(lista, chave) {
  const n = lista.length;
  const tam = n >= 16 ? 'xs' : n === 8 ? 'sm' : n === 4 ? 'md' : n === 2 ? 'lg' : 'xl';
  const linhas = n >= 16 ? n / 2 : n;
  const vao = { xs: 6, sm: 6, md: 10, lg: 14, xl: 0 }[tam];
  let h = (miolo.clientHeight - vao * (linhas - 1)) / linhas;
  if (tam === 'md') h = Math.min(h, 204);
  if (tam === 'sm') h = Math.min(h, 104);
  if (tam === 'xs') h = Math.min(h, 86);
  const box = $('#v-jogos');
  box.innerHTML = `<div class="jogos${n >= 16 ? ' c2' : ''}" style="--h:${h}px;--vao:${vao}px">${lista.map((j, i) => htmlJogo(j, i, tam)).join('')}</div>`;
  jg.tam = tam;
  jg.els = [...box.querySelectorAll('.jogo')].map(root => {
    const q = s => root.querySelector(s);
    const el = { root, cache: {}, pa: q('.pa'), pb: q('.pb'), fa: q('.fa'), u: q('.forca u') };
    for (const l of ['a', 'b']) {
      el['lado' + l] = q('.lado.' + l);
      el['luz' + l] = q('.luz.' + l);
      el['clarao' + l] = q('.clarao.' + l);
      el['esc' + l] = q(`.lado.${l} .esc`);
      el['nome' + l] = q(`.lado.${l} .nome`);
      el['meta' + l] = q(`.lado.${l} .meta`);
      el['fas' + l] = q(`.lado.${l} .fas`);
      el['cra' + l] = q(`.lado.${l} .craques`);
      el['tac' + l] = q(`.lado.${l} .tacas`);
      el['selo' + l] = q(`.lado.${l} .selo`);
      el['mimo' + l] = q(`.lado.${l} .mimo`);
      el['mini' + l] = q(`.lado.${l} .mimo-mini`);
      caber(el['nome' + l]);
    }
    return el;
  });
  feito.jogos = chave;
}

function pular(el) {
  if (el.animate) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)', color: '#fff' }, { transform: 'scale(1)' }], { duration: 430, easing: 'ease-out' });
}

function atualizarJogo(el, j, e, n) {
  const c = el.cache;
  let mudouLargura = false; // placar com mais dígitos aperta os nomes: mede de novo
  for (const l of ['a', 'b']) {
    const p = l === 'a' ? j.pa : j.pb, alvo = el['p' + l];
    if (c['p' + l] !== p) {
      alvo.textContent = num(p);
      if (alvo.dataset.n !== String(String(p).length)) mudouLargura = c['p' + l] != null;
      alvo.dataset.n = String(p).length;
      if (c['p' + l] != null && p > c['p' + l]) pular(alvo);
      c['p' + l] = p;
    }
    const tacas = e.titulos[l === 'a' ? j.a : j.b] || 0;
    if (c['t' + l] !== tacas) {
      c['t' + l] = tacas;
      el['tac' + l].className = 'tacas' + (tacas ? ' tem' : '');
      el['tac' + l].innerHTML = tacas ? TACA + tacas : '';
    }
    const fas = l === 'a' ? j.fa : j.fb, cra = (l === 'a' ? j.ca : j.cb) || [];
    // linha de baixo do nome: quem mais marcou pelo time (ou o tamanho da torcida)
    // o presente do time, sempre ao lado do escudo
    const mimo = (e.copa.presentes || {})[l === 'a' ? j.a : j.b];
    const km = mimo ? mimo.nome + '|' + mimo.icone + '|' + mimo.emoji : '';
    if (c['g' + l] !== km) {
      c['g' + l] = km;
      el['mimo' + l].innerHTML = mimo ? `<span class="fig">${figura(mimo)}</span><small>${esc(mimo.nome)}</small>` : '';
      el['mini' + l].innerHTML = mimo ? figura(mimo) : '';
      el['lado' + l].classList.toggle('sem-mimo', !mimo);
      mudouLargura = true;
    }
    // nas telas grandes, a linha de baixo do nome diz qual presente mandar e o tamanho da torcida
    const fasTxt = plural(fas || 0, 'torcedor', 'torcedores');
    const linha = mimo && (jg.tam === 'lg' || jg.tam === 'xl') ? `mande <b>${esc(mimo.nome)}</b>` : esc(fasTxt);
    if (c['f' + l] !== linha) { c['f' + l] = linha; el['fas' + l].innerHTML = linha; }
    const craque = cra[0] ? `<b>★</b> ${esc(cra[0].nome)} <b>${num(cra[0].pts)}</b>` : '';
    const meta = jg.tam === 'xl' ? '' : jg.tam === 'sm' ? (mimo ? `mande <b>${esc(mimo.nome)}</b>` : craque || esc(fasTxt)) : craque;
    if (c['m' + l] !== meta) {
      c['m' + l] = meta;
      if (!(el['ate' + l] > Date.now())) el['meta' + l].innerHTML = meta;
    }
    if (jg.tam === 'xl') {
      const k = JSON.stringify(cra);
      if (c['c' + l] !== k) {
        c['c' + l] = k;
        el['cra' + l].innerHTML = cra.length ? '<h4>Quem mais marcou</h4>' + cra.map(p => `<div class="craque">${rosto(p)}<span>${esc(p.nome)}</span><b>${num(p.pts)}</b></div>`).join('') : '';
      }
    }
  }
  if (mudouLargura) { caber(el.nomea); caber(el.nomeb); }
  const lider = j.pa > j.pb ? 'a' : j.pb > j.pa ? 'b' : '';
  if (c.lider !== lider) { c.lider = lider; el.root.dataset.lider = j.est === 'fim' ? (j.v || lider) : lider; }
  const est = j.est + ':' + j.v;
  if (c.est !== est) {
    c.est = est;
    el.root.dataset.est = j.est;
    if (j.est === 'fim') el.root.dataset.lider = j.v;
    for (const l of ['a', 'b']) {
      const venceu = j.est === 'fim' && j.v === l, perdeu = j.est === 'fim' && j.v && j.v !== l;
      el['lado' + l].classList.toggle('venceu', venceu);
      el['lado' + l].classList.toggle('perdeu', !!perdeu);
      el['luz' + l].classList.toggle('perdeu', !!perdeu);
      el['selo' + l].textContent = venceu ? (j.pen ? `Pênaltis ${j.pen[0]}×${j.pen[1]}` : j.ouro ? 'Gol de ouro' : n === 1 ? 'Campeão' : 'Classificado') : '';
      caber(el['nome' + l]);
    }
  }
  const tot = j.pa + j.pb;
  const p = tot ? Math.min(94, Math.max(6, j.pa / tot * 100)) : 50;
  if (c.p !== p) { c.p = p; el.fa.style.flexBasis = p + '%'; el.u.style.left = p + '%'; }
}

function jogos(e) {
  const c = e.copa;
  if (!c || c.rodada < 0) return;
  const lista = c.rodadas[c.rodada];
  const chave = [e.numero, c.rodada, lista.length, lista.map(j => j.a + j.b).join()].join(':');
  if (chave !== feito.jogos) montarJogos(lista, chave);
  $('#v-jogos .jogos').classList.toggle('extra', e.fase === 'prorrogacao');
  lista.forEach((j, i) => atualizarJogo(jg.els[i], j, e, lista.length));
}

function animarGol(ev) {
  const el = jg.els[ev.j];
  if (!el || !el.root.animate) return;
  const l = ev.lado;
  el['clarao' + l].animate([{ opacity: 0 }, { opacity: .95, offset: .18 }, { opacity: 0 }], { duration: 950, easing: 'ease-out' });
  el['esc' + l].animate([{ transform: 'scale(1)' }, { transform: 'scale(1.2) rotate(-7deg)', offset: .3 }, { transform: 'scale(1)' }], { duration: 620, easing: 'ease-out' });
  // por alguns segundos, a linha de baixo do nome mostra quem acabou de marcar
  const meta = el['meta' + l];
  meta.textContent = ('+' + num(ev.pts) + ' ' + (ev.nome || '')).trim();
  meta.classList.add('gol');
  meta.animate([{ transform: 'scale(.7)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: .5 }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
  const ate = el['ate' + l] = Date.now() + 2300;
  setTimeout(() => {
    if (el['ate' + l] !== ate || !meta.isConnected) return;
    meta.classList.remove('gol');
    meta.innerHTML = el.cache['m' + l] || '';
  }, 2320);
  const lado = el['lado' + l];
  if (ev.pts >= 30 && !lado.querySelector('.golaco')) { // presente grande ganha faixa
    const g = document.createElement('div');
    g.className = 'golaco';
    g.innerHTML = `<b>+${num(ev.pts)}</b><span>Golaço!</span>`;
    lado.appendChild(g);
    const de = l === 'a' ? -104 : 104;
    g.animate([
      { transform: `translateX(${de}%) skewX(-14deg)` },
      { transform: 'translateX(0) skewX(0)', offset: .18 },
      { transform: 'translateX(0) skewX(0)', offset: .8 },
      { transform: `translateX(${de}%) skewX(-14deg)` },
    ], { duration: 1700, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => g.remove();
  }
}

/* ---------- chaveamento: metade de cima desce, metade de baixo sobe, final no meio ---------- */
function chave(e) {
  const c = e.copa;
  if (!c) return;
  const sorteando = e.fase === 'sorteio';
  const assin = JSON.stringify([e.numero, sorteando, c.rodada, c.rodadas.map(r => r.map(j => [j.a, j.b, j.v, j.pa, j.pb, j.est]))]);
  if (assin === feito.chave) return;
  feito.chave = assin;
  const W = miolo.clientWidth, H = miolo.clientHeight;
  const N = c.times.length, R = c.rodadas.length;
  const meio = 50;
  const nivelH = (H / 2 - meio) / R;
  const base = Math.min(W / (N / 2) * 0.66, nivelH * 0.78, 124);
  const comPlacar = nivelH >= 84;
  const nos = [];
  for (let metade = 0; metade < 2; metade++) {
    for (let k = 0; k < R; k++) {
      const qtd = Math.max(1, N / Math.pow(2, k + 1));
      for (let i = 0; i < qtd; i++) {
        let jogo, lado;
        if (k === R - 1) { jogo = c.rodadas[k][0]; lado = metade ? 'b' : 'a'; }
        else { const jr = c.rodadas[k]; jogo = jr[(metade ? jr.length / 2 : 0) + (i >> 1)]; lado = i % 2 ? 'b' : 'a'; }
        const fim = jogo.est === 'fim';
        const yRel = nivelH * (k + 0.5) - (comPlacar ? 10 : 0);
        nos.push({
          metade, k, i, id: jogo[lado],
          x: (i + 0.5) * W / qtd, y: metade ? H - yRel : yRel,
          tam: Math.min(base * (1 + k * 0.18), nivelH * 0.8, 136),
          passou: fim && jogo.v === lado, caiu: fim && jogo.v !== lado,
          pt: jogo[lado] && (fim || (k === c.rodada && jogo.est !== 'espera')) && comPlacar ? (lado === 'a' ? jogo.pa : jogo.pb) : null,
        });
      }
    }
  }
  const achar = (metade, k, i) => nos.find(n => n.metade === metade && n.k === k && n.i === i);
  let fios = '';
  for (const n of nos) {
    const sinal = n.metade ? -1 : 1;
    if (n.k === R - 1) { // do finalista até a taça
      fios += `<path class="${n.passou ? 'passou' : ''}" d="M${n.x} ${n.y + sinal * n.tam / 2} V${H / 2 - sinal * meio * 0.9}"/>`;
    }
    if (n.k === 0) continue;
    for (const f of [achar(n.metade, n.k - 1, n.i * 2), achar(n.metade, n.k - 1, n.i * 2 + 1)]) {
      if (!f) continue;
      const y1 = f.y + sinal * f.tam / 2, y2 = n.y - sinal * n.tam / 2, ym = (y1 + y2) / 2;
      fios += `<path class="${f.passou ? 'passou' : ''}" d="M${f.x} ${y1} V${ym} H${n.x} V${y2}"/>`;
    }
  }
  let html = '';
  let ordem = 0;
  for (const n of nos) {
    const t = n.id && porId.get(n.id);
    const atraso = sorteando && n.k === 0 ? `animation-delay:${(ordem++ * 0.11).toFixed(2)}s;` : '';
    html += `<div class="no ${n.metade ? 'baixo' : 'cima'}${n.passou ? ' passou' : ''}${n.caiu ? ' caiu' : ''}" style="left:${n.x}px;top:${n.y}px;width:${n.tam}px;height:${n.tam}px;${atraso}">` +
      `<div class="esc">${t ? Esc.html(t) : Esc.vazio()}</div>${n.pt != null ? `<span class="pt">${num(n.pt)}</span>` : ''}</div>`;
  }
  $('#v-chave').innerHTML = `<div class="chave${sorteando ? ' sorteando' : ''}"><div class="arvore" style="top:0">` +
    `<svg class="fios" viewBox="0 0 ${W} ${H}">${fios}</svg>${html}<div class="centro">${TACA}<b>Final</b></div></div></div>`;
}

/* ---------- campeão ---------- */
function campeao(e) {
  const c = e.copa;
  if (!c || !c.campeao) return;
  const chave = e.numero + ':' + c.campeao;
  if (chave === feito.campeao) return;
  feito.campeao = chave;
  const t = porId.get(c.campeao), fim = c.rodadas[c.rodadas.length - 1][0];
  const a = porId.get(fim.a), b = porId.get(fim.b);
  const n = e.titulos[t.id] || 1;
  const placar = fim.pen ? `${fim.pa} × ${fim.pb} (pên. ${fim.pen[0]}×${fim.pen[1]})` : `${num(fim.pa)} × ${num(fim.pb)}`;
  $('#v-campeao').innerHTML = `<div class="campeao" style="--ca:${Esc.trio(Esc.corViva(t))}"><div class="raios"></div>` +
    `<div class="sobre">${esc(e.cfg.titulo)} · nº ${e.numero}</div><div class="esc">${Esc.html(t)}</div>` +
    `<h2>Campeão</h2><div class="quem">${esc(t.nome)}</div><div class="dados">` +
    `<div class="dado">${TACA}<b>${n}</b>${n === 1 ? 'título' : 'títulos'}</div>` +
    `<div class="dado">${esc(a.sigla)} <b>${placar}</b> ${esc(b.sigla)}</div>` +
    (c.craque ? `<div class="dado">Craque <b>${esc(c.craque.nome)}</b> ${plural(c.craque.pts, 'gol', 'gols')}</div>` : '') +
    `</div></div>`;
  caber($('#v-campeao .quem'));
  confete([...t.c, '#FFC94A', '#FFFFFF']);
}

/* ---------- confete ---------- */
let chuva = null;
function confete(cores) {
  const tela = $('#confete'), ctx = tela.getContext('2d');
  const p = Array.from({ length: 150 }, () => ({
    x: Math.random() * 1080, y: -Math.random() * 1900, vy: 3 + Math.random() * 5, vx: -1.5 + Math.random() * 3,
    l: 10 + Math.random() * 14, a: 7 + Math.random() * 9, g: Math.random() * 6.28, vg: -.15 + Math.random() * .3,
    cor: cores[Math.floor(Math.random() * cores.length)],
  }));
  const meu = chuva = {};
  (function quadro() {
    if (chuva !== meu) return;
    ctx.clearRect(0, 0, 1080, 1920);
    if (!E || E.fase !== 'campeao') { chuva = null; return; }
    for (const q of p) {
      q.x += q.vx; q.y += q.vy; q.g += q.vg;
      if (q.y > 1940) { q.y = -30; q.x = Math.random() * 1080; }
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(q.g);
      ctx.fillStyle = q.cor;
      ctx.fillRect(-q.l / 2, -q.a / 2 * Math.cos(q.g * 2), q.l, q.a * Math.cos(q.g * 2));
      ctx.restore();
    }
    requestAnimationFrame(quadro);
  })();
}

/* ---------- ranking de doadores ---------- */
function doadores(e) {
  const chave = e.cfg.ranking + JSON.stringify(e.ranking);
  if (chave === feito.doadores) return;
  feito.doadores = chave;
  texto('#doadores-un', e.cfg.ranking === 'gols' ? 'gols' : 'moedas');
  $('#doadores-lista').innerHTML = e.ranking.length ? e.ranking.map((d, i) => {
    const t = d.time && porId.get(d.time);
    return `<li class="doador"><span class="pos">${i + 1}</span>${rosto(d)}<span class="quem">${esc(d.nome || 'Torcedor')}</span>` +
      `<span class="time${t ? '' : ' sem'}" title="${t ? esc(t.nome) : 'sem time'}">${t ? Esc.html(t) : '?'}</span><span class="valor">${num(d.v)}</span></li>`;
  }).join('') : '<li class="nada">Mande um presente e apareça aqui com o escudo do seu time</li>';
}

/* ---------- lance a lance ---------- */
let falaId = null, dicaAte = 0;
function falar(html, ehDica) {
  const f = $('#fala');
  f.className = 'fala' + (ehDica ? ' dica' : '');
  f.innerHTML = html;
  if (f.animate) f.animate([{ transform: 'translateY(70%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out' });
}
function lance(e) {
  if (Date.now() < dicaAte) return;
  const n = e.narra, id = n && n.txt ? n.id : 0;
  if (id === falaId) return;
  falaId = id;
  if (!id) return falar('<span>Digite o nome do seu time no chat e mande um presente para ele marcar</span>');
  const t = n.time && porId.get(n.time);
  falar((t ? `<div class="esc">${Esc.html(t)}</div>` : '') + `<span>${esc(n.txt)}</span>`);
}
function dica(ev) {
  const quem = ev.nome || 'Alguém', gols = plural(ev.cart, 'gol', 'gols');
  const t = ev.time && porId.get(ev.time);
  let txt;
  if (ev.motivo === 'semtime') txt = `${quem} guardou ${gols}: digite o nome do seu time para valer!`;
  else if (ev.motivo === 'fora') txt = `${quem}: ${t ? t.nome : 'seu time'} não está em campo. Digite outro time e use ${gols}`;
  else txt = `${quem} guardou ${gols} · entram no próximo jogo${t ? ': ' + t.nome : ''}`;
  dicaAte = Date.now() + 3200;
  falaId = -1;
  falar(`<span>${esc(txt)}</span>`, true);
}

function eventos(e) {
  const novos = e.evs.filter(x => x.id > ultimoEv);
  if (e.evs.length) ultimoEv = Math.max(ultimoEv, e.evs[e.evs.length - 1].id);
  if (primeira) return;
  for (const ev of novos) {
    if (ev.tipo === 'gol' && vistaAtual === 'jogos' && e.copa && ev.r === e.copa.rodada) animarGol(ev);
    else if (ev.tipo === 'guardado') dica(ev);
  }
}

/* ---------- música de fundo ---------- */
const COM_MUSICA = AO_VIVO && !qs.has('previa') && !!window.CopaMusica;
let musicaAtiva = false, musicaFonte = '';
function musica(e) {
  if (!COM_MUSICA) return;
  const quer = !!e.cfg.musica && e.cfg.volumeMusica > 0;
  CopaMusica.volume(e.cfg.volumeMusica / 100);
  const arquivos = window.musicasDaLive || [], fonte = arquivos.join('|');
  if (quer && (!musicaAtiva || fonte !== musicaFonte)) { CopaMusica.ligar(arquivos); musicaAtiva = true; musicaFonte = fonte; }
  else if (!quer && musicaAtiva) { CopaMusica.desligar(); musicaAtiva = false; }
}
if (COM_MUSICA) {
  const dica = $('#musica-dica'), destravar = () => CopaMusica.desbloquear();
  addEventListener('pointerdown', destravar);
  addEventListener('keydown', destravar);
  dica.addEventListener('click', destravar);
  setInterval(() => { dica.hidden = !(musicaAtiva && CopaMusica.estado() === 'bloqueada'); }, 700);
}

/* ---------- desenha tudo ---------- */
function desenhar() {
  const e = E;
  if (!e) return;
  palco.dataset.fase = e.fase;
  cabecalho(e);
  let vista = VISTAS[e.fase] || 'espera';
  if ((vista === 'jogos' || vista === 'chave' || vista === 'campeao') && !e.copa) vista = 'espera';
  trocarVista(vista);
  if (vista === 'insc') inscricao(e);
  else if (vista === 'jogos') jogos(e);
  else if (vista === 'chave') chave(e);
  else if (vista === 'campeao') campeao(e);
  else espera(e);
  doadores(e);
  musica(e);
  eventos(e);
  lance(e);
  relogio();
  primeira = false;
}

function receber(e) {
  desvio = e.agora - Date.now();
  E = e;
  desenhar();
}

/* quando as fontes chegam, as medidas mudam: desenha de novo */
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    feito.jogos = feito.insc = feito.chave = feito.campeao = feito.espera = '';
    for (const id of ['#titulo', '#etapa']) { const el = $(id); const t = el.textContent; el.textContent = ''; texto(el, t, true); }
    desenhar();
  });
}

/* ---------- ao vivo: estado vem do servidor ---------- */
function conectar() {
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  ws.onmessage = m => {
    let d;
    try { d = JSON.parse(m.data); } catch (_) { return; }
    if (d.t === 'ola') {
      Esc.logos = d.logos || {};
      window.musicasDaLive = d.musicas || [];
      feito.jogos = feito.insc = feito.chave = feito.campeao = feito.doadores = '';
    } else if (d.t === 'estado') receber(d.e);
  };
  ws.onclose = () => setTimeout(conectar, 1500);
  ws.onerror = () => { try { ws.close(); } catch (_) {} };
}

/* ---------- demonstração: motor aqui mesmo, com torcida de mentira ---------- */
function demo() {
  document.documentElement.classList.add('demo', 'previa');
  const tamanho = [4, 8, 16, 32].includes(Number(qs.get('times'))) ? Number(qs.get('times')) : 16;
  const motor = CopaMotor.criarMotor({
    times: TIMES, presentes: window.CopaPresentes,
    cfg: { tamanho, inscricaoSeg: 16, sorteioSeg: 7, jogoSeg: 30, finalSeg: 38, prorrogacaoSeg: 14, resultadoSeg: 6, chaveSeg: 7, campeaoSeg: 16 },
  });
  const sim = CopaSimulador.criar(motor, TIMES);
  motor.comando('iniciar');
  const ctl = { motor, sim, parado: false, mostrar: () => receber(motor.estado()) };
  setInterval(() => {
    if (ctl.parado) return;
    motor.tique();
    sim.passo();
    receber(motor.estado());
  }, 250);
  receber(motor.estado());
  window.COPA_DEMO = ctl;
}

if (qs.has('previa')) document.documentElement.classList.add('previa');
if (AO_VIVO) conectar(); else demo();
})();
