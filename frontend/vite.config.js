import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import process from 'node:process';

const proxy = {
  '/api': { target: process.env.MOMENTUM_API || 'http://127.0.0.1:5000', changeOrigin: true },
};
export default defineConfig({ plugins: [react()], server: { proxy }, preview: { proxy } });
