# ILHADO E LASCADO: Episódio 1, "O pior dia da vida do Robson"

Desenho animado 2D vertical (9:16, 1080x1920, 30 fps, cerca de 2 minutos). Usa o mesmo visual do vídeo de referência: vetor chapado, HUD de jogo no topo, balão de fala e legenda grande embaixo.

Tudo é desenhado por código (SVG). Por isso o Robson sai **idêntico em todas as cenas**, e dá para mudar texto, tempo ou cor e renderizar de novo.

## O que tem aqui

| Arquivo | Para que serve |
|---|---|
| `out/ep01.mp4` | episódio pronto, com trilha e efeitos sonoros (sem narração falada) |
| `out/ep01_legendas.srt` | legendas com tempo, para gravar ou gerar a narração e alinhar no CapCut |
| `out/robson_folha_personagem.png` | folha do personagem (frente, costas, molhado, expressões, cores) |
| `PROMPT-ESTILO.md` | seu prompt adaptado ao visual da referência, para usar em IA de vídeo |
| `player.html` | abre no navegador e toca a animação com barra de tempo (espaço = play/pausa) |
| `src/episode1.js` | **roteiro do episódio**: planos, legendas, falas, HUD de dignidade, sons |
| `src/character.js` | Robson e os amigos (roupas, cabelos, expressões, poses) |
| `src/props.js` | cenários e objetos (iate, mar, onda gigante, praia, floresta, mapa…) |
| `src/scenes.js`, `src/scenes_beach.js` | cada plano do episódio (câmera, animação) |
| `audio/soundtrack.py` | gera a trilha e os efeitos 100% por síntese (sem sample de terceiros) |

## HUD (a "piada" da série)

- Esquerda: `FÉRIAS • DIA 5`, que vira `ILHA • DIA 1` quando ele acorda. Nos próximos episódios é só ir contando os dias.
- Direita: `DIGNIDADE`. Cai a cada vexame (-10%, -15%, -25%…) e chega a **0%** quando o narrador diz "provavelmente, a dignidade". Dá para trocar por FOME, ENERGIA etc. em episódios futuros.

## Como renderizar de novo

Precisa de Node + Playwright (Chromium), Python 3 com numpy/scipy, e ffmpeg.

```bash
# 1) quadros + legendas + lista de sons (out/cues.json)
node tools/render.cjs --out out/ep01_video.mp4

# 2) trilha a partir da lista de sons
python3 audio/soundtrack.py out/cues.json out/trilha.wav

# 3) junta vídeo + trilha
ffmpeg -i out/ep01_video.mp4 -i out/trilha.wav -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out/ep01.mp4
```

Só a lista de sons e as legendas (sem quadros): `node tools/render.cjs --only-cues`.

Prévia rápida de um quadro: `node tools/frames.cjs <pasta> crash:2.5 lying:5.0` (plano:segundo).

## Próximo episódio

Copie `src/episode1.js` para `src/episode2.js` e troque os planos e textos. Os personagens, cenários (praia, floresta, mapa) e o HUD já estão prontos para reaproveitar. A enquete do final (A, B ou C) decide o que entra no episódio 2.

Fontes: Anton e Lilita One (licença SIL OFL, arquivos em `fonts/`).
