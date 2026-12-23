import { defineConfig, devices } from '@playwright/test'

const base = process.env.BASE_PATH ?? '/'
const url = `http://localhost:4173${base}`

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: url,
    // The service worker would hide fresh builds from the tests; only the offline test lets it in.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'pixel7', use: { ...devices['Pixel 7'] }, testIgnore: /offline\.spec\.js/ },
    { name: 'iphone13', use: { ...devices['iPhone 13'] }, testIgnore: /offline\.spec\.js/ },
    { name: 'ipad', use: { ...devices['iPad (gen 7)'] }, testIgnore: /offline\.spec\.js/ },
    {
      name: 'offline',
      use: { ...devices['Pixel 7'], serviceWorkers: 'allow' },
      testMatch: /offline\.spec\.js/,
    },
  ],
  webServer: {
    command: 'npm run preview',
    url,
    reuseExistingServer: !process.env.CI,
  },
})
