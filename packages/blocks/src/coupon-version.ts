import type { CouponConfig } from '@marea/schema';

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

export function couponVersion({ percent, code, trigger }: CouponConfig): string {
  let hash = FNV_OFFSET;
  for (const char of `${String(percent)}|${code}|${trigger}`) {
    hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), FNV_PRIME);
  }
  return (hash >>> 0).toString(36);
}
