// Le misure del gioco, tutte in un posto solo e ciascuna col suo perche'.
//
// Unita': metri, secondi, gradi solo dove c'e' scritto. Gli assi sono quelli
// di three.js (x a destra, y in alto, z verso chi guarda), e all'inizio di una
// partita si guarda verso -z. Non c'e' nessuna conversione da fare fra il
// gioco e la scena: e' voluto, perche' ogni conversione e' un segno meno che
// prima o poi sfugge.

// ---------------------------------------------------------------- l'arma

/** Quanto scalda un colpo, su cento. Sette colpi di fila si sparano, l'ottavo
 *  surriscalda: abbastanza per una raffica, non abbastanza per tenere il dito
 *  giu' e lasciare che il gioco miri al posto tuo. */
export const CALORE_PER_COLPO = 14;

/** Unita' di calore perse al secondo. Con 45 una canna piena torna fredda in
 *  poco piu' di due secondi: il tempo di cercare il prossimo bersaglio. */
export const RAFFREDDAMENTO = 45;

/** Secondi di blocco quando si arriva a cento. E' la punizione per chi spara
 *  a vuoto: abbastanza lunga da sentirla, corta abbastanza da non perdere la
 *  partita per un errore solo. */
export const BLOCCO_SURRISCALDAMENTO = 1.4;

/** Secondi minimi fra due colpi. Sotto questa soglia due tocchi rapidi
 *  sembrerebbero uno solo, e l'effetto del raggio non farebbe in tempo a
 *  vedersi. */
export const CADENZA_MINIMA = 0.16;

// ---------------------------------------------------------------- da soli

/** Le vite della partita in solitaria. */
export const VITE_SOLO = 3;

/** Ogni quante ondate superate si riprende una vita (mai oltre VITE_SOLO). */
export const ONDATE_PER_VITA = 3;

/** Distanza a cui compaiono i droni. A quattordici metri un drone e' un punto
 *  luminoso ma si vede, e ha una decina di secondi di strada davanti: il tempo
 *  di girarsi e trovarlo. */
export const DISTANZA_COMPARSA = 14;

/** Distanza a cui un drone ti raggiunge e ti toglie una vita. Non zero: un
 *  drone che arriva dentro la telecamera sparisce dall'inquadratura un attimo
 *  prima di colpire, e non si capirebbe cosa e' successo. */
export const DISTANZA_IMPATTO = 1.4;

/** Raggio del drone normale. Corrisponde al bagliore che si vede a schermo,
 *  non al nucleo: si colpisce quel che sembra di colpire. */
export const RAGGIO_DRONE = 0.5;

/** Il corazzato e' piu' grosso: si nota da lontano che e' diverso. */
export const RAGGIO_CORAZZATO = 0.65;

/** Colpi che servono per abbattere un corazzato. */
export const VITA_CORAZZATO = 3;

/** Margine di mira, in metri, aggiunto al raggio di ogni drone. Si mira
 *  girando il telefono, e un braccio teso trema di qualche grado: senza questo
 *  margine un drone a dieci metri andrebbe preso al centimetro. */
export const TOLLERANZA_MIRA = 0.3;

/** Velocita' di avvicinamento alla prima ondata, in metri al secondo. */
export const VELOCITA_BASE = 1.3;

/** Quanto accelerano i droni a ogni ondata. */
export const VELOCITA_PER_ONDATA = 0.18;

/** Tetto alla velocita': oltre i quattro metri al secondo un drone comparso
 *  alle spalle arriva prima che ci si giri, ed e' sfortuna e non bravura. */
export const VELOCITA_MASSIMA = 4;

/** Fascia di quota in cui compaiono i droni, in gradi sull'orizzonte. Poco
 *  sotto e un bel po' sopra: col telefono in mano si guarda piu' volentieri in
 *  alto che verso i piedi, e un drone sul pavimento sembrerebbe un errore. */
export const ELEVAZIONE_MINIMA = -8;
export const ELEVAZIONE_MASSIMA = 30;

/** Ampiezza in gradi in cui compaiono i droni attorno a dove si sta guardando,
 *  per ondata. Le prime due ondate arrivano davanti, poi da ogni lato: e' cosi'
 *  che si impara a girarsi senza che nessuno lo spieghi. */
export const VENTAGLIO_PER_ONDATA = [120, 200, 360];

/** Secondi di pausa fra un'ondata e l'altra. */
export const PAUSA_FRA_ONDATE = 2.5;

/** Punti per drone abbattuto, prima del moltiplicatore. */
export const PUNTI_DRONE = 100;
export const PUNTI_CORAZZATO = 250;

/** Bonus per ondata superata, moltiplicato per il numero dell'ondata. */
export const PUNTI_ONDATA = 200;

/** Ogni quanti abbattimenti di fila sale il moltiplicatore, e fin dove. */
export const SERIE_PER_MOLTIPLICATORE = 5;
export const MOLTIPLICATORE_MASSIMO = 5;

// ---------------------------------------------------------------- in duello

/** La vita di ciascun giocatore. */
export const VITA_DUELLO = 100;

/** Danno per parte del corpo. La testa vale il doppio del busto ed e' un
 *  bersaglio grande un terzo: conviene provarci solo da vicino. Le braccia e
 *  le gambe valgono meno perche' si colpiscono anche per sbaglio, mirando al
 *  busto di qualcuno che si muove. */
export const DANNO = Object.freeze({ testa: 25, busto: 12, braccio: 8, gamba: 8 });

/** Secondi del conto alla rovescia prima che si possa sparare. */
export const CONTO_ALLA_ROVESCIA = 3;

/** Eta' massima, in secondi, di un riconoscimento della posa per decidere se
 *  un colpo e' andato a segno. Oltre, la persona puo' essersi spostata di mezzo
 *  metro e il colpo verrebbe deciso su dove stava e non su dove sta. */
export const ETA_MASSIMA_POSA = 0.25;

// ---------------------------------------------------------------- la sagoma

/** Una parte del corpo conta come vista se il modello la da' almeno a questa
 *  probabilita'. Sotto, il punto e' una supposizione del modello (di solito un
 *  piede fuori inquadratura) e non ci si decide un colpo sopra. */
export const VISIBILITA_MINIMA = 0.5;
