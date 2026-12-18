import { test } from 'node:test';
import assert from 'node:assert/strict';
import { campoVisivoVerticale, creaInquadratura, daSchermoAVideo, daVideoASchermo } from '../src/sensori/inquadratura.js';

const vicino = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} invece di ${b}`);

test("il centro dello schermo e' il centro del fotogramma", () => {
  const inq = creaInquadratura(720, 1280, 393, 852);
  const p = daSchermoAVideo(inq, 393 / 2, 852 / 2);
  vicino(p.x, 0.5, 'x');
  vicino(p.y, 0.5, 'y');
});

test("un video 9:16 su uno schermo piu' stretto viene tagliato ai lati", () => {
  const inq = creaInquadratura(720, 1280, 393, 852);
  vicino(inq.altezza, 852, 'altezza intera');
  assert.ok(inq.dx < 0, 'i lati escono dallo schermo');
  const bordo = daSchermoAVideo(inq, 0, 0);
  assert.ok(bordo.x > 0, "il bordo sinistro dello schermo non e' il bordo del fotogramma");
  vicino(bordo.y, 0, 'y');
});

test("andata e ritorno", () => {
  const inq = creaInquadratura(1280, 720, 393, 852);
  const p = daVideoASchermo(inq, 0.31, 0.77);
  const q = daSchermoAVideo(inq, p.x, p.y);
  vicino(q.x, 0.31, 'x');
  vicino(q.y, 0.77, 'y');
});

test("campo visivo: video verticale intero in altezza, uguale a quello della fotocamera", () => {
  const inq = creaInquadratura(720, 1280, 393, 852);
  vicino(campoVisivoVerticale(inq, 68), 68, 'gradi');
});

test("campo visivo: video orizzontale su schermo verticale, molto piu' stretto", () => {
  const inq = creaInquadratura(1280, 720, 393, 852);
  assert.ok(campoVisivoVerticale(inq, 68) < 45);
});
