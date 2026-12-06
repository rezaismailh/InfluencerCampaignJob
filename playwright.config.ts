import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:3210',
    viewport: { width: 390, height: 844 },
  },
  webServer: {
    command: 'npm run start -- --port 3210',
    url: 'http://127.0.0.1:3210',
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...process.env,
      DATA_DRIVER: 'memory',
      ADMIN_EMAILS: 'admin@tali.test',
      E2E_ADMIN_CODE: '424242',
      SESSION_SECRET: 'e2e-session-secret-value',
      NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3210',
    },
  },
});
