// Lo scheletro di luce sopra le persone inquadrate, nel duello.
//
// E' l'unico pezzo disegnato in 2D: le pose arrivano gia' in coordinate dello
// schermo (una volta passate per l'inquadratura), e una linea luminosa su un
// canvas 2D costa meno e si vede meglio di una linea in 3D a profondita'
// inventata. Mostra a chi gioca che il telefono "vede" l'avversario, che e'
// la prima cosa che bisogna sapere prima di sparare.

import { daVideoASchermo } from '../sensori/inquadratura.js';
import { PUNTI } from '../gioco/sagoma.js';
import { CSS } from './palette.js';

const OSSA = [
  [PUNTI.spallaSx, PUNTI.spallaDx],
  [PUNTI.spallaSx, PUNTI.ancaSx],
  [PUNTI.spallaDx, PUNTI.ancaDx],
  [PUNTI.ancaSx, PUNTI.ancaDx],
  [PUNTI.spallaSx, PUNTI.gomitoSx],
  [PUNTI.gomitoSx, PUNTI.polsoSx],
  [PUNTI.spallaDx, PUNTI.gomitoDx],
  [PUNTI.gomitoDx, PUNTI.polsoDx],
  [PUNTI.ancaSx, PUNTI.ginocchioSx],
  [PUNTI.ginocchioSx, PUNTI.cavigliaSx],
  [PUNTI.ancaDx, PUNTI.ginocchioDx],
  [PUNTI.ginocchioDx, PUNTI.cavigliaDx],
];
const VISIBILE = 0.5;

export function creaSagoma2d(canvas) {
  const ctx = canvas.getContext('2d');
  let densita = 1;

  return {
    ridimensiona(larghezza, altezza) {
      densita = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(larghezza * densita);
      canvas.height = Math.round(altezza * densita);
    },

    /** Disegna le pose. `mirata` e' l'indice della persona nel mirino, o -1;
     *  `sagome` le forme gia' misurate (per il cerchio della testa). */
    disegna(pose, inquadratura, mirata = -1, sagome = []) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!pose || !inquadratura) return;
      ctx.setTransform(densita, 0, 0, densita, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      pose.forEach((posa, indice) => {
        const colore = indice === mirata ? CSS.magenta : CSS.ciano;
        const spessore = indice === mirata ? 4 : 2.5;
        const schermo = (i) => daVideoASchermo(inquadratura, posa[i].x, posa[i].y);
        ctx.strokeStyle = colore;
        ctx.shadowColor = colore;
        ctx.shadowBlur = 14;
        // abbastanza da vedere che il telefono ha riconosciuto qualcuno, non
        // tanto da coprire la persona: e' lei che si guarda, non lo scheletro
        ctx.globalAlpha = indice === mirata ? 0.85 : 0.55;
        ctx.lineWidth = spessore;
        ctx.beginPath();
        for (const [a, b] of OSSA) {
          if ((posa[a].visibility ?? 1) < VISIBILE || (posa[b].visibility ?? 1) < VISIBILE) continue;
          const pa = schermo(a);
          const pb = schermo(b);
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
        }
        ctx.stroke();

        const testa = sagome[indice]?.testa;
        if (testa) {
          // la sagoma e' in unita' isotrope: si torna alle normalizzate
          const centro = daVideoASchermo(inquadratura, testa.centro.x / inquadratura.proporzione, testa.centro.y);
          const raggio = testa.raggio * inquadratura.altezza;
          ctx.beginPath();
          ctx.arc(centro.x, centro.y, raggio, 0, Math.PI * 2);
          ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    },
  };
}
