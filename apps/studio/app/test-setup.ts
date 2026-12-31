import { preloadEveryPart } from '@marea/blocks';
import { provideAllSiteMessages } from '@marea/i18n/site';
import { beforeAll } from 'vitest';

provideAllSiteMessages();

beforeAll(preloadEveryPart);
