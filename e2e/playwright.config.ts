import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173'
export default defineConfig({
  testMatch: '**/*.pw.ts',
  forbidOnly: true,
  reporter: process.env.CI ? './rapport.ts' : 'list',
  use: { baseURL },
  projects: ['chrome', 'msedge'].map(channel => ({ name: channel, use: { channel } })),
  webServer: [
    {
      command: '../node_modules/.bin/vite .. --host 127.0.0.1 --port 4175 --strictPort',
      url: 'http://127.0.0.1:4175/e2e/auth/',
    },
    {
      command: 'npm --prefix .. run build && ../node_modules/.bin/vite preview .. --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
      url: baseURL,
    },
    {
      command: 'npm --prefix .. run build:recette && ../node_modules/.bin/vite preview recette --host 127.0.0.1 --port 4174 --strictPort --bypass-lock',
      url: 'http://127.0.0.1:4174/',
    },
  ],
})
