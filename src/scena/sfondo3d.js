// Il posto in cui si gioca quando la fotocamera non c'e'.
//
// Sul computer, o se si nega il permesso, dietro i droni non c'e' una stanza.
// Senza niente di fisso intorno non ci si accorge nemmeno di girarsi: i droni
// si spostano e basta. Una griglia sferica e un pavimento a quadri danno un
// riferimento, e un orizzonte su cui contare.

import * as THREE from 'three';
import { PALETTE } from './palette.js';

/** Altezza degli occhi sul pavimento: il telefono in mano, a meta' petto. */
const ALTEZZA_OCCHI = 1.4;

export function creaSfondo3d(scena) {
  const gruppo = new THREE.Group();

  const cupola = new THREE.LineSegments(
    new THREE.WireframeGeometry(new THREE.SphereGeometry(40, 24, 12)),
    new THREE.LineBasicMaterial({ color: PALETTE.griglia, transparent: true, opacity: 0.55 }),
  );
  gruppo.add(cupola);

  const pavimento = new THREE.GridHelper(80, 40, PALETTE.orizzonte, PALETTE.griglia);
  pavimento.position.y = -ALTEZZA_OCCHI;
  gruppo.add(pavimento);

  const orizzonte = new THREE.Mesh(
    new THREE.TorusGeometry(39.5, 0.06, 4, 96),
    new THREE.MeshBasicMaterial({ color: PALETTE.orizzonte }),
  );
  orizzonte.rotation.x = Math.PI / 2;
  gruppo.add(orizzonte);

  gruppo.visible = false;
  scena.add(gruppo);
  return {
    mostra: (si) => (gruppo.visible = si),
  };
}
