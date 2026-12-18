// Da un punto dello schermo a un punto del fotogramma, e ritorno.
//
// Il video della fotocamera e' steso a tutto schermo con `object-fit: cover`:
// riempie lo schermo e taglia quel che avanza, di solito ai lati. Il modello di
// posa invece ragiona sul fotogramma intero. Per sapere cosa c'e' sotto il
// mirino bisogna rifare a mano lo stesso conto che fa il browser.

/** `larghezzaVideo` e `altezzaVideo` sono quelle del fotogramma (videoWidth e
 *  videoHeight), le altre due quelle dello schermo in punti CSS. */
export function creaInquadratura(larghezzaVideo, altezzaVideo, larghezzaSchermo, altezzaSchermo) {
  const scala = Math.max(larghezzaSchermo / larghezzaVideo, altezzaSchermo / altezzaVideo);
  const larghezza = larghezzaVideo * scala;
  const altezza = altezzaVideo * scala;
  return {
    scala,
    larghezza,
    altezza,
    dx: (larghezzaSchermo - larghezza) / 2,
    dy: (altezzaSchermo - altezza) / 2,
    larghezzaSchermo,
    altezzaSchermo,
    proporzione: larghezzaVideo / altezzaVideo,
  };
}

/** Un punto dello schermo in coordinate normalizzate del fotogramma. */
export const daSchermoAVideo = (inq, x, y) => ({ x: (x - inq.dx) / inq.larghezza, y: (y - inq.dy) / inq.altezza });

/** Un punto del fotogramma in punti dello schermo. */
export const daVideoASchermo = (inq, x, y) => ({ x: inq.dx + x * inq.larghezza, y: inq.dy + y * inq.altezza });

/** Il campo visivo verticale dello schermo, in gradi, sapendo quello della
 *  fotocamera sul lato lungo del fotogramma. La scena 3D deve avere lo stesso
 *  campo visivo di quel che si vede dietro, o girando il telefono i droni
 *  scivolerebbero rispetto alla stanza. */
export function campoVisivoVerticale(inq, gradiLatoLungo) {
  const tanLungo = Math.tan((gradiLatoLungo * Math.PI) / 360);
  // il lato lungo e' verticale se il fotogramma e' piu' alto che largo
  const tanVerticaleVideo = inq.proporzione <= 1 ? tanLungo : tanLungo / inq.proporzione;
  const tanVista = tanVerticaleVideo * (inq.altezzaSchermo / inq.altezza);
  return (Math.atan(tanVista) * 360) / Math.PI;
}
