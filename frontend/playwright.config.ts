import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { defineConfig, type PlaywrightTestConfig } from '@playwright/test';

/** Set after a deploy, to run the @live tests against the real app instead of a local copy. */
const liveSite = process.env.LIVE_SITE_URL;

const FAKE_AI_PORT = 3002;

const localServers = (): PlaywrightTestConfig['webServer'] => {
  const dataFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'archive-browser-tests-'));
  // Never reuse a running server: it could be using a real database or a paid API key.
  const reuseExistingServer = false;
  return [
    { command: 'node e2e/fakeOpenAI.mjs', port: FAKE_AI_PORT, env: { PORT: String(FAKE_AI_PORT) }, reuseExistingServer },
    {
      command: 'npm start',
      cwd: '../backend',
      url: 'http://localhost:3001/api/health',
      reuseExistingServer,
      env: {
        PORT: '3001',
        AUTH_MODE: 'local',
        LOCAL_DATABASE_PATH: path.join(dataFolder, 'postgres'),
        OPENAI_API_KEY: 'fake',
        OPENAI_BASE_URL: `http://localhost:${FAKE_AI_PORT}/v1`,
        // Empty, so that backend/.env cannot fill them in with real services
        DATABASE_URL: '',
        SUPABASE_URL: '',
        SUPABASE_SERVICE_ROLE_KEY: '',
        PEXELS_API_KEY: '',
        SERPAPI_KEY: '',
        ETSY_API_KEY: '',
      },
    },
    { command: 'npm start', url: 'http://localhost:3000/health', env: { PORT: '3000' }, reuseExistingServer },
  ];
};

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  grep: liveSite ? /@live/ : undefined,
  // The live app is reached over the internet, so one slow answer should not fail a deploy
  retries: liveSite ? 1 : 0,
  expect: { timeout: liveSite ? 20_000 : 5_000 },
  timeout: liveSite ? 120_000 : 30_000,
  use: { baseURL: liveSite ?? 'http://localhost:3000' },
  webServer: liveSite ? undefined : localServers(),
});
