import { isPrivacyUrl, type CookieNoticeConfig, type Language } from '@marea/schema';
import { translate } from './labels.ts';

interface CookieNoticeProps {
  config: CookieNoticeConfig;
  lang: Language;
  preview: boolean;
  onAccept: () => void;
}

export function CookieNotice({ config, lang, preview, onAccept }: Readonly<CookieNoticeProps>) {
  const privacy = config.privacyUrl !== '' && isPrivacyUrl(config.privacyUrl);
  return (
    <section
      className="mb-notice"
      data-position={config.position}
      aria-label={translate(lang, 'notice.label')}
    >
      <p>{translate(lang, 'notice.text')}</p>
      <div className="mb-notice-actions">
        {privacy ? (
          <a href={config.privacyUrl} rel="noopener noreferrer">
            {translate(lang, 'notice.privacy')}
          </a>
        ) : null}
        <button type="button" disabled={preview} onClick={onAccept}>
          {translate(lang, 'notice.accept')}
        </button>
      </div>
    </section>
  );
}
