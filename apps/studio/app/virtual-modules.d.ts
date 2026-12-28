declare module 'virtual:marea-messages' {
  export const LOCALES: readonly string[];
  export function loadLocaleMessages(locale: string): Promise<void>;
}
