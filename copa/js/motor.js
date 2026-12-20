/* Copa das Torcidas — o motor da copa.

   Guarda o estado do mata-mata e decide tudo: quem a pessoa torce (pelo que digitou
   no chat), para onde vai cada presente, quando acaba cada fase, empate, gol de ouro,
   pênaltis e campeão. Não sabe nada de TikTok nem de tela: recebe "chat" e "presente"
   e devolve um estado pronto para desenhar. Roda no servidor (Node) e, na
   demonstração, direto no navegador. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.CopaMotor = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const PADRAO = {
  titulo: 'Copa dos Gigantes',
  tamanho: 16,            // times na copa: 4, 8, 16 ou 32
  ligas: [],              // ligas que participam; vazio = todas
  fixos: [],              // times com vaga garantida
  inscricaoSeg: 60,       // votação no chat antes do sorteio; 0 = sorteia direto
  sorteioSeg: 9,
  jogoSeg: 90,
  finalSeg: 120,
  prorrogacaoSeg: 30,     // gol de ouro; 0 = empate vai direto para os pênaltis
  resultadoSeg: 8,
  chaveSeg: 10,
  campeaoSeg: 30,
  pontos: 'moedas',       // 'moedas' = cada moeda vale 1 gol (presente caro vale mais) · 'presente' = todo presente vale 1 gol
  bonus: true,            // presente grande rende mais: 100+ moedas vale 1,5× e 1000+ vale 2×
  presenteDoTime: true,   // cada time ganha um presente barato, mostrado ao lado do escudo
  precoPresente: 1,       // preço (em moedas) dos presentes que vão para os times
  semPresente: [],        // presentes que não entram nessa distribuição
  chatPontos: 1,          // gols por comentário no chat (0 = comentário não vale)
  chatIntervaloSeg: 3,    // cada torcedor pontua no máximo uma vez neste intervalo
  musica: true,           // música de fundo no placar
  volumeMusica: 35,       // 0 a 100
  curtidasPorGol: 0,      // 0 = curtida não vale gol
  ranking: 'moedas',      // ordem do ranking de doadores: 'moedas' ou 'gols'
  novaCopaAuto: true,     // acabou uma copa, começa outra
};

const TAMANHOS = [4, 8, 16, 32];
const MAX_TORCIDA = 30000;
const FILTRO = new Set(('sou eu time meu vai vamos bora dale aqui e o a do da de pro pra torco agora quero ' +
  'trocar mudar mudo para com viva forca avante sempre so').split(' '));

function limpar(s) {
  return String(s == null ? '' : s).toLowerCase().normalize('NFD')
    .replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}
const entre = (v, min, max, pad) => {
  v = Math.round(Number(v));
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : pad;
};

function nomeDaRodada(jogos) {
  return { 1: 'Final', 2: 'Semifinal', 4: 'Quartas de final', 8: 'Oitavas de final', 16: '16 avos de final' }[jogos] || 'Rodada';
}

function criarMotor(opc) {
  opc = opc || {};
  const TIMES = opc.times || [];
  const porId = new Map(TIMES.map(t => [t.id, t]));
  const todasLigas = [...new Set(TIMES.map(t => t.liga))];
  const agora = opc.agora || (() => Date.now());
  const sorte = opc.sorte || Math.random;

  /* ---------- apelidos: o que a torcida digita → time ---------- */
  const indice = new Map(); // apelido → [{ t, fraco, dono }]
  let maxPalavras = 1;
  for (const t of TIMES) {
    for (const ap of t.apelidos || []) {
      if (!indice.has(ap.a)) indice.set(ap.a, []);
      indice.get(ap.a).push({ t, fraco: !!ap.fraco, dono: !!ap.dono });
      maxPalavras = Math.max(maxPalavras, ap.a.split(' ').length);
    }
  }

  function ajustarCfg(c) {
    const r = Object.assign({}, PADRAO, c);
    r.titulo = String(r.titulo || '').trim().slice(0, 36) || PADRAO.titulo;
    r.tamanho = TAMANHOS.includes(Number(r.tamanho)) ? Number(r.tamanho) : PADRAO.tamanho;
    r.ligas = [...new Set((Array.isArray(r.ligas) ? r.ligas : []).filter(l => todasLigas.includes(l)))];
    if (r.ligas.length === todasLigas.length) r.ligas = [];
    r.fixos = [...new Set((Array.isArray(r.fixos) ? r.fixos : []).filter(id => porId.has(id)))].slice(0, 32);
    r.inscricaoSeg = entre(r.inscricaoSeg, 0, 900, PADRAO.inscricaoSeg);
    r.sorteioSeg = entre(r.sorteioSeg, 3, 60, PADRAO.sorteioSeg);
    r.jogoSeg = entre(r.jogoSeg, 10, 3600, PADRAO.jogoSeg);
    r.finalSeg = entre(r.finalSeg, 10, 3600, PADRAO.finalSeg);
    r.prorrogacaoSeg = entre(r.prorrogacaoSeg, 0, 600, PADRAO.prorrogacaoSeg);
    r.resultadoSeg = entre(r.resultadoSeg, 3, 120, PADRAO.resultadoSeg);
    r.chaveSeg = entre(r.chaveSeg, 3, 120, PADRAO.chaveSeg);
    r.campeaoSeg = entre(r.campeaoSeg, 5, 600, PADRAO.campeaoSeg);
    r.pontos = r.pontos === 'presente' ? 'presente' : 'moedas';
    r.bonus = !!r.bonus;
    r.presenteDoTime = !!r.presenteDoTime;
    r.precoPresente = entre(r.precoPresente, 1, 1000, 1);
    r.semPresente = [...new Set((Array.isArray(r.semPresente) ? r.semPresente : []).map(limpar).filter(Boolean))].slice(0, 200);
    r.chatPontos = entre(r.chatPontos, 0, 100, 1);
    r.chatIntervaloSeg = entre(r.chatIntervaloSeg, 1, 600, 3);
    r.musica = !!r.musica;
    r.volumeMusica = entre(r.volumeMusica, 0, 100, 35);
    r.curtidasPorGol = entre(r.curtidasPorGol, 0, 100000, 0);
    r.ranking = r.ranking === 'gols' ? 'gols' : 'moedas';
    r.novaCopaAuto = !!r.novaCopaAuto;
    const limpo = {};
    for (const k of Object.keys(PADRAO)) limpo[k] = r[k];
    return limpo;
  }

  const m = {
    cfg: ajustarCfg(opc.cfg),
    fase: 'espera', pausado: false, fimEm: null, restante: null, duracao: 0,
    numero: 0,
    copa: null,        // { times, rodadas, rodada, campeao, craque }
    votos: {}, votoTs: {},
    titulos: {},
    fas: {},           // time → quantos torcedores
    torcida: new Map(), // id da pessoa → { t, nome, foto, cart, gols, tot, moedas, visto }
    evs: [], evSeq: 0,
    narra: null,
    rev: 0,
  };
  const emCampo = new Map(); // time → { j, lado } na rodada que está valendo

  /* ---------- o presente de cada time ---------- */
  const CAT = opc.presentes || { PRESENTES: [], achar: () => null };
  let daLive = null; // presentes da live de verdade (o servidor manda ao conectar); sem isso vale a lista gravada
  const indice2 = { id: new Map(), nome: new Map(), comeco: [] };

  function candidatos(comBloqueados) {
    const fora = new Set(m.cfg.semPresente);
    const base = daLive || CAT.PRESENTES.map(p => ({
      id: '', api: '', nome: p.nome, en: p.en, moedas: p.moedas, icone: '', emoji: p.emoji,
      ordem: p.ordem, travado: p.travado, evitar: p.evitar, cortado: p.cortado,
    }));
    return base
      .filter(p => p.moedas >= m.cfg.precoPresente && !p.travado && !p.evitar && (comBloqueados || !fora.has(limpar(p.nome))))
      .sort((x, y) => x.moedas - y.moedas || x.ordem - y.ordem);
  }

  /* dá um presente para cada time da copa: primeiro os do preço escolhido e, se faltar, os seguintes */
  function distribuir() {
    if (!m.copa) return;
    const fila = m.cfg.presenteDoTime ? candidatos() : [];
    m.copa.presentes = {};
    m.copa.times.forEach((id, i) => {
      const p = fila[i];
      if (p) m.copa.presentes[id] = { id: p.id || '', api: p.api || '', nome: p.nome, en: p.en || '', moedas: p.moedas, icone: p.icone || '', emoji: p.emoji || '', cortado: !!p.cortado };
    });
    indexar();
  }

  function indexar() {
    indice2.id.clear(); indice2.nome.clear(); indice2.comeco.length = 0;
    const pres = (m.copa && m.copa.presentes) || {};
    for (const t of Object.keys(pres)) {
      const p = pres[t];
      if (p.id) indice2.id.set(String(p.id), t);
      for (const k of new Set([limpar(p.nome), limpar(p.api), limpar(p.en)])) {
        if (!k) continue;
        if (p.cortado && k === limpar(p.nome)) { indice2.comeco.push({ k, t, moedas: p.moedas }); continue; }
        if (!indice2.nome.has(k)) indice2.nome.set(k, []);
        indice2.nome.get(k).push({ t, moedas: p.moedas });
      }
    }
  }

  /* de que time é este presente? Pelo número dele; sem número, pelo nome e pelo preço */
  function timeDoPresente(p) {
    if (!m.copa || !m.copa.presentes) return null;
    const id = p.id != null && p.id !== '' ? String(p.id) : '';
    if (id && indice2.id.has(id)) {
      const t = indice2.id.get(id), alvo = m.copa.presentes[t];
      if (p.icone && alvo && !alvo.icone && /^https:\/\//.test(String(p.icone))) alvo.icone = String(p.icone).slice(0, 500);
      return t;
    }
    const k = limpar(p.nome);
    if (!k) return null;
    const moedas = Number(p.moedas) || 0;
    const bate = c => !moedas || !c.moedas || c.moedas === moedas;
    const achado = (indice2.nome.get(k) || []).find(bate) || indice2.comeco.find(c => k.startsWith(c.k) && bate(c));
    if (!achado) return null;
    const alvo = m.copa.presentes[achado.t];
    if (id && !alvo.id) { alvo.id = id; indice2.id.set(id, achado.t); } // aprende para as próximas vezes
    if (p.icone && !alvo.icone && /^https:\/\//.test(String(p.icone))) alvo.icone = String(p.icone).slice(0, 500);
    return achado.t;
  }

  /* quantos gols vale: presente caro vale mais */
  function valor(qtd, unidade) {
    if (m.cfg.pontos !== 'moedas') return qtd;
    const u = Math.max(1, unidade);
    const fator = m.cfg.bonus ? (u >= 1000 ? 2 : u >= 100 ? 1.5 : 1) : 1;
    return Math.round(qtd * u * fator);
  }
  let aoMudar = opc.aoMudar || null;

  function mudou() { m.rev++; if (aoMudar) aoMudar(); }
  function ev(tipo, dados) {
    m.evs.push(Object.assign({ id: ++m.evSeq, tipo, ts: agora() }, dados));
    if (m.evs.length > 40) m.evs.splice(0, m.evs.length - 40);
  }
  function narrar(txt, time) { m.narra = { id: ++m.evSeq, txt, time: time || null, ts: agora() }; }
  const nomeDe = id => (porId.get(id) || {}).nome || '?';
  const ligaVale = liga => !m.cfg.ligas.length || m.cfg.ligas.includes(liga);
  const elegivel = id => porId.has(id) && (ligaVale(porId.get(id).liga) || m.cfg.fixos.includes(id));

  /* ---------- fases e relógio ---------- */
  function fase(nome, seg) {
    m.fase = nome;
    m.pausado = false;
    m.restante = null;
    m.duracao = Math.max(0, seg || 0) * 1000;
    m.fimEm = seg > 0 ? agora() + m.duracao : null;
    ev('fase', { fase: nome, rodada: m.copa ? m.copa.rodada : -1 });
  }
  const rodadaAtual = () => (m.copa && m.copa.rodada >= 0 ? m.copa.rodadas[m.copa.rodada] : []);
  const ehFinal = () => !!m.copa && m.copa.rodada === m.copa.rodadas.length - 1;

  function tique() {
    if (m.pausado || m.fimEm == null) return false;
    if (agora() < m.fimEm) return false;
    proxima();
    return true;
  }

  function proxima() {
    switch (m.fase) {
      case 'inscricao': sortear(); break;
      case 'sorteio': iniciarRodada(0); break;
      case 'jogo': fimDoTempo(); break;
      case 'prorrogacao': penaltis(); resultado(); break;
      case 'resultado': if (ehFinal()) coroar(); else fase('chave', m.cfg.chaveSeg); break;
      case 'chave': iniciarRodada(m.copa.rodada + 1); break;
      case 'campeao': if (m.cfg.novaCopaAuto) novaCopa(); else { fase('espera', 0); } break;
      default: return;
    }
    mudou();
  }

  /* ---------- torcedores ---------- */
  function torcedor(u) {
    const id = String(u.id);
    let r = m.torcida.get(id);
    if (!r) {
      r = { t: null, nome: '', foto: '', cart: 0, gols: 0, tot: 0, moedas: 0, visto: 0 };
      m.torcida.set(id, r);
      if (m.torcida.size > MAX_TORCIDA) podar();
    }
    if (u.nome) r.nome = String(u.nome).slice(0, 40);
    if (u.foto) r.foto = String(u.foto).slice(0, 500);
    r.visto = agora();
    return r;
  }
  function podar() {
    // tira os mais antigos que nunca mandaram presente
    const velhos = [...m.torcida].filter(([, r]) => !r.tot && !r.cart).sort((x, y) => x[1].visto - y[1].visto);
    for (const [id, r] of velhos.slice(0, Math.ceil(MAX_TORCIDA / 10))) {
      if (r.t) m.fas[r.t] = Math.max(0, (m.fas[r.t] || 0) - 1);
      m.torcida.delete(id);
    }
  }

  const aberto = id => {
    const ref = emCampo.get(id);
    return ref && (ref.j.est === 'vivo' || ref.j.est === 'ouro') ? ref : null;
  };
  const vivoNaCopa = id => {
    if (!m.copa || m.copa.campeao) return false;
    if (m.copa.rodada < 0) return m.copa.times.includes(id);
    return rodadaAtual().some(j => (j.a === id && j.v !== 'b') || (j.b === id && j.v !== 'a'));
  };

  /* quando o apelido serve para mais de um time: primeiro quem está jogando, depois
     quem ainda está na copa, depois o dono do apelido, depois o time maior */
  function desempatar(cands) {
    if (cands.length === 1) return cands[0].t;
    const nota = c => (aberto(c.t.id) ? 8 : 0) + (vivoNaCopa(c.t.id) ? 4 : 0) +
      (m.copa && m.copa.times.includes(c.t.id) ? 2 : 0) + (m.fase === 'inscricao' && elegivel(c.t.id) ? 1 : 0);
    return cands.slice().sort((x, y) => nota(y) - nota(x) || (y.dono - x.dono) || (y.t.peso - x.t.peso))[0].t;
  }

  function acharTime(texto, jaTem) {
    const limpo = limpar(texto);
    if (!limpo) return null;
    const inteiro = indice.get(limpo);
    if (inteiro) return desempatar(inteiro);
    let pal = limpo.split(' ');
    if (pal.length > 8) return null;
    if (jaTem) {
      // para trocar de time a mensagem tem de ser só o nome dele ("sou flamengo", "vai vasco")
      const resto = pal.filter(p => !FILTRO.has(p)).join(' ');
      const c = resto && indice.get(resto);
      return c ? desempatar(c) : null;
    }
    if (pal.length > 5) return null;
    const usado = new Array(pal.length).fill(false);
    const achados = [];
    for (let n = Math.min(maxPalavras, pal.length); n >= 1; n--) {
      for (let i = 0; i + n <= pal.length; i++) {
        if (usado.slice(i, i + n).some(Boolean)) continue;
        const c = (indice.get(pal.slice(i, i + n).join(' ')) || []).filter(x => !x.fraco);
        if (!c.length) continue;
        achados.push(c);
        for (let k = i; k < i + n; k++) usado[k] = true;
      }
    }
    return achados.length === 1 ? desempatar(achados[0]) : null; // nenhum time, ou dois na mesma frase
  }

  function votar(r, id) {
    if (r.votoN !== m.numero) { r.voto = null; r.votoN = m.numero; }
    if (r.voto === id) return;
    if (r.voto) m.votos[r.voto] = Math.max(0, (m.votos[r.voto] || 0) - 1);
    r.voto = null;
    if (!elegivel(id)) return;
    m.votos[id] = (m.votos[id] || 0) + 1;
    if (!m.votoTs[id]) m.votoTs[id] = agora();
    r.voto = id;
  }

  function escolher(uid, r, id) {
    if (r.t !== id) {
      if (r.t) m.fas[r.t] = Math.max(0, (m.fas[r.t] || 0) - 1);
      r.t = id;
      m.fas[id] = (m.fas[id] || 0) + 1;
      ev('torcedor', { nome: r.nome, foto: r.foto, time: id });
    }
    if (m.fase === 'inscricao') votar(r, id);
    if (r.cart > 0) {
      const ref = aberto(id);
      if (ref) { const p = r.cart; r.cart = 0; gol(ref, p, r, uid, 'guardados'); }
    }
  }

  /* ---------- gols ---------- */
  function somar(ref, pts, r, uid) {
    const { j, lado } = ref;
    if (lado === 'a') j.pa += pts; else j.pb += pts;
    if (uid) j.contrib[lado][uid] = (j.contrib[lado][uid] || 0) + pts;
    if (r) { r.gols += pts; r.tot += pts; }
  }

  function lance(j, lado, antes) {
    const eu = lado === 'a' ? j.pa : j.pb, ele = lado === 'a' ? j.pb : j.pa;
    const euAntes = antes[lado === 'a' ? 0 : 1], eleAntes = antes[lado === 'a' ? 1 : 0];
    const nome = nomeDe(lado === 'a' ? j.a : j.b);
    if (j.est === 'ouro') return `Gol de ouro! ${nome} está classificado`;
    if (!euAntes && !eleAntes) return `${nome} abre o placar`;
    if (euAntes < eleAntes && eu > ele) return `Virou! ${nome} ${eu} a ${ele}`;
    if (euAntes < eleAntes && eu === ele) return `Tudo igual! ${nome} empata em ${eu} a ${ele}`;
    if (euAntes === eleAntes && eu > ele) return `${nome} passa à frente: ${eu} a ${ele}`;
    if (eu > ele) return `${nome} amplia: ${eu} a ${ele}`;
    return `${nome} diminui: ${eu} a ${ele}`;
  }

  function gol(ref, pts, r, uid, presente, quieto) {
    const { j, lado } = ref;
    const antes = [j.pa, j.pb];
    const time = lado === 'a' ? j.a : j.b;
    somar(ref, pts, r, uid);
    const txt = lance(j, lado, antes);
    if (!quieto) narrar(txt, time); // comentário no chat vale gol, mas não fala no lance a lance
    ev('gol', {
      r: m.copa.rodada, j: j.i, lado, time, pts, pa: j.pa, pb: j.pb, txt,
      nome: r ? r.nome : '', foto: r ? r.foto : '', presente: presente || '',
      virada: antes[lado === 'a' ? 0 : 1] <= antes[lado === 'a' ? 1 : 0] && (lado === 'a' ? j.pa > j.pb : j.pb > j.pa),
    });
    if (j.est === 'ouro') {
      fechar(j, lado);
      j.ouro = true;
      if (m.fase === 'prorrogacao' && !rodadaAtual().some(x => x.est === 'ouro')) resultado();
    }
  }

  /* o presente vira gol na hora se o time da pessoa está jogando; senão fica guardado
     e entra no próximo jogo do time (ou quando a pessoa escolher um time em campo) */
  function creditar(uid, r, pts, presente) {
    const ref = r.t && aberto(r.t);
    if (ref) { gol(ref, pts, r, uid, presente); return 'gol'; }
    r.cart += pts;
    ev('guardado', {
      nome: r.nome, foto: r.foto, pts, cart: r.cart, time: r.t,
      motivo: !r.t ? 'semtime' : (vivoNaCopa(r.t) || m.fase === 'inscricao' || m.fase === 'espera' || m.fase === 'campeao' ? 'intervalo' : 'fora'),
    });
    return 'guardado';
  }

  function presente(u, p) {
    if (!u || u.id == null) return null;
    p = p || {};
    const r = torcedor(u), uid = String(u.id);
    const qtd = entre(p.qtd, 1, 100000, 1);
    const unidade = entre(p.moedas, 0, 1000000, 0);
    r.moedas += qtd * (unidade || 1);
    // mandou o presente de um time: passa a torcer por ele
    const doTime = timeDoPresente({ id: p.id, nome: p.nome, moedas: unidade, icone: p.icone });
    if (doTime && r.t !== doTime) escolher(uid, r, doTime);
    const pts = valor(qtd, unidade);
    if (m.fase === 'inscricao' && r.t && elegivel(r.t)) {
      m.votos[r.t] = (m.votos[r.t] || 0) + pts;
      if (!m.votoTs[r.t]) m.votoTs[r.t] = agora();
    }
    const fim = creditar(uid, r, pts, p.nome || 'presente');
    mudou();
    return fim;
  }

  function curtida(u, n) {
    const cada = m.cfg.curtidasPorGol;
    if (!cada || !u || u.id == null) return null;
    const r = torcedor(u);
    r.curt = (r.curt || 0) + entre(n, 1, 100000, 1);
    const pts = Math.floor(r.curt / cada);
    if (!pts) return null;
    r.curt -= pts * cada;
    const fim = creditar(String(u.id), r, pts, 'curtidas');
    mudou();
    return fim;
  }

  /* comentário no chat vale gol para o time da pessoa, no máximo uma vez a cada intervalo */
  function comentarioGol(uid, r, texto) {
    const pts = m.cfg.chatPontos;
    if (!pts || (m.fase !== 'jogo' && m.fase !== 'prorrogacao') || !String(texto == null ? '' : texto).trim()) return false;
    const ref = r.t && aberto(r.t);
    if (!ref) return false;
    const t = agora();
    if (r.ultCom && t - r.ultCom < m.cfg.chatIntervaloSeg * 1000) return false;
    r.ultCom = t;
    gol(ref, pts, r, uid, 'comentário', true);
    return true;
  }

  function chat(u, texto) {
    if (!u || u.id == null) return null;
    const uid = String(u.id), r = torcedor(u);
    const t = acharTime(texto, !!r.t);
    let mexeu = false;
    if (t) { escolher(uid, r, t.id); mexeu = true; }
    if (comentarioGol(uid, r, texto)) mexeu = true;
    if (mexeu) mudou();
    return t ? t.id : null;
  }

  /* ---------- a copa ---------- */
  function novaCopa() {
    m.numero++;
    m.copa = null;
    m.votos = {};
    m.votoTs = {};
    emCampo.clear();
    for (const r of m.torcida.values()) r.gols = 0;
    if (m.cfg.inscricaoSeg > 0) {
      // quem já tem time e passou por aqui há pouco já entra votando nele
      const corte = agora() - 15 * 60000;
      for (const r of m.torcida.values()) if (r.t && r.visto >= corte) votar(r, r.t);
      fase('inscricao', m.cfg.inscricaoSeg);
      narrar('Inscrições abertas: digite o nome do seu time no chat');
    } else sortear();
  }

  function tamanhoPossivel() {
    const cabem = new Set(m.cfg.fixos);
    for (const t of TIMES) if (ligaVale(t.liga)) cabem.add(t.id);
    let tam = m.cfg.tamanho;
    while (tam > 2 && tam > cabem.size) tam /= 2;
    return tam;
  }

  function sortear() {
    const tam = tamanhoPossivel();
    const dentro = [];
    const por = id => { if (porId.has(id) && !dentro.includes(id) && dentro.length < tam) dentro.push(id); };
    m.cfg.fixos.forEach(por);
    Object.keys(m.votos).filter(id => m.votos[id] > 0 && elegivel(id))
      .sort((x, y) => m.votos[y] - m.votos[x] || (m.votoTs[x] || 0) - (m.votoTs[y] || 0))
      .forEach(por);
    const resto = TIMES.filter(t => ligaVale(t.liga) && !dentro.includes(t.id));
    while (dentro.length < tam && resto.length) {
      let alvo = sorte() * resto.reduce((s, t) => s + t.peso, 0), i = 0;
      for (; i < resto.length - 1; i++) { alvo -= resto[i].peso; if (alvo < 0) break; }
      dentro.push(resto.splice(i, 1)[0].id);
    }
    for (let i = dentro.length - 1; i > 0; i--) { // embaralha as chaves
      const k = Math.floor(sorte() * (i + 1));
      [dentro[i], dentro[k]] = [dentro[k], dentro[i]];
    }
    const jogo = (i, a, b) => ({ i, a: a || null, b: b || null, pa: 0, pb: 0, est: 'espera', v: null, pen: null, ouro: false, contrib: { a: {}, b: {} } });
    const rodadas = [];
    for (let n = dentro.length / 2, r = 0; n >= 1; n /= 2, r++) {
      rodadas.push(Array.from({ length: n }, (_, i) => (r === 0 ? jogo(i, dentro[i * 2], dentro[i * 2 + 1]) : jogo(i))));
    }
    m.copa = { times: dentro, rodadas, rodada: -1, campeao: null, craque: null, presentes: {} };
    emCampo.clear();
    distribuir();
    fase('sorteio', m.cfg.sorteioSeg);
    narrar(`Chaves sorteadas: ${dentro.length} times no mata-mata`);
  }

  function iniciarRodada(r) {
    m.copa.rodada = r;
    emCampo.clear();
    const jogos = m.copa.rodadas[r];
    for (const j of jogos) {
      j.est = 'vivo'; j.pa = 0; j.pb = 0; j.v = null; j.pen = null; j.ouro = false;
      emCampo.set(j.a, { j, lado: 'a' });
      emCampo.set(j.b, { j, lado: 'b' });
    }
    fase('jogo', ehFinal() ? m.cfg.finalSeg : m.cfg.jogoSeg);
    narrar(ehFinal() ? 'Começou a grande final!' : `Bola rolando: ${nomeDaRodada(jogos.length).toLowerCase()}`);
    // os gols guardados entram agora
    const soma = new Map();
    for (const [uid, t] of m.torcida) {
      if (!(t.cart > 0) || !t.t) continue;
      const ref = emCampo.get(t.t);
      if (!ref) continue;
      somar(ref, t.cart, t, uid);
      soma.set(t.t, (soma.get(t.t) || 0) + t.cart);
      t.cart = 0;
    }
    for (const [time, pts] of soma) {
      const ref = emCampo.get(time);
      ev('gol', { r, j: ref.j.i, lado: ref.lado, time, pts, pa: ref.j.pa, pb: ref.j.pb, nome: 'Torcida', foto: '', presente: 'guardados', txt: '', virada: false });
    }
  }

  function fechar(j, lado) {
    j.est = 'fim';
    j.v = lado;
    ev('fim', { r: m.copa.rodada, j: j.i, time: lado === 'a' ? j.a : j.b });
  }

  function fimDoTempo() {
    let empates = 0;
    for (const j of rodadaAtual()) {
      if (j.est === 'fim') continue;
      if (j.pa !== j.pb) fechar(j, j.pa > j.pb ? 'a' : 'b');
      else empates++;
    }
    if (!empates) return resultado();
    if (m.cfg.prorrogacaoSeg > 0) {
      for (const j of rodadaAtual()) if (j.est !== 'fim') j.est = 'ouro';
      fase('prorrogacao', m.cfg.prorrogacaoSeg);
      narrar('Prorrogação com gol de ouro: quem marcar primeiro passa');
    } else { penaltis(); resultado(); }
  }

  function penaltis() {
    for (const j of rodadaAtual()) {
      if (j.est === 'fim') continue;
      const ganha = 3 + Math.floor(sorte() * 3);
      const perde = Math.max(0, ganha - (sorte() < 0.7 ? 1 : 2));
      const lado = sorte() < 0.5 ? 'a' : 'b';
      j.pen = lado === 'a' ? [ganha, perde] : [perde, ganha];
      fechar(j, lado);
    }
  }

  function resultado() {
    const r = m.copa.rodada, jogos = rodadaAtual(), prox = m.copa.rodadas[r + 1];
    if (prox) jogos.forEach((j, i) => { prox[i >> 1][i % 2 ? 'b' : 'a'] = j.v === 'a' ? j.a : j.b; });
    fase('resultado', m.cfg.resultadoSeg);
    if (prox) narrar(`Fim de jogo: ${jogos.length === 1 ? 'temos um classificado' : 'veja quem passou de fase'}`);
    else { const j = jogos[0]; narrar(`Acabou! ${nomeDe(j.v === 'a' ? j.a : j.b)} é o campeão`, j.v === 'a' ? j.a : j.b); }
  }

  function coroar() {
    const fim = rodadaAtual()[0];
    const id = fim.v === 'a' ? fim.a : fim.b;
    m.copa.campeao = id;
    m.titulos[id] = (m.titulos[id] || 0) + 1;
    // craque: quem mais fez gols pelo campeão na copa toda
    const soma = {};
    for (const rod of m.copa.rodadas) for (const j of rod) {
      const lado = j.a === id ? 'a' : j.b === id ? 'b' : null;
      if (lado) for (const uid of Object.keys(j.contrib[lado])) soma[uid] = (soma[uid] || 0) + j.contrib[lado][uid];
    }
    const melhor = Object.keys(soma).sort((x, y) => soma[y] - soma[x])[0];
    const r = melhor && m.torcida.get(melhor);
    m.copa.craque = r ? { nome: r.nome, foto: r.foto, pts: soma[melhor] } : null;
    emCampo.clear();
    fase('campeao', m.cfg.campeaoSeg);
    narrar(`${nomeDe(id)} é o grande campeão!`, id);
  }

  /* ---------- comandos do painel ---------- */
  function comando(nome, d) {
    d = d || {};
    switch (nome) {
      case 'iniciar': novaCopa(); break;
      case 'sortear': if (m.fase === 'inscricao') sortear(); else return false; break;
      case 'avancar': if (m.fase === 'espera') return false; proxima(); return true;
      case 'pausar':
        if (m.pausado || m.fimEm == null) return false;
        m.restante = Math.max(0, m.fimEm - agora()); m.fimEm = null; m.pausado = true; break;
      case 'continuar':
        if (!m.pausado) return false;
        m.fimEm = agora() + (m.restante || 0); m.restante = null; m.pausado = false; break;
      case 'tempo': {
        const ms = entre(d.seg, -3600, 3600, 0) * 1000;
        if (m.pausado) m.restante = Math.max(0, (m.restante || 0) + ms);
        else if (m.fimEm != null) m.fimEm = Math.max(agora(), m.fimEm + ms);
        else return false;
        m.duracao = Math.max(m.duracao + ms, 1000);
        break;
      }
      case 'encerrar': m.copa = null; emCampo.clear(); fase('espera', 0); narrar(''); break;
      case 'pontos': {
        const ref = aberto(d.time);
        const pts = entre(d.pts, 1, 100000, 1);
        if (!ref) return false;
        gol(ref, pts, { nome: 'Apresentador', foto: '', gols: 0, tot: 0 }, null, 'painel');
        break;
      }
      case 'cfg': m.cfg = ajustarCfg(Object.assign({}, m.cfg, d)); distribuir(); break;
      case 'presentesDaLive': { // a lista de presentes da live, com número, preço e figura de cada um
        const visto = new Set();
        const lista = [];
        for (const g of (Array.isArray(d.lista) ? d.lista : []).slice(0, 2000)) {
          if (!g) continue;
          const id = String(g.id == null ? '' : g.id).slice(0, 24), api = String(g.nome || '').slice(0, 60);
          const moedas = entre(g.moedas, 0, 1000000, 0);
          if (!id || !api || moedas < 1 || visto.has(id)) continue;
          visto.add(id);
          const c = CAT.achar(api, moedas);
          lista.push({
            id, api, nome: c && !c.cortado ? c.nome : api, en: c ? c.en : '', moedas,
            icone: /^https:\/\//.test(String(g.icone || '')) ? String(g.icone).slice(0, 500) : '',
            emoji: c ? c.emoji : '', ordem: c ? c.ordem : 10000 + lista.length, travado: false, evitar: !!(c && c.evitar), cortado: false,
          });
        }
        daLive = lista.length ? lista : null;
        distribuir();
        break;
      }
      case 'zerarTitulos': m.titulos = {}; break;
      case 'zerarRanking': for (const r of m.torcida.values()) { r.tot = 0; r.moedas = 0; r.gols = 0; } break;
      default: return false;
    }
    mudou();
    return true;
  }

  /* ---------- o que a tela recebe ---------- */
  function melhores(j, lado, n) {
    const c = j.contrib[lado];
    return Object.keys(c).sort((x, y) => c[y] - c[x]).slice(0, n).map(uid => {
      const r = m.torcida.get(uid) || {};
      return { nome: r.nome || '', foto: r.foto || '', pts: c[uid] };
    });
  }

  function ranking(n) {
    const campo = m.cfg.ranking === 'gols' ? 'tot' : 'moedas';
    const lista = [];
    for (const r of m.torcida.values()) if (r[campo] > 0) lista.push(r); // quem só comenta no chat não entra no ranking de moedas
    lista.sort((x, y) => y[campo] - x[campo] || y.tot - x.tot);
    return lista.slice(0, n).map(r => ({ nome: r.nome, foto: r.foto, time: r.t, v: r[campo], gols: r.tot }));
  }

  function estado() {
    const e = {
      agora: agora(), rev: m.rev,
      fase: m.fase, pausado: m.pausado, fimEm: m.fimEm, restante: m.restante, duracao: m.duracao,
      numero: m.numero,
      cfg: Object.assign({}, m.cfg),
      titulos: m.titulos,
      narra: m.narra,
      evs: m.evs,
      ranking: ranking(8),
      torcedores: m.torcida.size,
      copa: null, insc: null,
    };
    if (m.copa) {
      const ult = m.copa.rodadas.length - 1;
      e.copa = {
        times: m.copa.times, rodada: m.copa.rodada, campeao: m.copa.campeao, craque: m.copa.craque,
        presentes: Object.fromEntries(Object.keys(m.copa.presentes || {}).map(t => {
          const p = m.copa.presentes[t];
          return [t, { nome: p.nome, moedas: p.moedas, icone: p.icone, emoji: p.emoji }];
        })),
        rodadas: m.copa.rodadas.map((rod, r) => rod.map(j => {
          const o = { a: j.a, b: j.b, pa: j.pa, pb: j.pb, est: j.est, v: j.v, pen: j.pen, ouro: j.ouro };
          if (r === m.copa.rodada) {
            const n = r === ult ? 3 : 1;
            o.fa = m.fas[j.a] || 0; o.fb = m.fas[j.b] || 0;
            o.ca = melhores(j, 'a', n); o.cb = melhores(j, 'b', n);
          }
          return o;
        })),
      };
    }
    if (m.fase === 'inscricao') {
      const vagas = tamanhoPossivel();
      const ids = new Set(m.cfg.fixos.filter(id => porId.has(id)));
      for (const id of Object.keys(m.votos)) if (m.votos[id] > 0) ids.add(id);
      const fixo = id => m.cfg.fixos.includes(id);
      const lista = [...ids].map(id => ({ t: id, v: m.votos[id] || 0, fixo: fixo(id) }))
        .sort((x, y) => (y.fixo - x.fixo) || y.v - x.v || (m.votoTs[x.t] || 0) - (m.votoTs[y.t] || 0));
      e.insc = { vagas, lista: lista.slice(0, vagas + 6), total: lista.reduce((s, x) => s + x.v, 0) };
    }
    return e;
  }

  /* resumo leve, para o simulador e os testes */
  function resumo() {
    return {
      fase: m.fase,
      abertos: [...emCampo.keys()].filter(id => aberto(id)),
      naCopa: m.copa ? m.copa.times.slice() : [],
      presentes: (m.copa && m.copa.presentes) || {},
      ligas: m.cfg.ligas.slice(),
    };
  }

  /* ---------- guardar e retomar ---------- */
  function salvar() {
    const torcida = [];
    for (const [id, r] of m.torcida) if (r.t || r.tot || r.cart) torcida.push([id, r]);
    return {
      v: 1, cfg: m.cfg, fase: m.fase, pausado: m.pausado, duracao: m.duracao,
      falta: m.pausado ? m.restante : (m.fimEm == null ? null : Math.max(0, m.fimEm - agora())),
      numero: m.numero, copa: m.copa, votos: m.votos, votoTs: m.votoTs, titulos: m.titulos,
      narra: m.narra, torcida,
    };
  }

  function carregar(s) {
    if (!s || s.v !== 1) return false;
    m.cfg = ajustarCfg(s.cfg);
    m.numero = s.numero || 0;
    m.titulos = s.titulos || {};
    m.votos = s.votos || {};
    m.votoTs = s.votoTs || {};
    m.narra = s.narra || null;
    m.torcida.clear();
    m.fas = {};
    for (const [id, r] of s.torcida || []) {
      if (r.t && !porId.has(r.t)) r.t = null;
      m.torcida.set(String(id), Object.assign({ t: null, nome: '', foto: '', cart: 0, gols: 0, tot: 0, moedas: 0, visto: 0 }, r));
      if (r.t) m.fas[r.t] = (m.fas[r.t] || 0) + 1;
    }
    const copaBoa = s.copa && Array.isArray(s.copa.times) && s.copa.times.every(id => porId.has(id));
    m.copa = copaBoa ? s.copa : null;
    m.fase = m.copa || s.fase === 'inscricao' ? s.fase : 'espera';
    m.duracao = s.duracao || 0;
    m.pausado = !!s.pausado && s.falta != null;
    m.restante = m.pausado ? s.falta : null;
    m.fimEm = !m.pausado && s.falta != null && m.fase !== 'espera' ? agora() + s.falta : null;
    emCampo.clear();
    if (m.copa && !m.copa.presentes) distribuir(); else indexar();
    if (m.copa && (m.fase === 'jogo' || m.fase === 'prorrogacao')) {
      for (const j of rodadaAtual()) { emCampo.set(j.a, { j, lado: 'a' }); emCampo.set(j.b, { j, lado: 'b' }); }
    }
    mudou();
    return true;
  }

  /* presentes que podem ir para os times (os primeiros da fila), para o painel mostrar e bloquear */
  function fila() {
    const fora = new Set(m.cfg.semPresente);
    return {
      daLive: !!daLive,
      lista: candidatos(true).slice(0, 48).map(p => ({ nome: p.nome, moedas: p.moedas, icone: p.icone, emoji: p.emoji, fora: fora.has(limpar(p.nome)) })),
    };
  }

  return {
    chat, presente, curtida, tique, comando, estado, resumo, salvar, carregar, fila,
    acharTime: (txt, jaTem) => { const t = acharTime(txt, !!jaTem); return t ? t.id : null; },
    get cfg() { return m.cfg; },
    get rev() { return m.rev; },
    set aoMudar(f) { aoMudar = f; },
  };
}

return { criarMotor, PADRAO, TAMANHOS, nomeDaRodada, limpar };
});
