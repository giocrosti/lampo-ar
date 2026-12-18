// La scena 3D sopra la fotocamera: telecamera, droni, effetti, sfondo.
//
// Il canvas e' trasparente e il video sta sotto, nella pagina. Non c'e'
// postproduzione: col fondo trasparente il bloom non saprebbe su cosa
// spandersi, e gli aloni sommati (vedi `bagliore.js`) danno lo stesso effetto
// per una frazione del costo.

import * as THREE from 'three';
import { creaDroni3d } from './droni3d.js';
import { creaEffetti3d } from './effetti3d.js';
import { creaSfondo3d } from './sfondo3d.js';

/** Densita' massima dei pixel. L'iPhone 15 Pro ne dichiara 3, cioe' nove volte
 *  l'area di 1x; a 2 lo schermo e' gia' oltre quel che l'occhio distingue, e
 *  qui sotto c'e' anche un video e un modello di posa da far girare. */
export const DPR_MASSIMO = 2;

export function creaScena(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, DPR_MASSIMO));

  const scena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, 1, 0.05, 120);
  const droni = creaDroni3d(scena);
  const effetti = creaEffetti3d(scena, camera);
  const sfondo = creaSfondo3d(scena);

  return {
    renderer,
    camera,
    droni,
    effetti,
    sfondo,

    ridimensiona(larghezza, altezza, campoVisivo) {
      renderer.setSize(larghezza, altezza, false);
      camera.aspect = larghezza / altezza;
      camera.fov = campoVisivo;
      camera.updateProjectionMatrix();
    },

    /** Orienta la telecamera col quaternione [x, y, z, w] dei sensori. Si
     *  insegue il valore invece di saltarci sopra: il giroscopio di un telefono
     *  tenuto in mano trema di qualche decimo di grado, e senza questo filtro i
     *  droni lontani vibrerebbero. */
    orienta(q, dt) {
      const bersaglio = new THREE.Quaternion(q[0], q[1], q[2], q[3]);
      const k = 1 - Math.exp(-dt * 30);
      camera.quaternion.slerp(bersaglio, k);
    },

    /** Un punto davanti alla telecamera, a `distanza` metri. */
    davanti(distanza) {
      return new THREE.Vector3(0, 0, -distanza).applyQuaternion(camera.quaternion).toArray();
    },

    disegna(dt) {
      effetti.aggiorna(dt);
      renderer.render(scena, camera);
    },
  };
}
