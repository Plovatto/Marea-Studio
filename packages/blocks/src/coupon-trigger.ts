import { COUPON_DELAY_SECONDS, type CouponConfig } from '@marea/schema';

const HALFWAY = 0.5;

const noop = () => undefined;

function whenVisible(show: () => void): () => void {
  if (!document.hidden) {
    show();
    return noop;
  }
  const onChange = () => {
    if (document.hidden) return;
    document.removeEventListener('visibilitychange', onChange);
    show();
  };
  document.addEventListener('visibilitychange', onChange);
  return () => {
    document.removeEventListener('visibilitychange', onChange);
  };
}

function afterDelay(show: () => void): () => void {
  let stop: () => void = noop;
  const timer = window.setTimeout(() => {
    stop = whenVisible(show);
  }, COUPON_DELAY_SECONDS * 1000);
  return () => {
    window.clearTimeout(timer);
    stop();
  };
}

const scrollRoom = () => document.documentElement.scrollHeight - window.innerHeight;

function onHalfway(show: () => void): () => void {
  if (scrollRoom() <= 0) return afterDelay(show);
  let frame = 0;
  const check = () => {
    frame = 0;
    const room = scrollRoom();
    if (room > 0 && window.scrollY / room >= HALFWAY) show();
  };
  const onScroll = () => {
    if (frame === 0) frame = window.requestAnimationFrame(check);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  return () => {
    window.removeEventListener('scroll', onScroll);
    window.cancelAnimationFrame(frame);
  };
}

const hasMouse = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches;

function onExit(show: () => void): () => void {
  if (!hasMouse()) return afterDelay(show);
  const root = document.documentElement;
  const onLeave = (event: MouseEvent) => {
    if (event.clientY <= 0 && event.relatedTarget === null) show();
  };
  root.addEventListener('mouseleave', onLeave);
  return () => {
    root.removeEventListener('mouseleave', onLeave);
  };
}

const ARMS = { delay: afterDelay, exit: onExit, scroll: onHalfway } as const;

export const armCoupon = (trigger: CouponConfig['trigger'], show: () => void) =>
  ARMS[trigger](show);
