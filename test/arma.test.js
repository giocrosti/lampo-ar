import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaArma, puoSparare, raffredda, tira } from '../src/gioco/arma.js';
import { BLOCCO_SURRISCALDAMENTO, CADENZA_MINIMA, CALORE_PER_COLPO } from '../src/gioco/costanti.js';

test("due colpi piu' vicini della cadenza minima: il secondo non parte", () => {
  const arma = creaArma();
  assert.equal(tira(arma, 1), true);
  assert.equal(tira(arma, 1 + CADENZA_MINIMA / 2), false);
  assert.equal(tira(arma, 1 + CADENZA_MINIMA), true);
});

test("la raffica surriscalda, il blocco dura quanto deve e poi l'arma torna", () => {
  const arma = creaArma();
  let ora = 0;
  const colpiPrimaDelBlocco = Math.ceil(100 / CALORE_PER_COLPO);
  for (let i = 0; i < colpiPrimaDelBlocco; i++) {
    assert.equal(tira(arma, ora), true, `colpo ${i + 1}`);
    ora += CADENZA_MINIMA;
  }
  assert.equal(arma.surriscaldata, true);
  assert.equal(puoSparare(arma, ora), false);
  raffredda(arma, BLOCCO_SURRISCALDAMENTO, ora - CADENZA_MINIMA + BLOCCO_SURRISCALDAMENTO);
  assert.equal(arma.surriscaldata, false);
  assert.ok(arma.calore < 50, 'durante il blocco il calore scende');
});
