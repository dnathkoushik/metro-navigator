import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Two pages: the rider app and the admin dashboard. Without this, `vite build`
// left admin.html out of dist/.
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        admin: fileURLToPath(new URL('./admin.html', import.meta.url)),
      },
    },
  },
});
