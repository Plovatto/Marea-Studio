import { provideAllSiteMessages } from '@marea/i18n/site';
import { beforeAll } from 'vitest';
import { preloadEveryPart } from '../src/parts.tsx';

provideAllSiteMessages();

beforeAll(preloadEveryPart);
