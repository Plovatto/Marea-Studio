import { SUBSCRIBER_LIMITS } from '@marea/schema/values';
import { Text } from './text.tsx';

interface LiveNewsletter {
  email: string;
  agreed: boolean;
  emailInvalid: boolean;
  consentInvalid: boolean;
  disabled: boolean;
  labels: { invalidEmail: string; consentMissing: string };
  onEmail: (value: string) => void;
  onAgreed: (value: boolean) => void;
}

interface FieldsProps {
  sectionId: string;
  consent: string;
  live?: LiveNewsletter | undefined;
  emailLabel: string;
}

export const emailControlId = (sectionId: string) => `${sectionId}-email`;

export const consentControlId = (sectionId: string) => `${sectionId}-consent`;

export function NewsletterFields({ sectionId, consent, live, emailLabel }: Readonly<FieldsProps>) {
  const emailWrong = live?.emailInvalid === true;
  const consentWrong = live?.consentInvalid === true;
  const emailId = emailControlId(sectionId);
  const consentId = consentControlId(sectionId);
  return (
    <fieldset className="mb-contact-fields" disabled={live?.disabled ?? true}>
      <div className="mb-contact-field">
        <label className="mb-contact-label" htmlFor={emailId}>
          {emailLabel}
          <span aria-hidden="true"> *</span>
        </label>
        <input
          className="mb-contact-input"
          id={emailId}
          name={emailId}
          type="email"
          autoComplete="email"
          required
          aria-invalid={emailWrong || undefined}
          aria-describedby={emailWrong ? `${emailId}-error` : undefined}
          {...(live
            ? {
                maxLength: SUBSCRIBER_LIMITS.email,
                value: live.email,
                onChange: (event: { target: { value: string } }) => {
                  live.onEmail(event.target.value);
                },
              }
            : {})}
        />
        {emailWrong ? (
          <p className="mb-contact-error" id={`${emailId}-error`}>
            {live.labels.invalidEmail}
          </p>
        ) : null}
      </div>
      <div className="mb-contact-field">
        <div className="mb-newsletter-consent">
          <input
            id={consentId}
            name={consentId}
            type="checkbox"
            required
            aria-invalid={consentWrong || undefined}
            aria-describedby={consentWrong ? `${consentId}-error` : undefined}
            {...(live
              ? {
                  checked: live.agreed,
                  onChange: (event: { target: { checked: boolean } }) => {
                    live.onAgreed(event.target.checked);
                  },
                }
              : {})}
          />
          <label htmlFor={consentId}>
            <Text as="span" value={consent} mark={{ field: 'consent' }} />
          </label>
        </div>
        {consentWrong ? (
          <p className="mb-contact-error" id={`${consentId}-error`}>
            {live.labels.consentMissing}
          </p>
        ) : null}
      </div>
    </fieldset>
  );
}
