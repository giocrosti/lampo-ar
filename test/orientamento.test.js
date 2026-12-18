import { test } from 'node:test';
import assert from 'node:assert/strict';
import { azzeramento, daSguardo, direzioneMira, moltiplica, quaternioneDispositivo } from '../src/sensori/orientamento.js';
import { GRADI, azimutDi, elevazioneDi } from '../src/gioco/vettori.js';

const vicino = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} invece di ${b}`);

test("telefono in piedi davanti a se': la fotocamera guarda avanti", () => {
  const mira = direzioneMira(quaternioneDispositivo(0, 90, 0));
  vicino(mira[0], 0, 'x');
  vicino(mira[1], 0, 'y');
  vicino(mira[2], -1, 'z');
});

test("telefono appoggiato sul tavolo: la fotocamera guarda il pavimento", () => {
  const mira = direzioneMira(quaternioneDispositivo(0, 0, 0));
  vicino(mira[1], -1, 'y');
});

test("ruotare il telefono verso sinistra (alpha cresce) gira lo sguardo a sinistra", () => {
  const mira = direzioneMira(quaternioneDispositivo(30, 90, 0));
  vicino(azimutDi(mira), -30 * GRADI, 'azimut');
  vicino(elevazioneDi(mira), 0, 'elevazione');
});

test("inclinare la cima verso di se' (beta oltre 90) alza lo sguardo", () => {
  const mira = direzioneMira(quaternioneDispositivo(0, 110, 0));
  vicino(elevazioneDi(mira), 20 * GRADI, 'elevazione');
});

test("l'azzeramento porta lo sguardo davanti senza toccare l'inclinazione", () => {
  const q = quaternioneDispositivo(40, 110, 0);
  const corretto = moltiplica(azzeramento(q), q);
  const mira = direzioneMira(corretto);
  vicino(azimutDi(mira), 0, 'azimut');
  vicino(elevazioneDi(mira), 20 * GRADI, 'elevazione');
});

test("lo sguardo dato a mano va dove si dice", () => {
  const mira = direzioneMira(daSguardo(30 * GRADI, 10 * GRADI));
  vicino(azimutDi(mira), 30 * GRADI, 'azimut');
  vicino(elevazioneDi(mira), 10 * GRADI, 'elevazione');
});
