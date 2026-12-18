// Disegna le icone dell'app (public/icone/*.png) da un SVG scritto qui sotto.
//
//   node strumenti/icone.js
//
// Le icone stanno in git, quindi questo si rilancia solo quando si cambia il
// disegno. E' Chromium a fare da rasterizzatore: il risultato e' identico su
// ogni macchina e non serve un programma di grafica.

import { mkdir } from 'node:fs/promises';
import { apriBrowser } from './schermata.js';

/** Il lampo dentro un mirino. `margine` e' lo spazio lasciato intorno, in
 *  frazione del lato: le icone "maskable" vengono ritagliate dal sistema (in
 *  cerchio, in goccia...) e quel che sta fuori dall'80% centrale puo' sparire. */
const svg = (margine) => {
  const s = 1 - 2 * margine;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <defs>
    <radialGradient id="fondo" cx="50%" cy="40%" r="75%">
      <stop offset="0" stop-color="#16305e"/>
      <stop offset="1" stop-color="#05070d"/>
    </radialGradient>
    <linearGradient id="lampo" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#4ff3ff"/>
      <stop offset="0.55" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#ff3f9e"/>
    </linearGradient>
    <filter id="luce" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="2.2" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="100" height="100" fill="url(#fondo)"/>
  <g transform="translate(${50 - 50 * s} ${50 - 50 * s}) scale(${s})" filter="url(#luce)">
    <circle cx="50" cy="50" r="33" fill="none" stroke="#4ff3ff" stroke-width="3.2" opacity="0.9"/>
    <path d="M50 8 V20 M50 80 V92 M8 50 H20 M80 50 H92" stroke="#4ff3ff" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M56 22 L36 54 H49 L43 78 L65 44 H52 Z" fill="url(#lampo)" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>
  </g>
</svg>`;
};

const ICONE = [
  { nome: 'icona-180.png', lato: 180, margine: 0.08 },
  { nome: 'icona-192.png', lato: 192, margine: 0.08 },
  { nome: 'icona-512.png', lato: 512, margine: 0.08 },
  { nome: 'icona-maschera-512.png', lato: 512, margine: 0.16 },
];

await mkdir('public/icone', { recursive: true });
const browser = await apriBrowser({ fotocamera: false });
try {
  for (const { nome, lato, margine } of ICONE) {
    const pagina = await browser.newPage({ viewport: { width: lato, height: lato } });
    await pagina.setContent(
      `<style>html,body{margin:0}svg{display:block;width:${lato}px;height:${lato}px}</style>${svg(margine)}`,
    );
    await pagina.screenshot({ path: `public/icone/${nome}` });
    await pagina.close();
    console.log(`public/icone/${nome}`);
  }
} finally {
  await browser.close();
}
