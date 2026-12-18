// Cosa si dicono i due telefoni, e il controllo di quel che arriva.
//
// Quel che arriva dalla rete non e' fidato per definizione: puo' venire da una
// versione vecchia del gioco, o essere malformato. Qui lo si controlla campo
// per campo prima che tocchi lo stato del duello, cosi' `gioco/duello.js` puo'
// dare per scontato che `parte` sia una parte vera e `vita` un numero.

import { DANNO, VITA_DUELLO } from '../gioco/costanti.js';

/** Si alza quando cambia il significato di un messaggio. Due telefoni con
 *  versioni diverse si rifiutano invece di giocare una partita sbagliata. */
export const VERSIONE_PROTOCOLLO = 1;

const intero = (x, minimo, massimo) => Number.isInteger(x) && x >= minimo && x <= massimo;

const CONTROLLI = {
  saluto: (m) => typeof m.nome === 'string' && m.nome.length <= 24,
  pronto: (m) => typeof m.pronto === 'boolean',
  via: (m) => intero(m.ritardo, 0, 10000),
  colpo: (m) => intero(m.n, 1, Number.MAX_SAFE_INTEGER) && Object.hasOwn(DANNO, m.parte),
  vita: (m) => intero(m.vita, 0, VITA_DUELLO),
};

/** Prepara un messaggio del duello per la spedizione. */
export const imbusta = (messaggio) => ({ v: VERSIONE_PROTOCOLLO, ...messaggio });

/** Controlla un messaggio arrivato. Restituisce il messaggio senza la versione,
 *  oppure `{ errore }` se non e' utilizzabile. */
export function apri(grezzo) {
  if (!grezzo || typeof grezzo !== 'object') return { errore: 'malformato' };
  if (grezzo.v !== VERSIONE_PROTOCOLLO) return { errore: 'versione' };
  const controllo = CONTROLLI[grezzo.tipo];
  if (!controllo || !controllo(grezzo)) return { errore: 'malformato' };
  const { v, ...messaggio } = grezzo;
  return messaggio;
}

/** Codici di stanza: quattro lettere, senza quelle che si confondono a voce o
 *  a colpo d'occhio (I e L, O e Q). Si dettano attraverso una stanza. */
const ALFABETO = 'ABCDEFGHJKMNPRSTUVWXYZ';
export const LUNGHEZZA_CODICE = 4;

export function nuovoCodice(casuale = Math.random) {
  let codice = '';
  for (let i = 0; i < LUNGHEZZA_CODICE; i++) codice += ALFABETO[Math.floor(casuale() * ALFABETO.length)];
  return codice;
}

/** Ripulisce un codice scritto a mano (maiuscole, niente spazi). Restituisce
 *  null se non e' un codice possibile. */
export function normalizzaCodice(testo) {
  const pulito = String(testo ?? '').toUpperCase().replace(/\s+/g, '');
  if (pulito.length !== LUNGHEZZA_CODICE) return null;
  return [...pulito].every((c) => ALFABETO.includes(c)) ? pulito : null;
}
