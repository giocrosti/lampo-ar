// Il riconoscimento della posa, con MediaPipe.
//
// Il modello (BlazePose "lite", sei megabyte) e il suo motore WebAssembly
// (quindici) stanno nel sito, non su un servizio esterno: il duello deve
// funzionare anche quando la rete c'e' solo fra i due telefoni, e la prima
// partita dopo l'installazione non deve aspettare un download da Google.
// Si caricano solo quando si entra nel duello: la partita in solitaria non ne
// ha bisogno, e sono la parte piu' pesante di tutto il gioco.

let compito = null;
let caricamento = null;
let ultimoIstante = -1;

/** CPU e non GPU, salvo `?gpu` nell'indirizzo. Su iPhone il motore GPU di
 *  MediaPipe passa da un suo contesto WebGL accanto a quello del gioco, e i
 *  casi in cui restituisce pose vuote senza dare errore sono abbastanza da non
 *  fidarsene; sulla CPU il modello lite sta sotto i venti millisecondi. */
const delegato = () => (new URLSearchParams(location.search).has('gpu') ? 'GPU' : 'CPU');

/** Carica motore e modello. Si puo' chiamare piu' volte: la seconda aspetta
 *  la prima. */
export function preparaRiconoscimento() {
  caricamento ??= (async () => {
    const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
    const base = new URL(import.meta.env.BASE_URL, location.href);
    const fileset = await FilesetResolver.forVisionTasks(new URL('mediapipe', base).href);
    compito = await PoseLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: new URL('modelli/pose_landmarker_lite.task', base).href,
        delegate: delegato(),
      },
      runningMode: 'VIDEO',
      // due persone: l'avversario e chi gli passa davanti. Di piu' rallenta
      // senza servire, perche' si spara a chi sta nel mirino
      numPoses: 2,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  })();
  return caricamento;
}

export const riconoscimentoPronto = () => compito !== null;

/** Le pose nel fotogramma corrente del video: un array di persone, ciascuna un
 *  array di trentatre punti { x, y, visibility } normalizzati. `istante` in
 *  millisecondi, crescente: MediaPipe in modalita' video lo usa per seguire le
 *  persone da un fotogramma all'altro, e rifiuta un istante che torna indietro. */
export function riconosci(video, istante) {
  if (!compito || video.readyState < 2) return null;
  const t = Math.max(istante, ultimoIstante + 1);
  ultimoIstante = t;
  const risultato = compito.detectForVideo(video, t);
  // si copiano i punti: gli oggetti di MediaPipe vivono finche' non arriva il
  // prossimo fotogramma, e il colpo potrebbe essere deciso dopo
  return risultato.landmarks.map((posa) => posa.map(({ x, y, visibility }) => ({ x, y, visibility })));
}
