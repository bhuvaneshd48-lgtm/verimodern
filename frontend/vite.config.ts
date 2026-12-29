import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Store Vite pre-bundle cache outside OneDrive to avoid EPERM file locks
  cacheDir: path.join(os.tmpdir(), 'vite-verimodern'),
  server: {
    port: 5174,
    host: true,
    fs: {
      allow: [path.resolve(__dirname, '..')],
    },
  },
  build: {
    target: 'es2020',
    sourcemap: false,
  },
});
