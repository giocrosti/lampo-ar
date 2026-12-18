// La partita in solitaria: lo sciame.
//
// Droni di luce compaiono attorno al giocatore e gli vengono incontro. Si
// abbattono mirando col telefono (il centro dello schermo e' il mirino) e
// toccando lo schermo. Se uno arriva, si perde una vita.
//
// Il giocatore sta fermo nell'origine e ruota: e' l'unica cosa che un
// telefono nel browser sa misurare bene (la rotazione, non lo spostamento).
// Per questo i droni vivono in coordinate sferiche attorno a lui, e la
// posizione in metri e' solo una conseguenza.
//
// Il modulo non disegna niente e non legge niente dai sensori: riceve la
// direzione in cui si mira (un versore) e lascia in `partita.eventi` quel che
// e' successo nel fotogramma, perche' la scena e l'interfaccia lo mostrino.

import {
  DISTANZA_COMPARSA,
  DISTANZA_IMPATTO,
  ELEVAZIONE_MASSIMA,
  ELEVAZIONE_MINIMA,
  MOLTIPLICATORE_MASSIMO,
  ONDATE_PER_VITA,
  PAUSA_FRA_ONDATE,
  PUNTI_CORAZZATO,
  PUNTI_DRONE,
  PUNTI_ONDATA,
  RAGGIO_CORAZZATO,
  RAGGIO_DRONE,
  SERIE_PER_MOLTIPLICATORE,
  TOLLERANZA_MIRA,
  VELOCITA_BASE,
  VELOCITA_MASSIMA,
  VELOCITA_PER_ONDATA,
  VENTAGLIO_PER_ONDATA,
  VITA_CORAZZATO,
  VITE_SOLO,
} from './costanti.js';
import { creaArma, raffredda, tira } from './arma.js';
import { creaCasuale, fra } from './casuale.js';
import { GRADI, angoloFra, azimutDi, daSferiche, lunghezza } from './vettori.js';

/** Come e' fatta un'ondata. Funzione e non tabella perche' le ondate non
 *  finiscono: la decima deve esistere anche se nessuno l'ha scritta a mano. */
export function composizioneOndata(n) {
  return {
    droni: Math.min(4 + 2 * (n - 1), 22),
    // dalla terza ondata un corazzato ogni due ondate in piu'
    corazzati: n < 3 ? 0 : Math.min(1 + Math.floor((n - 3) / 2), 6),
    // quanti insieme al massimo: piu' di cosi' non si segue nessuno
    contemporanei: Math.min(3 + n, 10),
    // secondi fra una comparsa e la successiva
    intervallo: Math.max(0.6, 2.2 - 0.15 * n),
    velocita: Math.min(VELOCITA_BASE + VELOCITA_PER_ONDATA * (n - 1), VELOCITA_MASSIMA),
    ventaglio: VENTAGLIO_PER_ONDATA[Math.min(n, VENTAGLIO_PER_ONDATA.length) - 1] * GRADI,
  };
}

export function creaPartitaSolo({ seme } = {}) {
  const partita = {
    stato: 'ondata', // 'ondata' (pausa prima che parta), 'gioco', 'finita'
    tempo: 0,
    ondata: 1,
    composizione: composizioneOndata(1),
    daGenerare: 0,
    corazzatiDaGenerare: 0,
    prossimaComparsa: 0,
    finePausa: PAUSA_FRA_ONDATE,
    droni: [],
    vite: VITE_SOLO,
    punti: 0,
    serie: 0,
    abbattuti: 0,
    arma: creaArma(),
    eventi: [],
    casuale: creaCasuale(seme),
    prossimoId: 1,
  };
  partita.eventi.push({ tipo: 'ondata', n: 1 });
  return partita;
}

export const moltiplicatore = (partita) =>
  Math.min(1 + Math.floor(partita.serie / SERIE_PER_MOLTIPLICATORE), MOLTIPLICATORE_MASSIMO);

/** Fa nascere un drone. L'azimut e' attorno a dove si sta guardando adesso, e
 *  non attorno al "davanti" di inizio partita: chi si e' girato di mezzo giro
 *  per inseguire un drone non deve vedersi arrivare l'ondata facile alle
 *  spalle. */
function generaDrone(partita, mira, corazzato) {
  const { casuale, composizione } = partita;
  const centro = azimutDi(mira);
  const azimut = centro + fra(casuale, -0.5, 0.5) * composizione.ventaglio;
  const elevazione = fra(casuale, ELEVAZIONE_MINIMA, ELEVAZIONE_MASSIMA) * GRADI;
  const drone = {
    id: partita.prossimoId++,
    tipo: corazzato ? 'corazzato' : 'normale',
    raggio: corazzato ? RAGGIO_CORAZZATO : RAGGIO_DRONE,
    vita: corazzato ? VITA_CORAZZATO : 1,
    // il corazzato e' piu' lento: e' un muro da abbattere, non uno da inseguire
    velocita: composizione.velocita * (corazzato ? 0.75 : fra(casuale, 0.9, 1.15)),
    azimutBase: azimut,
    elevazioneBase: elevazione,
    distanza: DISTANZA_COMPARSA,
    // ondeggiamento laterale e deriva attorno al giocatore: un drone che viene
    // dritto si colpisce senza muovere il telefono, e il gioco diventa un tiro
    // al bersaglio fermo
    fase: fra(casuale, 0, Math.PI * 2),
    ampiezza: fra(casuale, 4, 9) * GRADI,
    deriva: fra(casuale, -6, 6) * GRADI,
    nato: partita.tempo,
    colpitoIl: -Infinity,
    azimut,
    elevazione,
    posizione: daSferiche(azimut, elevazione, DISTANZA_COMPARSA),
  };
  partita.droni.push(drone);
  partita.eventi.push({ tipo: 'comparso', drone });
  return drone;
}

function muoviDrone(drone, tempo, dt) {
  const eta = tempo - drone.nato;
  drone.distanza -= drone.velocita * dt;
  drone.azimutBase += drone.deriva * dt;
  drone.azimut = drone.azimutBase + Math.sin(eta * 1.3 + drone.fase) * drone.ampiezza;
  drone.elevazione = drone.elevazioneBase + Math.sin(eta * 0.9 + drone.fase * 2) * 3 * GRADI;
  drone.posizione = daSferiche(drone.azimut, drone.elevazione, Math.max(drone.distanza, 0));
}

function iniziaOndata(partita) {
  const c = partita.composizione;
  partita.stato = 'gioco';
  partita.daGenerare = c.droni;
  partita.corazzatiDaGenerare = c.corazzati;
  partita.prossimaComparsa = partita.tempo;
}

function ondataSuperata(partita) {
  const bonus = PUNTI_ONDATA * partita.ondata;
  partita.punti += bonus;
  let vitaRipresa = false;
  if (partita.ondata % ONDATE_PER_VITA === 0 && partita.vite < VITE_SOLO) {
    partita.vite += 1;
    vitaRipresa = true;
  }
  partita.eventi.push({ tipo: 'ondata-superata', n: partita.ondata, bonus, vitaRipresa });
  partita.ondata += 1;
  partita.composizione = composizioneOndata(partita.ondata);
  partita.stato = 'ondata';
  partita.finePausa = partita.tempo + PAUSA_FRA_ONDATE;
  partita.eventi.push({ tipo: 'ondata', n: partita.ondata });
}

/** Manda avanti la partita di `dt` secondi. `mira` e' il versore in cui punta
 *  il telefono: serve a decidere dove far nascere i droni. */
export function aggiornaSolo(partita, dt, mira) {
  if (partita.stato === 'finita') return;
  partita.tempo += dt;
  raffredda(partita.arma, dt, partita.tempo);

  if (partita.stato === 'ondata') {
    if (partita.tempo >= partita.finePausa) iniziaOndata(partita);
    return;
  }

  const c = partita.composizione;
  if (partita.daGenerare > 0 && partita.tempo >= partita.prossimaComparsa && partita.droni.length < c.contemporanei) {
    // i corazzati escono dalla meta' dell'ondata in poi, uno si' e uno no: la
    // prima cosa che si vede di un'ondata nuova deve essere quella che si
    // conosce gia', e due corazzati di fila sono un muro e non una sfida
    const generati = c.droni - partita.daGenerare;
    const meta = Math.floor(c.droni / 2);
    const corazzato = partita.corazzatiDaGenerare > 0 && generati >= meta && (generati - meta) % 2 === 0;
    generaDrone(partita, mira, corazzato);
    partita.daGenerare -= 1;
    if (corazzato) partita.corazzatiDaGenerare -= 1;
    partita.prossimaComparsa = partita.tempo + c.intervallo;
  }

  for (const drone of partita.droni) muoviDrone(drone, partita.tempo, dt);

  const arrivati = partita.droni.filter((d) => d.distanza <= DISTANZA_IMPATTO);
  if (arrivati.length > 0) {
    partita.droni = partita.droni.filter((d) => d.distanza > DISTANZA_IMPATTO);
    for (const drone of arrivati) {
      partita.vite = Math.max(0, partita.vite - 1);
      partita.serie = 0;
      partita.eventi.push({ tipo: 'impatto', drone });
    }
    if (partita.vite === 0) {
      partita.stato = 'finita';
      partita.eventi.push({ tipo: 'fine', punti: partita.punti, ondata: partita.ondata });
      return;
    }
  }

  if (partita.daGenerare === 0 && partita.droni.length === 0) ondataSuperata(partita);
}

/** Il drone che sta sotto il mirino, o null. Se ce n'e' piu' d'uno in fila si
 *  prende il piu' vicino: e' quello che il raggio incontra per primo. */
export function droneInMira(partita, mira) {
  let migliore = null;
  for (const drone of partita.droni) {
    const distanza = lunghezza(drone.posizione);
    if (distanza <= 0) continue;
    // il raggio angolare del drone visto da qui, margine di mira compreso
    const raggioAngolare = Math.asin(Math.min(1, (drone.raggio + TOLLERANZA_MIRA) / distanza));
    if (angoloFra(mira, drone.posizione) > raggioAngolare) continue;
    if (!migliore || distanza < lunghezza(migliore.posizione)) migliore = drone;
  }
  return migliore;
}

/** Un colpo nella direzione `mira`. Restituisce cosa e' successo, oppure null
 *  se l'arma non poteva sparare (troppo presto o surriscaldata). */
export function sparaSolo(partita, mira) {
  if (partita.stato === 'finita') return null;
  if (!tira(partita.arma, partita.tempo)) {
    if (partita.arma.surriscaldata) partita.eventi.push({ tipo: 'a-vuoto' });
    return null;
  }

  const drone = partita.stato === 'gioco' ? droneInMira(partita, mira) : null;
  const esito = { drone, abbattuto: false, punti: 0 };
  partita.eventi.push({ tipo: 'sparo', mira, drone });
  if (!drone) return esito;

  partita.arma.aSegno += 1;
  drone.vita -= 1;
  drone.colpitoIl = partita.tempo;
  if (drone.vita > 0) {
    partita.eventi.push({ tipo: 'colpito', drone });
    return esito;
  }

  partita.serie += 1;
  partita.abbattuti += 1;
  const base = drone.tipo === 'corazzato' ? PUNTI_CORAZZATO : PUNTI_DRONE;
  esito.abbattuto = true;
  esito.punti = base * moltiplicatore(partita);
  partita.punti += esito.punti;
  partita.droni = partita.droni.filter((d) => d !== drone);
  partita.eventi.push({ tipo: 'abbattuto', drone, punti: esito.punti, moltiplicatore: moltiplicatore(partita) });
  return esito;
}

/** Svuota e restituisce gli eventi del fotogramma. */
export function prendiEventi(partita) {
  const eventi = partita.eventi;
  partita.eventi = [];
  return eventi;
}
