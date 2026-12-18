import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PUNTI, colpoSullePose, misuraSagoma, parteSullaSagoma } from '../src/gioco/sagoma.js';

/** Un fotogramma verticale 9:16, come quello di un iPhone tenuto in piedi. */
const PROPORZIONE = 9 / 16;

/** Una persona in piedi, di fronte, braccia lungo i fianchi. Le misure sono in
 *  unita' isotrope (frazioni dell'altezza del fotogramma) e poi riportate alle
 *  coordinate normalizzate del modello dividendo x per la proporzione. Con una
 *  persona alta il 60% del fotogramma, un'unita' sono circa tre metri. */
function personaInPiedi({ centro = 0.5 * PROPORZIONE, alto = 0.35, grandezza = 1, visibilita = {} } = {}) {
  const posa = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
  const metti = (indice, dx, y) => {
    posa[indice] = {
      x: (centro + dx * grandezza) / PROPORZIONE,
      y: alto + (y - 0.35) * grandezza,
      visibility: visibilita[indice] ?? 1,
    };
  };
  metti(PUNTI.naso, 0, 0.27);
  metti(PUNTI.orecchioSx, 0.03, 0.264);
  metti(PUNTI.orecchioDx, -0.03, 0.264);
  metti(PUNTI.spallaSx, 0.0685, 0.35);
  metti(PUNTI.spallaDx, -0.0685, 0.35);
  metti(PUNTI.gomitoSx, 0.08, 0.45);
  metti(PUNTI.gomitoDx, -0.08, 0.45);
  metti(PUNTI.polsoSx, 0.085, 0.54);
  metti(PUNTI.polsoDx, -0.085, 0.54);
  metti(PUNTI.ancaSx, 0.05, 0.52);
  metti(PUNTI.ancaDx, -0.05, 0.52);
  metti(PUNTI.ginocchioSx, 0.05, 0.675);
  metti(PUNTI.ginocchioDx, -0.05, 0.675);
  metti(PUNTI.cavigliaSx, 0.05, 0.825);
  metti(PUNTI.cavigliaDx, -0.05, 0.825);
  return posa;
}

/** Un punto dato in unita' isotrope, nelle coordinate del modello. */
const punto = (x, y) => ({ x: x / PROPORZIONE, y });
const CENTRO = 0.5 * PROPORZIONE;

test("il petto e' busto, la faccia e' testa, il vuoto non e' niente", () => {
  const sagoma = misuraSagoma(personaInPiedi(), PROPORZIONE);
  assert.equal(parteSullaSagoma(sagoma, punto(CENTRO, 0.43)), 'busto');
  assert.equal(parteSullaSagoma(sagoma, punto(CENTRO, 0.27)), 'testa');
  assert.equal(parteSullaSagoma(sagoma, punto(0.05, 0.1)), null);
  assert.equal(parteSullaSagoma(sagoma, punto(CENTRO + 0.2, 0.43)), null, 'accanto alla persona');
});

test("braccia e gambe hanno la loro parte", () => {
  const sagoma = misuraSagoma(personaInPiedi(), PROPORZIONE);
  assert.equal(parteSullaSagoma(sagoma, punto(CENTRO + 0.083, 0.5)), 'braccio');
  assert.equal(parteSullaSagoma(sagoma, punto(CENTRO - 0.05, 0.75)), 'gamba');
});

test("fra le gambe non si colpisce nessuno", () => {
  const sagoma = misuraSagoma(personaInPiedi(), PROPORZIONE);
  assert.equal(parteSullaSagoma(sagoma, punto(CENTRO, 0.8)), null);
});

test("la sagoma segue la distanza: una persona lontana e' piu' piccola", () => {
  const vicina = misuraSagoma(personaInPiedi(), PROPORZIONE);
  const lontana = misuraSagoma(personaInPiedi({ grandezza: 0.4 }), PROPORZIONE);
  assert.ok(lontana.scala < vicina.scala * 0.5);
  // un punto a meta' fra il petto e il bordo della persona vicina manca quella lontana
  assert.equal(parteSullaSagoma(lontana, punto(CENTRO + 0.06, 0.43)), null);
  assert.equal(parteSullaSagoma(lontana, punto(CENTRO, 0.35 + 0.03)), 'busto');
});

test("senza spalle non c'e' sagoma", () => {
  const posa = personaInPiedi({ visibilita: { [PUNTI.spallaSx]: 0.1 } });
  assert.equal(misuraSagoma(posa, PROPORZIONE), null);
  assert.equal(colpoSullePose([posa], punto(CENTRO, 0.43), PROPORZIONE), null);
});

test("con le anche fuori inquadratura il busto si allunga lo stesso", () => {
  const posa = personaInPiedi({ visibilita: { [PUNTI.ancaSx]: 0, [PUNTI.ancaDx]: 0 } });
  const sagoma = misuraSagoma(posa, PROPORZIONE);
  assert.equal(parteSullaSagoma(sagoma, punto(CENTRO, 0.48)), 'busto');
});

test("una mano poco visibile non conta", () => {
  const posa = personaInPiedi({ visibilita: { [PUNTI.polsoSx]: 0.2 } });
  const sagoma = misuraSagoma(posa, PROPORZIONE);
  assert.equal(parteSullaSagoma(sagoma, punto(CENTRO + 0.085, 0.53)), null);
});

test("con due persone sovrapposte vince quella davanti, cioe' la piu' grande", () => {
  const dietro = personaInPiedi({ grandezza: 0.5 });
  const davanti = personaInPiedi({ grandezza: 1.2 });
  const colpo = colpoSullePose([dietro, davanti], punto(CENTRO, 0.4), PROPORZIONE);
  assert.equal(colpo.indice, 1);
  assert.equal(colpo.parte, 'busto');
});
