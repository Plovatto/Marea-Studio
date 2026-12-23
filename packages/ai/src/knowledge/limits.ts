export const CANNOT_REASONS = ['custom_code', 'not_available', 'by_hand', 'whole_page'] as const;

type CannotReason = (typeof CANNOT_REASONS)[number];

const REASON_USES: Record<CannotReason, string> = {
  custom_code:
    'HTML, CSS, JavaScript, code of other services, embeds, iframes, pixels or analytics scripts',
  not_available:
    'what Marea Studio does not have: own domain, more than one page, blog, shopping cart, online booking, login for visitors, video, uploads by visitors, payments other than the plans of the owner in Asaas, sending e-mails or messages',
  by_hand:
    'what exists but only the owner can do: menu and logo, pictures, apps, links of buttons, dates of a countdown, removing a section, address, publishing, deleting',
  whole_page: 'a new site or a whole new page from a description',
};

export const REASON_LINES = CANNOT_REASONS.map((reason) => `${reason}: ${REASON_USES[reason]}.`);
