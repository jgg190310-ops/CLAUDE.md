# Prompt de estilo: Ilhado e Lascado (visual do vídeo de referência)

O seu prompt original pedia "hand-drawn, bold outlines, cinematic, detailed environments". O vídeo de referência (doterraoaselecao) tem outro visual: **vetor chapado, sem contorno, personagens de cabeça grande, HUD de jogo no topo, balão de fala e legenda grande**. O bloco abaixo troca o "VISUAL STYLE" do seu prompt para bater com a referência. Cole em inglês, porque as IAs de vídeo entendem melhor.

Se a ferramenta aceitar imagem de referência, suba junto o arquivo `out/robson_folha_personagem.png`. É o que mais ajuda a manter o Robson igual em todas as cenas.

---

## 1. Estilo (cole no começo de todo prompt)

```
VISUAL STYLE (match exactly):
Flat vector 2D cartoon, like a mobile "life simulator" story video. Minimalist explainer-style animation.
Clean geometric shapes, NO outlines, flat solid colors with a single subtle darker shade per shape,
no textures, no 3D, no photorealism, no hand-drawn sketch lines.
Characters: short and chunky, big round heads (about 1/3 of body height), small black oval eyes with a
tiny white highlight, thick rounded-rectangle eyebrows, small curved nose line, simple mouth shapes,
round ears, rounded-rectangle torso, thin straight arms and legs, round hands with no fingers.
Backgrounds: simple layered shapes in soft color bands (sky gradient, sea, wooden deck, sand, jungle).
Characters mostly face the camera and stand on a ground line in the middle of the frame.
Camera: mostly static, slow push-ins, quick hard cuts. Vertical 9:16, 1080x1920.

ON-SCREEN UI (part of the look, keep in every shot):
- Top-left chip: dark rounded rectangle, yellow stripe on the left edge, yellow clock icon,
  white bold condensed text "FÉRIAS • DIA 5" (on the island: "ILHA • DIA 1").
- Top-right chip: dark rounded rectangle with a green border, gold crown icon, white text
  "DIGNIDADE 100%". The number drops every time Robson embarrasses himself; the border turns red.
- Speech bubble near the top: white rounded rectangle, thick black outline, small tail pointing at
  the speaker, black bold condensed UPPERCASE text.
- Subtitle at about 75% of the frame height: big white bold condensed UPPERCASE text with a dark
  outline and drop shadow, key words in yellow.
```

## 2. Personagem (cole logo depois do estilo)

```
MAIN CHARACTER (identical in every shot):
Robson, 24, spoiled carefree playboy. Warm tan skin. Messy spiky dark-brown hair with tufts sticking up.
Thick dark expressive eyebrows. Orange hoodie with a darker kangaroo pocket, darker ribbed cuffs and
waistband, hood around the neck and two white drawstrings. Gold chain with a round pendant.
Black sunglasses pushed up on top of his head (party scenes only). Green shorts with a white side
stripe. White socks, white sneakers with a small orange stripe.
After the shipwreck: same outfit but darker and wet, dripping water, hair like a bird's nest with
twigs and a strand of green seaweed, and a tiny yellow bird living in his hair.

FRIENDS (party only): Dudu (dark skin, black flat-top, pink tank top, yellow shorts, black sunglasses),
Mari (long burgundy hair with a pink flower, teal sundress), Kaique the DJ (blond swoop hair,
light-blue Hawaiian shirt, red shorts, headphones around the neck).
```

## 3. Lista de planos (um prompt por clipe de 5 a 8 s)

Junte **estilo + personagem + o plano**. São os mesmos planos do vídeo que eu animei.

| # | Plano | Prompt do plano |
|---|---|---|
| 1 | Iate de longe | `Wide shot: white luxury yacht at sunset on a purple-orange sea, string lights, colorful party lasers, tiny people dancing on deck, music notes floating. Slow push-in.` |
| 2 | Festa no deck | `Yacht deck at sunset: Robson dancing in the center holding a cocktail, friends dancing, DJ booth with speakers, pool with a pink flamingo float, string lights, confetti.` |
| 3 | "Isso aqui é vida!" | `Robson raises his drink and laughs with eyes closed, speech bubble: "ISSO AQUI É VIDA, MEU PARCEIRO!"` |
| 4 | Congela | `Freeze frame on Robson mid-dance with tongue out, image turns sepia, red arrow labeled "ELE" pointing at him.` |
| 5 | Tempestade | `Same deck: sky turns dark gray, storm clouds roll in, rain and wind, string lights swinging, everyone stops dancing and looks up scared.` |
| 6 | Amigo grita | `Close on Dudu, terrified, pointing at the horizon, speech bubble: "ROBSON! OLHA O TAMANHO DESSA ONDA!"` |
| 7 | A onda | `Robson slowly turns around; from behind the friends we see a gigantic blue wave with a white curling crest rising over the yacht.` |
| 8 | "Ih... deu ruim" | `Robson turns back to the camera with a deadpan face, wide eyes, sweat drop, speech bubble: "IH... DEU RUIM."` |
| 9 | Naufrágio | `The wave crashes onto the deck: everyone runs screaming, flamingo float, chairs, a fish and a lifebuoy fly across, the lights go out.` |
| 10 | Bandeira | `Night storm: Robson grips a railing post with both hands, his body horizontal and flapping like a flag in the wind.` |
| 11 | Jogado no mar | `Another wave hits; Robson flies away spinning and screaming "AAAAAH!" into the dark sea, small splash.` |
| 12 | No mar | `Robson's head and flailing arms between big dark storm waves, spitting water; circular iris closes on his face to black.` |
| 13 | Acorda | `POV: eyelids open on a bright blue sky framed by palm leaves, a seagull looks down at the camera.` |
| 14 | Na areia | `Top-down: Robson lying on the sand, wet, spiral dizzy eyes, a crab walks past, a tiny yellow bird pops out of his nest hair: "PIU!"` |
| 15 | "Alô?!" | `Tropical beach, jungle behind: Robson stands up, looks around, cups his hands around his mouth, speech bubble: "ALÔ?! TEM ALGUÉM AÍ?!" A ball of seaweed rolls by.` |
| 16 | Oceano vazio | `From behind: Robson faces an empty turquoise ocean; only the pink flamingo float drifts far away.` |
| 17 | Facepalm | `Robson drags his hand down his face, speech bubble: "NÃO É POSSÍVEL... EU SÓ QUERIA CURTIR MINHAS FÉRIAS."` |
| 18 | Floresta | `From behind: small Robson in front of a huge dark jungle, camera tilts up, birds fly out of the canopy.` |
| 19 | Dignidade 0% | `Robson sitting on the sand crying, tiny rain cloud over his head; HUD "DIGNIDADE 0%" blinking red.` |
| 20 | Mapa | `Cartoon top-down map of a small tropical island with a mountain and a river, red pin labeled "ROBSON" on the beach, zoom out.` |
| 21 | Close + olhos | `Close-up of Robson's terrified face; camera moves past him into the dark forest where two glowing yellow eyes open between the trees.` |
| 22 | Enquete | `Sunset beach, Robson scratching his head with a big "?", three game-style option buttons: A, B, C.` |

## 4. Narração

As legendas com os tempos certos estão em `out/ep01_legendas.srt`. Dá para:
- gerar a voz (ElevenLabs, CapCut etc.) lendo o roteiro e alinhar pelo `.srt`; ou
- importar o `.srt` direto no CapCut como legenda.
