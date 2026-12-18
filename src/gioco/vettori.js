// Vettori a tre componenti come array semplici, [x, y, z].
//
// Non si usa THREE.Vector3 perche' questa cartella non sa che three.js esiste:
// cosi' la logica si collauda in Node in un secondo, senza un browser.

export const lunghezza = (v) => Math.hypot(v[0], v[1], v[2]);

export const scalare = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function normalizza(v) {
  const l = lunghezza(v);
  return l === 0 ? [0, 0, -1] : [v[0] / l, v[1] / l, v[2] / l];
}

/** Angolo fra due direzioni, in radianti. Il `clamp` serve perche' due
 *  versori quasi uguali danno un prodotto scalare di 1,0000000002, e l'arco
 *  coseno di quello e' NaN. */
export function angoloFra(a, b) {
  const coseno = scalare(a, b) / (lunghezza(a) * lunghezza(b));
  return Math.acos(Math.min(1, Math.max(-1, coseno)));
}

/** Posizione da coordinate sferiche attorno al giocatore. L'azimut e' 0
 *  davanti (verso -z) e cresce verso destra; l'elevazione e' 0 sull'orizzonte
 *  e cresce verso l'alto. Angoli in radianti. */
export function daSferiche(azimut, elevazione, distanza) {
  const orizzontale = Math.cos(elevazione) * distanza;
  return [Math.sin(azimut) * orizzontale, Math.sin(elevazione) * distanza, -Math.cos(azimut) * orizzontale];
}

/** L'azimut di una direzione, con la stessa convenzione di `daSferiche`. */
export const azimutDi = (v) => Math.atan2(v[0], -v[2]);

/** L'elevazione di una direzione. */
export const elevazioneDi = (v) => Math.atan2(v[1], Math.hypot(v[0], v[2]));

/** Riporta un angolo fra -pi e pi: la differenza fra 350 gradi e 10 gradi
 *  e' venti gradi, non trecentoquaranta. */
export function angoloRidotto(a) {
  const giro = Math.PI * 2;
  return ((((a + Math.PI) % giro) + giro) % giro) - Math.PI;
}

export const GRADI = Math.PI / 180;
