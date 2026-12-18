// Il duello: due telefoni, due giocatori, chi arriva a zero perde.
//
// Chi decide cosa. Ogni telefono e' padrone di due cose sole:
//
//   - se un colpo suo e' andato a segno: lo decide chi spara, guardando la
//     propria fotocamera, perche' e' l'unico che vede cosa c'era nel mirino;
//   - la propria vita: la scala chi viene colpito, quando gli arriva il colpo,
//     e la rimanda indietro.
//
// Cosi' non c'e' un arbitro e non serve un server: i due telefoni si dicono
// solo "ti ho preso al busto" e "mi resta 76". Barare e' possibile (lo e' in
// ogni laser tag), ma nessuna delle due meta' puo' decidere da sola la vita
// dell'altra.
//
// Questo modulo non tocca la rete. Quel che va mandato all'altro telefono lo
// mette in `duello.uscita`, quel che va mostrato in `duello.eventi`; `main.js`
// svuota le due code a ogni fotogramma. Per questo i test possono far giocare
// due duelli fra loro passando i messaggi a mano.

import { CONTO_ALLA_ROVESCIA, DANNO, VITA_DUELLO } from './costanti.js';
import { creaArma, raffredda, tira } from './arma.js';

/** `ospitante`: chi ha creato la stanza. Ha un compito solo in piu': quando
 *  tutti e due sono pronti, e' lui a dare il via. Serve qualcuno che lo faccia,
 *  o due "via" incrociati farebbero partire due conti alla rovescia. */
export function creaDuello({ ospitante, nome = 'Giocatore' }) {
  return {
    fase: 'attesa', // 'attesa', 'sala', 'conto', 'lotta', 'finito'
    ospitante,
    tempo: 0,
    io: { nome, vita: VITA_DUELLO, pronto: false },
    avversario: { nome: '', vita: VITA_DUELLO, pronto: false },
    arma: creaArma(),
    fineConto: 0,
    vincitore: null, // 'io', 'avversario', 'pari'
    vittorie: { io: 0, avversario: 0 },
    numeroColpo: 0,
    // il numero dell'ultimo colpo subito: il canale e' ordinato, quindi un
    // numero che non cresce e' un doppione e non deve togliere vita due volte
    ultimoColpoSubito: 0,
    colpiSubiti: 0,
    uscita: [],
    eventi: [],
  };
}

const manda = (duello, messaggio) => duello.uscita.push(messaggio);
const segnala = (duello, evento) => duello.eventi.push(evento);

/** Il canale con l'altro telefono e' aperto. */
export function collegato(duello) {
  duello.fase = 'sala';
  duello.io.pronto = false;
  duello.avversario.pronto = false;
  manda(duello, { tipo: 'saluto', nome: duello.io.nome });
  segnala(duello, { tipo: 'collegato' });
}

/** Il canale si e' chiuso. Si torna ad aspettare: una partita a meta' con un
 *  avversario sparito non ha un vincitore onesto. */
export function scollegato(duello) {
  duello.fase = 'attesa';
  duello.avversario.pronto = false;
  duello.io.pronto = false;
  segnala(duello, { tipo: 'scollegato' });
}

const puoPrepararsi = (duello) => duello.fase === 'sala' || duello.fase === 'finito';

/** Il giocatore tocca "Pronto" (o "Rivincita", che e' la stessa cosa). */
export function segnaPronto(duello, pronto = true) {
  if (!puoPrepararsi(duello)) return;
  duello.io.pronto = pronto;
  manda(duello, { tipo: 'pronto', pronto });
  provaAPartire(duello);
}

function provaAPartire(duello) {
  if (!duello.ospitante || !puoPrepararsi(duello)) return;
  if (!duello.io.pronto || !duello.avversario.pronto) return;
  manda(duello, { tipo: 'via', ritardo: CONTO_ALLA_ROVESCIA * 1000 });
  iniziaConto(duello, CONTO_ALLA_ROVESCIA);
}

/** Il conto parte su ciascun telefono quando gli arriva il "via", quindi fra i
 *  due c'e' lo scarto di un messaggio: qualche decina di millisecondi, meno di
 *  quanto ci si mette a sollevare il telefono. */
function iniziaConto(duello, secondi) {
  duello.fase = 'conto';
  duello.fineConto = duello.tempo + secondi;
  duello.io.vita = VITA_DUELLO;
  duello.avversario.vita = VITA_DUELLO;
  duello.io.pronto = false;
  duello.avversario.pronto = false;
  duello.vincitore = null;
  duello.arma = creaArma();
  duello.colpiSubiti = 0;
  segnala(duello, { tipo: 'conto', secondi });
}

function concludi(duello, vincitore) {
  duello.fase = 'finito';
  duello.vincitore = vincitore;
  if (vincitore !== 'pari') duello.vittorie[vincitore] += 1;
  segnala(duello, { tipo: 'fine', vincitore });
}

/** Un messaggio dall'altro telefono, gia' controllato da `rete/protocollo.js`. */
export function riceviMessaggio(duello, messaggio) {
  switch (messaggio.tipo) {
    case 'saluto':
      duello.avversario.nome = messaggio.nome;
      break;

    case 'pronto':
      if (!puoPrepararsi(duello)) break;
      duello.avversario.pronto = messaggio.pronto;
      provaAPartire(duello);
      break;

    case 'via':
      // il via lo da' solo l'ospitante: se ne arrivasse uno all'ospitante
      // stesso sarebbe un errore dell'altro telefono, e si ignora
      if (!duello.ospitante && puoPrepararsi(duello)) iniziaConto(duello, messaggio.ritardo / 1000);
      break;

    case 'colpo':
      subisciColpo(duello, messaggio);
      break;

    case 'vita':
      // una vita arrivata durante il conto e' di uno scontro gia' chiuso
      if (duello.fase !== 'lotta' && duello.fase !== 'finito') break;
      duello.avversario.vita = messaggio.vita;
      if (messaggio.vita > 0) break;
      if (duello.fase === 'lotta') concludi(duello, 'io');
      // tutti e due a zero nello stesso istante: ciascuno ha visto prima la
      // propria morte, quindi ciascuno ha dato la vittoria all'altro. Quando
      // arriva la notizia della morte dell'altro, si corregge in pari.
      else if (duello.fase === 'finito' && duello.vincitore === 'avversario') {
        duello.vittorie.avversario -= 1;
        duello.vincitore = 'pari';
        segnala(duello, { tipo: 'fine', vincitore: 'pari' });
      }
      break;

    default:
      break;
  }
}

function subisciColpo(duello, { n, parte }) {
  if (duello.fase !== 'lotta' || n <= duello.ultimoColpoSubito) return;
  duello.ultimoColpoSubito = n;
  const danno = DANNO[parte];
  duello.io.vita = Math.max(0, duello.io.vita - danno);
  duello.colpiSubiti += 1;
  segnala(duello, { tipo: 'colpito', parte, danno });
  manda(duello, { tipo: 'vita', vita: duello.io.vita });
  if (duello.io.vita === 0) concludi(duello, 'avversario');
}

/** Manda avanti l'orologio del duello. */
export function aggiornaDuello(duello, dt) {
  duello.tempo += dt;
  raffredda(duello.arma, dt, duello.tempo);
  if (duello.fase === 'conto' && duello.tempo >= duello.fineConto) {
    duello.fase = 'lotta';
    segnala(duello, { tipo: 'via' });
  }
}

/** Il giocatore spara. `esito` e' la parte del corpo nel mirino secondo il
 *  riconoscimento della posa (`{ parte }`), o null se nel mirino non c'era
 *  nessuno. In sala e in attesa si puo' sparare per provare la mira: il colpo
 *  si vede ma non parte niente verso l'altro telefono. */
export function sparaDuello(duello, esito) {
  if (duello.fase === 'conto' || duello.fase === 'finito') return null;
  if (!tira(duello.arma, duello.tempo)) {
    if (duello.arma.surriscaldata) segnala(duello, { tipo: 'a-vuoto' });
    return null;
  }
  const prova = duello.fase !== 'lotta';
  segnala(duello, { tipo: 'sparo', parte: esito?.parte ?? null, prova });
  if (!esito) return { parte: null, prova };
  if (!prova) {
    duello.arma.aSegno += 1;
    duello.numeroColpo += 1;
    manda(duello, { tipo: 'colpo', n: duello.numeroColpo, parte: esito.parte });
  }
  return { parte: esito.parte, prova };
}

export function prendiUscita(duello) {
  const uscita = duello.uscita;
  duello.uscita = [];
  return uscita;
}

export function prendiEventiDuello(duello) {
  const eventi = duello.eventi;
  duello.eventi = [];
  return eventi;
}
