import { defineCatalog } from '../catalog.ts';

export const blocks = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh-Hans'],
  messages: {
    'pt-BR': {
      'pricing.onRequest': 'Sob consulta',
      'pricing.perMonth': '/mês',
      'pricing.perYear': '/ano',
      'pricing.mostPopular': 'Mais escolhido',
    },
    en: {
      'pricing.onRequest': 'On request',
      'pricing.perMonth': '/mo',
      'pricing.perYear': '/yr',
      'pricing.mostPopular': 'Most popular',
    },
    es: {
      'pricing.onRequest': 'A consultar',
      'pricing.perMonth': '/mes',
      'pricing.perYear': '/año',
      'pricing.mostPopular': 'Más elegido',
    },
    fr: {
      'pricing.onRequest': 'Sur devis',
      'pricing.perMonth': '/mois',
      'pricing.perYear': '/an',
      'pricing.mostPopular': 'Le plus choisi',
    },
    de: {
      'pricing.onRequest': 'Auf Anfrage',
      'pricing.perMonth': '/Monat',
      'pricing.perYear': '/Jahr',
      'pricing.mostPopular': 'Am beliebtesten',
    },
    it: {
      'pricing.onRequest': 'Su richiesta',
      'pricing.perMonth': '/mese',
      'pricing.perYear': '/anno',
      'pricing.mostPopular': 'Il più scelto',
    },
    nl: {
      'pricing.onRequest': 'Op aanvraag',
      'pricing.perMonth': '/mnd',
      'pricing.perYear': '/jr',
      'pricing.mostPopular': 'Meest gekozen',
    },
    pl: {
      'pricing.onRequest': 'Na zapytanie',
      'pricing.perMonth': '/mies.',
      'pricing.perYear': '/rok',
      'pricing.mostPopular': 'Najczęściej wybierany',
    },
    tr: {
      'pricing.onRequest': 'Teklif alın',
      'pricing.perMonth': '/ay',
      'pricing.perYear': '/yıl',
      'pricing.mostPopular': 'En çok tercih edilen',
    },
    ja: {
      'pricing.onRequest': 'お問い合わせ',
      'pricing.perMonth': '/月',
      'pricing.perYear': '/年',
      'pricing.mostPopular': '一番人気',
    },
    ko: {
      'pricing.onRequest': '별도 문의',
      'pricing.perMonth': '/월',
      'pricing.perYear': '/년',
      'pricing.mostPopular': '가장 인기',
    },
    'zh-Hans': {
      'pricing.onRequest': '价格面议',
      'pricing.perMonth': '/月',
      'pricing.perYear': '/年',
      'pricing.mostPopular': '最受欢迎',
    },
  },
});
