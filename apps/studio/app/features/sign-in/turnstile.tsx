import { SIGN_IN_ACTION, TURNSTILE_API } from '@marea/schema/check-protocol';
import { useEffect, useRef } from 'react';

interface TurnstileApi {
  render: (container: HTMLElement, options: { sitekey: string; action: string }) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

function turnstileScript() {
  const found = document.querySelector<HTMLScriptElement>(`script[src="${TURNSTILE_API}"]`);
  if (found) return found;
  const script = document.createElement('script');
  script.src = TURNSTILE_API;
  script.async = true;
  document.head.appendChild(script);
  return script;
}

export function Turnstile({ siteKey }: Readonly<{ siteKey: string }>) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let widgetId: string | undefined;
    const show = () => {
      if (container.current) {
        widgetId = window.turnstile?.render(container.current, {
          sitekey: siteKey,
          action: SIGN_IN_ACTION,
        });
      }
    };
    const script = window.turnstile ? undefined : turnstileScript();
    if (script) script.addEventListener('load', show);
    else show();
    return () => {
      script?.removeEventListener('load', show);
      if (widgetId) window.turnstile?.remove(widgetId);
    };
  }, [siteKey]);
  return <div ref={container} />;
}
