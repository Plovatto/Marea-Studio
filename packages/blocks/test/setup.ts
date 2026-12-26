import { provideAllSiteMessages } from '@marea/i18n';
import { beforeAll } from 'vitest';
import { preloadEveryPart } from '../src/parts.tsx';

provideAllSiteMessages();

beforeAll(preloadEveryPart);
