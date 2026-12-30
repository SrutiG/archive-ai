import dotenv from 'dotenv';
import path from 'path';
import { FakeOpenAI } from './fakeOpenAI';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env') });

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.PORT = '3002'; // Use different port for tests

// With no DATABASE_URL, use a throwaway in-memory database
process.env.LOCAL_DATABASE_PATH = 'memory://';

// On a PostgreSQL server, all test files count towards the same daily limit, and together they pass the usual one
process.env.PAID_CALLS_PER_DAY = '100000';

// Never call paid or external services from tests, even if backend/.env has real keys.
// Empty strings (not delete) because dotenv does not overwrite variables that are set.
[
  'OPENAI_API_KEY',
  'PEXELS_API_KEY',
  'SERPAPI_KEY',
  'GOOGLE_SEARCH_API_KEY',
  'GOOGLE_SEARCH_ENGINE_ID',
  'ETSY_API_KEY',
  'RAKUTEN_APPLICATION_ID',
  'SENTRY_DSN',
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
].forEach(name => {
  process.env[name] = '';
});

// Replace the OpenAI client everywhere. See fakeOpenAI.ts for how to queue responses.
jest.mock('openai', () => ({ __esModule: true, default: FakeOpenAI }));
