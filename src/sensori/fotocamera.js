// La fotocamera posteriore, stesa sotto tutto il resto.
//
// Il video non passa da three.js: e' un <video> vero dietro un canvas
// trasparente. Costa meno (nessuna texture da caricare sulla GPU a ogni
// fotogramma) e il riconoscimento della posa lo legge direttamente da li'.

/** Apre la fotocamera e la collega all'elemento video. Su iOS va chiamata
 *  dentro un tocco dell'utente, o Safari la rifiuta senza chiedere niente. */
export async function apriFotocamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('senza-fotocamera');

  const flusso = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: 'environment' },
      // 1280x720 e non di piu': il modello di posa lavora a 256 punti, e un
      // fotogramma piu' grande costa solo tempo per rimpicciolirlo
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 30 },
    },
  });

  // muted e playsInline non sono dettagli: senza, Safari su iPhone apre il
  // video a schermo intero col suo lettore invece di lasciarlo nella pagina
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.srcObject = flusso;
  await video.play();
  if (!video.videoWidth) {
    await new Promise((fatto) => video.addEventListener('loadedmetadata', fatto, { once: true }));
  }

  return {
    video,
    chiudi() {
      for (const traccia of flusso.getTracks()) traccia.stop();
      video.srcObject = null;
    },
  };
}
