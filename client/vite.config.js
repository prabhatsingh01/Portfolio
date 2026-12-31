import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const api = `http://localhost:${process.env.API_PORT || 5000}`;

export default defineConfig({
  plugins: [react()],
  // Small fonts must stay separate files: the security policy does not allow data: fonts.
  build: { assetsInlineLimit: 0 },
  server: { port: 5173, proxy: { '/api': api, '/uploads': api, '/robots.txt': api, '/sitemap.xml': api } },
});
