import dotenv from 'dotenv';
import path from 'path';
import { FakeOpenAI } from './fakeOpenAI';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env') });

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.PORT = '3002'; // Use different port for tests

// With no DATABASE_URL, use a throwaway in-memory SQLite database
process.env.SQLITE_DB_PATH = ':memory:';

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
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
].forEach(name => {
  process.env[name] = '';
});

// Replace the OpenAI client everywhere. See fakeOpenAI.ts for how to queue responses.
jest.mock('openai', () => ({ __esModule: true, default: FakeOpenAI }));

// Disable console.log during tests (comment out to see logs)
// global.console.log = jest.fn();
// global.console.error = jest.fn();

