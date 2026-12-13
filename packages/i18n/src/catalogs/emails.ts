import { defineCatalog } from '../catalog.ts';

export const emails = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it'],
  messages: {
    'pt-BR': {
      loginCodeSubject: 'Seu código de acesso ao Marea Studio',
      loginCodeText:
        'Seu código é {code}. Ele vale por 5 minutos. Se você não pediu, ignore este e-mail.',
    },
    en: {
      loginCodeSubject: 'Your Marea Studio sign-in code',
      loginCodeText:
        'Your code is {code}. It is valid for 5 minutes. If you did not ask for it, ignore this e-mail.',
    },
    es: {
      loginCodeSubject: 'Tu código de acceso a Marea Studio',
      loginCodeText:
        'Tu código es {code}. Vale por 5 minutos. Si no lo pediste, ignora este correo.',
    },
    fr: {
      loginCodeSubject: 'Votre code de connexion Marea Studio',
      loginCodeText:
        "Votre code est {code}. Il est valable 5 minutes. Si vous ne l'avez pas demandé, ignorez cet e-mail.",
    },
    de: {
      loginCodeSubject: 'Ihr Anmeldecode für Marea Studio',
      loginCodeText:
        'Ihr Code ist {code}. Er ist 5 Minuten gültig. Falls Sie ihn nicht angefordert haben, ignorieren Sie diese E-Mail.',
    },
    it: {
      loginCodeSubject: 'Il tuo codice di accesso a Marea Studio',
      loginCodeText:
        'Il tuo codice è {code}. È valido per 5 minuti. Se non lo hai richiesto, ignora questa e-mail.',
    },
  },
});
