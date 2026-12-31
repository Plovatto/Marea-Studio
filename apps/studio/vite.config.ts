import { appViteConfig } from '@marea/worker-kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { studioLocaleSlices } from './locale-slices.plugin.ts';

export default appViteConfig(5173, [tailwindcss(), studioLocaleSlices()]);
