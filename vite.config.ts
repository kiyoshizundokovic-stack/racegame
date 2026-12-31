import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // サブパス配下(GitHub Pages など)でも動くように相対パスで出力する
  base: './',
  plugins: [react()],
});
