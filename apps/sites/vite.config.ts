import { appViteConfig } from '@marea/worker-kit/vite';
import { mergeConfig } from 'vite';

export default mergeConfig(appViteConfig(5174), {
  optimizeDeps: { entries: ['client/*.{ts,tsx}'] },
});
