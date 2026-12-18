// Copia il motore WebAssembly di MediaPipe da node_modules a public/mediapipe.
//
// Gira da solo dopo `npm install`. Il motore non si importa come un modulo:
// MediaPipe lo scarica da un indirizzo, e quell'indirizzo deve essere dentro il
// sito perche' il gioco funzioni senza dipendere da un servizio esterno. Lo si
// copia invece di metterlo in git perche' cosi' la versione e' sempre quella
// di package-lock.json, e un aggiornamento della libreria porta con se' il
// motore giusto.

import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..');
const DA = join(RADICE, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const A = join(RADICE, 'public', 'mediapipe');

// solo la versione classica, non quella a moduli: il riconoscimento gira nella
// pagina e non in un worker, e la versione a moduli serve solo li'
const FILE = ['vision_wasm_internal.js', 'vision_wasm_internal.wasm'];

await mkdir(A, { recursive: true });
for (const nome of FILE) await copyFile(join(DA, nome), join(A, nome));
console.log(`[lampo] motore di MediaPipe copiato in public/mediapipe (${FILE.length} file)`);
