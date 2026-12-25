import type { AppId } from '@marea/schema';
import type { ReactNode } from 'react';
import { Icon } from './view-controls.tsx';

export const APP_ICONS: Record<AppId, ReactNode> = {
  plans: (
    <Icon size={20}>
      <rect x="2" y="5" width="20" height="14" rx="3" />
      <path d="M2 10h20M6 15h4" />
    </Icon>
  ),
  location: (
    <Icon size={20}>
      <path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z" />
      <circle cx="12" cy="9" r="2.5" />
    </Icon>
  ),
  contact_form: (
    <Icon size={20}>
      <circle cx="12" cy="12" r="4" />
      <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />
    </Icon>
  ),
  mailing_list: (
    <Icon size={20}>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m4 7 8 6 8-6" />
    </Icon>
  ),
  testimonial_requests: (
    <Icon size={20}>
      <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
    </Icon>
  ),
  booking: (
    <Icon size={20}>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </Icon>
  ),
  translation: (
    <Icon size={20}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </Icon>
  ),
  whatsapp: (
    <Icon size={20}>
      <path d="M4 20l1.3-3.9A8 8 0 1 1 8 18.8L4 20Z" />
    </Icon>
  ),
  cookie_notice: (
    <Icon size={20}>
      <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z" />
    </Icon>
  ),
  coupon: (
    <Icon size={20}>
      <path d="M3 12V4h8l10 10-8 8L3 12Z" />
      <circle cx="7.5" cy="8.5" r="1.5" />
    </Icon>
  ),
  statistics: (
    <Icon size={20}>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </Icon>
  ),
};
