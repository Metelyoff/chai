import { defineConfig } from 'vitest/config'
import Icons from 'unplugin-icons/vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serves the site from /chai/; locally it lives at /.
const base = process.env.BASE_PATH ?? '/'

export default defineConfig({
  base,
  define: {
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  build: {
    // A one-word recording is under the 4 KB limit, and a hundred of them inside the script as base64
    // would all be downloaded and parsed before the menu shows. Everything else keeps the default.
    assetsInlineLimit: (file) => (file.endsWith('.mp3') ? false : undefined),
  },
  plugins: [
    // `import svg from '~icons/fluent-emoji-flat/banana'` gives the SVG markup as a string.
    Icons({ compiler: 'raw', scale: 1 }),
    VitePWA({
      // The update is applied by hand, and only on the menu screen (see src/engine/pwa.js).
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Chai',
        short_name: 'Chai',
        description: 'Ігрові уроки',
        lang: 'uk',
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'any',
        background_color: '#0a5068',
        theme_color: '#0a5068',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,mp3}'],
        cleanupOutdatedCaches: true,
        // The very first visit is served from the cache as soon as it is filled, with no reload:
        // recordings are fetched one by one while the child plays, and must not need the network.
        clientsClaim: true,
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    include: ['tests/unit/**/*.test.js'],
    environment: 'node',
  },
})
