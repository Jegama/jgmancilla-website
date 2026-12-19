import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:9302';

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL,
    serviceWorkers: 'block',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  projects: [
    { name: 'api', testMatch: /chat-(api|limit)\.spec\.ts/ },
    { name: 'desktop', testIgnore: /chat-(api|limit)\.spec\.ts/, use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', testIgnore: /chat-(api|limit)\.spec\.ts/, use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: 'node --require ./tests/mock-gemini.cjs node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 9302',
    url: baseURL,
    env: { GEMINI_API_KEY: 'local-smoke-only', NEXT_TELEMETRY_DISABLED: '1' },
  },
});
