// Dall'inclinazione del telefono alla direzione in cui guarda la fotocamera.
//
// Safari da' l'orientamento come tre angoli di Eulero (alpha, beta, gamma) nel
// sistema del dispositivo. Il gioco vuole un quaternione nel sistema del mondo
// di three.js, con la fotocamera posteriore come "occhio": e' la stessa
// conversione che faceva DeviceOrientationControls, tolto da three.js anni fa.
//
// Qui la si scrive a mano, con quaternioni come array [x, y, z, w], perche'
// cosi' si collauda in Node: un segno sbagliato in questa funzione vuol dire
// droni che si muovono al contrario del telefono, e lo si vuole sapere da un
// test, non da un giro su se' stessi col telefono in mano.

import { azimutDi } from '../gioco/vettori.js';

const GRADI = Math.PI / 180;

/** Quaternione da angoli di Eulero in ordine YXZ (radianti), come
 *  THREE.Quaternion.setFromEuler. */
export function daEuleroYXZ(x, y, z) {
  const c1 = Math.cos(x / 2);
  const c2 = Math.cos(y / 2);
  const c3 = Math.cos(z / 2);
  const s1 = Math.sin(x / 2);
  const s2 = Math.sin(y / 2);
  const s3 = Math.sin(z / 2);
  return [
    s1 * c2 * c3 + c1 * s2 * s3,
    c1 * s2 * c3 - s1 * c2 * s3,
    c1 * c2 * s3 - s1 * s2 * c3,
    c1 * c2 * c3 + s1 * s2 * s3,
  ];
}

export function daAsseAngolo([ax, ay, az], angolo) {
  const s = Math.sin(angolo / 2);
  return [ax * s, ay * s, az * s, Math.cos(angolo / 2)];
}

/** a * b: prima b, poi a. */
export function moltiplica(a, b) {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    ax * bw + aw * bx + ay * bz - az * by,
    ay * bw + aw * by + az * bx - ax * bz,
    az * bw + aw * bz + ax * by - ay * bx,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

/** Ruota il vettore v col quaternione q. */
export function ruota(q, [x, y, z]) {
  const [qx, qy, qz, qw] = q;
  const tx = 2 * (qy * z - qz * y);
  const ty = 2 * (qz * x - qx * z);
  const tz = 2 * (qx * y - qy * x);
  return [x + qw * tx + (qy * tz - qz * ty), y + qw * ty + (qz * tx - qx * tz), z + qw * tz + (qx * ty - qy * tx)];
}

/** Il -90 gradi attorno a x che porta l'occhio dalla cima del telefono al
 *  retro: gli angoli di Safari descrivono il telefono, ma la fotocamera guarda
 *  fuori dalla schiena. */
const DALLA_CIMA_AL_RETRO = [-Math.SQRT1_2, 0, 0, Math.SQRT1_2];

/** Il quaternione della fotocamera posteriore. Angoli in gradi, come li da'
 *  l'evento `deviceorientation`; `schermo` e' la rotazione dello schermo
 *  (0 in verticale). */
export function quaternioneDispositivo(alpha, beta, gamma, schermo = 0) {
  let q = daEuleroYXZ(beta * GRADI, alpha * GRADI, -gamma * GRADI);
  q = moltiplica(q, DALLA_CIMA_AL_RETRO);
  return moltiplica(q, daAsseAngolo([0, 0, 1], -schermo * GRADI));
}

/** Dove guarda la fotocamera, come versore nel mondo. */
export const direzioneMira = (q) => ruota(q, [0, 0, -1]);

/** La rotazione attorno alla verticale che riporta lo sguardo di `q` davanti,
 *  cioe' verso -z. Su iOS alpha non e' riferito al nord ma a un punto qualsiasi:
 *  a inizio partita si azzera, e il "davanti" del gioco diventa dove si stava
 *  guardando. Non si tocca l'inclinazione: l'orizzonte e' quello vero. */
export function azzeramento(q) {
  return daAsseAngolo([0, 1, 0], azimutDi(direzioneMira(q)));
}

/** Il quaternione di uno sguardo dato a mano: `azimut` verso destra,
 *  `elevazione` verso l'alto, in radianti. Serve quando il telefono non da'
 *  l'orientamento (computer, permesso negato) e si gira trascinando il dito. */
export const daSguardo = (azimut, elevazione) => daEuleroYXZ(elevazione, -azimut, 0);
