// Un duello intero fra due pagine dello stesso browser, senza telefoni.
//
//   node strumenti/prova-duello.js --video persona.jpg
//
// Le due pagine si parlano col canale `locale` (BroadcastChannel) invece che
// con WebRTC, e vedono tutte e due la stessa fotocamera finta: l'immagine data
// con --video, che deve contenere una persona inquadrata al centro. Una pagina
// crea la stanza, l'altra entra col codice, si dicono pronte, e la prima spara
// finche' la seconda non arriva a zero. Poi si chiede la rivincita.
//
// Collauda tutto quello che sta fra il dito e la vita dell'altro: il
// riconoscimento della posa su un fotogramma vero, la sagoma, il protocollo,
// la macchina a stati del duello e l'interfaccia. Non collauda WebRTC ne' il
// server di PeerJS: per quelli servono due telefoni.
//
// Il server di sviluppo deve essere gia' in ascolto (`npm run dev`).

import { mkdir } from 'node:fs/promises';
import { apriBrowser, attendiStato, statoDi, videoFinto } from './schermata.js';

const argomenti = process.argv.slice(2);
const opzione = (nome, predefinito = null) => {
  const i = argomenti.indexOf(`--${nome}`);
  return i === -1 ? predefinito : (argomenti[i + 1] ?? true);
};

const base = opzione('url', 'http://localhost:5173/');
const indirizzo = `${base}${base.includes('?') ? '&' : '?'}canale=locale`;
if (!opzione('video')) {
  console.error('serve --video con l\'immagine di una persona');
  process.exit(2);
}

let guasti = 0;
function verifica(condizione, descrizione) {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}`);
  if (!condizione) guasti += 1;
}

const browser = await apriBrowser({ video: await videoFinto(opzione('video')) });
try {
  // un contesto solo per tutte e due le pagine: BroadcastChannel non attraversa
  // i contesti di Playwright, che sono profili separati
  const contesto = await browser.newContext({
    viewport: { width: 393, height: 852 },
    isMobile: true,
    hasTouch: true,
    permissions: ['camera'],
  });
  const apri = async (nome) => {
    const p = await contesto.newPage();
    p.on('pageerror', (e) => console.log(`  [${nome}] ${e.message}`));
    await p.goto(indirizzo);
    await p.waitForFunction(() => window.diagnostica);
    await p.evaluate((n) => localStorage.setItem('lampo-ar:nome', n), nome);
    await p.reload();
    await p.waitForFunction(() => window.diagnostica);
    return p;
  };
  const anna = await apri('Anna');
  const bruno = await apri('Bruno');

  for (const p of [anna, bruno]) {
    await p.click('[data-azione="duello"]');
    await attendiStato(p, 'sala');
  }
  verifica(true, 'tutte e due in sala, col riconoscimento caricato');

  await anna.click('[data-azione="crea"]');
  await anna.waitForFunction(() => /^[A-Z]{4}$/.test(document.querySelector('[data-campo="codice-stanza"]').textContent));
  const codice = await anna.textContent('[data-campo="codice-stanza"]');
  verifica(codice.length === 4, `stanza creata: ${codice}`);

  await bruno.fill('[data-campo="codice"]', codice.toLowerCase());
  await bruno.click('[data-azione="entra"]');
  for (const p of [anna, bruno]) {
    await p.waitForFunction(() => document.querySelector('#interfaccia').dataset.sala === 'collegato', null, { timeout: 10000 });
  }
  const nomi = await anna.textContent('[data-campo="sala-avversario"]');
  verifica(nomi === 'Bruno', `collegati: Anna vede ${nomi}`);

  await mkdir('schermate', { recursive: true });
  await anna.screenshot({ path: 'schermate/duello-sala.png' });

  for (const p of [anna, bruno]) await p.click('[data-per="sala"] [data-azione="pronto"]');
  for (const p of [anna, bruno]) await attendiStato(p, 'duello', 10000);
  await anna.waitForFunction(() => window.diagnostica.app.duello.fase === 'lotta', null, { timeout: 30000 });
  verifica(true, 'conto alla rovescia finito, si combatte');

  const vitaPrima = await bruno.evaluate(() => window.diagnostica.app.duello.io.vita);
  let colpi = 0;
  while (colpi < 40 && (await bruno.evaluate(() => window.diagnostica.app.duello.io.vita)) > 0) {
    await anna.evaluate(() => window.diagnostica.spara());
    colpi += 1;
    await anna.waitForTimeout(320);
    if (colpi === 2) {
      await anna.screenshot({ path: 'schermate/duello-anna.png' });
      await bruno.screenshot({ path: 'schermate/duello-bruno.png' });
    }
  }
  const vitaDopo = await bruno.evaluate(() => window.diagnostica.app.duello.io.vita);
  verifica(vitaPrima === 100 && vitaDopo === 0, `Bruno da ${vitaPrima} a ${vitaDopo} in ${colpi} colpi`);

  await attendiStato(anna, 'duello-fine', 5000);
  await attendiStato(bruno, 'duello-fine', 5000);
  const esitoAnna = await anna.textContent('[data-campo="esito"]');
  const esitoBruno = await bruno.textContent('[data-campo="esito"]');
  verifica(esitoAnna === 'Hai vinto' && esitoBruno === 'Hai perso', `esiti: Anna "${esitoAnna}", Bruno "${esitoBruno}"`);
  await anna.screenshot({ path: 'schermate/duello-fine.png' });

  for (const p of [anna, bruno]) await p.click('[data-per="duello-fine"] [data-azione="pronto"]');
  for (const p of [anna, bruno]) await attendiStato(p, 'duello', 10000);
  const vitaRivincita = await bruno.evaluate(() => window.diagnostica.app.duello.io.vita);
  verifica(vitaRivincita === 100, 'la rivincita riparte da cento');

  await bruno.click('[data-per="duello"] [data-azione="menu"]');
  await bruno.close();
  // la pagina rimasta sola puo' andare a pochi fotogrammi al secondo (in
  // headless il disegno e' software): si aspetta con calma
  await attendiStato(anna, 'sala', 20000).catch(() => {});
  const fase = await anna.evaluate(() => window.diagnostica.app.duello.fase);
  verifica((await statoDi(anna)) === 'sala', `chiusa una pagina, l'altra torna in sala (fase ${fase})`);
} finally {
  await browser.close();
}

console.log(guasti === 0 ? '\ntutto a posto' : `\n${guasti} verifiche fallite`);
process.exit(guasti === 0 ? 0 : 1);
