export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  a: number;
  drag: boolean;
}

const GRAVITY = 0.55;
const AIR = 0.99;
const FLOOR_BOUNCE = -0.32;
const FLOOR_GRIP = 0.9;
const WALL_BOUNCE = -0.5;
const REST_SPEED = 1;
const LANDING = 0.3;
const NUDGE = 0.15;
const TILT = 25;
const TILT_EASE = 0.2;
const DROP_MARGIN = 30;
const DROP_SPREAD = 180;
const DROP_GAP = 70;
const DROP_START = -60;
const DROP_SPIN = 4;
const PACKING = 1.8;

export const REST_MOVE = 0.1;

type Size = Readonly<{ w: number; h: number }>;

export function dropBodies(sizes: readonly Size[], width: number, random: () => number): Body[] {
  return sizes.map(({ w, h }, index) => ({
    x: Math.min(DROP_MARGIN + random() * Math.max(10, width - DROP_SPREAD), Math.max(0, width - w)),
    y: DROP_START - index * DROP_GAP,
    vx: (random() - 0.5) * DROP_SPIN,
    vy: 0,
    w,
    h,
    a: 0,
    drag: false,
  }));
}

const bounce = (speed: number, keep: number) => (Math.abs(speed) < REST_SPEED ? 0 : speed * keep);

function fall(body: Body, width: number, height: number) {
  if (!body.drag) {
    body.vy += GRAVITY;
    body.x += body.vx;
    body.y += body.vy;
    body.vx *= AIR;
  }
  if (body.y + body.h > height) {
    body.y = height - body.h;
    body.vy = bounce(body.vy, FLOOR_BOUNCE);
    body.vx *= FLOOR_GRIP;
  }
  if (body.x < 0) {
    body.x = 0;
    body.vx = bounce(body.vx, WALL_BOUNCE);
  }
  if (body.x + body.w > width) {
    body.x = Math.max(0, width - body.w);
    body.vx = bounce(body.vx, WALL_BOUNCE);
  }
}

function stackUp(a: Body, b: Body, overlap: number) {
  const up = a.y < b.y ? a : b;
  const down = up === a ? b : a;
  if (!up.drag) {
    up.y -= overlap;
    up.vy = Math.min(up.vy, 0) * LANDING;
  } else if (!down.drag) {
    down.y += overlap;
  }
  const middle = up.x + up.w / 2;
  up.vx *= FLOOR_GRIP;
  if (middle < down.x) up.vx -= NUDGE;
  else if (middle > down.x + down.w) up.vx += NUDGE;
}

function pushApart(a: Body, b: Body, overlap: number) {
  const left = a.x < b.x ? a : b;
  const right = left === a ? b : a;
  if (!left.drag) {
    left.x -= overlap / 2;
    left.vx = Math.min(left.vx, 0);
  }
  if (!right.drag) {
    right.x += overlap / 2;
    right.vx = Math.max(right.vx, 0);
  }
}

function collide(a: Body, b: Body) {
  const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (ox <= 0 || oy <= 0) return;
  if (oy < ox) stackUp(a, b, oy);
  else pushApart(a, b, ox);
}

export function stepBodies(bodies: readonly Body[], width: number, height: number) {
  const before = bodies.map((body) => [body.x, body.y] as const);
  for (const body of bodies) fall(body, width, height);
  bodies.forEach((a, index) => {
    for (const b of bodies.slice(index + 1)) collide(a, b);
  });
  let moved = 0;
  bodies.forEach((body, index) => {
    body.x = Math.min(Math.max(body.x, 0), Math.max(0, width - body.w));
    body.y = Math.min(body.y, height - body.h);
    const spin = body.drag ? body.vx * 1.5 : body.vx * 2;
    body.a += (spin - body.a) * TILT_EASE;
    const [x = body.x, y = body.y] = before[index] ?? [];
    moved = Math.max(moved, Math.abs(body.x - x), Math.abs(body.y - y));
  });
  return moved;
}

export const tiltOf = (body: Body) => Math.max(-TILT, Math.min(TILT, body.a));

export function pileHeight(sizes: readonly Size[], width: number) {
  let rows = 0;
  let row = 0;
  let rowWidth = 0;
  for (const { w, h } of sizes) {
    if (rowWidth > 0 && rowWidth + w > width) {
      rows += row;
      row = 0;
      rowWidth = 0;
    }
    rowWidth += w;
    row = Math.max(row, h);
  }
  return Math.ceil((rows + row) * PACKING);
}
