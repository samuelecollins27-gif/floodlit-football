# Floodlit Football

Gioco di calcio 3D per telefono, originale e non ufficiale. HTML, CSS e JavaScript a moduli, senza compilazione. Testi e risposte in italiano.

## Cartelle
- Cartella principale: il gioco, cioè quello che va online. `sim.js` regole e fisica, `match.js` partita e regia, `view.js` stadio e telecamere, `player.js` corpi e animazioni, `stadium.js` tribune, pubblico e cielo, `career.js` carriera, `main.js` menu, `cards.js` ritratti e disegni, `audio.js` suoni sintetizzati, `body.bin` corpi 3D.
- `tools/`: `serve.mjs` server locale, `build-sw.mjs` cache offline, `build-body.mjs` corpi da MakeHuman (CC0), `build-data.mjs` rose, `icons.mjs` icone.
- `tests/`: prove.

## Comandi
- Avvio: `node tools/serve.mjs`, poi http://localhost:4173 (altra porta con la variabile `PORT`, letta anche dalle prove)
- Regole e carriera: `node --test tests/*.test.mjs`
- Prove nel browser: serve `playwright-core` nella cartella indicata da `PW`, più Microsoft Edge, e la cartella `shots/` per le schermate. `node tests/telefoni.mjs`, `node tests/browser.mjs <crea|menu|lega|rigori|tocco|offline|punizione|regia>`, `node tests/perf.mjs`
- Movimenti e volti: `node tests/moto.mjs [secondi] [seme]`, `node tests/face.mjs <file> [tutti|aspetti|livelli]`
- Dopo ogni modifica al gioco: `node tools/build-sw.mjs`

## Online
Sito: https://samuelecollins27-gif.github.io/floodlit-football/ . GitHub Pages pubblica la cartella principale da `main`: ogni modifica lì va online in circa un minuto.

## Regole
- Niente nome, logo, grafica, musica, stemmi o schermate di altri videogiochi.
- Non deve sembrare fatto da un'AI: testi asciutti, niente icone generiche.
- Le schermate devono stare in 6 formati di telefono (`tests/telefoni.mjs`), da 300 px di altezza utile.

## Da fare
1. Animazioni più fluide e pallone più naturale
2. Stadio, pubblico, ingresso in campo, esultanze, replay con più inquadrature
3. Più forme di viso
4. Carte giocatore e menu più curati, sempre originali
5. Carriera: ampliamento dello stadio, obiettivi di stagione, osservatori
