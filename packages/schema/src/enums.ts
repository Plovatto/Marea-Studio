export const LANGUAGES = [
  'pt-BR',
  'en',
  'es',
  'fr',
  'de',
  'it',
  'nl',
  'pl',
  'tr',
  'ja',
  'ko',
  'zh-Hans',
] as const;
export const SWITCHERS = ['sigla', 'nome', 'oculto'] as const;

const SANS_FONTS =
  'Inter|Manrope|Plus Jakarta Sans|DM Sans|Poppins|Montserrat|Outfit|Sora|Urbanist|Figtree|Work Sans|Nunito|Rubik|Karla|Mulish|Raleway|Lato|Open Sans|Space Grotesk|Archivo|Barlow|Lexend|Red Hat Display|Albert Sans|Onest|Epilogue|Be Vietnam Pro|IBM Plex Sans|Josefin Sans|Quicksand|Hanken Grotesk|Schibsted Grotesk|Instrument Sans|Geologica';
const SERIF_FONTS =
  'Instrument Serif|Fraunces|Playfair Display|Cormorant Garamond|EB Garamond|Libre Baskerville|Lora|DM Serif Display|Merriweather|Crimson Pro|Newsreader|Young Serif|Bodoni Moda|Spectral|Gloock|Literata|Source Serif 4|Abril Fatface|Yeseva One|Cinzel|Marcellus|Prata';
const DISPLAY_FONTS =
  'Syne|Bricolage Grotesque|Unbounded|Bebas Neue|Anton|Archivo Black|Righteous|Monoton|Alfa Slab One|Shrikhand|Rubik Mono One|Bungee|Titan One|Lilita One|Chakra Petch|Orbitron|Fredoka|Baloo 2|Big Shoulders Display|Dela Gothic One|Paytone One|Passion One';
const HAND_FONTS =
  'Caveat|Dancing Script|Pacifico|Great Vibes|Satisfy|Kalam|Patrick Hand|Shadows Into Light|Sacramento|Permanent Marker|Amatic SC|Lobster|Indie Flower|Homemade Apple|Allura|Parisienne';
const MONO_FONTS =
  'JetBrains Mono|Space Mono|IBM Plex Mono|Fira Code|DM Mono|Courier Prime|Major Mono Display|VT323|Press Start 2P';

export const FONT_CATEGORIES = ['sans', 'serif', 'display', 'hand', 'mono'] as const;

export type FontCategory = (typeof FONT_CATEGORIES)[number];

export const FONT_GROUPS: Readonly<Record<FontCategory, readonly string[]>> = {
  sans: SANS_FONTS.split('|'),
  serif: SERIF_FONTS.split('|'),
  display: DISPLAY_FONTS.split('|'),
  hand: HAND_FONTS.split('|'),
  mono: MONO_FONTS.split('|'),
};

export const FONTS: readonly string[] = FONT_CATEGORIES.flatMap(
  (category) => FONT_GROUPS[category],
);

export const HEADING_WEIGHTS = [300, 400, 600, 800] as const;
export const TITLE_SIZES = ['p', 'm', 'g', 'gg'] as const;
export const TITLE_CASES = ['normal', 'upper'] as const;
export const RADII = [0, 6, 14, 22, 32] as const;
export const SIZES = ['p', 'm', 'g'] as const;
export const BUTTON_STYLES = [
  'solido',
  'contorno',
  'pilula',
  'vidro',
  'suave',
  'degrade',
  'sombra',
  'tresd',
  'brutal',
  'neon',
  'contraste',
  'sublinhado',
] as const;
export const CARD_STYLES = [
  'borda',
  'sombra',
  'vidro',
  'preenchido',
  'limpo',
  'neon',
  'brutal',
  'degrade',
  'papel',
  'elevado',
] as const;

export const NAV_LAYOUTS = ['classico', 'esquerda', 'centro', 'duas'] as const;
export const NAV_STYLES = [
  'vidro',
  'solido',
  'transparente',
  'flutuante',
  'linha',
  'colorido',
] as const;
export const LINK_STYLES = ['simples', 'sublinhado', 'pilula', 'maiusculas'] as const;
export const MOBILE_MENUS = ['menu', 'links'] as const;
export const LOGO_TYPES = ['texto', 'ponto', 'icone', 'imagem'] as const;
export const LOGO_ICONS = ['onda', 'estrela', 'folha', 'raio', 'circulo', 'losango'] as const;
export const LOGO_FONTS = ['titulos', 'textos', 'mao'] as const;

export const SOCIAL_HOSTS = {
  instagram: ['instagram.com', 'www.instagram.com'],
  whatsapp: ['wa.me', 'api.whatsapp.com'],
  linkedin: ['linkedin.com', 'www.linkedin.com'],
} as const;

export const SHOW_ON = ['todos', 'pc', 'cel'] as const;
export const PADDINGS = ['s', 'm', 'l'] as const;
export const ALIGNS = ['left', 'center'] as const;
export const DIVIDERS = ['none', 'onda', 'diagonal'] as const;
export const GRADIENT_ANGLES = [135, 180, 90, 'radial'] as const;
export const BACKGROUND_PATTERNS = ['pontos', 'grade', 'listras', 'granulado', 'holofote'] as const;
export const IMAGE_EFFECTS = ['parada', 'zoom', 'paralaxe'] as const;
export const IMAGE_OVERLAYS = [0, 25, 45, 65] as const;
export const MARE_PRESETS = [
  'silk',
  'ocean',
  'aurora',
  'dusk',
  'pearl',
  'pastel',
  'neon',
  'mint',
  'lava',
  'chrome',
  'midnight',
  'orchid',
  'tide',
  'nightfall',
  'amber',
  'dawn',
  'breeze',
  'lagoon',
  'glow',
  'marca',
] as const;
export const MARE_STYLES = [
  'silk',
  'mesh',
  'aurora',
  'liquid',
  'lines',
  'blobs',
  'waves',
  'dunes',
  'flow',
  'ribbons',
] as const;
export const MARE_POINTERS = ['lens', 'swirl', 'ripple', 'none'] as const;
export const MARE_RANGES = {
  speed: { min: 0, max: 2, step: 0.05 },
  scale: { min: 0.4, max: 2, step: 0.05 },
  amplitude: { min: 0, max: 2, step: 0.05 },
  warp: { min: 0, max: 2, step: 0.05 },
  sheen: { min: 0, max: 1.2, step: 0.05 },
  grain: { min: 0, max: 0.6, step: 0.01 },
  tilt: { min: 0, max: 0.75, step: 0.01 },
  seed: { min: 0, max: 10, step: 0.01 },
} as const;
export const MARE_COLORS = { min: 2, max: 6 } as const;
export const IMAGE_FORMATS = ['webp', 'png', 'jpg', 'avif'] as const;
export const IMAGE_TYPES = {
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  avif: 'image/avif',
} as const satisfies Record<(typeof IMAGE_FORMATS)[number], string>;
export const CURRENCIES = ['BRL', 'USD', 'EUR', 'GBP'] as const;
export const ENTRANCES = [
  'nenhuma',
  'surgir',
  'esq',
  'dir',
  'descer',
  'desfoque',
  'zoomin',
  'zoomout',
  'girar',
  'virar',
  'desdobrar',
  'revelar',
  'elastico',
  'balancar',
] as const;
export const EASINGS = ['suave', 'elastico', 'rapido', 'linear'] as const;
export const LOOPS = [
  'nenhuma',
  'flutuar',
  'pulsar',
  'balancar',
  'brilhar',
  'girar',
  'respirar',
] as const;
export const ITEM_HOVERS = [
  'nenhum',
  'elevar',
  'crescer',
  'inclinar',
  'brilho',
  'contorno',
] as const;
export const BUTTON_HOVERS = ['nenhum', 'magnetico', 'crescer', 'brilho', 'elevar'] as const;
export const MEDIA_HOVERS = ['nenhum', 'inclinar', 'crescer'] as const;
export const ANIMATION_COMBOS = [
  'elegante',
  'divertido',
  'discreto',
  'impactante',
  'nenhuma',
] as const;
export const FREE_KINDS = ['imagem', 'texto', 'botao', 'selo', 'forma', 'estrela'] as const;
export const FREE_OPACITIES = [100, 75, 50, 25] as const;
export const FREE_IMAGE_CORNERS = ['reto', 'suave', 'redondo', 'circulo'] as const;
export const FREE_IMAGE_FRAMES = ['nenhuma', 'sombra', 'polaroid', 'borda'] as const;
export const FREE_TEXT_SIZES = ['p', 'm', 'g', 'gg'] as const;
export const FREE_TEXT_WEIGHTS = ['normal', 'forte'] as const;
export const FREE_SHAPES = ['circulo', 'quadrado', 'bolha', 'anel', 'estrela'] as const;
export const FREE_HOVERS = ['nenhum', 'crescer', 'brilho'] as const;
export const PERIODS = ['month', 'year', 'once'] as const;
export const CONTACT_FIELD_TYPES = ['name', 'email', 'phone', 'text', 'long_text'] as const;
export const COUNTDOWN_ENDS = ['zeros', 'message'] as const;
export const CUSTOM_LOOK_KINDS = ['buttons', 'cards'] as const;
export const CUSTOM_STYLE_KINDS = [...CUSTOM_LOOK_KINDS, 'backgrounds'] as const;
export const CUSTOM_ANIMATIONS = ['pulsar', 'brilhar', 'flutuar'] as const;
