// La macchia di luce che sta dietro a tutto quel che brilla.
//
// Generata in codice e non caricata da un'immagine: e' una funzione di una
// riga, e il gioco resta senza file grafici da tenere allineati. Bianca, con
// l'opacita' che scende dal centro: il colore lo mette il materiale.

import * as THREE from 'three';

let condivisa = null;

export function texturaBagliore() {
  if (condivisa) return condivisa;
  const lato = 64;
  const dati = new Uint8Array(lato * lato * 4);
  for (let y = 0; y < lato; y++) {
    for (let x = 0; x < lato; x++) {
      const dx = (x + 0.5) / lato - 0.5;
      const dy = (y + 0.5) / lato - 0.5;
      const r = Math.min(1, Math.hypot(dx, dy) * 2);
      // due cadute sommate: un nucleo stretto e un alone largo. Una sola
      // gaussiana fa una pallina sfocata, non una luce
      const alone = Math.pow(1 - r, 2.2);
      const nucleo = Math.pow(Math.max(0, 1 - r * 3), 2);
      const a = Math.min(1, alone * 0.75 + nucleo);
      const i = (y * lato + x) * 4;
      dati[i] = dati[i + 1] = dati[i + 2] = 255;
      dati[i + 3] = Math.round(a * 255);
    }
  }
  condivisa = new THREE.DataTexture(dati, lato, lato, THREE.RGBAFormat);
  condivisa.magFilter = THREE.LinearFilter;
  condivisa.minFilter = THREE.LinearFilter;
  condivisa.needsUpdate = true;
  return condivisa;
}

/** Il materiale di un alone: somma la luce a quel che sta dietro, e non
 *  scrive la profondita', o due aloni vicini si taglierebbero a vicenda. */
export function materialeAlone(colore, opacita = 1) {
  return new THREE.SpriteMaterial({
    map: texturaBagliore(),
    color: colore,
    opacity: opacita,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
}
