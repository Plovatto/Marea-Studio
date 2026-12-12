import { defineCatalog } from '../catalog.ts';

export const blocks = defineCatalog({
  locales: ['pt-BR', 'en', 'es', 'fr', 'de', 'it'],
  messages: {
    'pt-BR': { 'pricing.onRequest': 'Sob consulta' },
    en: { 'pricing.onRequest': 'On request' },
    es: { 'pricing.onRequest': 'A consultar' },
    fr: { 'pricing.onRequest': 'Sur devis' },
    de: { 'pricing.onRequest': 'Auf Anfrage' },
    it: { 'pricing.onRequest': 'Su richiesta' },
  },
});
