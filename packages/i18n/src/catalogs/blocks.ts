import { defineCatalog } from '../catalog.ts';

export const blocks = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it'],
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
  },
});
