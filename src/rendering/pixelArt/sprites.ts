import { P } from './palette';
import { Pix } from './draw';

export const TILE = 32;
export const ITEM = 12;
export const BELT_FRAMES = 4;
export const DRILL_FRAMES = 4;
export const FURNACE_FRAMES = 3;
export const WATER_FRAMES = 4;
export const ASSEMBLER_FRAMES = 4;
export const BOILER_FRAMES = 3;
export const ENGINE_FRAMES = 4;
export const LAB_FRAMES = 3;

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

type BeltPaintTier = 'yellow' | 'red' | 'blue';

function beltColors(tier: BeltPaintTier): {
  mid: string;
  lite: string;
  dark: string;
  hi: string;
} {
  if (tier === 'red') {
    return {
      mid: P.beltRed,
      lite: P.beltRedLite,
      dark: P.beltRedDark,
      hi: P.beltRedHi,
    };
  }
  if (tier === 'blue') {
    return {
      mid: P.beltBlue,
      lite: P.beltBlueLite,
      dark: P.beltBlueDark,
      hi: P.beltBlueHi,
    };
  }
  return {
    mid: P.belt,
    lite: P.beltLite,
    dark: P.beltDark,
    hi: P.beltHi,
  };
}

/**
 * Transport belt frame (yellow/red/blue). Drawn facing East; rotate in renderer.
 * High-contrast lanes + thick center rail so empty belts still read L/R on phone.
 */
export function paintBelt(frame: number, tier: BeltPaintTier = 'yellow'): Pix {
  const c = beltColors(tier);
  const p = new Pix(TILE, TILE);
  p.fill(0, 0, TILE, TILE, P.beltRail);

  // Outer rails (chunky for phone readability)
  p.fill(0, 0, TILE, 4, P.outline);
  p.fill(0, TILE - 4, TILE, TILE, P.outline);
  p.fill(0, 1, TILE, 3, P.metalDark);
  p.fill(0, TILE - 3, TILE, TILE - 1, P.metalDark);
  p.fill(0, 2, TILE, 3, P.metal);
  p.fill(0, TILE - 2, TILE, TILE - 1, P.metal);

  // Left lane (north when facing E) — lighter trough
  p.fill(0, 4, TILE, 13, c.lite);
  p.dither(0, 4, TILE, 13, c.hi, 0.14, 3);
  p.fill(0, 4, TILE, 5, P.metalLite);

  // Right lane (south when facing E) — darker trough
  p.fill(0, 19, TILE, 28, c.dark);
  p.dither(0, 19, TILE, 28, c.mid, 0.16, 7);
  p.fill(0, 27, TILE, 28, P.metal);

  // Thick raised center divider — empty belts must still show two sides
  p.fill(0, 12, TILE, 20, P.outline);
  p.fill(0, 13, TILE, 19, P.metalDark);
  p.fill(0, 14, TILE, 18, P.metal);
  p.fill(0, 15, TILE, 17, P.metalHi);
  for (let x = 3; x < TILE; x += 8) {
    p.set(x, 15, P.outline);
    p.set(x, 16, P.metalLite);
  }

  const shift = frame * 8;
  for (let x = -8; x < TILE + 8; x += 8) {
    const sx = ((x + shift) % 32 + 32) % 32;
    drawChevron(p, sx, 5, c.hi);
    drawChevron(p, sx, 21, P.outline);
  }

  p.rect(0, 0, TILE, TILE, P.outline);
  return p;
}

/** Underground belt mouth — darker tunnel opening on the east face. */
export function paintUndergroundBelt(
  frame: number,
  tier: BeltPaintTier,
  kind: 'input' | 'output',
): Pix {
  const p = paintBelt(frame, tier);
  // Tunnel hood
  p.fill(20, 4, 31, 28, P.metalDark);
  p.fill(22, 6, 30, 26, P.shadow);
  if (kind === 'input') {
    p.fill(18, 12, 22, 20, P.metal);
  } else {
    p.fill(18, 12, 24, 20, beltColors(tier).lite);
  }
  p.rect(20, 4, 31, 28, P.outline);
  return p;
}

/** Splitter body facing East (1×2 tiles = 32×64). */
export function paintSplitter(frame: number, tier: BeltPaintTier): Pix {
  const c = beltColors(tier);
  const w = TILE;
  const h = TILE * 2;
  const p = new Pix(w, h);
  p.fill(0, 0, w, h, P.metalDark);
  p.rect(0, 0, w, h, P.outline);
  // Two belt-like troughs stacked
  for (const y0 of [2, TILE + 2]) {
    p.fill(2, y0, w - 2, y0 + 12, c.lite);
    p.fill(2, y0 + 14, w - 2, y0 + 26, c.mid);
    p.fill(2, y0 + 12, w - 2, y0 + 14, P.metal);
    const shift = frame * 8;
    for (let x = -8; x < w + 8; x += 8) {
      const sx = ((x + shift) % 32 + 32) % 32;
      drawChevron(p, sx, y0 + 4, c.hi);
      drawChevron(p, sx, y0 + 18, P.outline);
    }
  }
  // Center splitter wedge
  p.fill(10, TILE - 4, 22, TILE + 4, P.metalLite);
  p.rect(10, TILE - 4, 22, TILE + 4, P.outline);
  return p;
}

/** Soft highlight for the lane that will receive a hand-drop / preview. */
export function paintLanePreview(): Pix {
  const p = new Pix(TILE, Math.floor(TILE / 2) - 1);
  p.fill(1, 1, TILE - 1, p.h - 1, P.beltHi, 110);
  p.rect(1, 1, TILE - 1, p.h - 1, P.beltHi, 200);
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
  p.fill(4, 4, s - 2, s - 2, P.shadow, 90);

  p.fill(6, 8, 50, 56, P.drillBody);
  p.rect(6, 8, 50, 56, P.outline);
  p.fill(8, 10, 48, 18, P.drillBodyLite);
  p.fill(8, 48, 48, 54, P.metalDark);

  p.fill(10, 20, 24, 36, P.rust);
  p.rect(10, 20, 24, 36, P.outline);
  p.fill(12, 22, 22, 26, P.metalLite);

  p.fill(46, 26, 60, 38, P.metal);
  p.rect(46, 26, 60, 38, P.outline);
  p.fill(58, 28, 62, 36, P.metalDark);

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

/** Electric mining drill 96×96, facing East. */
export function paintElectricDrill(frame: number, active: boolean): Pix {
  const s = TILE * 3;
  const p = new Pix(s, s);
  p.fill(6, 6, s - 4, s - 4, P.shadow, 80);
  p.fill(10, 12, s - 10, s - 10, P.steelBody);
  p.rect(10, 12, s - 10, s - 10, P.outline);
  p.fill(14, 16, s - 14, 30, P.steelLite);
  // Electric panel
  p.fill(16, 34, 36, 54, P.metalDark);
  p.rect(16, 34, 36, 54, P.outline);
  p.fill(20, 38, 32, 42, active ? P.beltBlueHi : P.metal);
  // Output chute east
  p.fill(s - 22, 40, s - 2, 56, P.metal);
  p.rect(s - 22, 40, s - 2, 56, P.outline);
  const cx = s / 2 + 4;
  const cy = s / 2 + 4;
  p.circle(cx, cy, 16, P.metalDark);
  p.circle(cx, cy, 13, P.metal);
  const spin = (frame / DRILL_FRAMES) * Math.PI * 2;
  const len = active ? 14 : 11;
  for (let i = 0; i < 4; i++) {
    const a = spin + (i * Math.PI * 2) / 4;
    line(
      p,
      Math.round(cx + Math.cos(a) * 3),
      Math.round(cy + Math.sin(a) * 3),
      Math.round(cx + Math.cos(a) * len),
      Math.round(cy + Math.sin(a) * len),
      P.drillBit,
    );
  }
  p.circle(cx, cy, 4, active ? P.beltBlueHi : P.metalLite);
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

  p.fill(8, 10, 56, 58, P.furnaceBrick);
  p.rect(8, 10, 56, 58, P.outline);
  for (let row = 0; row < 6; row++) {
    const y = 14 + row * 7;
    p.fill(10, y, 54, y + 1, P.furnaceDark);
    const offset = row % 2 === 0 ? 0 : 4;
    for (let x = 12 + offset; x < 52; x += 8) {
      p.fill(x, y + 1, x + 1, y + 6, P.furnaceDark);
    }
  }
  p.dither(10, 12, 54, 56, P.furnaceBrickLite, 0.1, 4);

  p.fill(38, 2, 50, 14, P.furnaceDark);
  p.rect(38, 2, 50, 14, P.outline);
  p.fill(40, 4, 48, 8, P.metal);

  p.fill(18, 28, 38, 52, P.furnaceDark);
  p.rect(18, 28, 38, 52, P.outline);
  if (frame === 0) {
    p.fill(22, 34, 34, 48, P.metalDark);
  } else {
    p.fill(22, 34, 34, 48, P.fireDeep);
    p.fill(24, 36, 32, 46, frame === 1 ? P.fireMid : P.fireHi);
    p.circle(28, 40, 3, P.fireHi);
    if (frame === 2) {
      p.circle(44, 2, 3, P.metalLite, 160);
      p.circle(46, 0, 2, P.metal, 120);
    }
  }

  p.fill(10, 10, 54, 14, P.furnaceBrickLite);
  return p;
}

/** Steel furnace 64×64 — metal shell, hotter glow. */
export function paintSteelFurnace(frame: number): Pix {
  const s = TILE * 2;
  const p = new Pix(s, s);
  p.fill(4, 6, s - 2, s - 2, P.shadow, 80);
  p.fill(8, 10, 56, 58, P.steelBody);
  p.rect(8, 10, 56, 58, P.outline);
  p.fill(10, 12, 54, 20, P.steelLite);
  p.fill(38, 2, 50, 14, P.metalDark);
  p.rect(38, 2, 50, 14, P.outline);
  p.fill(18, 28, 38, 52, P.furnaceDark);
  p.rect(18, 28, 38, 52, P.outline);
  if (frame === 0) {
    p.fill(22, 34, 34, 48, P.metalDark);
  } else {
    p.fill(22, 34, 34, 48, P.fireDeep);
    p.fill(24, 36, 32, 46, frame === 1 ? P.fireMid : P.fireHi);
    p.circle(28, 40, 4, P.fireHi);
  }
  // Steel rivets
  for (const [rx, ry] of [
    [12, 14],
    [50, 14],
    [12, 52],
    [50, 52],
  ]) {
    p.set(rx!, ry!, P.metalHi);
  }
  return p;
}

/** Inserter base (32×32). variant: burner | electric | fast | long */
export function paintInserterBase(
  variant: 'burner' | 'electric' | 'fast' | 'long' = 'burner',
): Pix {
  const p = new Pix(TILE, TILE);
  p.fill(6, 6, 26, 26, P.shadow, 70);
  const body =
    variant === 'fast'
      ? P.beltBlue
      : variant === 'long'
        ? P.steelBody
        : variant === 'electric'
          ? P.metalLite
          : P.metal;
  p.fill(8, 8, 24, 24, body);
  p.rect(8, 8, 24, 24, P.outline);
  p.fill(10, 10, 22, 14, P.metalLite);
  if (variant === 'burner') {
    p.fill(11, 16, 21, 22, P.rust);
    p.rect(11, 16, 21, 22, P.outline);
  } else {
    p.fill(11, 16, 21, 22, P.metalDark);
    p.rect(11, 16, 21, 22, P.outline);
    p.fill(13, 18, 19, 20, variant === 'fast' ? P.beltBlueHi : P.beltHi);
  }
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
    case 'iron-gear-wheel':
      p.circle(6, 6, 5, P.gear);
      p.circle(6, 6, 2, P.metalDark);
      for (const [gx, gy] of [
        [6, 1],
        [10, 6],
        [6, 10],
        [2, 6],
      ]) {
        p.set(gx!, gy!, P.gear);
      }
      break;
    case 'copper-cable':
      p.fill(2, 4, 10, 8, P.cable);
      p.fill(3, 5, 9, 7, P.copperHi);
      p.set(4, 3, P.cable);
      p.set(8, 8, P.cable);
      break;
    case 'electronic-circuit':
      p.fill(1, 2, 11, 10, P.circuitGreen);
      p.rect(1, 2, 11, 10, P.outline);
      p.fill(3, 4, 5, 6, P.metalHi);
      p.fill(7, 5, 9, 8, P.metalDark);
      break;
    case 'automation-science-pack':
      p.fill(2, 1, 10, 11, P.scienceRed);
      p.rect(2, 1, 10, 11, P.outline);
      p.fill(4, 3, 8, 5, P.metalHi);
      p.fill(5, 6, 7, 9, P.metalLite);
      break;
    case 'logistic-science-pack':
      p.fill(2, 1, 10, 11, P.scienceGreen);
      p.rect(2, 1, 10, 11, P.outline);
      p.fill(4, 3, 8, 5, P.metalHi);
      p.fill(5, 6, 7, 9, P.metalLite);
      break;
    case 'steel-plate':
      p.fill(1, 3, 11, 9, P.steelLite);
      p.rect(1, 3, 11, 9, P.metalDark);
      p.fill(2, 4, 10, 5, P.metalHi);
      break;
    default:
      p.circle(6, 6, 4, P.metalLite);
      break;
  }
  return p;
}

/** Assembling machine 1 — 96×96. frame spins the arm when active. */
export function paintAssembler(frame: number, active: boolean): Pix {
  const s = TILE * 3;
  const p = new Pix(s, s);
  p.fill(6, 6, s - 4, s - 4, P.shadow, 80);
  p.fill(8, 10, s - 8, s - 8, P.assemblerBody);
  p.rect(8, 10, s - 8, s - 8, P.outline);
  p.fill(12, 14, s - 12, 28, P.assemblerLite);
  // Corner mounts
  for (const [mx, my] of [
    [14, 16],
    [s - 18, 16],
    [14, s - 20],
    [s - 18, s - 20],
  ]) {
    p.fill(mx!, my!, mx! + 6, my! + 6, P.metalDark);
    p.set(mx! + 2, my! + 2, P.metalHi);
  }
  // Crafting bay
  p.fill(28, 32, s - 28, s - 24, P.metalDark);
  p.rect(28, 32, s - 28, s - 24, P.outline);
  const cx = s / 2;
  const cy = s / 2 + 4;
  p.circle(cx, cy, 14, P.metal);
  p.circle(cx, cy, 10, P.assemblerLite);
  if (active) {
    const a = (frame / ASSEMBLER_FRAMES) * Math.PI * 2;
    const x2 = Math.round(cx + Math.cos(a) * 12);
    const y2 = Math.round(cy + Math.sin(a) * 12);
    line(p, cx, cy, x2, y2, P.assemblerAccent);
    p.circle(cx, cy, 3, P.fireMid);
  } else {
    p.circle(cx, cy, 3, P.metalDark);
  }
  // Status lamp
  p.fill(s - 22, 16, s - 14, 22, active ? P.fireHi : P.metalDark);
  return p;
}

/** Small electric pole 32×32. */
export function paintPole(): Pix {
  const p = new Pix(TILE, TILE);
  p.fill(14, 4, 18, 28, P.poleWood);
  p.rect(14, 4, 18, 28, P.outline);
  p.fill(8, 6, 24, 10, P.metal);
  p.rect(8, 6, 24, 10, P.outline);
  p.set(9, 7, P.poleWire);
  p.set(22, 7, P.poleWire);
  p.fill(12, 26, 20, 30, P.metalDark);
  return p;
}

/** Boiler 64×96 (2×3). frame glows firebox when lit. */
export function paintBoiler(frame: number, lit: boolean): Pix {
  const w = TILE * 2;
  const h = TILE * 3;
  const p = new Pix(w, h);
  p.fill(4, 4, w - 2, h - 2, P.shadow, 70);
  p.fill(8, 10, w - 8, h - 10, P.boilerBody);
  p.rect(8, 10, w - 8, h - 10, P.outline);
  p.fill(12, 14, w - 12, 28, P.boilerLite);
  // Chimney / steam vent
  p.fill(w / 2 - 6, 2, w / 2 + 6, 14, P.metalDark);
  p.rect(w / 2 - 6, 2, w / 2 + 6, 14, P.outline);
  if (lit && frame > 0) {
    p.circle(w / 2, 2, 3 + frame, P.metalLite, 140);
  }
  // Firebox
  p.fill(16, h - 36, w - 16, h - 14, P.metalDark);
  p.rect(16, h - 36, w - 16, h - 14, P.outline);
  if (lit) {
    p.fill(20, h - 32, w - 20, h - 18, frame === 0 ? P.fireDeep : P.fireMid);
    if (frame === 2) p.circle(w / 2, h - 26, 4, P.fireHi);
  }
  // Pipe stubs (east/west feel)
  p.fill(0, 40, 10, 52, P.metal);
  p.fill(w - 10, 40, w, 52, P.metal);
  return p;
}

/** Steam engine 96×64 (3×2). frame animates piston. */
export function paintSteamEngine(frame: number, active: boolean): Pix {
  const w = TILE * 3;
  const h = TILE * 2;
  const p = new Pix(w, h);
  p.fill(4, 6, w - 2, h - 2, P.shadow, 70);
  p.fill(8, 12, w - 8, h - 10, P.engineBody);
  p.rect(8, 12, w - 8, h - 10, P.outline);
  p.fill(12, 16, w - 12, 28, P.engineLite);
  // Cylinder
  p.fill(18, 30, 50, h - 14, P.metalDark);
  p.rect(18, 30, 50, h - 14, P.outline);
  const piston = active ? 18 + (frame % ENGINE_FRAMES) * 4 : 22;
  p.fill(piston, 34, piston + 14, h - 18, P.metalLite);
  // Flywheel
  const fx = w - 28;
  const fy = h / 2 + 4;
  p.circle(fx, fy, 16, P.metalDark);
  p.circle(fx, fy, 12, P.metal);
  if (active) {
    const a = (frame / ENGINE_FRAMES) * Math.PI * 2;
    line(
      p,
      fx,
      fy,
      Math.round(fx + Math.cos(a) * 10),
      Math.round(fy + Math.sin(a) * 10),
      P.assemblerAccent,
    );
  }
  p.circle(fx, fy, 3, P.metalHi);
  return p;
}

/** Lab 96×96. frame pulses glass when researching. */
export function paintLab(frame: number, active: boolean): Pix {
  const s = TILE * 3;
  const p = new Pix(s, s);
  p.fill(6, 6, s - 4, s - 4, P.shadow, 80);
  p.fill(10, 12, s - 10, s - 10, P.labBody);
  p.rect(10, 12, s - 10, s - 10, P.outline);
  p.fill(16, 18, s - 16, 34, P.assemblerLite);
  // Glass dome / windows
  p.fill(28, 40, s - 28, s - 24, P.metalDark);
  p.rect(28, 40, s - 28, s - 24, P.outline);
  const glass = active
    ? frame === 0
      ? P.labGlass
      : frame === 1
        ? P.scienceRed
        : P.fireHi
    : '#2a4050';
  p.fill(34, 46, s - 34, s - 30, glass, active ? 220 : 180);
  // Pack slot indicator
  p.fill(s / 2 - 8, 20, s / 2 + 8, 30, active ? P.scienceRed : P.metalDark);
  p.rect(s / 2 - 8, 20, s / 2 + 8, 30, P.outline);
  return p;
}

export function paintGhost(): Pix {
  const p = new Pix(TILE, TILE);
  p.rect(1, 1, TILE - 1, TILE - 1, P.beltHi, 180);
  p.fill(2, 2, TILE - 2, TILE - 2, P.beltLite, 40);
  return p;
}
