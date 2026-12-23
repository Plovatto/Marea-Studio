import example from '../../../packages/schema/examples/basic-site.json';

export function largeSite() {
  const answers = Array.from({ length: 20 }, (_, index) => ({
    id: `question${String(index).padStart(4, '0')}`,
    question: 'q'.repeat(160),
    answer: 'a'.repeat(1000),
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
      animation: {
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
        index < 5 ? { ...section, free: free(index) } : section,
      ),
      ...Array.from({ length: 9 }, (_, index) => ({
        ...faq,
        id: `largefaq${String(index).padStart(4, '0')}`,
        items: answers,
      })),
    ],
  };
}
