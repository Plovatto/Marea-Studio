export function replayAnimations(sectionId: string) {
  const element = document.querySelector<HTMLElement>(`section[id="${sectionId}"]`);
  if (!element || typeof element.getAnimations !== 'function') return;
  for (const animation of element.getAnimations({ subtree: true })) {
    if (animation instanceof CSSAnimation && animation.animationName.startsWith('mb-')) {
      animation.cancel();
      animation.play();
    }
  }
}
