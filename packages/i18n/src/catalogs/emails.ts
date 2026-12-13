import { defineCatalog } from '../catalog.ts';

export const emails = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh-Hans'],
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
    nl: {
      loginCodeSubject: 'Je inlogcode voor Marea Studio',
      loginCodeText:
        'Je code is {code}. Hij is 5 minuten geldig. Heb je er niet om gevraagd, negeer dan deze e-mail.',
    },
    pl: {
      loginCodeSubject: 'Twój kod logowania do Marea Studio',
      loginCodeText:
        'Twój kod to {code}. Jest ważny przez 5 minut. Jeśli nie prosisz o kod, zignoruj tę wiadomość.',
    },
    tr: {
      loginCodeSubject: 'Marea Studio giriş kodunuz',
      loginCodeText:
        'Kodunuz {code}. 5 dakika geçerlidir. Siz istemediyseniz bu e-postayı dikkate almayın.',
    },
    ja: {
      loginCodeSubject: 'Marea Studio のログインコード',
      loginCodeText:
        'コードは {code} です。有効期間は5分です。お心当たりがない場合は、このメールを無視してください。',
    },
    ko: {
      loginCodeSubject: 'Marea Studio 로그인 코드',
      loginCodeText:
        '코드는 {code}입니다. 5분 동안 유효합니다. 요청하지 않았다면 이 이메일을 무시하세요.',
    },
    'zh-Hans': {
      loginCodeSubject: '你的 Marea Studio 登录验证码',
      loginCodeText: '你的验证码是 {code}，5 分钟内有效。如果不是你本人操作，请忽略此邮件。',
    },
  },
});
