import { languageCookie } from '@marea/schema/values';
import type { Language, SwitcherView } from '@marea/schema';

const remember = (language: Language) => {
  document.cookie = languageCookie(language);
};

export function LanguageSwitcher({ view }: Readonly<{ view: SwitcherView }>) {
  return (
    <nav className="mb-switcher" data-position={view.position} aria-label={view.label}>
      {view.items.map((item) => (
        <a
          key={item.language}
          href={item.href}
          lang={item.language}
          hrefLang={item.language}
          aria-current={item.language === view.current ? 'true' : undefined}
          onClick={() => {
            remember(item.language);
          }}
        >
          {item.name}
        </a>
      ))}
    </nav>
  );
}
