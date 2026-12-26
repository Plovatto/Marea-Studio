import { preloadEveryPart } from '@marea/blocks';
import { beforeAll } from 'vitest';
import './i18n/site-messages.ts';

beforeAll(preloadEveryPart);
