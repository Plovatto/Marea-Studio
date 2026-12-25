import type { Section, SectionType } from '../tools/types.ts';

export const SECTION_USES: Record<SectionType, string> = {
  hero: 'opening of the page, with the main promise and the main button',
  benefits: 'reasons to choose the business, or a plain list of services or products',
  how_it_works: 'steps from first contact to result, in order',
  pricing: 'plans and prices',
  faq: 'questions customers ask before buying',
  testimonials: 'words of real customers',
  map: 'title above an address, hours and phone card that the owner fills in the Address and hours app',
  contact:
    'form with a few fields that visitors fill in to write to the owner, set up in the Contact form app',
  newsletter:
    'sign-up form with an e-mail field and a consent text, set up in the Mailing list app; the consent text is written by the owner and is never invented',
  booking:
    'booking form where visitors pick a service, a day and a free time, set up in the Booking app; it stays off the published page until the owner saves the app settings',
  cta: 'final call to action, with a field and a button',
  tilt_cards: 'cards that tilt, for services or products',
  card_stack: 'pile of quotes to flip through',
  card_fan: 'fan of a few highlight cards',
  carousel: 'cards that slide sideways, for menus, products, rooms or works',
  scratch_card: 'card to scratch that reveals a prize',
  prize_wheel: 'wheel of prizes to spin',
  gravity_tags: 'short words that fall and pile up',
  before_after: 'two images compared with a slider, added by the owner by hand',
  countdown: 'time left until a date that the owner sets by hand',
};

export const VARIANT_LOOKS: Record<Section['variant'], string> = {
  centro: 'centered text',
  esquerda: 'text on the left',
  split: 'text beside a picture area',
  cards: 'boxes side by side',
  lista: 'one below the other',
  limpo: 'no boxes',
  linha: 'side by side on a line',
  padrao: 'the only look',
};
