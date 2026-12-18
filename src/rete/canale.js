// Il filo fra i due telefoni.
//
// Due modi di stenderlo, con la stessa forma: { invia, alMessaggio,
// allaChiusura, chiudi }. Chi gioca non sa quale sta usando.
//
//   - `peer`: WebRTC con PeerJS. I due telefoni si trovano attraverso il server
//     pubblico gratuito di PeerJS (0.peerjs.com), poi parlano fra loro
//     direttamente. Il server serve solo a presentarli: la partita non ci passa.
//   - `locale`: BroadcastChannel, cioe' due schede dello stesso browser. Non
//     serve a giocare ma a collaudare il duello su un computer solo, ed e'
//     quello che usa `strumenti/prova-duello.js`. Si sceglie con `?canale=locale`.

import { apri, imbusta, nuovoCodice } from './protocollo.js';

const PREFISSO = 'lampo-ar-';

const tipoCanale = () => (new URLSearchParams(location.search).get('canale') === 'locale' ? 'locale' : 'peer');

/** Avvolge un trasporto qualsiasi nel protocollo: quel che esce viene
 *  imbustato, quel che entra viene controllato e i messaggi sbagliati si
 *  buttano (contandoli, per la diagnostica). */
function canaleSopra({ manda, chiudi }) {
  const ascoltatori = { messaggio: [], chiusura: [] };
  let chiuso = false;
  const canale = {
    scartati: 0,
    invia: (messaggio) => !chiuso && manda(imbusta(messaggio)),
    alMessaggio: (f) => ascoltatori.messaggio.push(f),
    allaChiusura: (f) => ascoltatori.chiusura.push(f),
    chiudi: () => {
      if (chiuso) return;
      chiuso = true;
      chiudi();
      for (const f of ascoltatori.chiusura) f();
    },
    // per il trasporto, non per chi gioca
    ricevuto(grezzo) {
      const messaggio = apri(grezzo);
      if (messaggio.errore) {
        canale.scartati += 1;
        return;
      }
      for (const f of ascoltatori.messaggio) f(messaggio);
    },
  };
  return canale;
}

// ---------------------------------------------------------------- PeerJS

async function peer() {
  const { Peer } = await import('peerjs');
  return Peer;
}

/** Aspetta che il Peer sia registrato sul server, o fallisce. */
function registrato(p) {
  return new Promise((fatto, errore) => {
    p.once('open', fatto);
    p.once('error', errore);
  });
}

function canaleDaConnessione(connessione, p) {
  const canale = canaleSopra({
    manda: (m) => connessione.send(m),
    chiudi: () => {
      connessione.close();
      p.destroy();
    },
  });
  connessione.on('data', (dati) => canale.ricevuto(dati));
  connessione.on('close', () => canale.chiudi());
  connessione.on('error', () => canale.chiudi());
  return canale;
}

async function creaStanzaPeer() {
  const Peer = await peer();
  // un codice gia' preso da un'altra partita in corso nel mondo: se ne prova un
  // altro. Con quattro lettere su ventidue sono duecentomila stanze, quindi
  // succede di rado, ma succede
  for (let tentativo = 0; tentativo < 5; tentativo++) {
    const codice = nuovoCodice();
    const p = new Peer(PREFISSO + codice);
    try {
      await registrato(p);
    } catch (errore) {
      p.destroy();
      if (errore?.type === 'unavailable-id') continue;
      throw errore;
    }
    return {
      codice,
      attendi: () =>
        new Promise((fatto) => {
          p.on('connection', (connessione) => {
            connessione.on('open', () => fatto(canaleDaConnessione(connessione, p)));
          });
        }),
      annulla: () => p.destroy(),
    };
  }
  throw new Error('nessun-codice-libero');
}

/** Secondi oltre i quali si rinuncia a entrare. Se i due telefoni stanno su
 *  reti che non si lasciano attraversare, la connessione non si apre e non
 *  arriva nemmeno un errore: senza un limite si resterebbe su "Mi collego"
 *  per sempre. */
const ATTESA_INGRESSO = 15;

async function entraPeer(codice) {
  const Peer = await peer();
  const p = new Peer();
  await registrato(p);
  return new Promise((fatto, errore) => {
    const rinuncia = (e) => {
      clearTimeout(scadenza);
      p.destroy();
      errore(e);
    };
    const scadenza = setTimeout(() => rinuncia(new Error('tempo-scaduto')), ATTESA_INGRESSO * 1000);
    const connessione = p.connect(PREFISSO + codice, { reliable: true });
    connessione.on('open', () => {
      clearTimeout(scadenza);
      fatto(canaleDaConnessione(connessione, p));
    });
    // la stanza non esiste: PeerJS lo dice sul Peer, non sulla connessione
    p.once('error', (e) => rinuncia(e?.type === 'peer-unavailable' ? new Error('stanza-inesistente') : e));
  });
}

// ---------------------------------------------------------------- locale

function canaleLocale(nome, io) {
  const bc = new BroadcastChannel(nome);
  const canale = canaleSopra({
    manda: (m) => bc.postMessage({ da: io, m }),
    chiudi: () => {
      bc.postMessage({ da: io, addio: true });
      bc.close();
    },
  });
  bc.onmessage = ({ data }) => {
    if (data.da === io) return;
    if (data.addio) canale.chiudi();
    else if (data.m) canale.ricevuto(data.m);
  };
  return canale;
}

function creaStanzaLocale() {
  const codice = nuovoCodice();
  const nome = PREFISSO + codice;
  const porta = new BroadcastChannel(nome + '-porta');
  return {
    codice,
    attendi: () =>
      new Promise((fatto) => {
        porta.onmessage = ({ data }) => {
          if (data !== 'bussa') return;
          porta.postMessage('avanti');
          porta.close();
          fatto(canaleLocale(nome, 'ospitante'));
        };
      }),
    annulla: () => porta.close(),
  };
}

function entraLocale(codice) {
  const nome = PREFISSO + codice;
  const porta = new BroadcastChannel(nome + '-porta');
  return new Promise((fatto, errore) => {
    const scadenza = setTimeout(() => {
      porta.close();
      errore(new Error('stanza-inesistente'));
    }, 3000);
    porta.onmessage = ({ data }) => {
      if (data !== 'avanti') return;
      clearTimeout(scadenza);
      porta.close();
      fatto(canaleLocale(nome, 'ospite'));
    };
    porta.postMessage('bussa');
  });
}

// ---------------------------------------------------------------- per tutti

/** Crea una stanza. Restituisce { codice, attendi(): Promise<canale>, annulla }. */
export const creaStanza = () => (tipoCanale() === 'locale' ? creaStanzaLocale() : creaStanzaPeer());

/** Entra nella stanza col codice dato. Restituisce il canale. */
export const entraInStanza = (codice) => (tipoCanale() === 'locale' ? entraLocale(codice) : entraPeer(codice));
