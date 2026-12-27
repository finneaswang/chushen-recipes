import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 使用相对路径，便于部署到 GitHub Pages 等子路径下
export default defineConfig({
  base: './',
  plugins: [react()],
});
