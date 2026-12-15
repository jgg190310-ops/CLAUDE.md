/* Copa das Torcidas — presentes do TikTok.

   Na copa, cada time recebe um presente barato (1 moeda, por padrão) que fica ao lado
   do escudo: quem manda aquele presente marca gol para aquele time.

   Esta lista foi lida da gravação de tela de 14/12/2026 (aba "Presentes" de uma live
   no Brasil): nome como aparece no aplicativo e preço em moedas. O TikTok muda a lista
   e os preços quando quer, então ela é só o ponto de partida: quando o servidor conecta
   à live, entra a lista de verdade daquela live, com as figuras dos presentes.

   Cada linha: ['Nome no app', moedas, 'nome em inglês', 'emoji', marca]
   - o nome em inglês é como o TikTok costuma mandar o presente para programas de fora;
     só está preenchido onde é conhecido
   - o emoji aparece no placar enquanto a figura do presente não chegou
   - nome terminado em "…" estava cortado na tela: vale o começo
   - marca 't' = apareceu com cadeado (nem todo mundo consegue mandar)
     marca 'e' = evitar na distribuição (parecido demais com outro) */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.CopaPresentes = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const LISTA = [
  ['Rosa', 1, 'Rose', '🌹'], ['Bom jogo', 1, 'GG', '🎮'], ['TikTok', 1, 'TikTok', '🎵'], ['Heart Me', 1, 'Heart Me', '💖'],
  ['Casquinha de sorvete', 1, 'Ice Cream Cone', '🍦'], ['Fatia de bolo', 1, '', '🍰'], ['Rosa branca', 1, 'White Rose', '🤍'], ['Amo você', 1, '', '🥰'],
  ['Piscadinha', 1, '', '😉'], ['Incrível', 1, '', '🐱'], ['Pop', 1, '', '🎧'], ['Clássicas', 1, '', '📻'],
  ['Estilo livre', 1, '', '🎹'], ['Bengala doce', 1, '', '🍭'], ['Bastão brilhante', 1, '', '🪄'], ['Batida de mirwas', 1, '', '🥁'],
  ['Mantap', 1, '', '👍'], ['LIVE FEST 26', 1, '', '🎶'], ['Melodia do Chimarr…', 1, '', '🧉'], ['Dallah de boas-vind…', 1, '', '🫖'],
  ['Véu do Poder', 1, '', '🎭', 't'], ['Graça de Marfim', 1, '', '🦌', 't'],
  ['Mãos fazendo coração', 5, 'Finger Heart', '🫰'], ['Bebida de coco', 5, '', '🥥'], ['Ingresso de bis', 5, '', '🎟️'], ['Mencionar o nome', 5, '', '👄'],
  ['Reação exagerada', 5, '', '🤪'], ['Aroma de amor', 5, '', '💗'], ['Vibes da Costa Sul', 5, '', '🌅'], ['Fogos de artifício ef…', 5, '', '🎇'],
  ['Dedos divinos', 6, '', '🖐️'],
  ['Mini dino', 10, '', '🦖'], ['Lupa', 10, '', '🔍'], ['Cookie de Natal', 10, '', '🍪'], ['Câmera lenta', 10, '', '🐌'], ['Colar da amizade', 10, '', '🧸'],
  ['Pan de Muerto', 10, '', '🥯'], ['Passe da Jornada', 10, '', '🎫'], ['Gostei do que vi', 10, '', '👀'], ['Observador de Estr…', 10, '', '⭐'],
  ['Rosa', 10, 'Rosa', '🌹', 'e'],
  ['Celebração para mi…', 15], ['Muito bem!', 15], ['Correio de letras', 15],
  ['Perfume', 20, 'Perfume', '🧴'], ['Artista de rua G.O.A…', 20],
  ['Rosquinha', 30, 'Doughnut', '🍩'], ['Capybara', 30, 'Capybara', '🦫'], ['Satélite', 30], ['Buquê de flores', 30, '', '💐'],
  ['Bola de Futebol', 39, '', '⚽'],
  ['Grou de papel', 99, 'Paper Crane', '🕊️'], ['Chapéu e Bigode', 99, 'Hat and Mustache', '🤠'], ['Quena da Tranquilid…', 99], ['Acordeão fiesta', 99],
  ['Mestre do pad', 99], ['Guitarra Groove', 99], ['Healing Sape', 99], ['Melodia Floral', 99], ['Qanun do palácio', 99],
  ['Explorador do FEST', 99], ['Sino de Pérola', 99],
  ['Mãos em coração', 100, 'Hand Hearts', '🫶'], ['Super GG', 100], ['Controle de videog…', 100], ['Urso Misha', 100, '', '🧸'], ['Confete', 100, 'Confetti', '🎉'],
  ['"Procurado" com es…', 100], ['Amo meu terráqueo', 100],
  ['Flauta Tempo', 149], ['Ney místico', 149], ['Clarinete do groove', 149], ['Beijo', 150, '', '💋'],
  ['Flauta Mística', 199], ['Robô do Ritmo', 199], ['Batida que toca no…', 199], ['Coqueiro', 199, '', '🌴'], ['Luminárias suspens…', 199],
  ['Amo você', 199], ['Coroa', 199, '', '👑'], ['Melodia de teclado', 199], ['Best to give me', 199], ['Trompete Floral', 199], ['mão de rosa', 199], ['Corações', 199],
  ['Colar dourado', 200], ['Semsemia', 200], ['Baglama', 200],
  ['Sapo cantor', 249], ['Tambor explosivo', 249], ['Eletrizante', 249],
  ['Romance no violonc…', 299], ['Frutas Amigas', 299], ['Luvas de boxe', 299, 'Boxing Gloves', '🥊'], ['Toalha de torcida', 299], ['Corgi', 299, 'Corgi', '🐶'],
  ['Vamos lá!', 299], ['Coroa do ritmo', 299], ['Cartola disco', 299], ['Energia do FEST', 299], ['Alaúde floral', 299],
  ['O mais melhor da g…', 300], ['Antena parabólica', 300],
  ['Vibes eletrônicas', 349], ['Cogumelo do rock', 349], ['Mestre do djembê', 349], ['Melodia retrô', 349], ['Chopin na chuva', 349],
  ['Headset Retrô', 349], ['Demônio do rock', 349],
  ['Rocky, o feijão radi…', 399], ['Sage, o feijão inteli…', 399], ['Jollie, a feijão alegre', 399], ['Vento no kemenche', 399], ['Rosie, a feijão cor d…', 399],
  ['Dança do Cacto', 399], ['Rosa para sempre', 399, 'Forever Rosa'], ['Set de DJ', 399], ['Saxofone cantante', 399], ['Cante em sintonia', 399],
  ['Serenata floral', 399], ['Serenata de primav…', 399],
  ['Eco da Sereia', 400], ['Papagaio Pop', 400], ['Gatos do rock', 400], ['Rockstar de Neon', 400], ['Sax estrelado', 400], ['Acordeão Mágico', 400],
  ['Teclas Bate-coração', 400], ['Onda do DJ', 400], ['Serenata lunar', 400], ['Aerossol musical', 400], ['Phin Bloom', 400],
  ['Música de amor ele…', 449], ['Cordas cibernéticas', 449], ['Boogie do Palhaço', 449],
  ['Canto brilhante', 450], ['Cowboy cor-de-rosa', 450], ['Penas de diva', 450],
  ['Coral', 499, 'Coral', '🪸'], ['Mestre das Teclas', 499], ['Ukulelê da Ilha', 499],
  ['Pistola de dinheiro', 500, 'Money Gun', '💸'], ['Você é demais', 500], ['DJ Óculos', 500], ['Perdido na sua músi…', 500], ['Exposição de flores', 500],
  ['Gênio da Bateria', 500], ['Acordes de mel', 500], ['Guitarra do Coração', 500], ['Moicano Punk', 500], ['Armadura Celeste', 500],
  ['Hamster da Bateria', 549], ['Afinação felina', 550],
  ['DJ em estilo cerejeira', 600], ['Flauta de cerejeira', 600], ['Cisne', 699, 'Swan', '🦢'], ['Sax appeal', 700], ['Qual Bro?', 799],
  ['Trem', 899, 'Train', '🚂'], ['Balanço no palco', 899], ['Encontro na Praia', 899], ['Viagem com você', 999],
  ['Amor de Melancia', 1000, 'Watermelon Love', '🍉'], ['Galáxia', 1000, 'Galaxy', '🌌'], ['Chuva de estrelas', 1000], ['Coroa do Acelerador', 1000],
  ['Fitas reluzentes', 1000], ['Selo LIVE Pro', 1000],
  ['Árvore de Diamante', 1088], ['Fogos de artifício', 1088, 'Fireworks', '🎆'], ['Gato assustador', 1200], ['Piquenique de outo…', 1300],
  ['Distorsão Temporal', 1500], ['Estreia na corrida', 1500], ['Encontro futuro', 1500], ['Tudo por um sonho', 1500], ['Microfone estiloso', 1500],
  ['Sob controle', 1500], ['Teste de ignição', 1500], ['Cartão de saudação', 1500],
  ['Bastão luminoso', 1599], ['Músico do FEST', 1599], ['Abraço de outro pla…', 1600], ['Estilo livre', 1800],
  ['Cooper voando par…', 1999], ['Fogos de Artifício…', 1999], ['Músico de rua com r…', 1999],
  ['Mergulho no palco', 2000], ['Ribbit Ribbit', 2000], ['Mergulho com balei…', 2150, 'Whale Diving', '🐋'], ['O soco de Rocky', 2199],
  ['Serenata de trenó', 2200], ['Onda de luzes', 2200], ['Rock Assustador', 2200], ['Tom pé de trovão', 2499], ['DJ na Piscina', 2500],
  ['Queria um docinho?', 2599], ['Confete de comemo…', 2800],
  ['Motocicleta', 2988, 'Motorcycle', '🏍️'], ['Sonho rosa', 2988], ['Urso Dançante', 2999], ['Serenata da Arraia', 2999], ['Dia na praia', 2999],
  ['Ônibus de festa', 2999], ['Match Maniac', 2999], ['Hora do show do FE…', 2999], ['Medalha do Rankin…', 2999], ['Maníaco Enevoado', 2999], ['Palco do Grande Pr…', 2999],
  ['Chuva de meteoros', 3000, 'Meteor Shower', '☄️'], ['Ídolo do Halloween', 3200], ['Galinha do hip hop', 3200], ['Boas festas', 3999],
  ['Leon, o gatinho', 4888, 'Leon the Kitten', '🐱'], ['Jato particular', 4888, 'Private Jet', '🛩️'], ['Promessa do Gu…', 4999],
  ['Jatos Voadores', 5000, 'Flying Jets'], ['Unicórnio de fantasia', 5000], ['Ellie, o elefante', 5000], ['Arma de diamante', 5000], ['Árvore de Natal', 5999, '', '🎄'],
  ['Cidade do futuro', 6000, 'Future City'], ['Trabalhe muito e se…', 6000], ['Rust reforjado', 6000], ['Chegada poderosa', 6000],
  ['Lili, o Leopardo', 6599], ['Tapete vermelho do…', 6600], ['Carro esportivo', 7000, 'Sports Car', '🏎️'], ['Leon e Lili', 9699], ['Você é procurado!', 9999],
  ['Planeta maravilhoso', 10000], ['Pista de Corrida ao…', 10000], ['Luzes Acessas', 10000], ['Falcão', 10999, 'Falcon', '🦅'],
  ['Jornada Interestelar', 14999, 'Interstellar', '🚀'], ['Trajetória futura', 15000], ['Festa sem parar', 15000], ['Parque de diversões', 17000],
  ['Rust contra o mundo', 18999], ['Ária da Sereia', 22500], ['O Sonho de Adam', 25999], ['Chama de Dragão', 26999, 'Dragon Flame', '🐉'],
  ['Leão', 29999, 'Lion', '🦁'], ['Sam, a Baleia', 30000, 'Sam the Whale', '🐳'], ['Zeus', 34000, 'Zeus', '⚡'], ['Leon e Lion', 34000, 'Leon and Lion'],
  ['Estrelas do TikTok', 39999], ['TikTok Universe', 44999, 'TikTok Universe', '🌠'],
];

function limpar(s) {
  return String(s == null ? '' : s).toLowerCase().normalize('NFD')
    .replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

const PRESENTES = LISTA.map(([nome, moedas, en, emoji, marca], ordem) => ({
  nome, moedas, en: en || '', emoji: emoji || '', ordem,
  cortado: nome.endsWith('…'),
  travado: marca === 't', evitar: marca === 'e',
  chave: limpar(nome),
}));

/* procura na lista pelo nome (e, se vier, pelo preço: há dois "Rosa" e dois "Amo você") */
function achar(nome, moedas) {
  const k = limpar(nome);
  if (!k) return null;
  const serve = p => p.chave === k || (p.en && limpar(p.en) === k) || (p.cortado && k.startsWith(p.chave));
  const todos = PRESENTES.filter(serve);
  if (!todos.length) return null;
  if (moedas == null) return todos[0];
  return todos.find(p => p.moedas === Number(moedas)) || null;
}

return { PRESENTES, achar, limpar };
});
