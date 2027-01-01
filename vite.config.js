import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    server: {
      host: 'localhost',
      watch: { ignored: ['**/.dashboard-runtime.local/**', '**/.mongodb/**'] },
      fs: {
        deny: [
          '.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**',
          '**/.dashboard-runtime.local/**', '**/.mongodb/**', '**/gateway-secrets.h',
        ],
      },
      proxy: { '/api': { target: `http://127.0.0.1:${process.env.PORT || env.PORT || 3000}` } },
    },
  };
});
