/* Copa das Torcidas — música de fundo.

   Duas fontes:
   1. a música gerada aqui mesmo (batida, baixo e melodia sintetizados no navegador, criada
      para esta copa: não tem direitos autorais de ninguém);
   2. músicas suas, salvas na pasta copa/musica/ (mp3, ogg, wav ou m4a). Se houver arquivos,
      eles tocam em sequência no lugar da gerada. Use só música livre de direitos: o TikTok
      silencia ou derruba live com música comercial.

   Quem toca é o PAINEL (a página que você já usa): o botão "Ligar música" dá o clique que o
   navegador exige. O som sai pelo alto-falante do computador; no TikTok LIVE Studio, o
   som do computador precisa estar ligado para a live ouvir. */
(function (raiz) {
'use strict';

const BPM = 118, SEG = 60 / BPM / 4;                                  // duração de uma semicolcheia
const ACORDES = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Lá menor, Fá, Dó, Sol
const hz = n => 440 * Math.pow(2, (n - 69) / 12);

function ruido(ctx) {
  const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function nota(ctx, dest, tipo, freq, t, dur, vol, opc) {
  opc = opc || {};
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + (opc.ataque || 0.006));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (opc.filtro) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = opc.filtro;
    o.connect(f); f.connect(g);
  } else o.connect(g);
  g.connect(dest);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function bumbo(ctx, dest, t, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
  o.connect(g); g.connect(dest);
  o.start(t); o.stop(t + 0.3);
}

function sopro(ctx, dest, buf, t, dur, vol, tipo, freq) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf;
  f.type = tipo;
  f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest);
  s.start(t);
  s.stop(t + dur + 0.02);
}

/* um passo (semicolcheia) da música: 128 passos = 8 compassos, e recomeça */
function passoDaMusica(ctx, dest, buf, t, i) {
  const acorde = ACORDES[Math.floor(i / 32) % 4], p = i % 16, compasso = Math.floor(i / 16);
  if (p % 4 === 0) bumbo(ctx, dest, t, 0.85);
  if (p === 10 && compasso % 2 === 1) bumbo(ctx, dest, t, 0.5);
  if (p === 4 || p === 12) {                                           // palmas
    sopro(ctx, dest, buf, t, 0.13, 0.5, 'bandpass', 1700);
    sopro(ctx, dest, buf, t + 0.012, 0.09, 0.3, 'bandpass', 2400);
  }
  if (p % 4 === 2) sopro(ctx, dest, buf, t, 0.04, 0.16, 'highpass', 7500);
  if (p === 14) sopro(ctx, dest, buf, t, 0.2, 0.12, 'highpass', 6500);
  if (i % 2 === 0) {
    const raiz = acorde[0] - 12 + (i % 8 === 6 ? 12 : 0);              // baixo em colcheias, com salto de oitava
    nota(ctx, dest, 'sawtooth', hz(raiz), t, SEG * 1.7, 0.3, { filtro: 520 });
    const idx = [0, 1, 2, 1][(i / 2) % 4];                              // arpejo
    nota(ctx, dest, 'triangle', hz(acorde[idx] + 12), t, SEG * 1.9, 0.17);
  }
  if (i % 32 === 0) for (const n of acorde) nota(ctx, dest, 'sine', hz(n), t, SEG * 32, 0.07, { ataque: 0.7 });
  if (compasso % 4 === 3 && p % 4 === 0 && p > 0) nota(ctx, dest, 'square', hz(acorde[2] + 24), t, SEG * 2, 0.05, { filtro: 3000 }); // brilho no fim da frase
}

function cadeia(ctx) {
  const mestre = ctx.createGain(), comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 6;
  mestre.connect(comp);
  comp.connect(ctx.destination);
  return mestre;
}

/* ---------- tocar ao vivo ---------- */
const M = { ctx: null, mestre: null, buf: null, passo: 0, prox: 0, timer: null, vol: 0.35, quer: false, arquivos: false };
const A = { el: null, lista: [], i: 0 };

function agendar() {
  const ate = M.ctx.currentTime + 1.6; // folga para quando a aba fica em segundo plano e o navegador atrasa os relógios
  while (M.prox < ate) {
    passoDaMusica(M.ctx, M.mestre, M.buf, M.prox, M.passo);
    M.prox += SEG;
    M.passo = (M.passo + 1) % 128;
  }
}

function tocarArquivo() {
  if (!A.lista.length) return;
  if (!A.el) {
    A.el = new Audio();
    const proxima = () => { A.i = (A.i + 1) % A.lista.length; if (M.quer && M.arquivos) tocarArquivo(); };
    A.el.addEventListener('ended', proxima);
    A.el.addEventListener('error', () => setTimeout(proxima, 1000));
  }
  A.el.src = A.lista[A.i];
  A.el.volume = M.vol;
  const p = A.el.play();
  if (p && p.catch) p.catch(() => {});
}

function ligar(arquivos) {
  M.quer = true;
  M.arquivos = !!(arquivos && arquivos.length);
  if (M.arquivos) {
    if (M.ctx && M.ctx.state === 'running') M.ctx.suspend();
    A.lista = arquivos.slice();
    A.i = 0;
    tocarArquivo();
    return;
  }
  if (A.el) A.el.pause();
  try {
    if (!M.ctx) {
      M.ctx = new (raiz.AudioContext || raiz.webkitAudioContext)();
      M.mestre = cadeia(M.ctx);
      M.mestre.gain.value = M.vol;
      M.buf = ruido(M.ctx);
      M.prox = M.ctx.currentTime + 0.1;
      M.timer = setInterval(agendar, 200);
    }
    M.ctx.resume();
  } catch (_) { M.quer = false; }
}

function desligar() {
  M.quer = false;
  if (A.el) A.el.pause();
  if (M.ctx && M.ctx.state === 'running') M.ctx.suspend();
}

function volume(v) {
  M.vol = Math.max(0, Math.min(1, Number(v) || 0));
  if (M.mestre) M.mestre.gain.setTargetAtTime(M.vol, M.ctx.currentTime, 0.05);
  if (A.el) A.el.volume = M.vol;
}

/* depois de um clique na página, o navegador deixa o som tocar */
function desbloquear() {
  if (!M.quer) return;
  if (M.arquivos) { if (A.el && A.el.paused) { const p = A.el.play(); if (p && p.catch) p.catch(() => {}); } }
  else if (M.ctx && M.ctx.state === 'suspended') M.ctx.resume();
}

/* 'parada' (desligada), 'bloqueada' (ligada, mas o navegador ainda não deixa) ou 'tocando' */
function estado() {
  if (!M.quer) return 'parada';
  if (M.arquivos) return A.el && !A.el.paused ? 'tocando' : 'bloqueada';
  return M.ctx && M.ctx.state === 'running' ? 'tocando' : 'bloqueada';
}

raiz.CopaMusica = { ligar, desligar, volume, desbloquear, estado, _cadeia: cadeia, _passo: passoDaMusica, _ruido: ruido, _SEG: SEG };
})(typeof self !== 'undefined' ? self : this);
