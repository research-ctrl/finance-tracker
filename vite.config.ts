import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Keep the build light (the maintainer's machine has limited RAM):
// split the heavy charting library into its own chunk.
export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          recharts: ['recharts'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
});
