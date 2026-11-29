import { defineConfig } from 'vite';

export default defineConfig({
  // Absolute base for Vercel / root hosting; relative './' breaks some asset paths under SPA routes
  base: '/',
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  build: {
    outDir: 'dist',
    target: 'es2022',
  },
});
