import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: './src/__tests__/dialogSetup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
    // Tests stub fetch; this address is never contacted
    env: { VITE_API_URL: 'http://api.test' },
    unstubGlobals: true,
  },
});
