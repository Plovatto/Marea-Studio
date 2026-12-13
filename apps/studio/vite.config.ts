import { appViteConfig } from '@marea/worker-kit/vite';
import tailwindcss from '@tailwindcss/vite';

export default appViteConfig(5173, [tailwindcss()]);
