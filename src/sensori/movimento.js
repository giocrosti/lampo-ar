// L'orientamento del telefono, dall'evento `deviceorientation`.
//
// Su iOS l'evento c'e' solo dopo un permesso chiesto dentro un tocco, e solo su
// https. Sul computer l'evento spesso esiste ma non arriva mai, o arriva una
// volta sola con tutti i valori a null: per questo non basta guardare se
// `DeviceOrientationEvent` esiste, bisogna aspettare un evento vero.

import { quaternioneDispositivo } from './orientamento.js';

/** Chiede il permesso, dove serve. Va chiamata SINCRONA dentro il gestore del
 *  tocco, prima di qualsiasi `await`: Safari considera il permesso legato al
 *  gesto, e dopo un'attesa il gesto non c'e' piu'. */
export function chiediPermessoMovimento() {
  const richiesta = globalThis.DeviceOrientationEvent?.requestPermission;
  if (typeof richiesta !== 'function') return Promise.resolve('non-serve');
  return richiesta.call(DeviceOrientationEvent).catch(() => 'negato');
}

/** Ascolta l'orientamento. `alCambio(q)` riceve il quaternione della
 *  fotocamera. Restituisce una promessa che dice se i dati arrivano davvero
 *  (entro `attesa` millisecondi) e la funzione per smettere di ascoltare. */
export function ascoltaOrientamento(alCambio, attesa = 1200) {
  let arrivato = false;
  let avvisa;
  const arrivo = new Promise((fatto) => (avvisa = fatto));

  const suEvento = (evento) => {
    if (evento.alpha == null || evento.beta == null || evento.gamma == null) return;
    const schermo = screen.orientation?.angle ?? window.orientation ?? 0;
    alCambio(quaternioneDispositivo(evento.alpha, evento.beta, evento.gamma, schermo));
    if (!arrivato) {
      arrivato = true;
      avvisa(true);
    }
  };

  window.addEventListener('deviceorientation', suEvento);
  setTimeout(() => avvisa(false), attesa);

  return {
    arrivo,
    smetti: () => window.removeEventListener('deviceorientation', suEvento),
  };
}
