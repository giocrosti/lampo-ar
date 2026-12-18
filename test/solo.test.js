import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  aggiornaSolo,
  composizioneOndata,
  creaPartitaSolo,
  droneInMira,
  prendiEventi,
  sparaSolo,
} from '../src/gioco/solo.js';
import { DISTANZA_COMPARSA, PAUSA_FRA_ONDATE, PUNTI_DRONE, VITE_SOLO } from '../src/gioco/costanti.js';
import { GRADI, angoloFra, azimutDi, normalizza } from '../src/gioco/vettori.js';

const DAVANTI = [0, 0, -1];

/** Avanza a piccoli passi, come farebbe il ciclo dei fotogrammi. */
function avanza(partita, secondi, mira = DAVANTI) {
  const passo = 1 / 60;
  for (let t = 0; t < secondi; t += passo) aggiornaSolo(partita, passo, mira);
}

test("prima la pausa, poi i droni compaiono davanti e lontani", () => {
  const partita = creaPartitaSolo({ seme: 7 });
  avanza(partita, PAUSA_FRA_ONDATE - 0.1);
  assert.equal(partita.droni.length, 0);
  avanza(partita, 0.2);
  assert.equal(partita.stato, 'gioco');
  assert.equal(partita.droni.length, 1);
  const drone = partita.droni[0];
  assert.ok(drone.distanza <= DISTANZA_COMPARSA && drone.distanza > DISTANZA_COMPARSA - 1);
  const ventaglio = composizioneOndata(1).ventaglio;
  assert.ok(Math.abs(azimutDi(drone.posizione)) <= ventaglio / 2 + 10 * GRADI, 'la prima ondata arriva davanti');
});

test("i droni nascono attorno a dove si guarda, non attorno al davanti di partenza", () => {
  const partita = creaPartitaSolo({ seme: 3 });
  const dietro = [0, 0, 1];
  avanza(partita, PAUSA_FRA_ONDATE + 0.1, dietro);
  const drone = partita.droni[0];
  assert.ok(angoloFra(drone.posizione, dietro) < 80 * GRADI);
});

test("mirare un drone e sparare lo abbatte e da' i punti", () => {
  const partita = creaPartitaSolo({ seme: 11 });
  avanza(partita, PAUSA_FRA_ONDATE + 0.1);
  const drone = partita.droni[0];
  const mira = normalizza(drone.posizione);
  assert.equal(droneInMira(partita, mira), drone);
  prendiEventi(partita);
  const esito = sparaSolo(partita, mira);
  assert.equal(esito.abbattuto, true);
  assert.equal(partita.punti, PUNTI_DRONE);
  assert.equal(partita.droni.length, 0);
  assert.ok(prendiEventi(partita).some((e) => e.tipo === 'abbattuto'));
});

test("sparare nel vuoto non abbatte niente ma conta come colpo sparato", () => {
  const partita = creaPartitaSolo({ seme: 11 });
  avanza(partita, PAUSA_FRA_ONDATE + 0.1);
  const lontano = normalizza([0, -1, 0.2]);
  const esito = sparaSolo(partita, lontano);
  assert.equal(esito.drone, null);
  assert.equal(partita.arma.sparati, 1);
  assert.equal(partita.arma.aSegno, 0);
});

test("fra due droni in fila si colpisce il piu' vicino", () => {
  const partita = creaPartitaSolo({ seme: 1 });
  avanza(partita, PAUSA_FRA_ONDATE + 0.1);
  const [primo] = partita.droni;
  const secondo = { ...primo, id: 99, posizione: primo.posizione.map((c) => c * 0.5) };
  partita.droni.push(secondo);
  assert.equal(droneInMira(partita, normalizza(primo.posizione)), secondo);
});

test("un drone che arriva toglie una vita, e alla terza la partita finisce", () => {
  const partita = creaPartitaSolo({ seme: 5 });
  avanza(partita, 60);
  assert.equal(partita.stato, 'finita');
  assert.equal(partita.vite, 0);
  assert.ok(VITE_SOLO > 0);
});

test("abbattuti tutti i droni, l'ondata passa e arriva la seconda", () => {
  const partita = creaPartitaSolo({ seme: 9 });
  let tempo = 0;
  while (partita.ondata === 1 && tempo < 120) {
    aggiornaSolo(partita, 0.05, DAVANTI);
    for (const drone of [...partita.droni]) {
      partita.arma.calore = 0;
      partita.arma.ultimoColpo = -Infinity;
      sparaSolo(partita, normalizza(drone.posizione));
    }
    tempo += 0.05;
  }
  assert.equal(partita.ondata, 2);
  assert.equal(partita.vite, VITE_SOLO);
  assert.ok(partita.punti >= composizioneOndata(1).droni * PUNTI_DRONE);
});

test("le ondate crescono e i corazzati arrivano dalla terza", () => {
  assert.equal(composizioneOndata(1).corazzati, 0);
  assert.equal(composizioneOndata(3).corazzati, 1);
  assert.ok(composizioneOndata(8).droni > composizioneOndata(2).droni);
  assert.ok(composizioneOndata(8).velocita > composizioneOndata(1).velocita);
  assert.ok(composizioneOndata(50).velocita <= 4);
});
