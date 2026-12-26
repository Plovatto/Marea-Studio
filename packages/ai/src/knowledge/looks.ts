import type { OfferedEffect } from '../tools/style-tools.ts';

interface TradeLook {
  trade: string;
  effects: readonly OfferedEffect[];
  art?: string;
  avoid: string;
}

export const TRADE_LOOKS: readonly TradeLook[] = [
  {
    trade: 'beauty salon, nails, lashes',
    effects: ['soft-float', 'paper', 'clay'],
    art: 'flowers, sparkles',
    avoid: 'brutalist, neon',
  },
  {
    trade: 'barbershop',
    effects: ['mono-ink', 'outline-bold', 'brutalist'],
    avoid: 'pastel, flowers',
  },
  {
    trade: 'restaurant, bakery, cafe',
    effects: ['paper', 'desert', 'clay'],
    avoid: 'cold neon',
  },
  {
    trade: 'florist, gardens',
    effects: ['clay', 'paper', 'soft-float'],
    art: 'flowers on the edges, leaves',
    avoid: 'heavy dark',
  },
  {
    trade: 'fitness, gym',
    effects: ['btn-gradient', 'mesh-night', 'holo', 'btn-neon'],
    avoid: 'pastel clay',
  },
  {
    trade: 'yoga, wellness, spa',
    effects: ['mesh-soft', 'glass-clear', 'sky-day'],
    avoid: 'brutalist, confetti; only slow motion',
  },
  {
    trade: 'lawyer, accountant, consultant',
    effects: ['mono-ink', 'ocean', 'outline-bold', 'soft-float'],
    avoid: 'confetti, neon',
  },
  {
    trade: 'clinic, dentist, therapist',
    effects: ['sky-day', 'clay', 'glass-pill', 'mesh-soft'],
    avoid: 'dark and heavy',
  },
  {
    trade: 'photographer, designer, artist',
    effects: ['mono-ink', 'spotlight', 'outline-bold'],
    avoid: 'busy backgrounds',
  },
  {
    trade: 'tech, SaaS, startup',
    effects: ['aurora', 'mesh-night', 'glass-dark', 'neon-edge', 'btn-gradient'],
    avoid: 'paper',
  },
  {
    trade: 'kids, school, toys',
    effects: ['clay', 'soft-float', 'btn-pill'],
    art: 'stars, blobs',
    avoid: 'dark, hard edges',
  },
  {
    trade: 'wedding, events',
    effects: ['paper', 'soft-float', 'clay'],
    art: 'flowers, sparkles',
    avoid: 'brutalist',
  },
  {
    trade: 'pet shop, vet',
    effects: ['clay', 'soft-float', 'paper'],
    art: 'paw prints, blobs',
    avoid: 'neon',
  },
  {
    trade: 'music, DJ, nightlife',
    effects: ['aurora', 'mesh-night', 'holo', 'btn-neon', 'neon-edge'],
    avoid: 'paper',
  },
  {
    trade: 'real estate, architect',
    effects: ['mono-ink', 'glass-dark', 'spotlight', 'outline-bold'],
    avoid: 'confetti',
  },
  {
    trade: 'church, community, NGO',
    effects: ['sunset', 'sky-day', 'soft-float'],
    avoid: 'neon',
  },
  {
    trade: 'mechanic, construction',
    effects: ['brutalist', 'outline-bold', 'mono-ink'],
    avoid: 'flowers',
  },
  {
    trade: 'store, fashion',
    effects: ['holo', 'glass-pill', 'duo-edge', 'btn-gradient'],
    avoid: 'busy decorations',
  },
];

export const MOOD_LINES: readonly string[] = [
  'modern, clean, moderno, limpio, moderne: soft-float, mesh-soft, one accent.',
  'luxury, elegant, luxo, elegante, luxe, elegant: mono-ink, spotlight, glass-dark, a serif title font.',
  'fun, playful, divertido, alegre: candy, clay, btn-3d, round corners.',
  'cute, fofo, mignon: clay, a pastel palette, flowers or stars in two corners.',
  'tech, futuristic, tecnologico, futurista: aurora, neon-edge, mesh-night, btn-neon.',
  'natural, organic, organico: forest, paper, an earthy palette.',
  'glass, transparent, vidro, transparente: glass-clear over mesh-soft or aurora.',
  'retro: stripes-soft, brutalist hard shadows, a warm palette.',
  'minimalist, minimalista: outline-bold or soft-float, no decorations, one accent.',
  'bold, ousado: brutalist, a saturated accent.',
  'romantic, romantico: paper, soft-float, flowers, a serif title font.',
  'night, noturno: mesh-night, a neon night palette.',
];

export const STYLE_RULES: readonly string[] = [
  'Pick by the trade of the business first, then by the mood the owner says, then one hero effect for the page. Everything else stays calm.',
  'Prefer a gallery effect with apply_effect. Use set_style only when no effect fits. Use add_decoration only when nothing in the gallery matches the object that was asked for.',
  'Budget: at most 6 glass elements per page, one continuous animation per section, at most 12 decorations per page; 2 or 3 decorations are enough on most pages.',
  'Glass needs something behind it: a gradient or a photo. When the section background is flat, apply a background effect (mesh-soft, aurora, sunset...) before the glass.',
  'Text first: no decoration behind a paragraph. Decorations go on the corners and edges, or behind the title with opacity 40 or less. A section with a background effect, glass or any translucent surface draws no decoration at all, and add_decoration is refused there: use either one or the other on a section, and put flowers on sections with opaque cards (paper, clay, soft-float, outline-bold).',
  'One accent color, one neutral family and one shadow family per page. Do not mix neon with paper, nor aurora with pastel flowers.',
  'Light and dark themes both work: use soft for light pages and medium or strong for dark ones.',
  'Never apply more than one hero effect on the same screen, glass on a flat color, neon on a light background or animation on text that is read.',
  'Touch only the element or the section the owner named. Do not restyle what was not asked.',
  'Effects follow the theme: after set_theme, an effect made with apply_effect takes the new colors by itself. Only a part the owner changed by hand keeps its old colors. Never apply the effect again after a theme change and never tell the owner to.',
  'The owner can ask for something that is not allowed (custom CSS, a picture from a web address, a script): call cannot_do and offer the closest gallery effect.',
  'When apply_effect replaces a style the section already had, the owner is told after the change. Do not repeat it.',
];

export const STYLE_EXAMPLES: readonly string[] = [
  'Request "glass card" on the benefits section: apply_effect glass-clear soft on that section. If its background is flat, first apply_effect mesh-soft on the same section.',
  'Request "purple and pink gradient background" on a section: apply_effect purple-pink on that section.',
  'Request "flowers in the corners": two add_decoration calls on a section without a background effect or glass, anchors corner-tl and corner-br, size 24 to 34, opacity 50 to 70, art with colors accent and accent2, no paragraph covered.',
  'Request "neon button": apply_effect btn-neon on the section of that button. When that section is light, also apply_effect mesh-night on the same section and say so.',
  'Request "aurora section": apply_effect aurora on that section, and glass-dark on its cards when it has cards.',
  'Request "make it more elegant" with no section named: ask_clarification with the options of changing the whole page or only the first section; when the whole page is chosen, set_theme with a near-black or cream palette and a serif font, apply_effect spotlight on the hero and soft-float on the cards.',
  'Request "cuter": apply_effect clay on the cards, set_theme with a pastel palette and radius, two add_decoration stars on two corners.',
  'Request "remove that glow" about the button of one section: set_style with clear ["button"] on that section, nothing else.',
  'Request "a monstera leaf in the corner": add_decoration anchor corner-tr, a leaf drawn with one path, opacity 60.',
  'Request "a dragon in the background": ask_clarification, offering a simple abstract shape or the closest gallery effect; add_decoration only after the owner confirms.',
  'Request "add CSS with position fixed": cannot_do with custom_code, and offer the closest gallery effect.',
  'Request "background image from this web address": cannot_do with by_hand: pictures are uploaded in the editor and then used as a background.',
];

export const ART_EXAMPLE =
  '{"tag":"svg","attrs":{"viewBox":"0 0 100 100"},"children":[{"tag":"circle","attrs":{"cx":50,"cy":50,"r":30,"fill":"accent"}}]}';
