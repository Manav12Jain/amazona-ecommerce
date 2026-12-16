import { defineConfig, transformWithEsbuild } from 'vite';

export default defineConfig({
  plugins: [{
    name: 'existing-jsx-files',
    enforce: 'pre',
    transform(source, id) {
      if (!/\/src\/.*\.js$/.test(id)) return;
      return transformWithEsbuild(source, id, { loader: 'jsx', jsx: 'automatic' });
    },
  }],
  optimizeDeps: { esbuildOptions: { loader: { '.js': 'jsx' } } },
  server: {
    port: 3000, strictPort: true, host: '0.0.0.0',
    proxy: {
      '/api': 'http://127.0.0.1:5000',
      '/uploads': 'http://127.0.0.1:5000',
      '/socket.io': { target: 'http://127.0.0.1:5000', ws: true },
    },
  },
  build: {
    outDir: process.env.BUILD_PATH || 'build',
    rollupOptions: { output: { manualChunks: {
      react: ['react', 'react-dom', 'react-router-dom', 'react-redux'],
    } } },
  },
  test: { pool: 'threads', globals: true, environment: 'jsdom', maxWorkers: 2 },
});
