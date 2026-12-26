import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify('test') },
  test: { include: ['tests/**/*.test.{ts,tsx}'], testTimeout: 60000, hookTimeout: 60000 },
});
