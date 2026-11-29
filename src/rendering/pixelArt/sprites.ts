import { P } from './palette';
import { Pix } from './draw';

export const TILE = 32;
export const ITEM = 12;
export const BELT_FRAMES = 4;
export const DRILL_FRAMES = 4;
export const FURNACE_FRAMES = 3;
export const WATER_FRAMES = 4;

/** Grass tile with soft clump variation (variant 0..3). */
export function paintGrass(v: number): Pix {
  const p = new Pix(TILE, TILE);
  p.fill(0, 0, TILE, TILE, P.grassMid);
  p.dither(0, 0, TILE, TILE, P.grassDeep, 0.22 + v * 0.03, v + 1);
  p.dither(0, 0, TILE, TILE, P.grassLite, 0.14 + v * 0.02, v + 9);
  // Soft tufts
  const tufts = [
    [4 + v, 6],
    [14, 10 + (v % 2)],
    [22 - v, 18],
    [8, 24],
    [20, 5 + v],
  ];
  for (const [tx, ty] of tufts) {
    p.set(tx!, ty!, P.grassHi);
    p.set(tx! + 1, ty!, P.grassLite);
    p.set(tx!, ty! + 1, P.grassDeep);
  }
  return p;
}

export function paintDirt(v: number): Pix {
  const p = new Pix(TILE, TILE);
  p.fill(0, 0, TILE, TILE, P.dirtMid);
  p.dither(0, 0, TILE, TILE, P.dirtDeep, 0.2, v + 2);
  p.dither(0, 0, TILE, TILE, P.dirtLite, 0.12, v + 5);
  p.dither(0, 0, TILE, TILE, P.dirtHi, 0.06, v + 11);
  // Speckles
  for (let i = 0; i < 6; i++) {
    const x = (v * 5 + i * 7) % 28 + 2;
    const y = (v * 3 + i * 11) % 28 + 2;
    p.set(x, y, P.dirtDeep);
  }
  return p;
}

export function paintWater(frame: number): Pix {
  const p = new Pix(TILE, TILE);
  p.fill(0, 0, TILE, TILE, P.waterMid);
  p.dither(0, 0, TILE, TILE, P.waterDeep, 0.28, frame + 1);
  // Scroll shimmer bands
  const offset = frame * 2;
  for (let y = 0; y < TILE; y++) {
    const wave = Math.floor(Math.sin((y + offset) * 0.4) * 2);
    for (let x = 0; x < TILE; x++) {
      if ((x + y * 2 + offset) % 11 === 0) p.set(x, y, P.waterLite);
      if ((x + wave + offset) % 15 === 3) p.set(x, y, P.waterFoam);
    }
  }
  return p;
}

/** Resource patch overlay (semi-opaque ore nuggets). density 0..2 */
export function paintResource(
  kind: 'iron-ore' | 'copper-ore' | 'coal' | 'stone',
  density: number,
): Pix {
  const p = new Pix(TILE, TILE);
  const deep =
    kind === 'iron-ore'
      ? P.ironDeep
      : kind === 'copper-ore'
        ? P.copperDeep
        : kind === 'coal'
          ? P.coalDeep
          : P.stoneDeep;
  const mid =
    kind === 'iron-ore'
      ? P.iron
      : kind === 'copper-ore'
        ? P.copper
        : kind === 'coal'
          ? P.coal
          : P.stone;
  const hi =
    kind === 'iron-ore'
      ? P.ironHi
      : kind === 'copper-ore'
        ? P.copperHi
        : kind === 'coal'
          ? P.coalHi
          : P.stoneHi;

  const blobs: [number, number, number][] = [
    [10, 10, 5 + density],
    [20, 14, 4 + density],
    [14, 20, 4],
    [22, 22, 3 + (density > 0 ? 1 : 0)],
    [8, 22, 3],
  ];
  for (const [cx, cy, r] of blobs) {
    p.circle(cx, cy, r, deep, 230);
    p.circle(cx - 1, cy - 1, Math.max(1, r - 2), mid, 240);
    if (density > 0) p.circle(cx - 2, cy - 2, 1, hi, 255);
  }
  // Distinct silhouette: iron = angular, copper = rounder already, coal = square chips, stone = pebbles
  if (kind === 'coal') {
    p.fill(6, 6, 12, 12, P.coal, 240);
    p.fill(18, 8, 26, 14, P.coalDeep, 240);
    p.fill(12, 18, 20, 26, P.coalHi, 200);
  }
  return p;
}

/**
 * Yellow transport belt frame. frame scrolls chevrons along travel direction.
 * Drawn facing East; rotate in renderer for N/S/W.
 */
export function paintBelt(frame: number): Pix {
  const p = new Pix(TILE, TILE);
  p.fill(0, 0, TILE, TILE, P.beltRail);
  // Side rails
  p.fill(0, 0, TILE, 4, P.metalDark);
  p.fill(0, TILE - 4, TILE, TILE, P.metalDark);
  p.fill(0, 1, TILE, 3, P.metal);
  p.fill(0, TILE - 3, TILE, TILE - 1, P.metal);

  // Belt surface
  p.fill(0, 5, TILE, TILE - 5, P.belt);
  p.dither(0, 5, TILE, TILE - 5, P.beltDark, 0.12, 3);
  p.dither(0, 5, TILE, TILE - 5, P.beltLite, 0.08, 7);

  // Scrolling chevrons (rightward) — high contrast so motion reads on phone
  const shift = frame * 8;
  for (let x = -8; x < TILE + 8; x += 8) {
    const sx = ((x + shift) % 32 + 32) % 32;
    drawChevron(p, sx, 9, P.beltHi);
    drawChevron(p, sx, 17, P.outline);
  }

  // Lane divider
  p.fill(0, 15, TILE, 17, P.beltDark);

  p.rect(0, 0, TILE, TILE, P.outline);
  return p;
}

function drawChevron(p: Pix, x: number, y: number, hex: string): void {
  // > shape pointing east
  p.set(x, y, hex);
  p.set(x + 1, y + 1, hex);
  p.set(x + 2, y + 2, hex);
  p.set(x + 1, y + 3, hex);
  p.set(x, y + 4, hex);
  p.set(x + 1, y, hex);
  p.set(x + 2, y + 1, hex);
  p.set(x + 3, y + 2, hex);
  p.set(x + 2, y + 3, hex);
  p.set(x + 1, y + 4, hex);
}

/** Burner mining drill 64×64, facing East. frame animates drill bit. */
export function paintDrill(frame: number, active: boolean): Pix {
  const s = TILE * 2;
  const p = new Pix(s, s);
  // Shadow pad
  p.fill(4, 4, s - 2, s - 2, P.shadow, 90);

  // Body housing
  p.fill(6, 8, 50, 56, P.drillBody);
  p.rect(6, 8, 50, 56, P.outline);
  p.fill(8, 10, 48, 18, P.drillBodyLite);
  p.fill(8, 48, 48, 54, P.metalDark);

  // Fuel hopper (burner look)
  p.fill(10, 20, 24, 36, P.rust);
  p.rect(10, 20, 24, 36, P.outline);
  p.fill(12, 22, 22, 26, P.metalLite);

  // Output chute facing east
  p.fill(46, 26, 60, 38, P.metal);
  p.rect(46, 26, 60, 38, P.outline);
  p.fill(58, 28, 62, 36, P.metalDark);

  // Drill bit / spinner
  const cx = 34;
  const cy = 34;
  p.circle(cx, cy, 12, P.metalDark);
  p.circle(cx, cy, 10, P.metal);
  const spin = (frame / DRILL_FRAMES) * Math.PI * 2;
  const len = active ? 11 : 9;
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    const x1 = Math.round(cx + Math.cos(a) * 3);
    const y1 = Math.round(cy + Math.sin(a) * 3);
    const x2 = Math.round(cx + Math.cos(a) * len);
    const y2 = Math.round(cy + Math.sin(a) * len);
    line(p, x1, y1, x2, y2, P.drillBit);
    line(p, x1 + 1, y1, x2 + 1, y2, P.metalHi);
  }
  p.circle(cx, cy, 3, active ? P.fireMid : P.metalLite);

  // Rivets
  for (const [rx, ry] of [
    [10, 12],
    [44, 12],
    [10, 50],
    [44, 50],
  ]) {
    p.set(rx!, ry!, P.metalHi);
  }
  return p;
}

function line(p: Pix, x0: number, y0: number, x1: number, y1: number, hex: string): void {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  for (let i = 0; i < 64; i++) {
    p.set(x, y, hex);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
}

/** Stone furnace 64×64. frame 0 idle; 1–2 glowing when active. */
export function paintFurnace(frame: number): Pix {
  const s = TILE * 2;
  const p = new Pix(s, s);
  p.fill(4, 6, s - 2, s - 2, P.shadow, 80);

  // Brick body
  p.fill(8, 10, 56, 58, P.furnaceBrick);
  p.rect(8, 10, 56, 58, P.outline);
  // Brick rows
  for (let row = 0; row < 6; row++) {
    const y = 14 + row * 7;
    p.fill(10, y, 54, y + 1, P.furnaceDark);
    const offset = row % 2 === 0 ? 0 : 4;
    for (let x = 12 + offset; x < 52; x += 8) {
      p.fill(x, y + 1, x + 1, y + 6, P.furnaceDark);
    }
  }
  p.dither(10, 12, 54, 56, P.furnaceBrickLite, 0.1, 4);

  // Chimney
  p.fill(38, 2, 50, 14, P.furnaceDark);
  p.rect(38, 2, 50, 14, P.outline);
  p.fill(40, 4, 48, 8, P.metal);

  // Door / firebox
  p.fill(18, 28, 38, 52, P.furnaceDark);
  p.rect(18, 28, 38, 52, P.outline);
  if (frame === 0) {
    p.fill(22, 34, 34, 48, P.metalDark);
  } else {
    p.fill(22, 34, 34, 48, P.fireDeep);
    p.fill(24, 36, 32, 46, frame === 1 ? P.fireMid : P.fireHi);
    p.circle(28, 40, 3, P.fireHi);
    // Smoke puff
    if (frame === 2) {
      p.circle(44, 2, 3, P.metalLite, 160);
      p.circle(46, 0, 2, P.metal, 120);
    }
  }

  // Top lip
  p.fill(10, 10, 54, 14, P.furnaceBrickLite);
  return p;
}

/** Inserter base (32×32), facing East (drop to the right). */
export function paintInserterBase(): Pix {
  const p = new Pix(TILE, TILE);
  p.fill(6, 6, 26, 26, P.shadow, 70);
  p.fill(8, 8, 24, 24, P.metal);
  p.rect(8, 8, 24, 24, P.outline);
  p.fill(10, 10, 22, 14, P.metalLite);
  // Burner box
  p.fill(11, 16, 21, 22, P.rust);
  p.rect(11, 16, 21, 22, P.outline);
  // Pivot
  p.circle(16, 16, 4, P.metalDark);
  p.circle(16, 16, 2, P.inserterJoint);
  return p;
}

/** Inserter arm pointing right (east), pivot at center — rotate in renderer. */
export function paintInserterArm(): Pix {
  const p = new Pix(TILE, TILE);
  // Transparent except arm extending right from center
  p.fill(16, 14, 28, 18, P.inserterArm);
  p.fill(15, 13, 18, 19, P.inserterJoint);
  p.rect(16, 14, 28, 18, P.outline);
  // Claw
  p.fill(26, 12, 30, 14, P.metalLite);
  p.fill(26, 18, 30, 20, P.metalLite);
  p.set(29, 13, P.outline);
  p.set(29, 19, P.outline);
  p.circle(16, 16, 2, P.metalDark);
  return p;
}

export function paintChest(): Pix {
  const p = new Pix(TILE, TILE);
  p.fill(4, 6, 28, 28, P.shadow, 80);
  p.fill(5, 7, 27, 27, P.wood);
  p.rect(5, 7, 27, 27, P.outline);
  // Planks
  p.fill(7, 9, 25, 12, P.woodLite);
  p.fill(7, 14, 25, 15, P.woodDeep);
  p.fill(7, 20, 25, 21, P.woodDeep);
  // Lid line
  p.fill(5, 13, 27, 14, P.woodDeep);
  // Latch
  p.fill(14, 12, 18, 16, P.metal);
  p.set(16, 14, P.metalHi);
  return p;
}

export function paintItem(kind: string): Pix {
  const p = new Pix(ITEM, ITEM);
  switch (kind) {
    case 'iron-ore':
      p.circle(6, 6, 5, P.ironDeep);
      p.circle(5, 5, 3, P.iron);
      p.set(4, 4, P.ironHi);
      break;
    case 'copper-ore':
      p.circle(6, 6, 5, P.copperDeep);
      p.circle(5, 5, 3, P.copper);
      p.set(4, 4, P.copperHi);
      break;
    case 'coal':
      p.fill(2, 2, 10, 10, P.coal);
      p.fill(3, 3, 7, 7, P.coalDeep);
      p.set(8, 4, P.coalHi);
      break;
    case 'stone':
      p.fill(2, 3, 10, 10, P.stone);
      p.fill(3, 4, 7, 8, P.stoneDeep);
      p.set(8, 5, P.stoneHi);
      break;
    case 'iron-plate':
      p.fill(1, 3, 11, 9, P.plateIron);
      p.rect(1, 3, 11, 9, P.ironDeep);
      p.fill(2, 4, 10, 5, P.ironHi);
      break;
    case 'copper-plate':
      p.fill(1, 3, 11, 9, P.plateCopper);
      p.rect(1, 3, 11, 9, P.copperDeep);
      p.fill(2, 4, 10, 5, P.copperHi);
      break;
    default:
      p.circle(6, 6, 4, P.metalLite);
      break;
  }
  return p;
}

export function paintGhost(): Pix {
  const p = new Pix(TILE, TILE);
  p.rect(1, 1, TILE - 1, TILE - 1, P.beltHi, 180);
  p.fill(2, 2, TILE - 2, TILE - 2, P.beltLite, 40);
  return p;
}
