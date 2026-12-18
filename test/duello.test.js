import { test } from 'node:test';
import assert from 'node:assert/strict';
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
} from '../src/gioco/duello.js';
import { CONTO_ALLA_ROVESCIA, DANNO, VITA_DUELLO } from '../src/gioco/costanti.js';
import { apri, imbusta } from '../src/rete/protocollo.js';

/** Passa i messaggi in sospeso da un telefono all'altro, attraverso lo stesso
 *  imbusta/apri che usa la rete vera, finche' non resta niente da passare. */
function scambia(a, b) {
  for (let giri = 0; giri < 10; giri++) {
    const daA = prendiUscita(a);
    const daB = prendiUscita(b);
    if (daA.length === 0 && daB.length === 0) return;
    for (const m of daA) riceviMessaggio(b, apri(JSON.parse(JSON.stringify(imbusta(m)))));
    for (const m of daB) riceviMessaggio(a, apri(JSON.parse(JSON.stringify(imbusta(m)))));
  }
}

function avanza(duelli, secondi) {
  for (const d of duelli) aggiornaDuello(d, secondi);
}

function inLotta() {
  const a = creaDuello({ ospitante: true, nome: 'Anna' });
  const b = creaDuello({ ospitante: false, nome: 'Bruno' });
  collegato(a);
  collegato(b);
  scambia(a, b);
  segnaPronto(a);
  segnaPronto(b);
  scambia(a, b);
  avanza([a, b], CONTO_ALLA_ROVESCIA + 0.01);
  return { a, b };
}

test("collegati, si scambiano il nome", () => {
  const a = creaDuello({ ospitante: true, nome: 'Anna' });
  const b = creaDuello({ ospitante: false, nome: 'Bruno' });
  collegato(a);
  collegato(b);
  scambia(a, b);
  assert.equal(a.avversario.nome, 'Bruno');
  assert.equal(b.avversario.nome, 'Anna');
  assert.equal(a.fase, 'sala');
});

test("il conto parte solo quando sono pronti tutti e due, e lo fa partire l'ospitante", () => {
  const a = creaDuello({ ospitante: true });
  const b = creaDuello({ ospitante: false });
  collegato(a);
  collegato(b);
  segnaPronto(b);
  scambia(a, b);
  assert.equal(a.fase, 'sala');
  segnaPronto(a);
  scambia(a, b);
  assert.equal(a.fase, 'conto');
  assert.equal(b.fase, 'conto');
  avanza([a, b], CONTO_ALLA_ROVESCIA - 0.1);
  assert.equal(a.fase, 'conto');
  avanza([a, b], 0.2);
  assert.equal(a.fase, 'lotta');
  assert.equal(b.fase, 'lotta');
});

test("un colpo al busto toglie vita a chi lo prende, e chi spara lo viene a sapere", () => {
  const { a, b } = inLotta();
  prendiEventiDuello(b);
  sparaDuello(a, { parte: 'busto' });
  scambia(a, b);
  assert.equal(b.io.vita, VITA_DUELLO - DANNO.busto);
  assert.equal(a.avversario.vita, VITA_DUELLO - DANNO.busto);
  assert.ok(prendiEventiDuello(b).some((e) => e.tipo === 'colpito' && e.parte === 'busto'));
});

test("un colpo a vuoto non manda niente", () => {
  const { a, b } = inLotta();
  sparaDuello(a, null);
  assert.equal(prendiUscita(a).length, 0);
  assert.equal(b.io.vita, VITA_DUELLO);
});

test("durante il conto non si spara", () => {
  const a = creaDuello({ ospitante: true });
  const b = creaDuello({ ospitante: false });
  collegato(a);
  collegato(b);
  segnaPronto(a);
  segnaPronto(b);
  scambia(a, b);
  assert.equal(sparaDuello(a, { parte: 'testa' }), null);
});

test("in sala si prova la mira senza fare danni", () => {
  const a = creaDuello({ ospitante: true });
  const b = creaDuello({ ospitante: false });
  collegato(a);
  collegato(b);
  scambia(a, b);
  const esito = sparaDuello(a, { parte: 'testa' });
  assert.equal(esito.prova, true);
  scambia(a, b);
  assert.equal(b.io.vita, VITA_DUELLO);
});

test("a zero si perde, e tutti e due lo sanno", () => {
  const { a, b } = inLotta();
  const colpi = Math.ceil(VITA_DUELLO / DANNO.testa);
  for (let i = 0; i < colpi; i++) {
    sparaDuello(a, { parte: 'testa' });
    scambia(a, b);
    avanza([a, b], 0.5);
  }
  assert.equal(b.io.vita, 0);
  assert.equal(b.fase, 'finito');
  assert.equal(b.vincitore, 'avversario');
  assert.equal(a.fase, 'finito');
  assert.equal(a.vincitore, 'io');
  assert.equal(a.vittorie.io, 1);
});

test("un colpo arrivato due volte toglie vita una volta sola", () => {
  const { a, b } = inLotta();
  sparaDuello(a, { parte: 'busto' });
  const [colpo] = prendiUscita(a);
  riceviMessaggio(b, colpo);
  riceviMessaggio(b, colpo);
  assert.equal(b.io.vita, VITA_DUELLO - DANNO.busto);
});

test("a zero tutti e due insieme e' pari", () => {
  const { a, b } = inLotta();
  a.io.vita = DANNO.busto;
  b.io.vita = DANNO.busto;
  sparaDuello(a, { parte: 'busto' });
  sparaDuello(b, { parte: 'busto' });
  // i due colpi si incrociano: ciascuno arriva prima che l'altro sappia niente
  const daA = prendiUscita(a);
  const daB = prendiUscita(b);
  for (const m of daA) riceviMessaggio(b, m);
  for (const m of daB) riceviMessaggio(a, m);
  scambia(a, b);
  assert.equal(a.vincitore, 'pari');
  assert.equal(b.vincitore, 'pari');
  assert.equal(a.vittorie.avversario, 0);
});

test("la rivincita riparte da cento", () => {
  const { a, b } = inLotta();
  a.io.vita = DANNO.testa;
  sparaDuello(b, { parte: 'testa' });
  scambia(a, b);
  assert.equal(a.fase, 'finito');
  segnaPronto(a);
  segnaPronto(b);
  scambia(a, b);
  assert.equal(a.fase, 'conto');
  assert.equal(a.io.vita, VITA_DUELLO);
  assert.equal(b.avversario.vita, VITA_DUELLO);
});

test("se cade la connessione si torna ad aspettare", () => {
  const { a } = inLotta();
  scollegato(a);
  assert.equal(a.fase, 'attesa');
});
