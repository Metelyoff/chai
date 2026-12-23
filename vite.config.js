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
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,m4a}'],
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    include: ['tests/unit/**/*.test.js'],
    environment: 'node',
  },
})
