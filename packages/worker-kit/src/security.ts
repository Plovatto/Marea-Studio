export interface SecurityOptions {
  scripts?: readonly string[];
  frames?: readonly string[];
  connects?: readonly string[];
  images?: readonly string[];
  frameAncestors?: readonly string[];
  forms?: readonly string[];
  styles?: readonly string[];
  development?: boolean;
  inlineScripts?: false;
  referrerPolicy?: string;
}

function policy(nonce: string, options: SecurityOptions) {
  const {
    scripts = [],
    frames = [],
    connects = [],
    images = [],
    forms = [],
    styles = [],
    frameAncestors = [],
    development = false,
  } = options;
  const production = options.inlineScripts === false ? [] : [`'nonce-${nonce}'`];
  const inline = development ? ["'unsafe-inline'"] : production;
  return [
    ["default-src 'none'"],
    ["script-src 'self'", ...inline, ...scripts],
    ["style-src 'self'", ...(development ? ["'unsafe-inline'"] : styles)],
    ["connect-src 'self'", ...(development ? ['ws:'] : []), ...connects],
    ["img-src 'self' data:", ...images],
    ["font-src 'self'"],
    ...(frames.length > 0 ? [['frame-src', ...frames]] : []),
    ["form-action 'self'", ...forms],
    frameAncestors.length > 0 ? ['frame-ancestors', ...frameAncestors] : ["frame-ancestors 'none'"],
    ["base-uri 'none'"],
  ]
    .map((directive) => directive.join(' '))
    .join('; ');
}

export type SecurityPicker = (request: Request, headers: Headers) => SecurityOptions;

export function withSecurityHeaders(
  response: Response,
  nonce: string,
  options: SecurityOptions = {},
): Response {
  const secured = new Response(response.body, response);
  secured.headers.set('content-security-policy', policy(nonce, options));
  secured.headers.set('x-content-type-options', 'nosniff');
  if (options.frameAncestors?.length) secured.headers.delete('x-frame-options');
  else secured.headers.set('x-frame-options', 'DENY');
  secured.headers.set('referrer-policy', options.referrerPolicy ?? 'same-origin');
  secured.headers.set('strict-transport-security', 'max-age=31536000; includeSubDomains');
  return secured;
}
