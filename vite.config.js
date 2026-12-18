import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Percorsi relativi: il gioco funziona sia dalla radice di un dominio sia da
  // una sottocartella di GitHub Pages, senza cambiare configurazione.
  base: './',

  server: {
    // in ascolto anche sull'IP della rete locale, per aprirlo dall'iPhone
    host: true,
    port: 5173,
  },

  build: {
    // iOS 17 e' il minimo: e' quello con cui nasce l'iPhone 15 Pro, e sotto
    // mancano pezzi di WebAssembly che servono al riconoscimento della posa
    target: ['es2022', 'safari17'],
    sourcemap: true,
    // il pezzo grosso e' three.js, e serve dalla prima schermata: spezzarlo
    // non farebbe arrivare prima niente. MediaPipe e PeerJS sono gia' a parte,
    // caricati solo quando si apre il duello.
    chunkSizeWarningLimit: 700,
  },

  plugins: [
    VitePWA({
      // il service worker nuovo prende il posto del vecchio da solo: nessuno
      // vuole un banner "aggiornamento disponibile" in mezzo a un duello
      registerType: 'autoUpdate',
      includeAssets: ['icone/*.png'],

      manifest: {
        name: 'Lampo',
        short_name: 'Lampo',
        description: 'Laser tag in realtà aumentata: da solo contro i droni di luce, o in duello con un amico.',
        lang: 'it',
        start_url: './',
        scope: './',
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'portrait',
        background_color: '#05070d',
        theme_color: '#05070d',
        icons: [
          { src: 'icone/icona-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icone/icona-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icone/icona-maschera-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },

      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg}'],
        // MediaPipe (il motore e il modello, ventuno megabyte in tutto) resta
        // fuori dalla cache dell'installazione: chi gioca solo da solo non
        // deve scaricarlo. Lo si mette in cache la prima volta che si apre il
        // duello, e da li' in poi c'e' anche senza rete.
        globIgnores: ['**/mediapipe/**', '**/modelli/**'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/(mediapipe|modelli)\//.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'lampo-riconoscimento', expiration: { maxEntries: 8 } },
          },
        ],
      },

      // in sviluppo il service worker terrebbe in cache i file mentre li si
      // modifica
      devOptions: { enabled: false },
    }),
  ],
});
