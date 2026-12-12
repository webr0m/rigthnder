import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  root: 'admin',
  base: '/admin/',
  plugins: [react()],
  build: { outDir: '../admin-dist', emptyOutDir: true, sourcemap: false },
  server: {
    host: '127.0.0.1',
    port: 5174,
    proxy: { '/api': process.env.API_PROXY_URL || 'http://127.0.0.1:3000' },
  },
});
