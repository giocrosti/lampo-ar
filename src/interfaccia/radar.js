// Il radar in basso: dove sono i droni rispetto a dove si guarda.
//
// In realta' aumentata il pericolo vero e' quello alle spalle, che lo schermo
// non mostra. Il radar e' il solo modo di saperlo senza girarsi a caso: il
// centro sei tu, in alto e' davanti, e il cono chiaro e' quel che inquadri.

import { DISTANZA_COMPARSA } from '../gioco/costanti.js';
import { angoloRidotto, azimutDi } from '../gioco/vettori.js';
import { CSS } from '../scena/palette.js';

export function creaRadar(canvas) {
  const ctx = canvas.getContext('2d');
  let lato = 0;
  let densita = 1;
  // si misura solo quando serve: chiedere la misura a ogni fotogramma, dopo
  // aver cambiato il punteggio, costringerebbe il browser a ricalcolare la
  // pagina ogni volta
  let daMisurare = true;
  addEventListener('resize', () => (daMisurare = true));

  function adatta() {
    if (!daMisurare) return;
    const misura = canvas.getBoundingClientRect().width;
    if (misura === 0) return;
    daMisurare = false;
    lato = misura;
    densita = Math.min(devicePixelRatio, 2);
    canvas.width = canvas.height = Math.round(lato * densita);
  }

  return {
    /** `droni` della partita, `mira` il versore dello sguardo, `campo` il
     *  campo visivo orizzontale in radianti, `tempo` per far pulsare. */
    disegna(droni, mira, campo, tempo) {
      adatta();
      if (lato === 0) return;
      const r = lato / 2;
      ctx.setTransform(densita, 0, 0, densita, 0, 0);
      ctx.clearRect(0, 0, lato, lato);
      ctx.translate(r, r);

      // fondo e anelli
      ctx.fillStyle = 'rgba(3, 5, 12, 0.55)';
      ctx.beginPath();
      ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(79, 243, 255, 0.35)';
      ctx.lineWidth = 1;
      for (const k of [1, 0.5]) {
        ctx.beginPath();
        ctx.arc(0, 0, (r - 2) * k, 0, Math.PI * 2);
        ctx.stroke();
      }

      // il cono di quel che si inquadra
      const cono = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      cono.addColorStop(0, 'rgba(79, 243, 255, 0.35)');
      cono.addColorStop(1, 'rgba(79, 243, 255, 0.05)');
      ctx.fillStyle = cono;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r - 2, -Math.PI / 2 - campo / 2, -Math.PI / 2 + campo / 2);
      ctx.closePath();
      ctx.fill();

      const sguardo = azimutDi(mira);
      for (const drone of droni) {
        const relativo = angoloRidotto(azimutDi(drone.posizione) - sguardo);
        const d = Math.min(1, drone.distanza / DISTANZA_COMPARSA) * (r - 8);
        const x = Math.sin(relativo) * d;
        const y = -Math.cos(relativo) * d;
        const vicino = drone.distanza < 5;
        const colore = drone.tipo === 'corazzato' ? CSS.ambra : CSS.magenta;
        const pulsa = vicino ? 1 + 0.35 * Math.sin(tempo * 18) : 1;
        ctx.fillStyle = colore;
        ctx.shadowColor = colore;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(x, y, (drone.tipo === 'corazzato' ? 4.5 : 3.5) * pulsa, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // tu
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    },
  };
}
