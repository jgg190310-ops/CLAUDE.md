# Copa das Torcidas

Mata-mata de torcidas para live do TikTok. Quem assiste digita o nome do time no chat
e cada presente enviado vira **1 gol** para esse time. Os times se enfrentam em
confrontos eliminatórios (oitavas, quartas, semifinal e final) até sair o campeão,
e a copa seguinte começa sozinha.

São 217 times masculinos de dez ligas: Brasileirão, Argentina, MLS, La Liga,
Premier League, Ligue 1, Liga Saudita, Liga Portugal, Serie A italiana e Bundesliga.

## Como funciona para quem assiste

1. **Inscrições.** O placar pergunta "Qual é o seu time?". Cada pessoa digita o nome
   (ou o apelido: "mengão", "barça", "galo"). Os mais pedidos entram na copa; se sobrar
   vaga, o sistema sorteia.
2. **Sorteio das chaves** e bola rolando: todos os jogos da fase acontecem ao mesmo tempo.
3. **Cada presente = 1 gol** para o time de quem mandou. O nome da pessoa aparece
   embaixo do time, e o presente grande ganha a faixa "Golaço".
4. **Empate** vai para a prorrogação com **gol de ouro**: quem marcar primeiro passa.
   Se ninguém marcar, pênaltis (sorteio).
5. **Nenhum presente se perde.** Se a pessoa ainda não escolheu time, ou o time dela
   não está jogando naquele momento, os gols ficam guardados e entram quando ela
   digitar um time em campo ou quando o time dela voltar a jogar.
6. **Top doadores**: ranking de quem mais doou na live, com o escudo do time de cada um.

Para trocar de time basta digitar o nome do outro ("sou vasco", "vasco").

## Como abrir

Precisa de um computador (é nele que rodam o TikTok LIVE Studio ou o OBS) com o
[Node.js](https://nodejs.org) instalado (versão LTS, 20 ou mais nova).

**Windows:** dê dois cliques em `iniciar.bat`. Na primeira vez ele instala o que
falta (um minuto) e abre o painel no navegador.

**Mac ou Linux:** no terminal, dentro desta pasta, rode `./iniciar.sh`
(ou `cd servidor && npm install && npm start`).

Fica assim:

| O quê | Endereço |
| --- | --- |
| Painel de controle | http://localhost:3000/painel |
| Placar para a live | http://localhost:3000/ |

Deixe a janela preta do servidor aberta durante a live.

## Como colocar na live

1. No TikTok LIVE Studio (ou no OBS), adicione uma fonte de **link / navegador**.
2. Endereço: `http://localhost:3000/` · tamanho **1080 × 1920**.
3. Deixe o placar **por cima** da câmera. O alto dele é transparente, então você
   aparece ali, com o ranking de doadores no canto. Sem câmera? Desmarque
   "Deixar espaço para a câmera" no painel e o placar ocupa a tela toda.
4. No painel, escreva o seu @ e clique em **Conectar** (precisa estar ao vivo).
5. Clique em **Começar copa**.

## O painel

- **Conectar à sua live**: liga o placar ao chat e aos presentes da sua live.
- **A copa agora**: começar, pausar, pular fase, dar ou tirar tempo, encerrar. Durante
  os jogos dá para dar gol na mão para qualquer time (botões +1 e +5).
- **Configurar**: nome da copa, 4/8/16/32 times, duração de cada fase, se vale
  presente ou moeda, curtidas valendo gol, ligas que participam e times com vaga garantida.
- **Testar sem estar ao vivo**: liga uma torcida de mentira para você ver tudo
  funcionando antes da live. Desligue antes de entrar ao vivo.
- **Pelo celular**: abra com `iniciar-rede.bat` (ou `npm run rede`) e use o endereço
  que aparece na janela do servidor, com o celular na mesma rede Wi-Fi. Para pedir
  senha no painel, defina a variável `COPA_SENHA` antes de abrir.

A copa fica salva: se o servidor fechar no meio, ele volta de onde parou.

## Times, escudos e ligas

- A lista está em `js/times.js`, uma linha por time (nome, sigla, cores, apelidos).
  Subiu ou caiu alguém? É só acrescentar ou apagar a linha.
- Temporadas usadas: Brasil 2026 mais os quatro que sobem para 2027; Argentina 2026
  mais o Godoy Cruz; MLS 2026; Europa e Arábia Saudita 2026/27.
- Os escudos são desenhados pelo próprio sistema com as cores e a sigla de cada time.
  Não são os escudos oficiais. Para usar uma imagem no lugar, salve-a em `logos/`
  com o id do time (por exemplo `logos/bra-fla.png`).

## O que é bom saber

- O TikTok não tem um jeito oficial de ler o chat e os presentes de uma live. A
  conexão usa a biblioteca livre `tiktok-live-connector`, que depende de um serviço
  de terceiros (Euler Stream). Funciona para a maioria das lives, mas pode falhar ou
  limitar o número de conexões. Se isso acontecer, crie uma chave gratuita em
  eulerstream.com e cole no painel.
- Presente de sequência (a rosa, por exemplo) conta cada unidade uma vez só, na hora.
- Os gols dados pelo painel e pela torcida de mentira não vêm do TikTok.

## Arquivos

```
index.html, copa.css     o placar (aberto sem servidor, roda uma demonstração)
painel.html, painel.css  o painel de controle
js/times.js              os times
js/motor.js              as regras da copa (inscrição, gols, empate, campeão)
js/placar.js             o desenho do placar
js/escudos.js            os escudos
js/simulador.js          a torcida de mentira
servidor/servidor.js     liga TikTok, placar e painel
servidor/tiktok.js       leitura dos presentes do TikTok
teste/                   testes automáticos (cd servidor && npm test)
```
