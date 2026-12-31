import { defineCatalog } from '../catalog.ts';

export const legalLinks = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh-Hans'],
  messages: {
    'pt-BR': {
      termsLink: 'Termos de uso',
      privacyLink: 'Política de privacidade',
    },
    en: {
      termsLink: 'Terms of use',
      privacyLink: 'Privacy policy',
    },
    es: {
      termsLink: 'Términos de uso',
      privacyLink: 'Política de privacidad',
    },
    fr: {
      termsLink: "Conditions d'utilisation",
      privacyLink: 'Politique de confidentialité',
    },
    de: {
      termsLink: 'Nutzungsbedingungen',
      privacyLink: 'Datenschutzerklärung',
    },
    it: {
      termsLink: "Termini d'uso",
      privacyLink: 'Informativa sulla privacy',
    },
    nl: {
      termsLink: 'Gebruiksvoorwaarden',
      privacyLink: 'Privacybeleid',
    },
    pl: {
      termsLink: 'Regulamin',
      privacyLink: 'Polityka prywatności',
    },
    tr: {
      termsLink: 'Kullanım koşulları',
      privacyLink: 'Gizlilik politikası',
    },
    ja: {
      termsLink: '利用規約',
      privacyLink: 'プライバシーポリシー',
    },
    ko: {
      termsLink: '이용약관',
      privacyLink: '개인정보 처리방침',
    },
    'zh-Hans': {
      termsLink: '使用条款',
      privacyLink: '隐私政策',
    },
  },
});
