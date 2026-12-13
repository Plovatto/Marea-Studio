import type { HttpClient } from '@marea/http';

export type SendEmail = (message: { to: string; subject: string; text: string }) => Promise<void>;

export function createResendSender(options: {
  apiKey: string;
  from: string;
  http: HttpClient;
}): SendEmail {
  return async (message) => {
    const response = await options.http('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${options.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ from: options.from, ...message }),
    });
    if (!response.ok) throw new Error(`e-mail provider answered ${String(response.status)}`);
  };
}

export function createDevSender(log: (line: string) => void): SendEmail {
  return (message) => {
    log(`[dev e-mail] ${message.text}`);
    return Promise.resolve();
  };
}
