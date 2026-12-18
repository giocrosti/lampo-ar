// I suoni, sintetizzati al momento con WebAudio.
//
// Niente file audio: un "piu'" laser e' un'onda che scende di frequenza in un
// decimo di secondo, un'esplosione e' rumore bianco che si chiude in un filtro.
// Scritti cosi' si cambiano di un numero, e il gioco resta senza asset.
//
// Safari tiene il contesto audio sospeso finche' non arriva un tocco: `sblocca`
// va chiamata dentro il primo gestore di tocco.

let ctx = null;
let uscita = null;
let rumore = null;
let muto = false;

function prepara() {
  if (ctx) return ctx;
  const Contesto = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Contesto) return null;
  ctx = new Contesto();
  uscita = ctx.createGain();
  uscita.gain.value = 0.7;
  // un compressore in fondo: dieci esplosioni insieme non devono saturare
  const compressore = ctx.createDynamicsCompressor();
  uscita.connect(compressore).connect(ctx.destination);
  rumore = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const dati = rumore.getChannelData(0);
  for (let i = 0; i < dati.length; i++) dati[i] = Math.random() * 2 - 1;
  return ctx;
}

export function sblocca() {
  const c = prepara();
  if (c?.state === 'suspended') c.resume();
}

export function silenzia(si) {
  muto = si;
}

const pronto = () => !muto && ctx && ctx.state === 'running';

function tono({ tipo = 'square', da, a, durata, volume = 0.2, ritardo = 0 }) {
  const t = ctx.currentTime + ritardo;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(da, t);
  osc.frequency.exponentialRampToValueAtTime(a, t + durata);
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + durata);
  osc.connect(g).connect(uscita);
  osc.start(t);
  osc.stop(t + durata + 0.02);
}

function soffio({ durata, volume = 0.3, filtroDa = 3000, filtroA = 200, tipo = 'lowpass' }) {
  const t = ctx.currentTime;
  const sorgente = ctx.createBufferSource();
  sorgente.buffer = rumore;
  const filtro = ctx.createBiquadFilter();
  filtro.type = tipo;
  filtro.frequency.setValueAtTime(filtroDa, t);
  filtro.frequency.exponentialRampToValueAtTime(filtroA, t + durata);
  const g = ctx.createGain();
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + durata);
  sorgente.connect(filtro).connect(g).connect(uscita);
  sorgente.start(t);
  sorgente.stop(t + durata + 0.02);
}

export const suoni = {
  sparo() {
    if (!pronto()) return;
    tono({ tipo: 'sawtooth', da: 1600, a: 180, durata: 0.13, volume: 0.12 });
    soffio({ durata: 0.06, volume: 0.08, filtroDa: 6000, filtroA: 2000, tipo: 'highpass' });
  },
  segno() {
    if (!pronto()) return;
    tono({ tipo: 'sine', da: 1900, a: 1700, durata: 0.07, volume: 0.18, ritardo: 0.02 });
  },
  esplosione() {
    if (!pronto()) return;
    soffio({ durata: 0.55, volume: 0.45, filtroDa: 2200, filtroA: 120 });
    tono({ tipo: 'sine', da: 110, a: 38, durata: 0.4, volume: 0.35 });
  },
  ferita() {
    if (!pronto()) return;
    tono({ tipo: 'square', da: 180, a: 55, durata: 0.28, volume: 0.22 });
    soffio({ durata: 0.3, volume: 0.25, filtroDa: 900, filtroA: 100 });
  },
  surriscaldata() {
    if (!pronto()) return;
    tono({ tipo: 'square', da: 220, a: 200, durata: 0.09, volume: 0.1 });
    tono({ tipo: 'square', da: 165, a: 150, durata: 0.12, volume: 0.1, ritardo: 0.1 });
  },
  bip(acuto = false) {
    if (!pronto()) return;
    tono({ tipo: 'sine', da: acuto ? 990 : 660, a: acuto ? 990 : 660, durata: acuto ? 0.35 : 0.15, volume: 0.2 });
  },
  arpeggio(salita = true) {
    if (!pronto()) return;
    const note = salita ? [523, 659, 784, 1047] : [784, 622, 523, 392];
    note.forEach((f, i) => tono({ tipo: 'triangle', da: f, a: f, durata: 0.16, volume: 0.18, ritardo: i * 0.09 }));
  },
};
