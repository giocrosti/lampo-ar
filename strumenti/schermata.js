// Apre il gioco in un browser vero e ne salva una schermata.
//
//   node strumenti/schermata.js                          la home
//   node strumenti/schermata.js --solo --avanza 6 --mira  sei secondi di partita, mirando un drone
//   node strumenti/schermata.js --duello --video persona.jpg  la sala, con una persona davanti
//   node strumenti/schermata.js --solo --senza-fotocamera     la griglia di riserva
//
// Altre opzioni: --out file.png, --url indirizzo, --scala 3 (densita' vera di
// un iPhone 15 Pro; di serie 1, che basta per guardare la composizione),
// --guarda azimut,elevazione (gradi), --spara, --parametri "seme=3&fov=60".
//
// Il server di sviluppo deve essere gia' in ascolto (`npm run dev`).
//
// La fotocamera e' finta: Chromium la sostituisce con un video di prova, o con
// l'immagine data con --video (la converte ffmpeg, se c'e'). Il giroscopio non
// c'e', quindi il gioco passa al trascinamento: e' --guarda a girare lo sguardo.
// E' Chromium e non Safari, e non e' un iPhone: serve a vedere composizione,
// colori e impaginazione. Fotogrammi, sensori e permessi si provano sul
// telefono vero.

import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';

const argomenti = process.argv.slice(2);
const opzione = (nome, predefinito = null) => {
  const i = argomenti.indexOf(`--${nome}`);
  return i === -1 ? predefinito : (argomenti[i + 1] ?? true);
};
const presente = (nome) => argomenti.includes(`--${nome}`);

const USCITA = resolve(opzione('out', 'schermate/ultima.png'));
const SCALA = Number(opzione('scala', 1));

/** iPhone 15 Pro: 393x852 punti. */
const IPHONE = { width: 393, height: 852 };

/** Un'immagine qualsiasi diventa un video y4m verticale 720x1280, l'unico
 *  formato che Chromium accetta come fotocamera finta. */
export async function videoFinto(sorgente) {
  if (extname(sorgente) === '.y4m') return resolve(sorgente);
  const cartella = await mkdtemp(join(tmpdir(), 'lampo-'));
  const destinazione = join(cartella, 'fotocamera.y4m');
  execFileSync('ffmpeg', [
    '-loglevel', 'error', '-loop', '1', '-i', resolve(sorgente), '-t', '2',
    '-vf', 'scale=-2:1280,crop=720:1280', '-r', '15', '-pix_fmt', 'yuv420p', destinazione,
  ]);
  return destinazione;
}

/** Il browser: quello indicato da CHROMIUM, o quello di Playwright, o Edge e
 *  Chrome installati (su Windows il Chromium di Playwright puo' non partire). */
export async function apriBrowser({ video, fotocamera = true } = {}) {
  const flag = ['--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist'];
  if (fotocamera) {
    flag.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream');
    if (video) flag.push(`--use-file-for-fake-video-capture=${video}`);
  }
  const tentativi = [
    process.env.CHROMIUM && { executablePath: process.env.CHROMIUM },
    {},
    { channel: 'msedge' },
    { channel: 'chrome' },
  ].filter(Boolean);
  const guasti = [];
  for (const scelta of tentativi) {
    try {
      return await chromium.launch({ ...scelta, args: flag });
    } catch (errore) {
      guasti.push(`${JSON.stringify(scelta)}: ${errore.message.split('\n')[0]}`);
    }
  }
  throw new Error(`nessun browser parte:\n  ${guasti.join('\n  ')}`);
}

export async function apriPagina(browser, indirizzo, { scala = 1, permessi = true } = {}) {
  const contesto = await browser.newContext({
    viewport: IPHONE,
    deviceScaleFactor: scala,
    isMobile: true,
    hasTouch: true,
    permissions: permessi ? ['camera'] : [],
  });
  const pagina = await contesto.newPage();
  pagina.on('console', (m) => {
    if (m.type() === 'error' || m.text().startsWith('[lampo]')) console.log(`  [pagina] ${m.text()}`);
  });
  pagina.on('pageerror', (e) => console.log(`  [errore] ${e.message}`));
  await pagina.goto(indirizzo, { waitUntil: 'load' });
  await pagina.waitForFunction(() => window.diagnostica);
  return pagina;
}

export const statoDi = (pagina) => pagina.evaluate(() => document.querySelector('#interfaccia').dataset.stato);

export async function attendiStato(pagina, stato, ms = 60000) {
  await pagina.waitForFunction((s) => document.querySelector('#interfaccia').dataset.stato === s, stato, { timeout: ms });
}

async function principale() {
  const base = opzione('url', 'http://localhost:5173/');
  const extra = opzione('parametri', '');
  const indirizzo = extra ? `${base}${base.includes('?') ? '&' : '?'}${extra}` : base;
  const video = opzione('video') ? await videoFinto(opzione('video')) : null;
  const fotocamera = !presente('senza-fotocamera');

  const browser = await apriBrowser({ video, fotocamera });
  try {
    const pagina = await apriPagina(browser, indirizzo, { scala: SCALA, permessi: fotocamera });

    if (presente('solo')) {
      await pagina.click('[data-azione="solo"]');
      await attendiStato(pagina, 'solo');
    } else if (presente('duello')) {
      await pagina.click('[data-azione="duello"]');
      await attendiStato(pagina, 'sala');
    }

    // da qui in poi il tempo lo manda avanti solo lo strumento: la schermata
    // deve fotografare l'istante preparato, non quello in cui il browser ha
    // finito di fare la foto
    await pagina.evaluate(() => window.diagnostica.ferma());
    const secondi = Number(opzione('avanza', 0));
    if (secondi > 0) await pagina.evaluate((s) => window.diagnostica.avanza(s), secondi);
    if (opzione('guarda')) {
      const [azimut, elevazione] = String(opzione('guarda')).split(',').map(Number);
      await pagina.evaluate(([a, e]) => window.diagnostica.guarda(a, e ?? 0), [azimut, elevazione]);
    }
    if (presente('mira')) await pagina.evaluate(() => window.diagnostica.miraDrone());
    if (presente('spara')) {
      await pagina.evaluate(() => {
        window.diagnostica.spara();
        window.diagnostica.avanza(0.04);
      });
    }

    // qualche fotogramma vero, perche' il disegno e il DOM si allineino
    await pagina.waitForTimeout(Number(opzione('attendi', 600)));

    await mkdir(dirname(USCITA), { recursive: true });
    await pagina.screenshot({ path: USCITA });
    const info = await pagina.evaluate(() => ({
      stato: document.querySelector('#interfaccia').dataset.stato,
      motore: window.diagnostica.motore,
      fotocamera: Boolean(window.diagnostica.app.fotocamera),
      giroscopio: window.diagnostica.app.giroscopio,
      droni: window.diagnostica.app.partita?.droni.length ?? null,
      pose: window.diagnostica.app.pose.length,
      chiamate: window.diagnostica.scena.renderer.info.render.calls,
    }));
    console.log(`salvata ${USCITA}`);
    console.log(`  ${JSON.stringify(info)}`);
  } finally {
    await browser.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('schermata.js')) {
  principale().catch((errore) => {
    console.error(errore);
    process.exit(1);
  });
}
