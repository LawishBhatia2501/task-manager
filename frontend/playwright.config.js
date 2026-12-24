import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const baseURL = 'http://127.0.0.1:4312';
const db = 'taskflow_browser_' + randomUUID();
process.env.TASKFLOW_TEST_DB = db;
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 45000,
  globalTeardown: process.env.TEST_POSTGRES_URL ? undefined : './e2e/cleanup.js',
  use: {
    baseURL,
    actionTimeout: 6000,
    launchOptions: { executablePath: existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined },
  },
  webServer: {
    command: 'node ../backend/src/server.js --web',
    url: baseURL + '/api/health',
    env: {
      PORT: '4312',
      NODE_ENV: 'test',
      MONGODB_URI: process.env.TEST_POSTGRES_URL ? '' : 'mongodb://127.0.0.1:27018/' + db,
      DATABASE_URL: process.env.TEST_POSTGRES_URL || '',
      JWT_SECRET: randomUUID(),
    },
  },
});
