import { COUPON_DELAY_SECONDS } from '@marea/schema/values';
import type { CouponConfig } from '@marea/schema';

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

const passedHalfway = (room: number) => window.scrollY / room >= HALFWAY;

function onHalfway(show: () => void): () => void {
  let frame = 0;
  let fallback: (() => void) | null = null;
  const check = () => {
    frame = 0;
    const room = scrollRoom();
    if (room <= 0) {
      fallback ??= afterDelay(show);
      return;
    }
    fallback?.();
    fallback = null;
    if (passedHalfway(room)) show();
  };
  const schedule = () => {
    if (frame === 0) frame = window.requestAnimationFrame(check);
  };
  const resized = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('load', schedule);
  resized?.observe(document.documentElement);
  check();
  return () => {
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    window.removeEventListener('load', schedule);
    resized?.disconnect();
    window.cancelAnimationFrame(frame);
    fallback?.();
  };
}

const hasMouse = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches;

function onExit(show: () => void): () => void {
  if (!hasMouse()) return onHalfway(show);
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
