import { createTranslator, studio, translateError, type Locale } from '@marea/i18n';
import { useId, useState } from 'react';
import type { PostFailure } from '../../../lib/post-json.ts';
import type { ImageUse, UploadImage } from './image-upload.ts';

const t = createTranslator(studio);

const ACCEPT = 'image/png,image/jpeg,image/webp';

export const failureText = (locale: Locale, failure: PostFailure) =>
  failure.type === 'refused'
    ? translateError(locale, failure.error, failure.params)
    : t(locale, 'signedOutNotice');

interface ImageUploadFieldProps {
  locale: Locale;
  label: string;
  use: ImageUse;
  upload: UploadImage;
  onUploaded: (key: string) => void;
  announce: (message: string) => void;
}

export function ImageUploadField({
  locale,
  label,
  use,
  upload,
  onUploaded,
  announce,
}: Readonly<ImageUploadFieldProps>) {
  const hintId = useId();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<PostFailure | null>(null);

  const send = async (file: File) => {
    setBusy(true);
    setFailure(null);
    const result = await upload(file, use);
    setBusy(false);
    if (result.type === 'uploaded') {
      onUploaded(result.key);
      announce(t(locale, 'imageUploaded'));
    } else {
      setFailure(result);
    }
  };

  return (
    <div className="grid gap-1.5">
      <label
        aria-busy={busy}
        className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[11px] border-[1.5px] border-dashed border-line-strong bg-surface px-3 text-center text-[13px] font-semibold text-actx hover:bg-s3 aria-busy:cursor-wait has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
      >
        {busy ? t(locale, 'imageUploading') : label}
        <input
          type="file"
          accept={ACCEPT}
          className="sr-only"
          aria-describedby={hintId}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file && !busy) void send(file);
          }}
        />
      </label>
      <p id={hintId} className="text-xs text-muted">
        {t(locale, 'imageFormats')}
      </p>
      <p role="status" className="sr-only">
        {busy ? t(locale, 'imageUploading') : ''}
      </p>
      {failure ? (
        <p role="alert" className="text-xs text-er">
          {failureText(locale, failure)}
        </p>
      ) : null}
    </div>
  );
}
