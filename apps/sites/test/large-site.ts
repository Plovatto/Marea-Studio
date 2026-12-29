import { jsonBytes, LIMITS } from '@marea/schema';
import example from '../../../packages/schema/examples/basic-site.json';

const FAQ_COUNT = 9;
const ANSWER_COUNT = 20;
const HEADROOM_BYTES = 1024;

const FIRST_PHOTO = {
  type: 'imagem',
  imageKey: 'sites/abc-123/img/abcdefghij.jpg',
  effect: 'parada',
  overlay: 0,
};

export function largeSite(animatedFirst = true) {
  const room = LIMITS.siteBytes - HEADROOM_BYTES - jsonBytes(withAnswers(0, animatedFirst));
  const fit = Math.floor(room / (FAQ_COUNT * ANSWER_COUNT));
  return withAnswers(Math.min(LIMITS.answer, fit), animatedFirst);
}

function withAnswers(answerLength: number, animatedFirst: boolean) {
  const answers = Array.from({ length: ANSWER_COUNT }, (_, index) => ({
    id: `question${String(index).padStart(4, '0')}`,
    question: 'q'.repeat(160),
    answer: 'a'.repeat(answerLength),
  }));
  const faq = example.sections.find((section) => section.type === 'faq');
  const free = (section: number) =>
    Array.from({ length: 12 }, (_, index) => ({
      id: `freetext${String(section)}${String(index).padStart(4, '0')}`,
      kind: 'texto',
      x: 1000,
      y: 2000,
      w: 1200,
      rot: -45,
      z: 99,
      opacity: 25,
      text: 't'.repeat(300),
      size: 'gg',
      font: 'mao',
      weight: 'forte',
      color: '#777777',
      animation:
        section === 0 && !animatedFirst
          ? undefined
          : {
              entrance: 'elastico',
              duration: 2000,
              delay: 1500,
              easing: 'elastico',
              loop: 'girar',
            },
    }));
  return {
    ...example,
    nav: { ...example.nav, links: [], button: { ...example.nav.button } },
    sections: [
      ...example.sections.map((section, index) =>
        index < 5
          ? { ...section, free: free(index), ...(index === 0 ? { background: FIRST_PHOTO } : {}) }
          : section,
      ),
      ...Array.from({ length: FAQ_COUNT }, (_, index) => ({
        ...faq,
        id: `largefaq${String(index).padStart(4, '0')}`,
        items: answers,
      })),
    ],
  };
}
