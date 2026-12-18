# Lampo: istruzioni per Claude Code

Laser tag in realtà aumentata nel browser. Due modalità: da soli contro droni
di luce che arrivano da ogni lato, oppure in duello fra due iPhone, dove ognuno
inquadra l'altro e il telefono riconosce la persona nel mirino.

Il bersaglio è **Safari su iPhone 15 Pro**, aggiunto alla schermata Home come
PWA. Stessa famiglia di Maranza escape V3: Vite, three.js, vite-plugin-pwa,
pubblicazione su GitHub Pages.

## La regola che regge tutto

**`src/gioco/` non sa che esistono three.js, il DOM, la fotocamera o la rete.**

| cartella | cosa c'e' | cosa non deve mai esserci |
|---|---|---|
| `src/gioco/` | regole, stato, colpi, punteggio, la sagoma colpita | `import * as THREE`, DOM, `navigator`, `Date.now` |
| `src/sensori/` | fotocamera, giroscopio, MediaPipe, inquadratura | decisioni sul gioco |
| `src/rete/` | protocollo (puro) e canale (PeerJS o BroadcastChannel) | stato del duello |
| `src/scena/` | three.js sopra il video, scheletro 2D | chi colpisce cosa, quanti punti |
| `src/interfaccia/` | HTML/CSS, radar | three.js, regole |
| `src/suono/` | suoni sintetizzati, colpetto aptico | |
| `src/main.js` | il collante: avvio, tocchi, ciclo | logica di gioco, geometria |

La logica lascia quel che succede in code (`partita.eventi`, `duello.eventi`,
`duello.uscita`) e `main.js` le svuota a ogni fotogramma. E' per questo che i
test fanno giocare due duelli fra loro passando i messaggi a mano.

Verifica veloce:

```bash
grep -rn "from 'three\|document\.\|navigator\." src/gioco/ && echo "VIOLAZIONE" || echo "ok"
```

## Coordinate

Il mondo usa **gli assi di three.js**: x a destra, y in alto, z verso chi
guarda; a inizio partita si guarda verso -z. Non c'e' nessuna conversione fra
gioco e scena, apposta: ogni conversione e' un segno meno che prima o poi
sfugge.

Il giocatore sta fermo nell'origine e ruota. E' l'unica cosa che un telefono
nel browser misura bene: Safari su iPhone **non ha WebXR**, quindi niente
tracciamento della posizione, niente piani, niente ancore. I droni vivono in
coordinate sferiche attorno al giocatore (`gioco/solo.js`), l'azimut e' 0
davanti e cresce verso destra (`gioco/vettori.js`).

L'orientamento arriva da `deviceorientation` (alpha, beta, gamma) e diventa un
quaternione in `sensori/orientamento.js`, scritto a mano con array [x, y, z, w]
per poterlo collaudare in Node. Su iOS alpha non e' riferito al nord: a inizio
partita `azzeramento()` fa diventare "davanti" dove si sta guardando.

## Il video e la scena

La fotocamera e' un `<video>` vero con `object-fit: cover`, e sopra ci sono
due canvas trasparenti: lo scheletro 2D (`scena/sagoma2d.js`) e la scena 3D.
Non si passa il video a three.js come texture: costerebbe un caricamento sulla
GPU a ogni fotogramma per niente.

Il campo visivo della telecamera 3D deve essere quello di cio' che si vede
dietro, o girando il telefono i droni scivolano rispetto alla stanza. Lo
calcola `campoVisivoVerticale()` dal campo della fotocamera sul lato lungo
(`CAMPO_FOTOCAMERA` in `main.js`, 66 gradi) e dal ritaglio del cover. **Va
tarato sul telefono vero** con `?fov=60`, `?fov=70` nell'indirizzo.

Non c'e' postproduzione e non c'e' bloom: col fondo trasparente non avrebbero
su cosa spandersi. Tutto quel che brilla usa aloni sommati
(`scena/bagliore.js`, `AdditiveBlending`). La luce sommata pero' sparisce su
uno sfondo chiaro: per questo ogni drone ha anche un'ombra scura dietro, e il
mirino ha due `drop-shadow`.

Il renderer e' `WebGLRenderer`, non `WebGPURenderer` come in Maranza: la
scena e' leggera, serve il canale alfa del canvas, e accanto gira gia' il
contesto di MediaPipe.

## Il duello

Chi decide cosa (spiegato in cima a `gioco/duello.js`): **chi spara decide se
ha colpito** (vede la sua fotocamera), **chi e' colpito scala la propria
vita** e la rimanda indietro. Non c'e' arbitro e non c'e' server di gioco.

Il colpo si decide cosi': il centro dello schermo diventa un punto del
fotogramma (`sensori/inquadratura.js`, che rifa' il conto del cover), il
modello di posa da' trentatre punti per persona, `gioco/sagoma.js` ne ricava
cerchio della testa, quadrilatero del busto e capsule degli arti, e guarda
dove cade il punto. Le proporzioni stanno in cima a `sagoma.js`, rispetto alla
larghezza delle spalle.

MediaPipe (`sensori/riconoscimento.js`) gira **nella pagina**, sulla CPU, a
quindici fotogrammi al secondo, e di nuovo al momento dello sparo. Il motore
WebAssembly lo copia `npm install` in `public/mediapipe/` (non e' in git), il
modello sta in `public/modelli/` (e' in git). Si caricano solo entrando nel
duello. `?gpu` prova il motore GPU.

La rete (`rete/canale.js`) ha due trasporti con la stessa forma:

- `peer`: WebRTC con PeerJS. Il server pubblico `0.peerjs.com` serve solo a
  presentare i due telefoni; la partita passa diretta. L'id del Peer e'
  `lampo-ar-` piu' il codice della stanza.
- `locale`: BroadcastChannel fra due schede dello stesso browser, con
  `?canale=locale`. Serve solo a collaudare.

Tutto quel che arriva dalla rete passa da `apri()` in `rete/protocollo.js`
prima di toccare il duello. Se cambia il significato di un messaggio si alza
`VERSIONE_PROTOCOLLO`.

Il duello va col tempo vero (non limitato a un ventesimo di secondo per
fotogramma come la partita da soli): il conto alla rovescia deve finire
insieme sui due telefoni anche se uno arranca.

## Comandi

```bash
npm install                  # una volta; copia anche il motore di MediaPipe
npm run dev                  # http://localhost:5173
npm test                     # i test della logica, in Node
npm run build                # dist/ con service worker e manifest
npm run preview              # serve dist/
```

## Verificare il risultato

Non chiedere all'utente "controlla se si vede bene". Con il server di
sviluppo acceso:

```bash
node strumenti/schermata.js                                   la home
node strumenti/schermata.js --solo --avanza 6 --mira --spara  partita, mirando e sparando
node strumenti/schermata.js --solo --senza-fotocamera         la griglia di riserva
node strumenti/schermata.js --duello --video persona.jpg      la sala con una persona davanti
node strumenti/prova-duello.js --video persona.jpg            un duello intero fra due pagine
```

La fotocamera e' finta: Chromium usa un video di prova, o l'immagine passata
con `--video` (la converte ffmpeg). Per il duello serve una foto con una
persona intera al centro; non ce n'e' una nel repository. Il giroscopio non
c'e', quindi il gioco passa al trascinamento e lo sguardo lo gira `--guarda
azimut,elevazione`. Lo strumento ferma il tempo del gioco
(`diagnostica.ferma()`) prima delle azioni, quindi la schermata fotografa
esattamente l'istante preparato. `?seme=N` rende uguali le ondate.

Il browser lo sceglie cosi': `CHROMIUM=/percorso` se c'e', poi quello di
Playwright, poi Edge e Chrome installati.

**Limite da tenere presente:** e' Chromium, non Safari, e non c'e' un
giroscopio. Composizione, colori, impaginazione, riconoscimento e protocollo
si collaudano qui; sensori, permessi, fotogrammi, campo visivo e WebRTC fra
due telefoni si collaudano solo sugli iPhone, in https.

## iPhone e PWA

- **Permessi dentro il tocco.** `DeviceOrientationEvent.requestPermission()`
  e `getUserMedia()` vanno chiamati nel gestore del tocco, prima di qualsiasi
  `await` (`preparaSensori()` in `main.js`). Dopo un'attesa Safari non li
  considera piu' legati al gesto e li rifiuta senza chiedere.
- **Senza giroscopio** (computer, permesso negato) si gira trascinando il dito
  e si spara toccando senza trascinare.
- `<video>` con `muted` e `playsinline`, o Safari lo apre a tutto schermo.
- Densita' dei pixel al massimo 2 (`DPR_MASSIMO` in `scena/scena.js`).
- Campi di testo a 16 punti almeno, o Safari ingrandisce la pagina.
- Il service worker non mette in cache MediaPipe all'installazione (ventuno
  megabyte): lo fa la prima volta che si apre il duello.
- `base: './'` in `vite.config.js`: funziona anche da una sottocartella.

## L'interfaccia

Come in Maranza: `interfaccia.js` copia lo stato in `data-stato` sulla radice
e il CSS decide cosa si vede; le schermate cambiano opacita' e `visibility`,
mai `display`. La radice e' `pointer-events: none` perche' i tocchi devono
arrivare al palco, che e' chi spara; pulsanti e campi li riprendono. Tutte le
misure vengono da `--unita`. L'azzeramento dei margini usa
`:where(#interfaccia *)` per restare a specificita' zero.

Il colore ha un significato: **ciano e' tuo** (raggio, mirino, la tua vita),
**magenta e' di chi ti vuole colpire** (droni, scheletro e vita
dell'avversario, il lampo della ferita). L'ambra e' per i corazzati e per
l'arma che scalda.

## Convenzioni di scrittura

- **Italiano** per codice, nomi e commenti.
- Niente accenti ne' apostrofi tipografici **nei sorgenti**: `perche'`, `e'`.
  Nel testo che finisce a schermo gli accenti veri ci vanno.
- I commenti dicono **perche'**, non cosa.
- Le misure stanno in `gioco/costanti.js`, ciascuna col suo perche'. I colori
  in `scena/palette.js`.
- Niente asset esterni oltre al modello di posa: texture, suoni e icone sono
  generati in codice (`strumenti/icone.js` rigenera le icone).

## Stato

Fatto e collaudato in headless: le due modalita', la sala con codice, il
riconoscimento della persona su una foto, un duello intero fra due pagine col
canale locale, la build con service worker.

Non collaudato, perche' qui non si puo':

- **WebRTC fra due telefoni** e il server di PeerJS (`0.peerjs.com` non e'
  raggiungibile dalla rete delle sessioni cloud).
- **Giroscopio e permessi su iOS**, e la taratura di `CAMPO_FOTOCAMERA`.
- **Fotogrammi su iPhone** col riconoscimento acceso.

Prossimi passi, in ordine di resa:

1. Tarare sul telefono il campo visivo, la sagoma (`sagoma.js`) e la
   frequenza del riconoscimento.
2. Spostare MediaPipe in un worker, se i fotogrammi sull'iPhone ne
   risentono: `createImageBitmap(video)` e la variante a moduli del motore
   (`vision_wasm_module_internal`).
3. Un server di presentazione proprio al posto di quello pubblico di PeerJS,
   se si rivela poco affidabile.
