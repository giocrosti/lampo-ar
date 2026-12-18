// Numeri casuali con un seme.
//
// Math.random andrebbe bene per giocare, ma non per collaudare: una partita che
// esce diversa ogni volta non si puo' confrontare con quella di ieri. Con un
// seme, la stessa ondata esce identica nei test e nelle schermate.

/** Mulberry32: trentadue bit di stato, periodo di quattro miliardi, abbastanza
 *  uniforme per decidere da dove arriva un drone. */
export function creaCasuale(seme = Math.floor(Math.random() * 2 ** 32)) {
  let stato = seme >>> 0;
  return function casuale() {
    stato = (stato + 0x6d2b79f5) >>> 0;
    let t = stato;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Un numero fra `minimo` e `massimo`. */
export function fra(casuale, minimo, massimo) {
  return minimo + (massimo - minimo) * casuale();
}
