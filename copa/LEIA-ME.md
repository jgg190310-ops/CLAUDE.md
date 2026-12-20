# Copa das Torcidas

Mata-mata de torcidas para live do TikTok. Cada time tem um presente de 1 moeda, que
fica ao lado do escudo: quem manda esse presente marca **1 gol** para aquele time, e
presente mais caro vale mais gols. Os times se enfrentam em
confrontos eliminatórios (oitavas, quartas, semifinal e final) até sair o campeão,
e a copa seguinte começa sozinha.

São 217 times masculinos de dez ligas: Brasileirão, Argentina, MLS, La Liga,
Premier League, Ligue 1, Liga Saudita, Liga Portugal, Serie A italiana e Bundesliga.

## Como funciona para quem assiste

1. **Inscrições.** O placar pergunta "Qual é o seu time?". Cada pessoa digita o nome
   (ou o apelido: "mengão", "barça", "galo"). Os mais pedidos entram na copa; se sobrar
   vaga, o sistema sorteia.
2. **Sorteio das chaves.** Cada time da copa ganha um presente de 1 moeda (rosa, GG,
   casquinha de sorvete...), que fica **sempre ao lado do escudo**.
3. **Mandou o presente do time, é gol dele.** Não precisa digitar nada: o presente já
   diz para quem é. Quem manda passa a torcer por aquele time e aparece no ranking com
   o escudo dele.
4. **Presente mais caro vale mais.** Cada moeda vale 1 gol, e os grandes têm bônus:
   de 100 moedas para cima vale 1,5× e de 1000 para cima vale em dobro. O presente
   caro vai para o time que a pessoa escolheu (pelo presente do time ou pelo chat) e
   ganha a faixa "Golaço" no placar.
5. **Comentar no chat também vale gol.** Quem já escolheu um time marca gol para ele a
   cada comentário, no máximo uma vez a cada 3 segundos por pessoa (para spam não valer).
   Assim quem não manda presente também participa. No painel dá para mudar quantos gols
   vale cada comentário e o intervalo, ou desligar (0).
6. **Empate** vai para a prorrogação com **gol de ouro**: quem marcar primeiro passa.
   Se ninguém marcar, pênaltis (sorteio).
7. **Nenhum presente se perde.** Se a pessoa ainda não escolheu time, ou o time dela
   não está jogando naquele momento, os gols ficam guardados e entram quando ela
   escolher um time em campo ou quando o time dela voltar a jogar.
8. **Top doadores**: ranking de quem mais doou na live, com o escudo do time de cada um.

Para trocar de time basta mandar o presente do outro, ou digitar o nome ("sou vasco").

## Passo a passo (Windows, com o TikTok LIVE Studio)

**Uma vez só**
1. Instale o [Node.js](https://nodejs.org) (versão LTS). No site, use o botão **Instalador Windows (.msi)**.
2. Baixe o ZIP do projeto e **extraia** (botão direito → Extrair tudo). Não rode nada de dentro do ZIP fechado.
3. Instale o **TikTok LIVE Studio** em tiktok.com/studio/download e entre com a sua conta. A conta precisa ter acesso liberado pelo TikTok.

**Ligar a copa (toda vez)**
4. Abra o `cmd` (tecla Windows, digite `cmd`, Enter) e entre na pasta `copa\servidor` do projeto extraído, por exemplo:
   `cd /d "%USERPROFILE%\Downloads\CLAUDE.md-claude-optimistic-maxwell-jse05f\copa\servidor"`
5. Na primeira vez rode `npm install` e espere terminar.
6. Rode `node servidor.js`. Quando aparecer **COPA DAS TORCIDAS no ar**, deixe a janela aberta.
   (Ou dê dois cliques em `iniciar.bat`, na pasta `copa`. Se o Windows bloquear, use os comandos acima.)

**Colocar o placar no LIVE Studio**
O LIVE Studio não aceita `localhost` como link, então o placar entra por **captura de janela**:
7. No Chrome, abra `http://localhost:3000/` e deixe a janela estreita e alta (em pé), ou aperte F11.
8. No LIVE Studio: **Adicionar fonte → Captura de janela →** escolha a janela do Chrome com o placar → **Adicionar**.
9. Esconda a câmera (ícone de olho) se não for usar. Selecione a fonte do Chrome e use o ícone de **cortar** para tirar a barra do navegador; depois arraste os cantos para o placar preencher a tela.
10. **Não minimize** a janela do Chrome com o placar durante a live. A música não
    depende dessa janela: ela liga no painel (veja a seção Música de fundo).

**Entrar ao vivo**
11. Clique em **Iniciar LIVE** no LIVE Studio.
12. Abra `http://localhost:3000/painel`, escreva o seu @ em **Conectar à sua live**, clique em **Conectar** e, quando aparecer "Conectado", em **Começar copa**.
13. Antes de entrar ao vivo, se tiver usado a torcida de mentira, desligue-a e clique em **Encerrar copa**.

Painel e placar:

| O quê | Endereço |
| --- | --- |
| Painel de controle | http://localhost:3000/painel |
| Placar | http://localhost:3000/ |

Deixe a janela preta do servidor aberta durante a live. Para controlar o painel pelo celular, abra o servidor com `node servidor.js --rede` e use o endereço que aparece na janela.

Em macOS ou Linux, use `./iniciar.sh` na pasta `copa`.

## O painel

- **Conectar à sua live**: liga o placar ao chat e aos presentes da sua live.
- **A copa agora**: começar, pausar, pular fase, dar ou tirar tempo, encerrar. Durante
  os jogos dá para dar gol na mão para qualquer time (botões +1 e +5).
- **Configurar**: nome da copa, 4/8/16/32 times, duração de cada fase, quanto vale
  cada presente, bônus do presente grande, curtidas valendo gol, ligas que participam,
  times com vaga garantida e os presentes que vão para os times.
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
  Não são os escudos oficiais.
- **Escudos reais (opcional).** Baixe uma pasta com imagens de escudos e rode, dentro da
  pasta `copa`, `node ferramentas/importar-escudos.js "C:\caminho\da\pasta"`. A ferramenta
  descobre de que time é cada imagem pelo nome do arquivo e pela pasta (Brazil, Spain...) e
  copia para `logos/` com o nome certo. Ela mostra quais times ficaram sem imagem (esses
  continuam com o desenhado). Use `--simular` para ver o resultado sem copiar. Depois feche
  e abra o servidor de novo. Também dá para salvar uma imagem à mão em `logos/` com o id do
  time (por exemplo `logos/bra-fla.png`).
- Escudos oficiais são marcas dos clubes: use só na sua própria live. A pasta `logos/` não
  vai para o GitHub e não deve entrar num produto vendido.

## Música de fundo

- A música toca **no painel**, não no placar. No alto do painel há o botão **♪ Ligar música**
  e, ao lado, o volume. Clique no botão uma vez para ligar; clique de novo para desligar.
  Deixe a aba do painel aberta durante a live (pode ficar em segundo plano).
- É uma música própria, gerada pelo navegador (batida, baixo e melodia), sem direitos
  autorais. Isso importa porque o TikTok silencia ou derruba live com música comercial.
- O som sai pelo seu computador. No TikTok LIVE Studio, confira se o ícone de som do
  computador (o alto-falante, na barra de baixo) está ligado, senão a live não ouve. Ele
  também leva qualquer outro som do PC, como notificações.
- Para usar músicas suas, salve mp3, ogg, wav ou m4a na pasta `musica/` e reabra o
  servidor: elas tocam em sequência no lugar da gerada. Use só música livre de direitos.
  A pasta não vai para o GitHub.
- Se abrir o painel em outro aparelho (celular), a música só toca nele se você clicar no
  botão lá.

## Os presentes

- A lista de presentes (nome e preço) veio da gravação da tela de presentes do TikTok
  de 14/12/2026 e está em `js/presentes.js`. São 20 presentes de 1 moeda sem cadeado,
  o bastante para uma copa de 16. Na copa de 32, depois deles entram os de 5 e 10 moedas.
- Ao conectar, o servidor pede ao TikTok a lista de presentes **daquela live**, com o
  número e a figura de cada um. A partir daí o placar mostra a figura de verdade ao
  lado do escudo e reconhece o presente pelo número, que é o jeito mais seguro. Antes
  disso (ou se o TikTok não mandar a lista) vale a lista gravada, com um emoji parecido
  no lugar da figura e o reconhecimento pelo nome e pelo preço.
- No painel, em **Configurar → Presente de cada time**, dá para trocar o preço, tirar
  um presente da distribuição (por exemplo, um que aparece com cadeado para quem
  assiste) ou desligar tudo e voltar ao jogo só pelo chat.
- O TikTok muda presentes e preços quando quer. Se um presente sumir, tire-o da lista
  no painel.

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
js/presentes.js          os presentes do TikTok (nome e preço)
js/motor.js              as regras da copa (inscrição, presentes, gols, empate, campeão)
js/placar.js             o desenho do placar
js/escudos.js            os escudos
js/musica.js             a música de fundo
js/simulador.js          a torcida de mentira
servidor/servidor.js     liga TikTok, placar e painel
servidor/tiktok.js       leitura dos presentes do TikTok
ferramentas/             importar-escudos.js (coloca escudos reais nos times)
teste/                   testes automáticos (cd servidor && npm test)
```
