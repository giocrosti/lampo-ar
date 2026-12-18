// I droni di luce.
//
// Ogni drone e' un nucleo chiaro, un guscio sfaccettato, un anello che gira e
// un alone. Sono quattro ordini di disegno a testa, e in scena non ce ne sono
// mai piu' di dieci: non vale la complicazione di istanziarli. Le figure stanno
// in un magazzino e si riusano, cosi' a meta' partita non si crea niente.

import * as THREE from 'three';
import { PALETTE } from './palette.js';
import { materialeAlone, texturaBagliore } from './bagliore.js';

const MAGAZZINO = 24;
/** Secondi del lampo bianco quando un corazzato incassa un colpo. */
const DURATA_LAMPO = 0.12;
/** Secondi in cui un drone appena nato si gonfia da zero alla sua taglia. */
const DURATA_NASCITA = 0.45;

const geometrie = {
  nucleo: new THREE.IcosahedronGeometry(0.19, 1),
  guscio: new THREE.IcosahedronGeometry(0.33, 0),
  anello: new THREE.TorusGeometry(0.5, 0.028, 6, 40),
};

function creaFigura() {
  const gruppo = new THREE.Group();
  const nucleo = new THREE.Mesh(geometrie.nucleo, new THREE.MeshBasicMaterial({ color: PALETTE.droneNucleo }));
  const guscio = new THREE.Mesh(
    geometrie.guscio,
    new THREE.MeshBasicMaterial({
      color: PALETTE.drone,
      wireframe: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const anello = new THREE.Mesh(geometrie.anello, new THREE.MeshBasicMaterial({ color: PALETTE.drone }));
  const secondoAnello = new THREE.Mesh(geometrie.anello, anello.material);
  secondoAnello.rotation.x = Math.PI / 2;
  const alone = new THREE.Sprite(materialeAlone(PALETTE.drone, 0.95));
  alone.scale.setScalar(2.1);
  // Un'ombra scura dietro l'alone. La luce sommata si vede sul buio e sparisce
  // su un muro bianco o sul cielo: li' e' l'ombra a staccare il drone dallo
  // sfondo. Al buio e' nera su nero, e non costa niente.
  const ombra = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texturaBagliore(),
      color: 0x000000,
      opacity: 0.45,
      depthWrite: false,
      transparent: true,
    }),
  );
  ombra.scale.setScalar(1.9);
  ombra.renderOrder = -1;
  gruppo.add(ombra, alone, guscio, nucleo, anello, secondoAnello);
  gruppo.visible = false;
  return { gruppo, nucleo, guscio, anello, secondoAnello, alone, id: null, tipo: null };
}

function vesti(figura, tipo) {
  const corazzato = tipo === 'corazzato';
  const colore = corazzato ? PALETTE.corazzato : PALETTE.drone;
  figura.tipo = tipo;
  figura.guscio.material.color.setHex(colore);
  figura.anello.material.color.setHex(colore);
  figura.alone.material.color.setHex(colore);
  figura.nucleo.material.color.setHex(corazzato ? PALETTE.corazzatoNucleo : PALETTE.droneNucleo);
  // il corazzato ha due anelli incrociati: lo si riconosce anche di sagoma,
  // non solo dal colore
  figura.secondoAnello.visible = corazzato;
}

export function creaDroni3d(scena) {
  const figure = Array.from({ length: MAGAZZINO }, creaFigura);
  for (const f of figure) scena.add(f.gruppo);
  const perId = new Map();

  function figuraPer(drone) {
    let figura = perId.get(drone.id);
    if (figura) return figura;
    figura = figure.find((f) => f.id === null);
    if (!figura) return null;
    figura.id = drone.id;
    vesti(figura, drone.tipo);
    perId.set(drone.id, figura);
    return figura;
  }

  return {
    /** Allinea le figure ai droni della partita. `partita` puo' essere null
     *  (nessuna partita in solitaria in corso): si spegne tutto. */
    aggiorna(partita) {
      const vivi = new Set();
      for (const drone of partita?.droni ?? []) {
        const figura = figuraPer(drone);
        if (!figura) continue;
        vivi.add(drone.id);
        const eta = partita.tempo - drone.nato;
        const nascita = Math.min(1, eta / DURATA_NASCITA);
        // le geometrie sono disegnate per un raggio di mezzo metro: la taglia le
        // porta al raggio del drone, che e' anche quello su cui si decide il colpo
        const taglia = (drone.raggio / 0.5) * (1 - Math.pow(1 - nascita, 3));
        const { gruppo } = figura;
        gruppo.visible = true;
        gruppo.position.fromArray(drone.posizione);
        gruppo.scale.setScalar(Math.max(taglia, 0.001));
        figura.guscio.rotation.set(eta * 0.7, eta * 1.1, 0);
        figura.anello.rotation.set(Math.PI / 2 + Math.sin(eta * 1.7 + drone.fase) * 0.5, eta * 2.4, 0);
        figura.secondoAnello.rotation.set(eta * 1.9, Math.PI / 2, 0);
        // piu' e' vicino piu' pulsa veloce: l'allarme e' il drone stesso
        const urgenza = Math.max(0, 1 - drone.distanza / 6);
        const battito = 0.85 + 0.15 * Math.sin(eta * (5 + urgenza * 14));
        figura.alone.scale.setScalar(2.1 * battito * (1 + urgenza * 0.4));
        const lampo = partita.tempo - drone.colpitoIl < DURATA_LAMPO;
        figura.nucleo.material.color.setHex(
          lampo ? PALETTE.bianco : drone.tipo === 'corazzato' ? PALETTE.corazzatoNucleo : PALETTE.droneNucleo,
        );
        figura.guscio.material.opacity = lampo ? 1 : 0.9;
      }
      for (const figura of figure) {
        if (figura.id !== null && !vivi.has(figura.id)) {
          perId.delete(figura.id);
          figura.id = null;
          figura.gruppo.visible = false;
        }
      }
    },
  };
}
