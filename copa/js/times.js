/* Copa das Torcidas — os times (futebol masculino, primeira divisão de cada país).

   Para acrescentar, tirar ou corrigir um time, mexa só neste arquivo. Cada linha é:

     ['código', 'Nome no placar', 'SIGLA', 'cor1 cor2 cor3', 'desenho', peso, 'apelidos']

   código    curto e sem repetir dentro da liga (vira o id "liga-código", ex.: bra-fla)
   SIGLA     2 a 4 letras, aparece dentro do escudo
   cores     em hexadecimal, separadas por espaço; a terceira é opcional
   desenho   liso · listras · faixas · metade · quartos · faixa · pala · banda ·
             diagonal · chevron · cruz · tri · topo · estrela
             com "/c" o escudo fica redondo e com "/b" em forma de bandeira (ex.: 'liso/c')
   peso      1 a 5: quanto maior, mais chance de entrar quando a vaga é sorteada
   apelidos  o que a torcida digita no chat, separados por vírgula. O nome do time já vale.
             "?apelido"  só vale se a mensagem for exatamente o apelido (palavras comuns: real, city, galo)
             "!apelido"  este time tem a preferência quando o apelido serve para mais de um
             "-apelido"  tira um apelido automático (ex.: "-como" para o Como não pegar a palavra "como")

   Os escudos são desenhados pelo sistema com as cores do time. Para usar uma imagem
   no lugar, salve-a em copa/logos/ com o id do time (ex.: logos/bra-fla.png). */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.CopaTimes = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const LIGAS = [
  { id: 'bra', nome: 'Brasileirão', pais: 'Brasil' },
  { id: 'arg', nome: 'Liga Argentina', pais: 'Argentina' },
  { id: 'mls', nome: 'MLS', pais: 'Estados Unidos' },
  { id: 'esp', nome: 'La Liga', pais: 'Espanha' },
  { id: 'eng', nome: 'Premier League', pais: 'Inglaterra' },
  { id: 'fra', nome: 'Ligue 1', pais: 'França' },
  { id: 'ksa', nome: 'Liga Saudita', pais: 'Arábia Saudita' },
  { id: 'por', nome: 'Liga Portugal', pais: 'Portugal' },
  { id: 'ita', nome: 'Serie A', pais: 'Itália' },
  { id: 'ger', nome: 'Bundesliga', pais: 'Alemanha' },
];

const P = '#111111', B = '#FFFFFF';

const ELENCO = {
  /* ---------- Brasil · Série A (os 20 de 2026 e os 4 que sobem para 2027) ---------- */
  bra: [
    ['fla', 'Flamengo', 'FLA', `#C3151C ${P}`, 'faixas', 5, 'mengo,mengao,fla,crf'],
    ['pal', 'Palmeiras', 'PAL', `#00693E ${B}`, 'liso/c', 5, '!verdao,porco,palestra,sep'],
    ['cor', 'Corinthians', 'SCCP', `${P} ${B}`, 'liso/c', 5, 'timao,coringao,sccp,curintia'],
    ['sao', 'São Paulo', 'SPFC', `${B} #E3001B ${P}`, 'faixa/b', 5, 'spfc,sao paulo fc,tricolor paulista,soberano'],
    ['san', 'Santos', 'SAN', `${B} ${P}`, 'liso', 4, 'peixe,santastico,sfc'],
    ['gre', 'Grêmio', 'GRE', `#0D80BF ${P} ${B}`, 'tri/c', 4, 'imortal,tricolor gaucho,gremista'],
    ['int', 'Internacional', 'SCI', `#D6001C ${B}`, 'liso/c', 4, '!?inter,!colorado,sport club internacional'],
    ['cam', 'Atlético-MG', 'CAM', `${P} ${B}`, 'listras', 4, '!atletico,atletico mg,atletico mineiro,galo,cam,galo doido'],
    ['cru', 'Cruzeiro', 'CRU', `#0A3FA8 ${B}`, 'estrela/c', 4, 'raposa,cabuloso,zeiro'],
    ['flu', 'Fluminense', 'FLU', `#7A1437 #00694E ${B}`, 'tri', 4, 'flu,nense,fluzao,tricolor carioca'],
    ['bot', 'Botafogo', 'BOT', `${P} ${B}`, 'estrela', 4, 'fogao,glorioso,bfr,?fogo'],
    ['vas', 'Vasco', 'VAS', `${P} ${B} #D6001C`, 'banda', 4, 'vascao,vasco da gama,gigante da colina,crvg'],
    ['bah', 'Bahia', 'BAH', `#0056A6 #E3001B ${B}`, 'tri', 3, 'bahea,esquadrao,tricolor de aco'],
    ['vit', 'Vitória', 'VIT', `#D6001C ${P}`, 'listras', 3, '!?vitoria,ec vitoria,vitoria ba,leao da barra'],
    ['rbb', 'Bragantino', 'RBB', `${B} #D2003C`, 'liso', 2, 'red bull bragantino,rb bragantino,massa bruta'],
    ['mir', 'Mirassol', 'MIR', `#FFD200 #00693E`, 'liso', 2, 'leao caipira'],
    ['cfc', 'Coritiba', 'CFC', `${B} #00544D`, 'faixa/c', 3, 'coxa,coxa branca,curitiba'],
    ['cap', 'Athletico-PR', 'CAP', `#C8102E ${P}`, 'listras', 3, 'athletico,athletico paranaense,atletico paranaense,atletico pr,furacao,cap'],
    ['cha', 'Chapecoense', 'CHA', `#00913F ${B}`, 'liso', 2, 'chape,verdao do oeste'],
    ['rem', 'Remo', 'REM', `#0B1F47 ${B}`, 'liso', 2, 'clube do remo,leao azul'],
    ['nov', 'Novorizontino', 'NOV', `#FFD200 ${P}`, 'listras', 2, 'tigre do vale,aurinegro,furia novorizontino,gremio novorizontino'],
    ['juv', 'Juventude', 'ECJ', `#00843D ${B}`, 'listras', 2, '?ju,papo,juventude rs,ec juventude'],
    ['vil', 'Vila Nova', 'VILA', `#D6001C ${B}`, 'liso', 2, '?vila,vila nova go,tigrao'],
    ['for', 'Fortaleza', 'FOR', `#0056A6 #E3001B ${B}`, 'tri/b', 3, 'leao do pici,fortaleza ec,laion'],
  ],

  /* ---------- Argentina · Primera División (2026, mais o Godoy Cruz, que sobe para 2027) ---------- */
  arg: [
    ['boc', 'Boca Juniors', 'BOC', '#0A3A8A #FDB913', 'faixa', 5, 'boca,xeneize,bostero'],
    ['riv', 'River Plate', 'RIV', `${B} #E3001B`, 'banda', 5, 'river,millonarios,millo,gallinas'],
    ['rac', 'Racing', 'RAC', `#6CACE4 ${B}`, 'listras', 4, '!?racing,racing club,academia'],
    ['ind', 'Independiente', 'CAI', `#E3001B ${B}`, 'liso', 4, 'rojo,diablos rojos,rey de copas'],
    ['slo', 'San Lorenzo', 'SLO', '#0B2A5B #C8102E', 'listras', 4, 'ciclon,cuervo,casla'],
    ['est', 'Estudiantes', 'EDLP', `#E3001B ${B}`, 'listras', 3, '!estudiantes,estudiantes de la plata,pincha,edlp'],
    ['vel', 'Vélez Sarsfield', 'VEL', `${B} #0033A0`, 'chevron', 3, 'velez,fortin'],
    ['nob', "Newell's", 'NOB', `#E3001B ${P}`, 'metade', 3, 'newells,newells old boys,newell,lepra'],
    ['rce', 'Rosario Central', 'CEN', '#FFD200 #0033A0', 'listras', 3, 'canalla,?central'],
    ['tal', 'Talleres', 'TAL', `#0B2A5B ${B}`, 'listras', 3, 'talleres de cordoba,la t'],
    ['hur', 'Huracán', 'HUR', `${B} #E3001B`, 'liso', 2, 'globo,quemero'],
    ['lan', 'Lanús', 'LAN', `#7A1437 ${B}`, 'liso', 2, 'granate'],
    ['arj', 'Argentinos Jrs', 'ARG', `#E3001B ${B}`, 'banda', 2, 'argentinos juniors,argentinos,bicho'],
    ['bel', 'Belgrano', 'BEL', `#5BC2E7 ${B}`, 'liso', 2, 'pirata,belgrano de cordoba'],
    ['glp', 'Gimnasia LP', 'GELP', `${B} #0B2A5B`, 'faixa', 2, '!gimnasia,gimnasia la plata,gimnasia y esgrima,lobo platense,gelp'],
    ['ban', 'Banfield', 'BAN', `${B} #00843D`, 'listras', 2, 'taladro'],
    ['dyj', 'Defensa y Justicia', 'DYJ', '#FFD200 #00843D', 'liso', 2, 'defensa,halcon'],
    ['tig', 'Tigre', 'TIG', '#0033A0 #E3001B', 'faixa', 2, '?tigre,club atletico tigre,matador de victoria'],
    ['pla', 'Platense', 'PLA', `${B} #5B3A1E`, 'faixa', 2, 'calamar'],
    ['uni', 'Unión', 'USF', `#E3001B ${B}`, 'listras', 2, '?union,union de santa fe,union santa fe,tatengue'],
    ['atu', 'Atlético Tucumán', 'ATU', `#6CACE4 ${B}`, 'listras', 2, 'atletico tucuman,tucuman,decano'],
    ['ins', 'Instituto', 'INS', `#E3001B ${B}`, 'listras', 1, '?instituto,instituto de cordoba,la gloria'],
    ['cco', 'Central Córdoba', 'CCO', `${P} ${B}`, 'listras', 1, 'central cordoba,ferroviario'],
    ['bac', 'Barracas Central', 'BAC', `#E3001B ${B}`, 'liso', 1, 'barracas,guapo'],
    ['sar', 'Sarmiento', 'SAR', `#00843D ${B}`, 'liso', 1, 'sarmiento de junin'],
    ['rie', 'Deportivo Riestra', 'RIE', `${P} ${B}`, 'liso', 1, 'riestra,malevo'],
    ['irv', 'Ind. Rivadavia', 'CSIR', `#0B2A5B ${B}`, 'liso', 1, 'independiente rivadavia,rivadavia,lepra mendocina'],
    ['ald', 'Aldosivi', 'ALD', '#00843D #FFD200', 'listras', 1, 'tiburon'],
    ['gme', 'Gimnasia Mendoza', 'GEM', `${B} ${P}`, 'listras', 1, 'gimnasia de mendoza,lobo mendocino'],
    ['erc', 'Estudiantes RC', 'ERC', `#6CACE4 ${B}`, 'listras', 1, 'estudiantes de rio cuarto,estudiantes rio cuarto,leon del imperio'],
    ['gcr', 'Godoy Cruz', 'GOD', `#0033A0 ${B}`, 'liso', 2, 'tomba,bodeguero'],
  ],

  /* ---------- Estados Unidos e Canadá · MLS 2026 ---------- */
  mls: [
    ['mia', 'Inter Miami', 'MIA', `#F7B5CD ${P}`, 'liso/c', 5, 'miami,las garzas'],
    ['lag', 'LA Galaxy', 'LAG', `${B} #00245D #FFD200`, 'banda', 4, 'galaxy,los angeles galaxy'],
    ['lafc', 'LAFC', 'LAFC', `${P} #C39E6D`, 'liso/b', 4, 'los angeles fc,los angeles'],
    ['atl', 'Atlanta United', 'ATL', `#80000A ${P}`, 'listras/c', 3, 'atlanta'],
    ['sea', 'Seattle Sounders', 'SEA', '#5D9741 #005595', 'liso', 3, 'seattle,sounders'],
    ['nyc', 'New York City', 'NYC', '#6CACE4 #041E42', 'liso/c', 3, 'nycfc,new york city fc,nyc'],
    ['rbny', 'NY Red Bulls', 'RBNY', `${B} #ED1E36`, 'liso', 3, 'new york red bulls,red bulls,red bull new york'],
    ['por', 'Portland Timbers', 'PTFC', '#004812 #EBE72B', 'liso/c', 2, 'portland,timbers'],
    ['clb', 'Columbus Crew', 'CLB', `#FEDD00 ${P}`, 'liso/c', 2, 'columbus,?crew'],
    ['cin', 'FC Cincinnati', 'CIN', '#F05323 #263B80', 'liso', 2, 'cincinnati'],
    ['phi', 'Philadelphia Union', 'PHI', '#071B2C #B19B69', 'liso/c', 2, 'philadelphia,filadelfia'],
    ['orl', 'Orlando City', 'ORL', '#633492 #FDE192', 'liso', 2, 'orlando'],
    ['tor', 'Toronto FC', 'TFC', '#B81137 #455560', 'liso', 2, 'toronto'],
    ['van', 'Vancouver Whitecaps', 'VAN', `${B} #00245E`, 'liso', 2, 'vancouver,whitecaps'],
    ['mtl', 'CF Montréal', 'MTL', `${P} #0033A1`, 'listras', 2, 'montreal'],
    ['aus', 'Austin FC', 'ATX', `#00B140 ${P}`, 'listras', 2, 'austin'],
    ['clt', 'Charlotte FC', 'CLT', `#1A85C8 ${P}`, 'liso/c', 2, 'charlotte'],
    ['chi', 'Chicago Fire', 'CHI', '#E3001B #0A174A', 'liso', 2, 'chicago'],
    ['col', 'Colorado Rapids', 'COL', '#960A2C #9CC2EA', 'liso', 1, 'rapids'],
    ['dcu', 'D.C. United', 'DCU', `${P} #EF3E42`, 'liso', 2, 'dc united'],
    ['dal', 'FC Dallas', 'DAL', '#E81F3E #2A4076', 'faixas', 2, 'dallas'],
    ['hou', 'Houston Dynamo', 'HOU', `#F68712 ${P}`, 'liso', 2, 'houston,dynamo'],
    ['min', 'Minnesota United', 'MIN', '#8CD2F4 #231F20', 'liso', 1, 'minnesota,loons'],
    ['nsh', 'Nashville SC', 'NSH', '#ECE83A #1F1646', 'liso', 2, 'nashville'],
    ['ner', 'New England', 'NE', '#0A2240 #CE0E2D', 'liso', 1, 'new england revolution,revolution'],
    ['rsl', 'Real Salt Lake', 'RSL', '#B30838 #013A81', 'liso', 1, 'salt lake'],
    ['sdg', 'San Diego FC', 'SD', '#1B4D8C #C0C8CC', 'liso', 2, 'san diego'],
    ['sje', 'San Jose', 'SJ', `#0067B1 ${P}`, 'liso', 1, 'san jose earthquakes,earthquakes,quakes'],
    ['skc', 'Sporting KC', 'SKC', '#91B0D5 #002F65', 'liso', 2, 'sporting kansas city,kansas city'],
    ['stl', 'St. Louis City', 'STL', '#EC1458 #001544', 'liso', 1, 'st louis,saint louis,st louis city sc'],
  ],

  /* ---------- Espanha · La Liga 2026/27 ---------- */
  esp: [
    ['rma', 'Real Madrid', 'RMA', `${B} #FEBE10`, 'liso/c', 5, '!?real,?madrid,merengue,hala madrid'],
    ['fcb', 'Barcelona', 'BAR', '#A50044 #004D98', 'listras', 5, 'barca,fc barcelona,blaugrana,cule'],
    ['atm', 'Atlético de Madrid', 'ATM', `#CB3524 ${B}`, 'listras', 4, 'atletico madrid,atleti,colchoneros'],
    ['ath', 'Athletic Bilbao', 'ATH', `#EE2523 ${B}`, 'listras', 3, 'athletic club,bilbao,?athletic'],
    ['vil', 'Villarreal', 'VIL', '#FFE667 #005187', 'liso', 3, 'submarino amarelo,submarino amarillo'],
    ['bet', 'Real Betis', 'BET', `#00954C ${B}`, 'listras', 3, 'betis'],
    ['sev', 'Sevilla', 'SEV', `${B} #D4021D`, 'liso', 3, 'sevilha'],
    ['rso', 'Real Sociedad', 'RSO', `#0067B1 ${B}`, 'listras', 3, 'sociedad'],
    ['val', 'Valencia', 'VAL', `${B} ${P} #EE7814`, 'liso', 3, 'valencia cf'],
    ['cel', 'Celta de Vigo', 'CEL', `#8AC3EE ${B}`, 'liso', 2, 'celta,celta vigo'],
    ['osa', 'Osasuna', 'OSA', '#D91A21 #0A346F', 'liso', 2, ''],
    ['ray', 'Rayo Vallecano', 'RAY', `${B} #E53027`, 'banda', 2, '?rayo'],
    ['get', 'Getafe', 'GET', `#005999 ${B}`, 'liso', 2, ''],
    ['esp', 'Espanyol', 'ESP', `#007FC8 ${B}`, 'listras', 2, 'espanhol'],
    ['ala', 'Alavés', 'ALA', `#0761AF ${B}`, 'listras', 1, 'deportivo alaves'],
    ['lev', 'Levante', 'LEV', '#B4053F #005CA9', 'listras', 1, '?levante,levante ud'],
    ['elc', 'Elche', 'ELC', `${B} #05642C`, 'faixa', 1, ''],
    ['rrc', 'Racing Santander', 'RRC', `${B} #00843D ${P}`, 'liso', 2, 'racing de santander,santander,racinguistas'],
    ['dep', 'La Coruña', 'DEP', `#0057B8 ${B}`, 'listras', 3, 'deportivo la coruna,deportivo,depor'],
    ['mal', 'Málaga', 'MAL', `#6CACE4 ${B}`, 'listras', 2, 'malaga cf,boquerones'],
  ],

  /* ---------- Inglaterra · Premier League 2026/27 ---------- */
  eng: [
    ['ars', 'Arsenal', 'ARS', `#EF0107 ${B}`, 'liso', 5, 'gunners'],
    ['che', 'Chelsea', 'CHE', `#034694 ${B}`, 'liso/c', 5, '?blues'],
    ['liv', 'Liverpool', 'LIV', '#C8102E #00B2A9', 'liso', 5, 'lfc,?reds'],
    ['mci', 'Manchester City', 'MCI', '#6CABDD #1C2C5B', 'liso/c', 5, 'man city,!?city,citizens'],
    ['mun', 'Manchester United', 'MUN', '#DA291C #FBE122', 'liso', 5, 'man united,man utd,manchester,!?united,red devils'],
    ['tot', 'Tottenham', 'TOT', `${B} #132257`, 'liso', 4, 'spurs,tottenham hotspur'],
    ['new', 'Newcastle', 'NEW', `#241F20 ${B}`, 'listras', 4, 'newcastle united,magpies'],
    ['avl', 'Aston Villa', 'AVL', '#670E36 #95BFE5', 'liso', 3, '?villa'],
    ['eve', 'Everton', 'EVE', `#003399 ${B}`, 'liso', 3, 'toffees'],
    ['lee', 'Leeds United', 'LEE', `${B} #1D428A #FFCD00`, 'liso', 3, 'leeds'],
    ['bha', 'Brighton', 'BHA', `#0057B8 ${B}`, 'listras', 2, 'brighton hove albion,seagulls'],
    ['cry', 'Crystal Palace', 'CRY', '#1B458F #C4122E', 'listras', 2, '?palace'],
    ['nfo', 'Nottingham Forest', 'NFO', `#DD0000 ${B}`, 'liso', 2, 'nottingham,?forest'],
    ['ful', 'Fulham', 'FUL', `${B} ${P}`, 'liso', 2, ''],
    ['bre', 'Brentford', 'BRE', `#E30613 ${B}`, 'listras', 2, ''],
    ['bou', 'Bournemouth', 'BOU', `#DA291C ${P}`, 'listras', 2, 'cherries'],
    ['sun', 'Sunderland', 'SUN', `#EB172B ${B}`, 'listras', 2, 'black cats'],
    ['cov', 'Coventry City', 'COV', `#6CACE4 ${B}`, 'liso', 2, 'coventry,sky blues'],
    ['ips', 'Ipswich Town', 'IPS', `#0044A9 ${B}`, 'liso', 2, 'ipswich,tractor boys'],
    ['hul', 'Hull City', 'HUL', `#F5A12D ${P}`, 'listras', 2, 'hull,?tigers'],
  ],

  /* ---------- França · Ligue 1 2026/27 ---------- */
  fra: [
    ['psg', 'PSG', 'PSG', `#004170 #DA291C ${B}`, 'pala/c', 5, 'paris saint germain,paris sg,paris saint-germain,?paris'],
    ['om', 'Olympique de Marselha', 'OM', `${B} #2FAEE0`, 'liso', 4, 'marseille,marselha,olympique de marseille,olympique marseille'],
    ['lyo', 'Lyon', 'OL', `${B} #14387F #DA001A`, 'liso', 4, 'olympique lyonnais,olympique lyon,olympique de lyon'],
    ['mon', 'Monaco', 'ASM', `#E51B22 ${B}`, 'diagonal', 4, 'as monaco'],
    ['lil', 'Lille', 'LIL', '#E01E13 #20325F', 'liso', 3, 'losc'],
    ['nic', 'Nice', 'NICE', `${P} #DA001A`, 'listras', 3, '?nice,ogc nice'],
    ['ren', 'Rennes', 'REN', `#E13327 ${P}`, 'liso', 3, 'stade rennais'],
    ['len', 'Lens', 'RCL', '#EC1C24 #FFF200', 'listras', 3, '?lens,rc lens'],
    ['str', 'Strasbourg', 'STR', `#009FE3 ${B}`, 'liso', 2, 'estrasburgo,racing strasbourg'],
    ['tou', 'Toulouse', 'TOU', `#5A2D82 ${B}`, 'liso', 2, ''],
    ['bst', 'Brest', 'BST', `#E30613 ${B}`, 'liso', 2, 'stade brestois'],
    ['aux', 'Auxerre', 'AJA', `${B} #0055A4`, 'cruz', 1, 'aj auxerre'],
    ['ang', 'Angers', 'SCO', `${P} ${B}`, 'listras', 1, 'angers sco'],
    ['hac', 'Le Havre', 'HAC', '#7BB8E8 #14284B', 'liso', 1, 'havre'],
    ['lor', 'Lorient', 'FCL', `#F58113 ${P}`, 'liso', 1, ''],
    ['pfc', 'Paris FC', 'PFC', `#14284B ${B}`, 'liso', 2, ''],
    ['tro', 'Troyes', 'TRO', `#0055A4 ${B}`, 'liso', 1, 'estac'],
    ['lem', 'Le Mans', 'LEM', '#E3001B #FFD200', 'metade', 1, 'le mans fc'],
  ],

  /* ---------- Arábia Saudita · Saudi Pro League 2026/27 ---------- */
  ksa: [
    ['hil', 'Al-Hilal', 'HIL', `#0057B8 ${B}`, 'liso', 5, 'alhilal,hilal'],
    ['nas', 'Al-Nassr', 'NAS', '#FFD200 #0033A0', 'liso', 5, 'alnassr,nassr,al nasr,alnasr'],
    ['itt', 'Al-Ittihad', 'ITT', `#FFD200 ${P}`, 'listras', 5, 'alittihad,ittihad'],
    ['ahl', 'Al-Ahli', 'AHL', `#00843D ${B}`, 'liso', 4, 'alahli,ahli'],
    ['qad', 'Al-Qadsiah', 'QAD', '#E3001B #FFD200', 'listras', 2, 'alqadsiah,qadsiah,al qadisiyah'],
    ['shb', 'Al-Shabab', 'SHB', `${B} ${P}`, 'liso', 3, 'alshabab,shabab'],
    ['ett', 'Al-Ettifaq', 'ETT', '#00843D #E3001B', 'listras', 2, 'alettifaq,ettifaq'],
    ['taa', 'Al-Taawoun', 'TAA', '#FFD200 #0033A0', 'faixa', 2, 'altaawoun,taawoun'],
    ['fat', 'Al-Fateh', 'FAT', '#0057B8 #00843D', 'metade', 1, 'alfateh,fateh'],
    ['fay', 'Al-Fayha', 'FAY', '#F58113 #0033A0', 'liso', 1, 'alfayha,fayha'],
    ['khj', 'Al-Khaleej', 'KHJ', '#FFD200 #00843D', 'liso', 1, 'alkhaleej,khaleej'],
    ['riy', 'Al-Riyadh', 'RIY', `#E3001B ${P}`, 'listras', 1, 'alriyadh,riyadh'],
    ['kho', 'Al-Kholood', 'KHO', `#1D4ED8 ${B}`, 'liso', 1, 'alkholood,kholood'],
    ['neo', 'NEOM', 'NEOM', '#1B2A49 #D4AF37', 'liso', 2, 'neom sc'],
    ['haz', 'Al-Hazem', 'HAZ', '#E3001B #FFD200', 'metade', 1, 'alhazem,hazem'],
    ['abh', 'Abha', 'ABH', `${B} #0057B8`, 'liso', 1, 'abha club'],
    ['fai', 'Al-Faisaly', 'FAI', `#7A1437 ${B}`, 'liso', 1, 'alfaisaly,faisaly'],
    ['dir', 'Al-Diriyah', 'DIR', `${B} #0B5D3B #D4AF37`, 'liso', 1, 'aldiriyah,diriyah'],
  ],

  /* ---------- Portugal · Liga Portugal 2026/27 ---------- */
  por: [
    ['ben', 'Benfica', 'SLB', `#E20E0E ${B}`, 'liso', 5, 'slb,aguias,encarnados'],
    ['fcp', 'Porto', 'FCP', `#00428C ${B}`, 'listras', 5, 'fc porto,dragoes'],
    ['scp', 'Sporting', 'SCP', `#008057 ${B}`, 'faixas', 5, 'sporting cp,sporting lisboa,sporting de lisboa,leoes'],
    ['scb', 'Braga', 'SCB', `#DC0B15 ${B}`, 'liso', 3, 'sc braga,sporting braga'],
    ['vsc', 'Vitória de Guimarães', 'VSC', `${B} ${P}`, 'liso', 3, 'vitoria sc,guimaraes,vitoria guimaraes'],
    ['fam', 'Famalicão', 'FAM', `${B} #0057B8`, 'liso', 1, ''],
    ['scl', 'Santa Clara', 'SCL', `#E3001B ${B}`, 'liso', 1, ''],
    ['cpi', 'Casa Pia', 'CPA', `${P} ${B}`, 'liso', 1, ''],
    ['est', 'Estoril', 'EST', '#FFD200 #0033A0', 'liso', 1, 'estoril praia'],
    ['rav', 'Rio Ave', 'RAV', `#00843D ${B}`, 'listras', 1, ''],
    ['mor', 'Moreirense', 'MOR', `#00843D ${B}`, 'quartos', 1, ''],
    ['gil', 'Gil Vicente', 'GIL', '#E3001B #0033A0', 'liso', 1, ''],
    ['nac', 'Nacional', 'NAC', `${P} ${B}`, 'listras', 1, '?nacional,nacional da madeira'],
    ['aro', 'Arouca', 'ARO', '#FFD200 #0033A0', 'metade', 1, ''],
    ['eam', 'Estrela da Amadora', 'EAM', `#E3001B #00843D ${B}`, 'tri', 1, 'estrela amadora'],
    ['alv', 'Alverca', 'ALV', '#E3001B #0033A0', 'listras', 1, ''],
    ['mar', 'Marítimo', 'MAR', '#00843D #E3001B', 'listras', 2, 'maritimo da madeira,verde rubros'],
    ['acv', 'Académico de Viseu', 'ACV', `${P} ${B}`, 'metade', 1, 'academico viseu,viseu,viriatos'],
  ],

  /* ---------- Itália · Serie A 2026/27 ---------- */
  ita: [
    ['int', 'Inter de Milão', 'INT', `#0068A8 ${P}`, 'listras/c', 5, 'inter milao,inter de milao,inter milan,internazionale,nerazzurri,?inter'],
    ['mil', 'Milan', 'MIL', `#FB090B ${P}`, 'listras', 5, 'ac milan,rossoneri'],
    ['juv', 'Juventus', 'JUV', `${P} ${B}`, 'listras/b', 5, 'juve,vecchia signora'],
    ['nap', 'Napoli', 'NAP', `#12A0D7 ${B}`, 'liso/c', 4, 'napoles'],
    ['rom', 'Roma', 'ROM', '#8E1F2F #F0BC42', 'liso', 4, 'as roma'],
    ['laz', 'Lazio', 'LAZ', `#87D8F7 ${B}`, 'liso', 3, ''],
    ['ata', 'Atalanta', 'ATA', `#1E71B8 ${P}`, 'listras', 3, ''],
    ['fio', 'Fiorentina', 'FIO', `#482E92 ${B}`, 'liso', 3, 'viola'],
    ['bol', 'Bologna', 'BOL', '#1A2F48 #A21C26', 'listras', 2, 'bolonha'],
    ['tor', 'Torino', 'TOR', `#8A1E03 ${B}`, 'liso', 2, ''],
    ['udi', 'Udinese', 'UDI', `${B} ${P}`, 'listras', 2, ''],
    ['gen', 'Genoa', 'GEN', '#AD1919 #00274D', 'metade', 2, ''],
    ['com', 'Como', 'COMO', `#00529F ${B}`, 'liso', 2, '-como,como 1907,como fc,como italia'],
    ['cag', 'Cagliari', 'CAG', '#A0192E #002350', 'metade', 2, ''],
    ['par', 'Parma', 'PAR', `${B} ${P}`, 'cruz', 2, ''],
    ['lec', 'Lecce', 'LEC', '#FFD200 #E3001B', 'listras', 2, ''],
    ['sas', 'Sassuolo', 'SAS', `#00A752 ${P}`, 'listras', 2, ''],
    ['ven', 'Venezia', 'VEN', `${P} #F58113 #00843D`, 'faixa', 2, 'veneza'],
    ['fro', 'Frosinone', 'FRO', '#FFD200 #0057B8', 'liso', 1, 'canarini'],
    ['mon', 'Monza', 'MON', `#E3001B ${B}`, 'liso', 2, 'ac monza'],
  ],

  /* ---------- Alemanha · Bundesliga 2026/27 ---------- */
  ger: [
    ['bay', 'Bayern de Munique', 'FCB', `#DC052D ${B}`, 'liso/c', 5, 'bayern,bayern munich,bayern munchen,bayern munique'],
    ['bvb', 'Borussia Dortmund', 'BVB', `#FDE100 ${P}`, 'liso/c', 5, 'dortmund,!borussia,bvb'],
    ['b04', 'Bayer Leverkusen', 'B04', `#E32221 ${P}`, 'liso/c', 4, 'leverkusen,?bayer'],
    ['rbl', 'RB Leipzig', 'RBL', `${B} #DD0741`, 'liso', 3, 'leipzig,red bull leipzig'],
    ['sge', 'Eintracht Frankfurt', 'SGE', `${P} #E1000F`, 'liso', 3, 'frankfurt,eintracht'],
    ['vfb', 'Stuttgart', 'VFB', `${B} #E32219`, 'faixa', 3, 'vfb stuttgart'],
    ['scf', 'Freiburg', 'SCF', `#E3001B ${P}`, 'liso', 2, 'sc freiburg'],
    ['m05', 'Mainz 05', 'M05', `#C3141E ${B}`, 'liso', 2, 'mainz'],
    ['bmg', "Borussia M'gladbach", 'BMG', `${B} ${P} #00B04F`, 'liso', 3, 'gladbach,monchengladbach,borussia monchengladbach'],
    ['svw', 'Werder Bremen', 'SVW', `#1D9053 ${B}`, 'liso', 3, 'werder,bremen'],
    ['fcu', 'Union Berlin', 'FCU', '#EB1923 #FFD200', 'liso', 2, 'union berlim'],
    ['fca', 'Augsburg', 'FCA', `${B} #BA3733 #46714D`, 'liso', 1, 'fc augsburg'],
    ['tsg', 'Hoffenheim', 'TSG', `#1961B5 ${B}`, 'liso', 2, 'tsg hoffenheim'],
    ['koe', 'Colônia', 'KOE', `${B} #ED1C24`, 'liso', 3, 'koln,cologne,fc koln,fc colonia'],
    ['hsv', 'Hamburgo', 'HSV', `${B} #0A3F86 ${P}`, 'liso/b', 3, 'hamburg,hamburger sv,hsv'],
    ['s04', 'Schalke 04', 'S04', `#004D9D ${B}`, 'liso/c', 3, 'schalke'],
    ['sve', 'Elversberg', 'SVE', `${P} ${B}`, 'liso', 1, 'sv elversberg'],
    ['pad', 'Paderborn', 'PAD', `#005CA9 ${P}`, 'liso', 1, 'sc paderborn'],
  ],
};

/* texto sem acento, minúsculo e só com letras e números */
function limpar(s) {
  return String(s == null ? '' : s).toLowerCase().normalize('NFD')
    .replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

const TIMES = [];
for (const liga of LIGAS) {
  for (const l of ELENCO[liga.id] || []) {
    const [cod, nome, sigla, cores, desenho, peso, apelidos] = l;
    const [des, forma] = String(desenho).split('/');
    const lista = new Map(); // apelido → { a, fraco, dono }
    const tirar = new Set();
    const por = (txt, fraco, dono) => {
      const a = limpar(txt);
      if (!a) return;
      const antes = lista.get(a);
      lista.set(a, { a, fraco: !!fraco, dono: !!dono || !!(antes && antes.dono) });
    };
    por(nome);
    for (let bruto of String(apelidos || '').split(',')) {
      bruto = bruto.trim();
      if (!bruto) continue;
      let dono = false, fraco = false, fora = false;
      for (;;) {
        if (bruto[0] === '!') dono = true;
        else if (bruto[0] === '?') fraco = true;
        else if (bruto[0] === '-') fora = true;
        else break;
        bruto = bruto.slice(1);
      }
      if (fora) tirar.add(limpar(bruto));
      else por(bruto, fraco, dono);
    }
    // "sao paulo" também vale escrito junto: "saopaulo"
    for (const ap of [...lista.values()]) {
      if (ap.a.includes(' ') && !ap.fraco) {
        const junto = ap.a.replace(/ /g, '');
        if (!lista.has(junto)) lista.set(junto, { a: junto, fraco: false, dono: ap.dono });
      }
    }
    for (const a of tirar) lista.delete(a);
    TIMES.push({
      id: `${liga.id}-${cod}`,
      nome, sigla,
      liga: liga.id,
      c: String(cores).split(/\s+/).filter(Boolean),
      desenho: des,
      forma: forma || 'e',
      peso: peso || 1,
      apelidos: [...lista.values()],
    });
  }
}

return { LIGAS, TIMES, limpar };
});
