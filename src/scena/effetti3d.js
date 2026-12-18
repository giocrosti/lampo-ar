// Raggi, schegge e lampi: tutto quel che dura meno di un secondo.
//
// Le schegge sono un unico THREE.Points con quattrocento punti: uno solo ordine
// di disegno per tutte le esplosioni della partita. Per spegnere una scheggia
// non la si toglie: se ne porta il colore verso il nero, che con la somma della
// luce e' come non esserci. Cosi' non serve uno shader fatto a mano.

import * as THREE from 'three';
import { PALETTE } from './palette.js';
import { materialeAlone, texturaBagliore } from './bagliore.js';

const SCHEGGE = 400;
const RAGGI = 6;
const LAMPI = 8;
/** Secondi di vita di un raggio: abbastanza per vederlo, non abbastanza perche'
 *  sembri un filo teso fra il telefono e il bersaglio. */
const DURATA_RAGGIO = 0.11;
/** Da dove parte il raggio, in coordinate della telecamera: dal bordo basso,
 *  un po' a destra, come se uscisse dal telefono tenuto con la destra e non
 *  dagli occhi. Non al centro: li' sotto c'e' il radar. */
const BOCCA = new THREE.Vector3(0.09, -0.2, -0.3);
/** Spessore del raggio in fondo, in metri. Vicino alla bocca e' un ottavo:
 *  a trenta centimetri dall'occhio un raggio largo come in fondo coprirebbe
 *  meta' dello schermo. */
const RAGGIO_ALONE = 0.06;
const RAGGIO_NUCLEO = 0.013;

const asseY = new THREE.Vector3(0, 1, 0);

function creaRaggio() {
  // un tronco di cono: stretto alla bocca (in basso, y = 0), largo in fondo
  const geometria = new THREE.CylinderGeometry(1, 0.12, 1, 6, 1, true);
  geometria.translate(0, 0.5, 0);
  const materiale = (colore, opacita) =>
    new THREE.MeshBasicMaterial({
      color: colore,
      transparent: true,
      opacity: opacita,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  const alone = new THREE.Mesh(geometria, materiale(PALETTE.raggio, 0.55));
  const nucleo = new THREE.Mesh(geometria, materiale(PALETTE.raggioNucleo, 1));
  const gruppo = new THREE.Group();
  gruppo.add(alone, nucleo);
  gruppo.visible = false;
  return { gruppo, alone, nucleo, nato: -Infinity };
}

export function creaEffetti3d(scena, camera) {
  // ---- raggi
  const raggi = Array.from({ length: RAGGI }, creaRaggio);
  for (const r of raggi) scena.add(r.gruppo);
  let prossimoRaggio = 0;

  // ---- schegge
  const posizioni = new Float32Array(SCHEGGE * 3);
  const colori = new Float32Array(SCHEGGE * 3);
  const velocita = new Float32Array(SCHEGGE * 3);
  const base = new Float32Array(SCHEGGE * 3);
  const vita = new Float32Array(SCHEGGE);
  const durata = new Float32Array(SCHEGGE).fill(1);
  // Le schegge spente si parcheggiano lontanissimo, oltre il piano di fondo.
  // Lasciarle nell'origine, che e' dove sta la telecamera, le farebbe
  // disegnare grandi come lo schermo: nere, quindi invisibili, ma ciascuna da
  // pagare pixel per pixel.
  const PARCHEGGIO = -1e4;
  for (let i = 0; i < SCHEGGE; i++) posizioni[i * 3 + 1] = PARCHEGGIO;
  const geometriaSchegge = new THREE.BufferGeometry();
  geometriaSchegge.setAttribute('position', new THREE.BufferAttribute(posizioni, 3));
  geometriaSchegge.setAttribute('color', new THREE.BufferAttribute(colori, 3));
  const schegge = new THREE.Points(
    geometriaSchegge,
    new THREE.PointsMaterial({
      size: 0.16,
      map: texturaBagliore(),
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  );
  // le schegge stanno dappertutto: il riquadro calcolato una volta sola
  // all'inizio le escluderebbe dall'inquadratura per sbaglio
  schegge.frustumCulled = false;
  scena.add(schegge);
  let prossimaScheggia = 0;

  // ---- lampi
  const lampi = Array.from({ length: LAMPI }, () => {
    const sprite = new THREE.Sprite(materialeAlone(PALETTE.bianco, 1));
    sprite.visible = false;
    scena.add(sprite);
    return { sprite, nato: -Infinity, durata: 0.2, taglia: 1 };
  });
  let prossimoLampo = 0;

  let tempo = 0;
  const colore = new THREE.Color();
  const da = new THREE.Vector3();
  const verso = new THREE.Vector3();

  return {
    /** Un raggio dalla bocca verso un punto del mondo. */
    raggio(punto, coloreHex = PALETTE.raggio) {
      const r = raggi[prossimoRaggio];
      prossimoRaggio = (prossimoRaggio + 1) % RAGGI;
      da.copy(BOCCA).applyQuaternion(camera.quaternion).add(camera.position);
      verso.fromArray(punto).sub(da);
      const lunghezza = verso.length();
      r.gruppo.position.copy(da);
      r.gruppo.quaternion.setFromUnitVectors(asseY, verso.normalize());
      r.gruppo.scale.set(1, lunghezza, 1);
      r.alone.material.color.setHex(coloreHex);
      r.nato = tempo;
      r.gruppo.visible = true;
    },

    /** Uno sbuffo di schegge in un punto del mondo. */
    schegge(punto, coloreHex, quante = 36, forza = 4) {
      colore.setHex(coloreHex);
      for (let n = 0; n < quante; n++) {
        const i = prossimaScheggia;
        prossimaScheggia = (prossimaScheggia + 1) % SCHEGGE;
        // direzione a caso sulla sfera, velocita' a caso: tutte uguali
        // sembrerebbero un guscio che si gonfia, non un'esplosione
        const u = Math.random() * 2 - 1;
        const a = Math.random() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        const v = forza * (0.35 + Math.random() * 0.65);
        posizioni.set(punto, i * 3);
        velocita[i * 3] = s * Math.cos(a) * v;
        velocita[i * 3 + 1] = u * v;
        velocita[i * 3 + 2] = s * Math.sin(a) * v;
        // un terzo delle schegge bianche: il centro di un'esplosione e' sempre
        // piu' chiaro del colore di chi esplode
        const chiara = n % 3 === 0;
        base[i * 3] = chiara ? 1 : colore.r;
        base[i * 3 + 1] = chiara ? 1 : colore.g;
        base[i * 3 + 2] = chiara ? 1 : colore.b;
        durata[i] = 0.45 + Math.random() * 0.5;
        vita[i] = durata[i];
      }
    },

    /** Un lampo che si allarga e svanisce, nel punto dato. */
    lampo(punto, coloreHex, taglia = 2.5, durataLampo = 0.22) {
      const l = lampi[prossimoLampo];
      prossimoLampo = (prossimoLampo + 1) % LAMPI;
      l.sprite.position.fromArray(punto);
      l.sprite.material.color.setHex(coloreHex);
      l.nato = tempo;
      l.durata = durataLampo;
      l.taglia = taglia;
      l.sprite.visible = true;
    },

    aggiorna(dt) {
      tempo += dt;

      for (const r of raggi) {
        if (!r.gruppo.visible) continue;
        const t = (tempo - r.nato) / DURATA_RAGGIO;
        if (t >= 1) {
          r.gruppo.visible = false;
          continue;
        }
        // il raggio nasce grosso e si assottiglia: e' il "colpo" che si vede
        const spessore = 1 - t;
        r.nucleo.scale.set(RAGGIO_NUCLEO * spessore + 0.001, 1, RAGGIO_NUCLEO * spessore + 0.001);
        r.alone.scale.set(RAGGIO_ALONE * spessore, 1, RAGGIO_ALONE * spessore);
        r.alone.material.opacity = 0.55 * spessore;
      }

      const attrito = Math.exp(-3.2 * dt);
      for (let i = 0; i < SCHEGGE; i++) {
        if (vita[i] <= 0) continue;
        vita[i] = Math.max(0, vita[i] - dt);
        const k = vita[i] / durata[i];
        const j = i * 3;
        if (k === 0) {
          posizioni[j + 1] = PARCHEGGIO;
          continue;
        }
        velocita[j] *= attrito;
        velocita[j + 1] = velocita[j + 1] * attrito - 2.5 * dt;
        velocita[j + 2] *= attrito;
        posizioni[j] += velocita[j] * dt;
        posizioni[j + 1] += velocita[j + 1] * dt;
        posizioni[j + 2] += velocita[j + 2] * dt;
        colori[j] = base[j] * k;
        colori[j + 1] = base[j + 1] * k;
        colori[j + 2] = base[j + 2] * k;
      }
      geometriaSchegge.attributes.position.needsUpdate = true;
      geometriaSchegge.attributes.color.needsUpdate = true;

      for (const l of lampi) {
        if (!l.sprite.visible) continue;
        const t = (tempo - l.nato) / l.durata;
        if (t >= 1) {
          l.sprite.visible = false;
          continue;
        }
        l.sprite.scale.setScalar(l.taglia * (0.4 + 0.6 * Math.sqrt(t)));
        l.sprite.material.opacity = 1 - t * t;
      }
    },
  };
}
