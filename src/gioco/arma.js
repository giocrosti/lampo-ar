// L'arma, uguale nelle due modalita': cadenza, calore, surriscaldamento.
//
// Il calore e' l'unico limite al grilletto. Non ci sono munizioni da
// raccogliere: in realta' aumentata si gioca in piedi in una stanza, e andare a
// prendere qualcosa vorrebbe dire camminare guardando lo schermo.

import { BLOCCO_SURRISCALDAMENTO, CADENZA_MINIMA, CALORE_PER_COLPO, RAFFREDDAMENTO } from './costanti.js';

export function creaArma() {
  return {
    calore: 0,
    surriscaldata: false,
    bloccataFino: 0,
    ultimoColpo: -Infinity,
    sparati: 0,
    aSegno: 0,
  };
}

/** Un millesimo di millisecondo di tolleranza: l'orologio e' una somma di
 *  intervalli fra fotogrammi, e 1,16 - 1 in virgola mobile fa 0,1599999. */
const EPSILON = 1e-6;

/** Si puo' sparare adesso? `ora` in secondi, dall'orologio della partita. */
export function puoSparare(arma, ora) {
  return !arma.surriscaldata && ora - arma.ultimoColpo >= CADENZA_MINIMA - EPSILON;
}

/** Prova a sparare. Restituisce `true` se il colpo e' partito. */
export function tira(arma, ora) {
  if (!puoSparare(arma, ora)) return false;
  arma.ultimoColpo = ora;
  arma.sparati += 1;
  arma.calore += CALORE_PER_COLPO;
  if (arma.calore >= 100) {
    arma.calore = 100;
    arma.surriscaldata = true;
    arma.bloccataFino = ora + BLOCCO_SURRISCALDAMENTO;
  }
  return true;
}

/** Il calore scende anche durante il blocco: quando l'arma torna buona non e'
 *  di nuovo a un colpo dal surriscaldarsi. */
export function raffredda(arma, dt, ora) {
  arma.calore = Math.max(0, arma.calore - RAFFREDDAMENTO * dt);
  if (arma.surriscaldata && ora >= arma.bloccataFino) arma.surriscaldata = false;
}

/** Precisione in centesimi, per la schermata finale. */
export const precisione = (arma) => (arma.sparati === 0 ? 0 : Math.round((arma.aSegno / arma.sparati) * 100));
