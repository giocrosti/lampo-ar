// I colori del gioco, in esadecimale sRGB: three.js li porta da solo nello
// spazio lineare, non vanno corretti a mano.
//
// Una regola sola regge tutta la palette: il ciano e' tuo, il magenta e' di
// chi ti vuole colpire. Il raggio, il mirino e la tua vita sono ciani; i droni,
// la vita dell'avversario e il lampo quando ti prendono sono magenta. Sopra
// l'immagine di una stanza vera, dove qualsiasi colore puo' gia' esserci, e'
// l'unico modo di capire a colpo d'occhio di chi e' una cosa.

export const PALETTE = Object.freeze({
  raggio: 0x4ff3ff,
  raggioNucleo: 0xe9feff,
  drone: 0xff3f9e,
  droneNucleo: 0xffe0f0,
  corazzato: 0xffb02e,
  corazzatoNucleo: 0xfff1d2,
  bianco: 0xffffff,
  griglia: 0x1f4f7a,
  orizzonte: 0x2d7fbf,
});

/** Gli stessi colori per il canvas 2D e per il CSS. */
export const CSS = Object.freeze({
  ciano: '#4ff3ff',
  magenta: '#ff3f9e',
  ambra: '#ffb02e',
});
