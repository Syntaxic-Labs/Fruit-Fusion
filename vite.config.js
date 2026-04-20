import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  publicDir: false, // Prevent copying of public assets to dist in library mode
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.js'),
      name: 'SyntaxicFruitFusion',
      fileName: (format) => `syntaxic-fruit-fusion.${format}.js`,
    },
    rollupOptions: {
      // make sure to externalize deps that shouldn't be bundled
      // into your library
      external: ['react', 'react-dom', 'matter-js'],
      output: {
        // Provide global variables to use in the UMD build
        // for externalized deps
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          'matter-js': 'Matter'
        },
      },
    },
  },
});
