// Il collante: avvio, sensori, tocchi, ciclo dei fotogrammi.
//
// Qui non si decide niente sulle regole (sta in `gioco/`) e non si disegna
// niente (sta in `scena/` e in `interfaccia/`). Si prendono i dati dai sensori,
// si passano alla logica, e quel che la logica lascia negli eventi lo si gira
// alla scena, all'interfaccia e ai suoni.

import './interfaccia/interfaccia.css';
import { creaScena } from './scena/scena.js';
import { creaSagoma2d } from './scena/sagoma2d.js';
import { PALETTE } from './scena/palette.js';
import { creaInterfaccia } from './interfaccia/interfaccia.js';
import { apriFotocamera } from './sensori/fotocamera.js';
import { ascoltaOrientamento, chiediPermessoMovimento } from './sensori/movimento.js';
import { azzeramento, daSguardo, moltiplica } from './sensori/orientamento.js';
import { campoVisivoVerticale, creaInquadratura, daSchermoAVideo, daVideoASchermo } from './sensori/inquadratura.js';
import { preparaRiconoscimento, riconosci, riconoscimentoPronto } from './sensori/riconoscimento.js';
import { creaStanza, entraInStanza } from './rete/canale.js';
import { normalizzaCodice } from './rete/protocollo.js';
import { aggiornaSolo, creaPartitaSolo, droneInMira, prendiEventi, sparaSolo } from './gioco/solo.js';
import {
  aggiornaDuello,
  collegato,
  creaDuello,
  prendiEventiDuello,
  prendiUscita,
  riceviMessaggio,
  scollegato,
  segnaPronto,
  sparaDuello,
} from './gioco/duello.js';
import { colpoSullePose, misuraSagoma } from './gioco/sagoma.js';
import { precisione } from './gioco/arma.js';
import { ETA_MASSIMA_POSA } from './gioco/costanti.js';
import { GRADI } from './gioco/vettori.js';
import { sblocca, suoni } from './suono/suono.js';
import { vibra } from './suono/tatto.js';

const parametri = new URLSearchParams(location.search);

/** Campo visivo della fotocamera posteriore sul lato lungo, in gradi. La
 *  grandangolare dell'iPhone 15 Pro (24 mm equivalenti) ne fa circa 74, ma il
 *  flusso video di Safari e' stabilizzato e quindi un po' ritagliato: 66 e' il
 *  valore a cui i droni restano fermi rispetto alla stanza girando il telefono.
 *  Si tara con `?fov=` nell'indirizzo, senza ricompilare. */
const CAMPO_FOTOCAMERA = Number(parametri.get('fov')) || 66;

/** Quante volte al secondo si cerca l'avversario nel fotogramma. Il video ne
 *  da' trenta; quindici bastano a seguire una persona che si muove, e lasciano
 *  meta' del tempo al disegno. */
const INTERVALLO_RICONOSCIMENTO = 1000 / 15;

/** Sensibilita' del trascinamento: mezzo giro per tre larghezze di schermo. */
const RADIANTI_PER_PUNTO = 0.004;

/** Distanza a cui si disegnano raggio e schegge nel duello: la profondita'
 *  vera dell'avversario non la sappiamo, e a sei metri l'effetto ha una
 *  grandezza credibile per una persona dall'altra parte di una stanza. */
const DISTANZA_EFFETTI_DUELLO = 6;

// ------------------------------------------------------------------ stato

const app = {
  schermata: 'home',
  modo: null, // 'solo', 'duello'
  partita: null,
  duello: null,
  canale: null,
  stanza: null,
  parteSala: 'scelta',
  avvisoSala: null,
  fotocamera: null,
  ascolto: null,
  giroscopio: false,
  sensore: [0, 0, 0, 1],
  correzione: [0, 0, 0, 1],
  sguardo: { azimut: 0, elevazione: 0 },
  trascina: null,
  inquadratura: null,
  campoVerticale: CAMPO_FOTOCAMERA,
  pose: [],
  sagome: [],
  posaIstante: -Infinity,
  contoMostrato: null,
  inizioPartita: 0,
  record: Number(localStorage.getItem('lampo-ar:record')) || 0,
  nome: localStorage.getItem('lampo-ar:nome') || 'Giocatore',
  orologio: 0,
};

const palco = document.querySelector('#palco');
const video = document.querySelector('#fotocamera');
const scena = creaScena(document.querySelector('#scena'));
const sagoma2d = creaSagoma2d(document.querySelector('#sagome'));
const interfaccia = creaInterfaccia({
  solo: () => giocaDaSolo(),
  duello: () => apriDuello(),
  pausa: () => pausa(true),
  riprendi: () => pausa(false),
  ricentra: () => {
    ricentra();
    pausa(false);
  },
  menu: () => esci(),
  crea: () => creaStanzaDuello(),
  entra: () => entraStanzaDuello(),
  pronto: () => app.duello && segnaPronto(app.duello, app.duello.fase === 'finito' ? true : !app.duello.io.pronto),
  nome: (nome) => {
    app.nome = nome.trim().slice(0, 16) || 'Giocatore';
    localStorage.setItem('lampo-ar:nome', app.nome);
    if (app.duello) app.duello.io.nome = app.nome;
  },
});
interfaccia.record(app.record);
interfaccia.nome(app.nome);

function vai(schermata) {
  app.schermata = schermata;
  interfaccia.stato(schermata);
}

function mostraErrore(titolo, spiegazione) {
  interfaccia.errore(titolo, spiegazione);
  vai('errore');
}

// ---------------------------------------------------------------- sensori

/** Fotocamera e giroscopio. Va chiamata dentro un tocco: tutte e due le
 *  richieste di permesso partono prima di qualsiasi `await`. */
function preparaSensori() {
  sblocca();
  const moto = app.ascolto ? null : chiediPermessoMovimento();
  const camera = app.fotocamera
    ? null
    : apriFotocamera(video)
        .then((f) => {
          app.fotocamera = f;
          document.body.classList.add('con-fotocamera');
          ridimensiona();
        })
        .catch((errore) => console.warn('[lampo] fotocamera non disponibile:', errore));

  return (async () => {
    if (moto) {
      const esito = await moto;
      if (esito !== 'negato') {
        app.ascolto = ascoltaOrientamento((q) => (app.sensore = q));
        app.giroscopio = await app.ascolto.arrivo;
      }
      console.info(`[lampo] orientamento: ${app.giroscopio ? 'giroscopio' : 'trascinamento'}`);
    }
    await camera;
  })();
}

/** Il quaternione dello sguardo, da qualsiasi fonte venga. */
function sguardoAttuale() {
  return app.giroscopio ? moltiplica(app.correzione, app.sensore) : daSguardo(app.sguardo.azimut, app.sguardo.elevazione);
}

/** Il davanti del gioco diventa dove si sta guardando adesso. */
function ricentra() {
  app.correzione = azzeramento(app.sensore);
  app.sguardo.azimut = 0;
}

function ridimensiona() {
  const larghezza = innerWidth;
  const altezza = innerHeight;
  const v = app.fotocamera?.video;
  app.inquadratura = v?.videoWidth ? creaInquadratura(v.videoWidth, v.videoHeight, larghezza, altezza) : null;
  // senza fotocamera si finge un video verticale a tutta altezza: il campo
  // visivo resta quello di quando la fotocamera c'e', e il gioco non cambia
  app.campoVerticale = campoVisivoVerticale(
    app.inquadratura ?? creaInquadratura(9, 16, larghezza, altezza),
    CAMPO_FOTOCAMERA,
  );
  scena.ridimensiona(larghezza, altezza, app.campoVerticale);
  sagoma2d.ridimensiona(larghezza, altezza);
}
addEventListener('resize', ridimensiona);
video.addEventListener('resize', ridimensiona);
ridimensiona();

// ------------------------------------------------------------------- solo

async function giocaDaSolo() {
  const pronti = preparaSensori();
  interfaccia.avvio('Apro la fotocamera...');
  vai('avvio');
  await pronti;
  ricentra();
  app.modo = 'solo';
  const seme = Number(parametri.get('seme')) || undefined;
  app.partita = creaPartitaSolo({ seme });
  app.inizioPartita = app.orologio;
  scena.sfondo.mostra(!app.fotocamera);
  vai('solo');
}

function pausa(si) {
  if (app.modo !== 'solo' || !app.partita || app.partita.stato === 'finita') return;
  vai(si ? 'solo-pausa' : 'solo');
}

function sparaSoloOra(mira) {
  const esito = sparaSolo(app.partita, mira);
  if (esito) vibra();
}

function eventiSolo() {
  const partita = app.partita;
  for (const e of prendiEventi(partita)) {
    switch (e.tipo) {
      case 'ondata':
        interfaccia.annuncia(`Ondata ${e.n}`);
        if (e.n > 1) suoni.arpeggio(true);
        break;
      case 'ondata-superata':
        interfaccia.punti(`+${e.bonus}${e.vitaRipresa ? ' e una vita' : ''}`);
        break;
      case 'sparo': {
        const punto = e.drone ? e.drone.posizione : e.mira.map((c) => c * 30);
        scena.effetti.raggio(punto);
        suoni.sparo();
        break;
      }
      case 'colpito':
        scena.effetti.schegge(e.drone.posizione, PALETTE.corazzato, 12, 2.5);
        scena.effetti.lampo(e.drone.posizione, PALETTE.bianco, 1.4, 0.12);
        suoni.segno();
        interfaccia.segno(false);
        break;
      case 'abbattuto': {
        const colore = e.drone.tipo === 'corazzato' ? PALETTE.corazzato : PALETTE.drone;
        scena.effetti.schegge(e.drone.posizione, colore, 44, 4.5);
        scena.effetti.lampo(e.drone.posizione, colore, 3.2, 0.3);
        scena.effetti.lampo(e.drone.posizione, PALETTE.bianco, 1.6, 0.15);
        suoni.esplosione();
        interfaccia.segno(true);
        interfaccia.punti(e.moltiplicatore > 1 ? `+${e.punti}  x${e.moltiplicatore}` : `+${e.punti}`);
        break;
      }
      case 'impatto':
        scena.effetti.lampo(e.drone.posizione, PALETTE.drone, 2.5, 0.3);
        interfaccia.ferita();
        suoni.ferita();
        break;
      case 'a-vuoto':
        suoni.surriscaldata();
        break;
      case 'fine': {
        const nuovoRecord = e.punti > app.record;
        if (nuovoRecord) {
          app.record = e.punti;
          localStorage.setItem('lampo-ar:record', String(e.punti));
          interfaccia.record(app.record);
        }
        interfaccia.fineSolo({
          punti: e.punti,
          nuovoRecord,
          ondata: e.ondata,
          abbattuti: partita.abbattuti,
          precisione: precisione(partita.arma),
        });
        suoni.arpeggio(false);
        // un attimo prima della schermata finale: l'ultimo drone deve avere il
        // tempo di esplodere sullo schermo, o non si capisce cosa e' successo
        setTimeout(() => app.partita === partita && vai('solo-fine'), 900);
        break;
      }
      default:
        break;
    }
  }
}

function passoSolo(dt, mira) {
  const partita = app.partita;
  if (app.schermata === 'solo') aggiornaSolo(partita, dt, mira);
  eventiSolo();
  scena.droni.aggiorna(partita);
  interfaccia.mirino({
    calore: partita.arma.calore,
    surriscaldata: partita.arma.surriscaldata,
    bersaglio: droneInMira(partita, mira) !== null,
  });
  const aiuto =
    app.orologio - app.inizioPartita < 7
      ? app.giroscopio
        ? 'Gira il telefono per mirare, tocca lo schermo per sparare'
        : 'Trascina per girarti, tocca per sparare'
      : '';
  const campoOrizzontale = 2 * Math.atan(Math.tan((app.campoVerticale * GRADI) / 2) * (innerWidth / innerHeight));
  interfaccia.solo(partita, { mira, campoOrizzontale, aiuto });
}

// ----------------------------------------------------------------- duello

async function apriDuello() {
  const pronti = preparaSensori();
  interfaccia.avvio('Apro la fotocamera...');
  vai('avvio');
  await pronti;
  if (!app.fotocamera) {
    mostraErrore(
      'Serve la fotocamera',
      "Nel duello il telefono deve vedere l'avversario. Consenti l'accesso alla fotocamera nelle impostazioni di Safari, poi riprova.",
    );
    return;
  }
  interfaccia.avvio('Preparo il riconoscimento delle persone...');
  try {
    await preparaRiconoscimento();
  } catch (errore) {
    console.error('[lampo] riconoscimento:', errore);
    mostraErrore('Riconoscimento non disponibile', 'Questo telefono non riesce a far girare il modello che riconosce le persone.');
    return;
  }
  ricentra();
  scena.sfondo.mostra(false);
  app.modo = 'duello';
  // un duello "di prova" senza avversario: in sala si spara per provare la mira
  app.duello = creaDuello({ ospitante: false, nome: app.nome });
  app.parteSala = 'scelta';
  vai('sala');
}

function avvisaSala(testo, secondi = 4) {
  app.avvisoSala = { testo, fino: app.orologio + secondi };
}

function chiudiCollegamenti() {
  app.stanza?.annulla();
  app.stanza = null;
  const canale = app.canale;
  app.canale = null;
  canale?.chiudi();
}

async function creaStanzaDuello() {
  chiudiCollegamenti();
  app.duello = creaDuello({ ospitante: true, nome: app.nome });
  app.parteSala = 'creata';
  try {
    const stanza = await creaStanza();
    app.stanza = stanza;
    const canale = await stanza.attendi();
    if (app.stanza !== stanza) return canale.chiudi();
    collega(canale);
  } catch (errore) {
    console.error('[lampo] stanza:', errore);
    app.parteSala = 'scelta';
    avvisaSala('Non riesco a creare la stanza. Controlla di essere collegato a internet.');
  }
}

async function entraStanzaDuello() {
  const codice = normalizzaCodice(interfaccia.codiceScritto());
  if (!codice) {
    avvisaSala('Il codice è di quattro lettere.');
    return;
  }
  chiudiCollegamenti();
  app.duello = creaDuello({ ospitante: false, nome: app.nome });
  app.parteSala = 'entro';
  try {
    collega(await entraInStanza(codice));
  } catch (errore) {
    console.error('[lampo] ingresso:', errore);
    app.parteSala = 'scelta';
    avvisaSala(
      errore?.message === 'stanza-inesistente'
        ? `Non trovo nessuna stanza ${codice}. Controlla il codice.`
        : 'Non riesco a collegarmi. Controlla di essere collegato a internet.',
    );
  }
}

function collega(canale) {
  app.canale = canale;
  app.stanza = null;
  canale.alMessaggio((m) => riceviMessaggio(app.duello, m));
  canale.allaChiusura(() => {
    if (app.canale !== canale) return;
    app.canale = null;
    scollegato(app.duello);
  });
  collegato(app.duello);
}

/** Il centro dello schermo, cioe' il mirino, in coordinate del fotogramma. */
function mirinoNelVideo() {
  return daSchermoAVideo(app.inquadratura, innerWidth / 2, innerHeight / 2);
}

function aggiornaPose(ora) {
  if (!riconoscimentoPronto() || !app.inquadratura) return;
  const pose = riconosci(video, ora);
  if (!pose) return;
  app.pose = pose;
  app.posaIstante = ora;
  app.sagome = pose.map((p) => misuraSagoma(p, app.inquadratura.proporzione));
}

function bersaglioNelMirino(ora) {
  if (!app.inquadratura || ora - app.posaIstante > ETA_MASSIMA_POSA * 1000) return null;
  return colpoSullePose(app.pose, mirinoNelVideo(), app.inquadratura.proporzione);
}

function sparaDuelloOra() {
  const ora = performance.now();
  // il colpo si decide sul fotogramma che c'e' adesso, non su quello di
  // un quindicesimo di secondo fa: e' il momento in cui il dito ha toccato
  if (ora - app.posaIstante > 1000 / 30) aggiornaPose(ora);
  const esito = sparaDuello(app.duello, bersaglioNelMirino(ora));
  if (!esito) return;
  vibra();
  const punto = scena.davanti(DISTANZA_EFFETTI_DUELLO);
  scena.effetti.raggio(punto);
  suoni.sparo();
  if (esito.parte) {
    scena.effetti.schegge(punto, PALETTE.drone, 22, 2.2);
    scena.effetti.lampo(punto, PALETTE.drone, 1.3, 0.2);
    suoni.segno();
    interfaccia.segno(esito.parte === 'testa');
    const nomi = { testa: 'Testa', busto: 'Busto', braccio: 'Braccio', gamba: 'Gamba' };
    interfaccia.punti(esito.prova ? `${nomi[esito.parte]} (prova)` : nomi[esito.parte]);
  }
}

function eventiDuello() {
  for (const e of prendiEventiDuello(app.duello)) {
    switch (e.tipo) {
      case 'collegato':
        app.parteSala = 'collegato';
        suoni.bip(true);
        break;
      case 'scollegato':
        app.parteSala = 'scelta';
        avvisaSala("L'altro giocatore si è scollegato.");
        break;
      case 'conto':
        app.contoMostrato = null;
        break;
      case 'via':
        interfaccia.annuncia('Via', { conto: true });
        suoni.bip(true);
        break;
      case 'colpito':
        interfaccia.ferita();
        suoni.ferita();
        break;
      case 'fine':
        suoni.arpeggio(e.vincitore !== 'avversario');
        break;
      case 'a-vuoto':
        suoni.surriscaldata();
        break;
      default:
        break;
    }
  }
}

function passoDuello(dt, ora) {
  const duello = app.duello;
  if (ora - app.posaIstante >= INTERVALLO_RICONOSCIMENTO) aggiornaPose(ora);
  const bersaglio = bersaglioNelMirino(ora);
  sagoma2d.disegna(app.pose, app.inquadratura, bersaglio?.indice ?? -1, app.sagome);

  aggiornaDuello(duello, dt);
  for (const m of prendiUscita(duello)) app.canale?.invia(m);
  eventiDuello();

  if (duello.fase === 'conto') {
    const numero = Math.ceil(duello.fineConto - duello.tempo);
    if (numero !== app.contoMostrato && numero > 0) {
      app.contoMostrato = numero;
      interfaccia.annuncia(String(numero), { conto: true });
      suoni.bip();
    }
  }

  // la schermata la decide la fase del duello
  const schermata = { conto: 'duello', lotta: 'duello', finito: 'duello-fine' }[duello.fase] ?? 'sala';
  if (app.schermata !== schermata) vai(schermata);
  if (duello.fase === 'sala') app.parteSala = 'collegato';
  interfaccia.sala(app.parteSala);

  const avviso = app.avvisoSala && app.orologio < app.avvisoSala.fino ? app.avvisoSala.testo : null;
  interfaccia.salaInfo({
    codice: app.stanza?.codice ?? (app.parteSala === 'creata' ? '....' : ''),
    avversario: duello.avversario.nome,
    avversarioPronto: duello.avversario.pronto,
    ioPronto: duello.io.pronto,
    stato:
      avviso ??
      (app.pose.length > 0
        ? 'Persona inquadrata: il mirino diventa magenta quando ci sei sopra.'
        : 'Prova la mira: inquadra una persona e tocca lo schermo.'),
  });

  // la vita dell'avversario sopra la testa della persona piu' vicina
  let vitaSopraIn = null;
  const piuVicina = app.sagome.reduce((m, s) => (s && (!m || s.scala > m.scala) ? s : m), null);
  if (piuVicina?.testa && app.inquadratura) {
    const { centro, raggio } = piuVicina.testa;
    const p = daVideoASchermo(app.inquadratura, centro.x / app.inquadratura.proporzione, centro.y);
    vitaSopraIn = { x: p.x, y: p.y - raggio * app.inquadratura.altezza - 26 };
  }
  interfaccia.duello(duello, { vitaSopraIn });
  if (duello.fase === 'finito') interfaccia.fineDuello(duello, precisione(duello.arma));

  interfaccia.mirino({
    calore: duello.arma.calore,
    surriscaldata: duello.arma.surriscaldata,
    bersaglio: bersaglio !== null,
  });
}

// ------------------------------------------------------------------- esci

function esci() {
  chiudiCollegamenti();
  app.modo = null;
  app.partita = null;
  app.duello = null;
  app.pose = [];
  app.sagome = [];
  scena.droni.aggiorna(null);
  sagoma2d.disegna(null, null);
  scena.sfondo.mostra(false);
  vai('home');
}

// ------------------------------------------------------------------ tocchi

function spara() {
  if (app.modo === 'solo' && app.schermata === 'solo') sparaSoloOra(scena.davanti(1));
  else if (app.modo === 'duello' && app.duello) sparaDuelloOra();
}

/** Senza giroscopio il dito fa due cose: trascinare gira lo sguardo, toccare
 *  spara. Si spara quando il dito si alza senza essersi mosso. Col giroscopio
 *  si spara appena il dito tocca: mezzo decimo di secondo prima, ed e' la
 *  differenza fra prendere un drone e mancarlo. */
palco.addEventListener('pointerdown', (e) => {
  sblocca();
  if (app.giroscopio || app.modo === 'duello') {
    spara();
    return;
  }
  app.trascina = { id: e.pointerId, x: e.clientX, y: e.clientY, mosso: 0 };
  palco.setPointerCapture(e.pointerId);
});

palco.addEventListener('pointermove', (e) => {
  const t = app.trascina;
  if (!t || t.id !== e.pointerId) return;
  const dx = e.clientX - t.x;
  const dy = e.clientY - t.y;
  t.x = e.clientX;
  t.y = e.clientY;
  t.mosso += Math.abs(dx) + Math.abs(dy);
  app.sguardo.azimut += dx * RADIANTI_PER_PUNTO;
  app.sguardo.elevazione = Math.max(-1.2, Math.min(1.2, app.sguardo.elevazione + dy * RADIANTI_PER_PUNTO));
});

palco.addEventListener('pointerup', (e) => {
  const t = app.trascina;
  if (!t || t.id !== e.pointerId) return;
  app.trascina = null;
  if (t.mosso < 8) spara();
});
palco.addEventListener('pointercancel', () => (app.trascina = null));

addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  const passo = 4 * GRADI;
  if (e.code === 'Space' || e.code === 'Enter') spara();
  else if (e.code === 'ArrowLeft') app.sguardo.azimut -= passo;
  else if (e.code === 'ArrowRight') app.sguardo.azimut += passo;
  else if (e.code === 'ArrowUp') app.sguardo.elevazione += passo;
  else if (e.code === 'ArrowDown') app.sguardo.elevazione -= passo;
  else if (e.code === 'Escape') pausa(app.schermata === 'solo');
  else if (e.code === 'KeyR') ricentra();
  else return;
  e.preventDefault();
});

// chiudendo la pagina si saluta l'altro telefono, invece di lasciarlo ad
// aspettare che la connessione scada da sola
addEventListener('pagehide', () => chiudiCollegamenti());

// la partita in solitaria si ferma da sola quando si esce dall'app
document.addEventListener('visibilitychange', () => {
  if (document.hidden && app.schermata === 'solo') pausa(true);
});

// ------------------------------------------------------------------- ciclo

/** Un fotogramma di logica, senza disegno: lo usa il ciclo, e lo usa la
 *  diagnostica per mandare avanti il tempo a colpi di secondi. */
function passo(dtVero, ora) {
  // Due orologi. La partita in solitaria non va avanti piu' di un ventesimo di
  // secondo per fotogramma: un fotogramma lungo (l'app tornata dallo sfondo)
  // non deve diventare un salto in cui i droni arrivano tutti insieme. Il
  // duello invece segue il tempo vero, perche' il conto alla rovescia deve
  // finire insieme sui due telefoni anche se uno dei due arranca.
  const dt = Math.min(0.05, dtVero);
  app.orologio += dt;
  scena.orienta(sguardoAttuale(), dt);
  const mira = scena.davanti(1);
  if (app.modo === 'solo' && app.partita) passoSolo(dt, mira);
  else if (app.modo === 'duello' && app.duello) passoDuello(Math.min(1, dtVero), ora);
  return dt;
}

let precedente = null;
scena.renderer.setAnimationLoop((ora) => {
  const dtVero = precedente === null ? 0 : (ora - precedente) / 1000;
  precedente = ora;
  // `fermo` lo accende solo la diagnostica: si disegna ma il tempo non passa,
  // cosi' una schermata fotografa esattamente l'istante che si e' preparato
  scena.disegna(app.fermo ? 0 : passo(dtVero, ora));
});

// ------------------------------------------------------------ diagnostica

/** Per gli strumenti di collaudo e per la console di Safari. */
window.diagnostica = {
  app,
  scena,
  spara,
  /** Gira lo sguardo a mano, in gradi. */
  guarda(azimut, elevazione = 0) {
    app.sguardo.azimut = azimut * GRADI;
    app.sguardo.elevazione = elevazione * GRADI;
    scena.orienta(sguardoAttuale(), 10);
  },
  /** Manda avanti il gioco di `secondi`, a passi di un sessantesimo. */
  avanza(secondi) {
    const dt = 1 / 60;
    for (let t = 0; t < secondi; t += dt) {
      passo(dt, performance.now());
      scena.effetti.aggiorna(dt);
    }
  },
  /** Ferma o fa ripartire il tempo del gioco (il disegno continua). */
  ferma(si = true) {
    app.fermo = si;
  },
  /** Mira il drone piu' vicino, per le schermate. */
  miraDrone() {
    const drone = app.partita?.droni.reduce((m, d) => (!m || d.distanza < m.distanza ? d : m), null);
    if (!drone) return false;
    const [x, y, z] = drone.posizione;
    this.guarda(Math.atan2(x, -z) / GRADI, Math.atan2(y, Math.hypot(x, z)) / GRADI);
    return true;
  },
  get motore() {
    return scena.renderer.capabilities.isWebGL2 ? 'webgl2' : 'webgl';
  },
};
