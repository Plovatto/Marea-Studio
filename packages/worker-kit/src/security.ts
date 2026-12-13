export interface SecurityOptions {
  scripts?: readonly string[];
  frames?: readonly string[];
  forms?: readonly string[];
  development?: boolean;
  inlineScripts?: false;
  referrerPolicy?: string;
}

function policy(nonce: string, options: SecurityOptions) {
  const { scripts = [], frames = [], forms = [], development = false } = options;
  const production = options.inlineScripts === false ? [] : [`'nonce-${nonce}'`];
  const inline = development ? ["'unsafe-inline'"] : production;
  return [
    ["default-src 'none'"],
    ["script-src 'self'", ...inline, ...scripts],
    ["style-src 'self'", ...(development ? ["'unsafe-inline'"] : [])],
    ["connect-src 'self'", ...(development ? ['ws:'] : [])],
    ["img-src 'self' data:"],
    ["font-src 'self'"],
    ...(frames.length > 0 ? [['frame-src', ...frames]] : []),
    ["form-action 'self'", ...forms],
    ["frame-ancestors 'none'"],
    ["base-uri 'none'"],
  ]
    .map((directive) => directive.join(' '))
    .join('; ');
}

export function withSecurityHeaders(
  response: Response,
  nonce: string,
  options: SecurityOptions = {},
): Response {
  const secured = new Response(response.body, response);
  secured.headers.set('content-security-policy', policy(nonce, options));
  secured.headers.set('x-content-type-options', 'nosniff');
  secured.headers.set('x-frame-options', 'DENY');
  secured.headers.set('referrer-policy', options.referrerPolicy ?? 'same-origin');
  secured.headers.set('strict-transport-security', 'max-age=31536000; includeSubDomains');
  return secured;
}
