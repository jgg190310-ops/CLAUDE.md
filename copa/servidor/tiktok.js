/* Copa das Torcidas — tradução do que chega do TikTok para o que o motor entende.
   Fica separado do servidor para poder ser testado sem live. Os nomes dos campos
   mudam de uma versão para outra da biblioteca, então cada um é procurado em mais
   de um lugar. */
'use strict';

/* quem mandou: { id, nome, foto } */
function pessoa(u) {
  if (!u) return null;
  const id = u.userId || u.id || u.uniqueId || u.displayId;
  if (!id || String(id) === '0') return null;
  const foto = (u.profilePicture && (u.profilePicture.url || u.profilePicture.urlList || [])[0]) || u.profilePictureUrl ||
    (u.avatarThumb && (u.avatarThumb.urlList || u.avatarThumb.url || [])[0]) || '';
  return {
    id: String(id),
    nome: String(u.nickname || u.uniqueId || u.displayId || 'Torcedor'),
    foto: typeof foto === 'string' && foto.startsWith('https://') ? foto : '',
  };
}

/* Presente "de sequência" (a rosa, por exemplo) chega várias vezes enquanto a pessoa
   aperta, com o total subindo: 1, 2, 3... e mais uma vez no fim. Devolve só a diferença
   de cada aviso, para o gol aparecer na hora e nenhum presente contar duas vezes. */
function criarLeitorDePresentes(agora) {
  agora = agora || (() => Date.now());
  const sequencias = new Map();

  function ler(d) {
    const u = pessoa(d && d.user);
    if (!u) return null;
    const g = d.giftDetails || d.gift || {}, ext = d.extendedGiftInfo || {};
    const tipo = Number(g.giftType != null ? g.giftType : g.type != null ? g.type : ext.type);
    const moedas = Number(g.diamondCount || ext.diamond_count || d.diamondCount) || 0;
    const nome = String(g.giftName || g.name || ext.name || d.giftName || 'presente');
    const total = Math.max(1, Number(d.repeatCount) || 1);
    let qtd = total;
    if (tipo === 1) {
      const k = u.id + ':' + d.giftId + ':' + (d.groupId || '');
      const antes = sequencias.get(k);
      if (antes && total >= antes.n) qtd = total - antes.n;
      if (d.repeatEnd) sequencias.delete(k); else sequencias.set(k, { n: total, ts: agora() });
      if (qtd <= 0) return null;
    }
    return { u, qtd, moedas, nome };
  }

  /* esquece sequências que ficaram sem o aviso de fim */
  function faxina() {
    const corte = agora() - 90000;
    for (const [k, v] of sequencias) if (v.ts < corte) sequencias.delete(k);
  }

  return { ler, faxina };
}

module.exports = { pessoa, criarLeitorDePresentes };
