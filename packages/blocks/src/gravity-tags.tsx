import type { Locale } from '@marea/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { tagPaint } from './colors.ts';
import { randomUnit, reducedMotion, useDrag } from './interaction.ts';
import { Interactive } from './interactive.tsx';
import { translate } from './labels.ts';
import { dropBodies, pileHeight, REST_MOVE, stepBodies, tiltOf, type Body } from './physics.ts';
import { Text } from './text.tsx';
import type { Variables } from './theme.ts';
import type { BlockProps } from './types.ts';
import { usePalette } from './use-palette.ts';

const FRAME_MS = 1000 / 60;
const MAX_STEPS = 4;
const STILL_FRAMES = 60;
const MAX_FRAMES = 60 * 20;

interface World {
  bodies: Body[];
  pills: HTMLElement[];
  wake: () => void;
}

function measure(world: World) {
  world.bodies.forEach((body, index) => {
    const pill = world.pills[index];
    if (!pill || pill.offsetWidth === 0) return;
    body.w = pill.offsetWidth;
    body.h = pill.offsetHeight;
  });
}

function paint(world: World) {
  world.bodies.forEach((body, index) => {
    const pill = world.pills[index];
    if (pill) {
      pill.style.transform = `translate(${body.x.toFixed(1)}px, ${body.y.toFixed(1)}px) rotate(${tiltOf(body).toFixed(1)}deg)`;
    }
  });
}

const sizeOf = (pill: HTMLElement) => ({ w: pill.offsetWidth, h: pill.offsetHeight });

function run(area: HTMLElement, pills: HTMLElement[]) {
  const sizes = pills.map(sizeOf);
  const base = area.offsetHeight;
  let width = area.clientWidth;
  const fit = () => {
    width = area.clientWidth;
    area.style.height = `${String(Math.max(base, pileHeight(pills.map(sizeOf), width)))}px`;
    return area.clientHeight;
  };
  let height = fit();
  area.dataset.physics = '';
  const world: World = {
    bodies: dropBodies(sizes, width, randomUnit),
    pills,
    wake: () => undefined,
  };
  let frame = 0;
  let last = 0;
  let still = 0;
  let frames = 0;
  let visible = true;
  const tick = (time: number) => {
    frame = 0;
    const steps = last === 0 ? 1 : Math.min(MAX_STEPS, Math.round((time - last) / FRAME_MS));
    last = time;
    measure(world);
    let moved = 0;
    for (let step = 0; step < steps; step += 1) {
      moved = Math.max(moved, stepBodies(world.bodies, width, height));
    }
    paint(world);
    frames += 1;
    still = moved < REST_MOVE ? still + 1 : 0;
    const dragging = world.bodies.some((body) => body.drag);
    if (visible && (dragging || (still < STILL_FRAMES && frames < MAX_FRAMES))) {
      frame = requestAnimationFrame(tick);
    }
  };
  world.wake = () => {
    still = 0;
    frames = 0;
    if (frame === 0 && visible) {
      last = 0;
      frame = requestAnimationFrame(tick);
    }
  };
  const seen =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => {
          visible = entry?.isIntersecting ?? true;
          if (visible) world.wake();
          else {
            cancelAnimationFrame(frame);
            frame = 0;
          }
        })
      : null;
  seen?.observe(area);
  const resized =
    typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => {
          height = fit();
          world.wake();
        })
      : null;
  for (const element of [area, ...pills]) resized?.observe(element);
  world.wake();
  const stop = () => {
    cancelAnimationFrame(frame);
    seen?.disconnect();
    resized?.disconnect();
    delete area.dataset.physics;
    area.style.removeProperty('height');
    for (const pill of pills) pill.style.removeProperty('transform');
  };
  return { world, stop };
}

export function GravityTags({
  section,
  site,
  lang,
}: Readonly<BlockProps<'gravity_tags'> & { lang: Locale }>) {
  const { items } = section;
  const area = useRef<HTMLUListElement>(null);
  const world = useRef<World | null>(null);
  const grip = useRef({ x: 0, y: 0, lastX: 0, lastY: 0 });
  const palette = usePalette(section, site.theme);
  const tones = useMemo(
    () => tagPaint(palette, site.theme.accent, site.theme.pageBg),
    [palette, site.theme.accent, site.theme.pageBg],
  );
  const layout = items.map((item) => `${item.id}:${item.text}`).join('|');
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    const element = area.current;
    if (!element || reducedMotion()) return undefined;
    const pills = Array.from(element.querySelectorAll<HTMLElement>('[data-tag]'));
    const physics = run(element, pills);
    world.current = physics.world;
    setMoving(true);
    return () => {
      world.current = null;
      physics.stop();
    };
  }, [layout]);

  const bodyOf = (pill: HTMLElement) => world.current?.bodies[Number(pill.dataset.tag)];

  const drag = useDrag({
    start: (pill, event) => {
      const body = bodyOf(pill);
      if (!body) return;
      pill.setPointerCapture(event.pointerId);
      body.drag = true;
      grip.current = { x: body.x, y: body.y, lastX: body.x, lastY: body.y };
      world.current?.wake();
    },
    move: (pill, dx, dy) => {
      const body = bodyOf(pill);
      if (!body) return;
      const held = grip.current;
      body.x = held.x + dx;
      body.y = held.y + dy;
      body.vx = body.x - held.lastX;
      body.vy = body.y - held.lastY;
      held.lastX = body.x;
      held.lastY = body.y;
    },
    end: (pill) => {
      const body = bodyOf(pill);
      if (body) body.drag = false;
      world.current?.wake();
    },
  });

  return (
    <Interactive section={section} hint={moving ? translate(lang, 'tags.hint') : undefined}>
      <ul ref={area} className="mb-items mb-tags">
        {items.map((item, index) => {
          const tone = tones[index % tones.length];
          const style: Variables = { background: tone?.fill, color: tone?.ink };
          return (
            <li
              key={item.id}
              className="mb-tag"
              data-tag={index}
              style={style}
              {...(moving ? drag : undefined)}
            >
              <Text as="span" value={item.text} mark={{ field: 'text', item: item.id }} />
            </li>
          );
        })}
      </ul>
    </Interactive>
  );
}
