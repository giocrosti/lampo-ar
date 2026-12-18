// L'interfaccia in HTML: legge lo stato e lo mostra, non lo cambia mai.
//
// I pulsanti chiamano le funzioni che gli passa `main.js`, le stesse che
// chiamano i tasti sul computer: un pulsante non puo' fare niente che da
// tastiera non si possa fare.
//
// A ogni fotogramma `aggiorna` riceve la fotografia di quel che c'e' da
// mostrare, ma tocca il DOM solo dove un valore e' cambiato: scrivere un
// testo uguale a quello di prima costa comunque un ricalcolo della pagina.

import { creaRadar } from './radar.js';
import { moltiplicatore } from '../gioco/solo.js';
import { VITE_SOLO } from '../gioco/costanti.js';

const $ = (selettore) => document.querySelector(selettore);
const campo = (nome) => document.querySelector(`[data-campo="${nome}"]`);

export function creaInterfaccia(azioni) {
  const radice = $('#interfaccia');
  const mirino = $('#mirino');
  const annuncio = $('#annuncio');
  const volanti = $('#volanti');
  const ferita = $('#ferita');
  const vitaSopra = $('#vita-sopra');
  const radar = creaRadar($('#radar'));
  const ricordo = new Map();

  /** Scrive solo se e' cambiato. */
  function scrivi(chiave, valore, applica) {
    if (ricordo.get(chiave) === valore) return;
    ricordo.set(chiave, valore);
    applica(valore);
  }
  const testo = (nome, valore) => scrivi(`t:${nome}`, valore, (v) => (campo(nome).textContent = v));
  const attributo = (el, nome, valore) => scrivi(`a:${el.id || el.dataset.campo}:${nome}`, valore, (v) => el.setAttribute(nome, v));
  const stile = (el, nome, valore) => scrivi(`s:${el.id || el.dataset.campo}:${nome}`, valore, (v) => el.style.setProperty(nome, v));

  // i pulsanti: un solo ascoltatore sulla radice, l'azione sta nell'attributo
  radice.addEventListener('click', (evento) => {
    const pulsante = evento.target.closest('[data-azione]');
    if (!pulsante) return;
    azioni[pulsante.dataset.azione]?.();
  });
  // un tocco su un pulsante o su un pannello non deve arrivare al palco come sparo
  radice.addEventListener('pointerdown', (evento) => evento.stopPropagation());

  const campoCodice = campo('codice');
  campoCodice.addEventListener('keydown', (e) => e.key === 'Enter' && azioni.entra?.());
  const campoNome = campo('nome');
  campoNome.addEventListener('change', () => azioni.nome?.(campoNome.value));

  /** Riavvia un'animazione CSS anche se e' gia' in corso: togliere la classe,
   *  forzare un ricalcolo, rimetterla. */
  function rilancia(el, ...classi) {
    el.classList.remove('attivo', 'attiva', 'segnato', 'ucciso', 'conto', 'magenta');
    void el.offsetWidth;
    el.classList.add(...classi);
  }

  return {
    elementoRadar: $('#radar'),

    stato(stato) {
      attributo(radice, 'data-stato', stato);
    },

    sala(parte) {
      attributo(radice, 'data-sala', parte);
    },

    // ----------------------------------------------------------- momenti

    annuncia(testoAnnuncio, { conto = false, magenta = false } = {}) {
      annuncio.textContent = testoAnnuncio;
      rilancia(annuncio, 'attivo', ...(conto ? ['conto'] : []), ...(magenta ? ['magenta'] : []));
    },

    punti(testoPunti) {
      volanti.textContent = testoPunti;
      rilancia(volanti, 'attivo');
    },

    segno(ucciso = false) {
      rilancia(mirino, ucciso ? 'ucciso' : 'segnato');
    },

    ferita() {
      rilancia(ferita, 'attiva');
      document.body.classList.remove('scossa');
      void document.body.offsetWidth;
      document.body.classList.add('scossa');
    },

    // ---------------------------------------------------------- continue

    /** Il mirino: calore da 0 a 100, se e' surriscaldato, se c'e' un
     *  bersaglio sotto. */
    mirino({ calore, surriscaldata, bersaglio }) {
      stile(mirino, '--calore', String(Math.round(calore)));
      attributo(mirino, 'data-calore', calore > 70 ? 'alto' : 'basso');
      attributo(mirino, 'data-surriscaldata', surriscaldata ? 'si' : 'no');
      attributo(mirino, 'data-bersaglio', bersaglio ? 'si' : 'no');
    },

    solo(partita, { mira, campoOrizzontale, aiuto }) {
      testo('punti', partita.punti.toLocaleString('it-IT'));
      const m = moltiplicatore(partita);
      testo('moltiplicatore', m > 1 ? `x${m}` : '');
      testo('ondata', `Ondata ${partita.ondata}`);
      testo('aiuto-solo', aiuto ?? '');
      scrivi('vite', `${partita.vite}`, () => {
        const contenitore = campo('vite');
        contenitore.replaceChildren(
          ...Array.from({ length: VITE_SOLO }, (_, i) => {
            const v = document.createElement('i');
            if (i >= partita.vite) v.className = 'persa';
            return v;
          }),
        );
      });
      radar.disegna(partita.droni, mira, campoOrizzontale, partita.tempo);
    },

    fineSolo({ punti, nuovoRecord, ondata, abbattuti, precisione }) {
      testo('fine-punti', punti.toLocaleString('it-IT'));
      testo('fine-record', nuovoRecord ? 'Nuovo record' : '');
      testo('fine-ondata', String(ondata));
      testo('fine-abbattuti', String(abbattuti));
      testo('fine-precisione', `${precisione}%`);
    },

    record(valore) {
      testo('record', valore > 0 ? `Record ${valore.toLocaleString('it-IT')}` : '');
    },

    // ------------------------------------------------------------- sala

    nome(valore) {
      if (document.activeElement !== campoNome) campoNome.value = valore;
    },

    codiceScritto: () => campoCodice.value,

    salaInfo({ codice, avversario, avversarioPronto, ioPronto, stato }) {
      testo('codice-stanza', codice ?? '');
      testo('sala-avversario', avversario || "l'altro giocatore");
      testo('sala-pronto', avversarioPronto ? `${avversario || 'L\'avversario'} è pronto` : 'In attesa che sia pronto');
      const pronto = campo('pulsante-pronto');
      testo('pulsante-pronto', ioPronto ? 'Pronto, aspetto' : 'Sono pronto');
      attributo(pronto, 'aria-pressed', ioPronto ? 'true' : 'false');
      testo('sala-stato', stato ?? '');
    },

    // ----------------------------------------------------------- duello

    duello(duello, { vitaSopraIn }) {
      testo('nome-avversario', duello.avversario.nome || 'Avversario');
      testo('nome-mio', duello.io.nome);
      stile(campo('vita-avversario'), '--vita', String(duello.avversario.vita / 100));
      stile(campo('vita-mia'), '--vita', String(duello.io.vita / 100));
      stile(vitaSopra, '--vita', String(duello.avversario.vita / 100));
      if (vitaSopraIn) {
        vitaSopra.classList.add('visibile');
        vitaSopra.style.transform = `translate(${vitaSopraIn.x.toFixed(1)}px, ${vitaSopraIn.y.toFixed(1)}px)`;
      } else {
        vitaSopra.classList.remove('visibile');
      }
    },

    fineDuello(duello, precisione) {
      const esiti = { io: 'Hai vinto', avversario: 'Hai perso', pari: 'Pari' };
      testo('esito', esiti[duello.vincitore] ?? '');
      testo('vittorie', `${duello.io.nome} ${duello.vittorie.io} - ${duello.vittorie.avversario} ${duello.avversario.nome || 'Avversario'}`);
      testo('duello-segno', `${duello.arma.aSegno} su ${duello.arma.sparati}`);
      testo('duello-precisione', `${precisione}%`);
      testo('duello-subiti', String(duello.colpiSubiti));
      testo(
        'rivincita-stato',
        duello.io.pronto ? 'Aspetto l\'altro giocatore' : duello.avversario.pronto ? `${duello.avversario.nome || 'L\'avversario'} vuole la rivincita` : '',
      );
    },

    errore(titolo, spiegazione) {
      testo('errore-titolo', titolo);
      testo('errore-testo', spiegazione);
    },

    avvio(messaggio) {
      testo('avvio', messaggio);
    },
  };
}
