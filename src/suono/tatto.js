// Un colpetto sotto le dita quando si spara.
//
// Safari su iPhone non ha `navigator.vibrate`. Da iOS 18 pero' un interruttore
// HTML (<input type="checkbox" switch>) da' un piccolo colpo del motore
// aptico quando cambia stato, e un clic sulla sua etichetta lo fa cambiare.
// Funziona solo dentro un tocco dell'utente: va bene per lo sparo, non per i
// colpi che arrivano dalla rete. Dove non c'e' nessuna delle due cose, non
// succede niente, e va bene cosi'.

export function vibra(millisecondi = 12) {
  if (typeof navigator.vibrate === 'function') {
    navigator.vibrate(millisecondi);
    return;
  }
  const etichetta = document.createElement('label');
  etichetta.ariaHidden = 'true';
  etichetta.style.display = 'none';
  const interruttore = document.createElement('input');
  interruttore.type = 'checkbox';
  interruttore.setAttribute('switch', '');
  etichetta.appendChild(interruttore);
  document.head.appendChild(etichetta);
  etichetta.click();
  etichetta.remove();
}
