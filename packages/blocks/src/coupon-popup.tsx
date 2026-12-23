import type { CouponConfig, Language } from '@marea/schema';
import { useId, useRef, useState } from 'react';
import { translate } from './labels.ts';

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

export function couponVersion({ percent, code, trigger }: CouponConfig): string {
  let hash = FNV_OFFSET;
  for (const char of `${String(percent)}|${code}|${trigger}`) {
    hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), FNV_PRIME);
  }
  return (hash >>> 0).toString(36);
}

const formatPercent = (lang: Language, percent: number) =>
  new Intl.NumberFormat(lang, { style: 'percent' }).format(percent / 100);

type CopyState = 'idle' | 'copied' | 'failed';

function selectContents(node: HTMLElement) {
  const selection = window.getSelection();
  if (selection === null) return;
  const range = document.createRange();
  range.selectNodeContents(node);
  selection.removeAllRanges();
  selection.addRange(range);
}

function statusText(copy: CopyState, lang: Language, code: string): string {
  if (copy === 'copied') return translate(lang, 'coupon.copied', { code });
  if (copy === 'failed') return translate(lang, 'coupon.copyFailed');
  return '';
}

interface CouponPopupProps {
  config: CouponConfig;
  lang: Language;
  preview: boolean;
  onClose: () => void;
}

export function CouponPopup({ config, lang, preview, onClose }: Readonly<CouponPopupProps>) {
  const titleId = useId();
  const codeNode = useRef<HTMLElement>(null);
  const [copy, setCopy] = useState<CopyState>('idle');
  const copyCode = async () => {
    setCopy('idle');
    try {
      await navigator.clipboard.writeText(config.code);
      setCopy('copied');
    } catch {
      if (codeNode.current !== null) selectContents(codeNode.current);
      setCopy('failed');
    }
  };
  return (
    <div className="mb-coupon" role="dialog" aria-labelledby={titleId} tabIndex={-1}>
      <div className="mb-coupon-body">
        <p id={titleId} className="mb-coupon-title">
          {translate(lang, 'coupon.title', { percent: formatPercent(lang, config.percent) })}
        </p>
        <p className="mb-coupon-text">{translate(lang, 'coupon.text')}</p>
        <p className="mb-coupon-label">{translate(lang, 'coupon.codeLabel')}</p>
        <code className="mb-coupon-code" ref={codeNode}>
          {config.code}
        </code>
        <button
          type="button"
          className="mb-coupon-copy"
          disabled={preview}
          onClick={() => {
            void copyCode();
          }}
        >
          {translate(lang, 'coupon.copy')}
        </button>
        <p className="mb-coupon-status" role="status">
          {statusText(copy, lang, config.code)}
        </p>
      </div>
      <button
        type="button"
        className="mb-coupon-close"
        aria-label={translate(lang, 'coupon.close')}
        disabled={preview}
        onClick={onClose}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M3 3l10 10M13 3L3 13" />
        </svg>
      </button>
    </div>
  );
}
