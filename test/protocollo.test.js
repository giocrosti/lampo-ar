import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LUNGHEZZA_CODICE, VERSIONE_PROTOCOLLO, apri, imbusta, normalizzaCodice, nuovoCodice } from '../src/rete/protocollo.js';
import { creaCasuale } from '../src/gioco/casuale.js';

test("un messaggio imbustato si riapre uguale", () => {
  const m = { tipo: 'colpo', n: 3, parte: 'testa' };
  assert.deepEqual(apri(imbusta(m)), m);
});

test("versione diversa, tipo ignoto o campi sbagliati vengono rifiutati", () => {
  assert.equal(apri({ v: VERSIONE_PROTOCOLLO + 1, tipo: 'pronto', pronto: true }).errore, 'versione');
  assert.equal(apri({ v: VERSIONE_PROTOCOLLO, tipo: 'boh' }).errore, 'malformato');
  assert.equal(apri(imbusta({ tipo: 'colpo', n: 1, parte: 'gomito' })).errore, 'malformato');
  assert.equal(apri(imbusta({ tipo: 'colpo', n: 0, parte: 'busto' })).errore, 'malformato');
  assert.equal(apri(imbusta({ tipo: 'vita', vita: 150 })).errore, 'malformato');
  assert.equal(apri(imbusta({ tipo: 'vita', vita: 12.5 })).errore, 'malformato');
  assert.equal(apri(imbusta({ tipo: 'colpo', n: 1, parte: 'toString' })).errore, 'malformato');
  assert.equal(apri(null).errore, 'malformato');
  assert.equal(apri('ciao').errore, 'malformato');
});

test("i codici di stanza hanno la lunghezza giusta e si rileggono", () => {
  const casuale = creaCasuale(42);
  for (let i = 0; i < 50; i++) {
    const codice = nuovoCodice(casuale);
    assert.equal(codice.length, LUNGHEZZA_CODICE);
    assert.equal(normalizzaCodice(codice.toLowerCase()), codice);
  }
  assert.equal(normalizzaCodice(' ab cd '), 'ABCD');
  assert.equal(normalizzaCodice('ABC'), null);
  assert.equal(normalizzaCodice('AB1O'), null);
});
