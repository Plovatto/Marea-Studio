import { z } from 'zod';

const VERSION = 'v1';
const IV_BYTES = 12;
const BASE64_URL = /^[A-Za-z0-9_-]+$/;
const BASE64 = /^[A-Za-z0-9+/]{43}=$/;

export const masterKeySchema = z.string().regex(BASE64);

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function fromBase64Url(value: string) {
  if (!BASE64_URL.test(value)) return null;
  const padded = value
    .replaceAll('-', '+')
    .replaceAll('_', '/')
    .padEnd(Math.ceil(value.length / 4) * 4, '=');
  try {
    return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

async function importKey(masterKey: string) {
  const raw = Uint8Array.from(atob(masterKeySchema.parse(masterKey)), (char) => char.charCodeAt(0));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function encryptSecret(masterKey: string, plaintext: string, binding: string) {
  const key = await importKey(masterKey);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const sealed = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(binding) },
    key,
    encoder.encode(plaintext),
  );
  return `${VERSION}.${toBase64Url(iv)}.${toBase64Url(new Uint8Array(sealed))}`;
}

export async function decryptSecret(masterKey: string, stored: string, binding: string) {
  const [version, ivPart, sealedPart, ...rest] = stored.split('.');
  const iv = ivPart ? fromBase64Url(ivPart) : null;
  const sealed = sealedPart ? fromBase64Url(sealedPart) : null;
  if (version !== VERSION || rest.length > 0 || iv?.length !== IV_BYTES || !sealed) return null;
  try {
    const opened = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: encoder.encode(binding) },
      await importKey(masterKey),
      sealed,
    );
    return new TextDecoder().decode(opened);
  } catch {
    return null;
  }
}
