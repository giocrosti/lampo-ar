# Lampo

Laser tag in realtà aumentata per iPhone, nel browser. Si gioca in due modi:

- **Da solo**: droni di luce compaiono attorno a te e ti vengono incontro. Giri il telefono per mirare, tocchi lo schermo per sparare. Il radar in basso dice da dove arrivano, anche alle spalle.
- **Duello**: due iPhone, uno contro l'altro. Ognuno inquadra l'altro giocatore e spara: il telefono riconosce la persona nel mirino e capisce se il colpo è andato alla testa, al busto, a un braccio o a una gamba. Chi arriva a zero perde.

È un'app web (PWA): si apre in Safari e si aggiunge alla schermata Home, senza App Store e senza Mac.

## Come si gioca al duello

1. Tutti e due aprono Lampo e toccano **Duello**.
2. Uno tocca **Crea una stanza** e detta il codice di quattro lettere.
3. L'altro lo scrive e tocca **Entra**.
4. Quando tutti e due hanno toccato **Sono pronto** parte il conto alla rovescia.

Il mirino è il centro dello schermo e diventa bianco con l'alone magenta quando c'è una persona sotto. Ogni colpo scalda l'arma: a raffica si surriscalda e resta bloccata per un attimo.

Serve internet su tutti e due i telefoni, solo per trovarsi: i due iPhone si presentano attraverso il server pubblico gratuito di PeerJS e poi parlano fra loro direttamente (WebRTC). Le immagini della fotocamera non escono mai dal telefono: il riconoscimento della persona gira in locale.

## Sviluppo

```bash
npm install        # installa e copia il motore di MediaPipe in public/mediapipe
npm run dev        # server di sviluppo su http://localhost:5173
npm test           # test della logica, in Node
npm run build      # dist/ con service worker e manifest
```

Sul telefono la fotocamera e il giroscopio funzionano solo in https, quindi il server di sviluppo in rete locale serve per l'impaginazione ma non per giocare. Per provare davvero si pubblica.

## Pubblicare

`.github/workflows/pagine.yml` pubblica su GitHub Pages a ogni push su `main`. La prima volta va acceso Pages nel repository: **Settings > Pages > Build and deployment > Source: GitHub Actions**.

GitHub Pages su un repository privato richiede un piano a pagamento (Pro, Team o Enterprise). Con il piano gratuito il repository va reso pubblico, oppure si pubblica `dist/` altrove (qualsiasi hosting statico in https va bene).

## Crediti

Il riconoscimento della posa usa [MediaPipe](https://ai.google.dev/edge/mediapipe) di Google e il suo modello BlazePose lite (`public/modelli/pose_landmarker_lite.task`), con licenza Apache 2.0.
