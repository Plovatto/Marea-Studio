import { memo, use, useEffect, useMemo, useRef, useState } from 'react';
import type { Mare } from './colors.ts';
import { MareLoader, mareSettings, type MareMotion } from './mare.ts';
import type { Variables } from './theme.ts';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const TRANSITION = { moving: { duration: 900 }, still: { duration: 0 } } as const;

const keepPlainColor = () => undefined;

const sameLayer = (before: Readonly<MareLayerProps>, after: Readonly<MareLayerProps>) =>
  before.energy === after.energy &&
  before.overlay === after.overlay &&
  JSON.stringify(before.mare) === JSON.stringify(after.mare);

interface MareLayerProps {
  mare: Mare;
  energy: number;
  overlay: number;
}

interface MotionQuery {
  readonly matches: boolean;
  addEventListener(type: 'change', listener: () => void): void;
  removeEventListener(type: 'change', listener: () => void): void;
}

const browser = globalThis as {
  matchMedia?: (query: string) => MotionQuery;
  IntersectionObserver?: typeof IntersectionObserver;
};

const reducedMotion = () => browser.matchMedia?.(REDUCED_MOTION);

export const MareLayer = memo(function MareLayer({
  mare,
  energy,
  overlay,
}: Readonly<MareLayerProps>) {
  const host = useRef<HTMLSpanElement>(null);
  const load = use(MareLoader);
  const settings = useMemo(() => mareSettings(mare, energy), [mare, energy]);
  const latest = useRef(settings);
  const still = useRef(false);
  const [motion, setMotion] = useState<MareMotion>();

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let alive = true;
    let started: MareMotion | undefined;
    let shown = true;
    const reduced = reducedMotion();
    still.current = reduced?.matches === true;
    const follow = () => {
      still.current = reduced?.matches === true;
      if (still.current || !shown) started?.pause();
      else started?.play();
    };
    const sight = browser.IntersectionObserver
      ? new browser.IntersectionObserver((entries) => {
          shown = entries.at(-1)?.isIntersecting ?? shown;
          follow();
        })
      : undefined;
    sight?.observe(element);
    void load()
      .then((engine) => {
        if (!alive) return;
        const made = engine.start(element, {
          ...latest.current,
          autoplay: shown && !still.current,
        });
        if (!made.supported) {
          made.destroy();
          return;
        }
        started = made;
        reduced?.addEventListener('change', follow);
        setMotion(made);
      })
      .catch(keepPlainColor);
    return () => {
      alive = false;
      sight?.disconnect();
      reduced?.removeEventListener('change', follow);
      started?.destroy();
    };
  }, [load]);

  useEffect(() => {
    latest.current = settings;
    motion?.set(settings, still.current ? TRANSITION.still : TRANSITION.moving);
  }, [motion, settings]);

  const style: Variables = {
    '--mb-mare-bg': mare.background,
    '--mb-mare-shade': `rgba(0,0,0,${String(overlay / 100)})`,
  };
  return <span ref={host} className="mb-mare" aria-hidden="true" style={style} />;
}, sameLayer);
