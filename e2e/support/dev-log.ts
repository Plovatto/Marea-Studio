import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';

const LOG_DIR = fileURLToPath(new URL('../.logs/', import.meta.url));

export const STUDIO_LOG = `${LOG_DIR}studio.log`;
export const SITES_LOG = `${LOG_DIR}sites.log`;

export function prepareLogs() {
  mkdirSync(LOG_DIR, { recursive: true });
}

const readStudioLog = () => readFile(STUDIO_LOG, 'utf8');

export const readSitesLog = () => readFile(SITES_LOG, 'utf8');

export async function studioLogLength() {
  return (await readStudioLog()).length;
}

const CODE_DIGITS = /(?<!\d)\d{8}(?!\d)/;

export async function loginCodeAfter(offset: number) {
  let code: string | undefined;
  await expect
    .poll(async () => {
      const lines = (await readStudioLog()).slice(offset).split('\n');
      const email = lines.find((line) => line.includes('[dev e-mail]'));
      code = email ? CODE_DIGITS.exec(email)?.[0] : undefined;
      return code;
    })
    .toBeDefined();
  if (!code) throw new Error('no sign-in code in the studio log');
  return code;
}
