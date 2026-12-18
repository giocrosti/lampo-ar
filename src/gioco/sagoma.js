// Dove e' stato colpito qualcuno, dato lo scheletro che ne ha visto il modello.
//
// Il modello di posa restituisce trentatre punti per persona (naso, spalle,
// gomiti, anche...) in coordinate normalizzate del fotogramma: x e y fra 0 e 1,
// con l'origine in alto a sinistra. Qui se ne ricava una sagoma fatta di forme
// semplici, un cerchio per la testa, un quadrilatero per il busto, capsule per
// braccia e gambe, e si guarda in quale cade il punto in cui si e' sparato.
//
// Le coordinate normalizzate non sono isotrope: in un fotogramma verticale uno
// spostamento di 0,1 in x e' piu' corto di uno di 0,1 in y. Per misurare
// distanze vere si moltiplica x per la proporzione del fotogramma (larghezza su
// altezza), e da li' in poi l'unita' e' "un'altezza di fotogramma".

import { VISIBILITA_MINIMA } from './costanti.js';

/** Gli indici dei punti del modello BlazePose che servono qui. */
export const PUNTI = Object.freeze({
  naso: 0,
  orecchioSx: 7,
  orecchioDx: 8,
  spallaSx: 11,
  spallaDx: 12,
  gomitoSx: 13,
  gomitoDx: 14,
  polsoSx: 15,
  polsoDx: 16,
  ancaSx: 23,
  ancaDx: 24,
  ginocchioSx: 25,
  ginocchioDx: 26,
  cavigliaSx: 27,
  cavigliaDx: 28,
});

/** Soglia piu' bassa per i punti che reggono la sagoma (spalle, anche): una
 *  spalla girata di tre quarti il modello la vede a 0,4, ma dove la mette e'
 *  ancora buono. Per gli arti si resta a VISIBILITA_MINIMA, perche' una mano
 *  inventata fuori inquadratura darebbe colpi nel vuoto. */
const VISIBILITA_STRUTTURA = 0.3;

/** Proporzioni del corpo rispetto alla larghezza delle spalle, che e' la misura
 *  di riferimento (circa 40 cm). Sono piu' larghe del vero di proposito: si
 *  mira con il telefono in mano, e un colpo che sfiora la spalla deve
 *  contare. */
const RAGGIO_TESTA = 0.36;
const MARGINE_BUSTO = 0.1;
const RAGGIO_BRACCIO = 0.13;
const RAGGIO_GAMBA = 0.18;
/** Altezza del busto quando le anche non si vedono (persona tagliata in basso). */
const BUSTO_SENZA_ANCHE = 1.3;

const ARTI = [
  ['braccio', PUNTI.spallaSx, PUNTI.gomitoSx, RAGGIO_BRACCIO],
  ['braccio', PUNTI.gomitoSx, PUNTI.polsoSx, RAGGIO_BRACCIO],
  ['braccio', PUNTI.spallaDx, PUNTI.gomitoDx, RAGGIO_BRACCIO],
  ['braccio', PUNTI.gomitoDx, PUNTI.polsoDx, RAGGIO_BRACCIO],
  ['gamba', PUNTI.ancaSx, PUNTI.ginocchioSx, RAGGIO_GAMBA],
  ['gamba', PUNTI.ginocchioSx, PUNTI.cavigliaSx, RAGGIO_GAMBA],
  ['gamba', PUNTI.ancaDx, PUNTI.ginocchioDx, RAGGIO_GAMBA],
  ['gamba', PUNTI.ginocchioDx, PUNTI.cavigliaDx, RAGGIO_GAMBA],
];

const media = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distanza = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function distanzaDaSegmento(q, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const quadro = dx * dx + dy * dy;
  const t = quadro === 0 ? 0 : Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / quadro));
  return Math.hypot(q.x - (a.x + t * dx), q.y - (a.y + t * dy));
}

function dentroPoligono(q, vertici) {
  let dentro = false;
  for (let i = 0, j = vertici.length - 1; i < vertici.length; j = i++) {
    const a = vertici[i];
    const b = vertici[j];
    if (a.y > q.y !== b.y > q.y && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro;
  }
  return dentro;
}

/** Ricava dalla posa le forme della sagoma, in unita' isotrope. Restituisce
 *  null se mancano le spalle: senza, non c'e' modo di sapere quanto e' grande
 *  la persona, e una sagoma tirata a indovinare darebbe colpi sbagliati. */
export function misuraSagoma(posa, proporzione = 1) {
  if (!posa || posa.length < 29) return null;
  const punto = (i) => ({ x: posa[i].x * proporzione, y: posa[i].y });
  const vista = (i, soglia) => (posa[i].visibility ?? 1) >= soglia;

  if (!vista(PUNTI.spallaSx, VISIBILITA_STRUTTURA) || !vista(PUNTI.spallaDx, VISIBILITA_STRUTTURA)) return null;
  const spallaSx = punto(PUNTI.spallaSx);
  const spallaDx = punto(PUNTI.spallaDx);
  const centroSpalle = media(spallaSx, spallaDx);
  const ancheViste = vista(PUNTI.ancaSx, VISIBILITA_STRUTTURA) && vista(PUNTI.ancaDx, VISIBILITA_STRUTTURA);

  // La scala: la larghezza delle spalle, ma una persona di profilo ha le spalle
  // strette e il busto lungo come sempre, quindi si guarda anche quello. Il
  // busto e' circa una volta e un terzo le spalle: 0,6 lo riporta sotto, cosi'
  // decide lui solo quando le spalle sono davvero di scorcio.
  let scala = distanza(spallaSx, spallaDx);
  if (ancheViste) scala = Math.max(scala, 0.6 * distanza(centroSpalle, media(punto(PUNTI.ancaSx), punto(PUNTI.ancaDx))));
  if (scala <= 0) return null;

  let testa = null;
  if (vista(PUNTI.orecchioSx, VISIBILITA_STRUTTURA) && vista(PUNTI.orecchioDx, VISIBILITA_STRUTTURA)) {
    testa = media(punto(PUNTI.orecchioSx), punto(PUNTI.orecchioDx));
  } else if (vista(PUNTI.naso, VISIBILITA_STRUTTURA)) {
    testa = punto(PUNTI.naso);
  }

  // Il "giu'" del corpo: dalle spalle alle anche, o via dalla testa, o in mancanza
  // di tutto il basso del fotogramma. Serve per allungare il busto quando le
  // anche sono fuori inquadratura.
  let giu = { x: 0, y: 1 };
  if (ancheViste) {
    const centroAnche = media(punto(PUNTI.ancaSx), punto(PUNTI.ancaDx));
    const l = distanza(centroSpalle, centroAnche) || 1;
    giu = { x: (centroAnche.x - centroSpalle.x) / l, y: (centroAnche.y - centroSpalle.y) / l };
  } else if (testa) {
    const l = distanza(testa, centroSpalle) || 1;
    giu = { x: (centroSpalle.x - testa.x) / l, y: (centroSpalle.y - testa.y) / l };
  }

  const anca = (i, spalla) =>
    ancheViste ? punto(i) : { x: spalla.x + giu.x * BUSTO_SENZA_ANCHE * scala, y: spalla.y + giu.y * BUSTO_SENZA_ANCHE * scala };

  const busto = [spallaSx, spallaDx, anca(PUNTI.ancaDx, spallaDx), anca(PUNTI.ancaSx, spallaSx)];

  const arti = [];
  for (const [parte, a, b, raggio] of ARTI) {
    if (vista(a, VISIBILITA_MINIMA) && vista(b, VISIBILITA_MINIMA)) {
      arti.push({ parte, a: punto(a), b: punto(b), raggio: raggio * scala });
    }
  }

  return {
    proporzione,
    scala,
    testa: testa && { centro: testa, raggio: RAGGIO_TESTA * scala },
    busto,
    margineBusto: MARGINE_BUSTO * scala,
    arti,
  };
}

/** La parte della sagoma su cui cade `punto` (coordinate normalizzate del
 *  fotogramma), o null. L'ordine conta: la testa prima del busto, il busto prima
 *  delle braccia, perche' un braccio piegato davanti al petto e' petto. */
export function parteSullaSagoma(sagoma, punto) {
  if (!sagoma) return null;
  const q = { x: punto.x * sagoma.proporzione, y: punto.y };
  if (sagoma.testa && distanza(q, sagoma.testa.centro) <= sagoma.testa.raggio) return 'testa';
  if (dentroPoligono(q, sagoma.busto)) return 'busto';
  for (let i = 0; i < sagoma.busto.length; i++) {
    const a = sagoma.busto[i];
    const b = sagoma.busto[(i + 1) % sagoma.busto.length];
    if (distanzaDaSegmento(q, a, b) <= sagoma.margineBusto) return 'busto';
  }
  for (const arto of sagoma.arti) {
    if (distanzaDaSegmento(q, arto.a, arto.b) <= arto.raggio) return arto.parte;
  }
  return null;
}

/** Il colpo su un fotogramma che puo' contenere piu' persone. Se il punto cade
 *  su piu' sagome si prende la piu' grande, cioe' la piu' vicina: e' quella
 *  davanti, e copre le altre. */
export function colpoSullePose(pose, punto, proporzione = 1) {
  let migliore = null;
  pose.forEach((posa, indice) => {
    const sagoma = misuraSagoma(posa, proporzione);
    const parte = parteSullaSagoma(sagoma, punto);
    if (parte && (!migliore || sagoma.scala > migliore.scala)) migliore = { parte, indice, scala: sagoma.scala };
  });
  return migliore;
}
