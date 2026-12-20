import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
    server: {
        port: 5173,
        strictPort: false,
    },
    build: {
        rollupOptions: {
            input: {
                index: resolve(__dirname, 'index.html'),
                login: resolve(__dirname, 'login.html'),
                register: resolve(__dirname, 'register.html'),
                creatorStudio: resolve(__dirname, 'creator-studio.html'),
            },
        },
    },
});
