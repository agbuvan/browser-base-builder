import Phaser from 'phaser';
import {
  BELT_FRAMES,
  DRILL_FRAMES,
  FURNACE_FRAMES,
  ITEM,
  TILE,
  WATER_FRAMES,
  paintBelt,
  paintChest,
  paintDirt,
  paintDrill,
  paintFurnace,
  paintGhost,
  paintGrass,
  paintInserterArm,
  paintInserterBase,
  paintItem,
  paintResource,
  paintWater,
} from './sprites';
import type { Pix } from './draw';

export const ATLAS_KEY = 'factory-atlas';

export type AtlasFrame =
  | `grass_${number}`
  | `dirt_${number}`
  | `water_${number}`
  | `res_iron-ore_${number}`
  | `res_copper-ore_${number}`
  | `res_coal_${number}`
  | `res_stone_${number}`
  | `belt_${number}`
  | `drill_${0 | 1}_${number}`
  | `furnace_${number}`
  | 'inserter_base'
  | 'inserter_arm'
  | 'chest'
  | `item_${string}`
  | 'ghost';

interface FrameEntry {
  name: string;
  pix: Pix;
}

/**
 * Generate original pixel atlas into Phaser textures (one canvas sheet).
 * Safe to call once from scene.create().
 */
export function generateFactoryAtlas(scene: Phaser.Scene): void {
  if (scene.textures.exists(ATLAS_KEY)) return;

  const frames: FrameEntry[] = [];

  for (let v = 0; v < 4; v++) {
    frames.push({ name: `grass_${v}`, pix: paintGrass(v) });
    frames.push({ name: `dirt_${v}`, pix: paintDirt(v) });
  }
  for (let f = 0; f < WATER_FRAMES; f++) {
    frames.push({ name: `water_${f}`, pix: paintWater(f) });
  }
  for (const kind of ['iron-ore', 'copper-ore', 'coal', 'stone'] as const) {
    for (let d = 0; d < 3; d++) {
      frames.push({ name: `res_${kind}_${d}`, pix: paintResource(kind, d) });
    }
  }
  for (let f = 0; f < BELT_FRAMES; f++) {
    frames.push({ name: `belt_${f}`, pix: paintBelt(f) });
  }
  for (const active of [0, 1] as const) {
    for (let f = 0; f < DRILL_FRAMES; f++) {
      frames.push({
        name: `drill_${active}_${f}`,
        pix: paintDrill(f, active === 1),
      });
    }
  }
  for (let f = 0; f < FURNACE_FRAMES; f++) {
    frames.push({ name: `furnace_${f}`, pix: paintFurnace(f) });
  }
  frames.push({ name: 'inserter_base', pix: paintInserterBase() });
  frames.push({ name: 'inserter_arm', pix: paintInserterArm() });
  frames.push({ name: 'chest', pix: paintChest() });
  for (const item of [
    'iron-ore',
    'copper-ore',
    'coal',
    'stone',
    'iron-plate',
    'copper-plate',
  ]) {
    frames.push({ name: `item_${item}`, pix: paintItem(item) });
  }
  frames.push({ name: 'ghost', pix: paintGhost() });

  // Pack into a grid: cell size = max frame (64)
  const cell = TILE * 2;
  const cols = 8;
  const rows = Math.ceil(frames.length / cols);
  const canvas = document.createElement('canvas');
  canvas.width = cols * cell;
  canvas.height = rows * cell;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;

  const frameData: Record<
    string,
    { frame: { x: number; y: number; w: number; h: number } }
  > = {};

  const texture = scene.textures.addCanvas(ATLAS_KEY, canvas);
  if (!texture) {
    throw new Error('Failed to create factory atlas texture');
  }

  frames.forEach((entry, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const dx = col * cell;
    const dy = row * cell;
    entry.pix.blitTo(ctx, dx, dy);
    texture.add(entry.name, 0, dx, dy, entry.pix.w, entry.pix.h);
    frameData[entry.name] = {
      frame: { x: dx, y: dy, w: entry.pix.w, h: entry.pix.h },
    };
  });

  // Refresh GPU upload after all putImageData calls
  texture.refresh();
  void frameData;
  void ITEM;
}

export function beltFrameName(tick: number): string {
  // Faster cycle so chevron scroll reads clearly at phone scale
  return `belt_${Math.floor(tick / 2) % BELT_FRAMES}`;
}

export function waterFrameName(tick: number): string {
  return `water_${Math.floor(tick / 20) % WATER_FRAMES}`;
}

export function drillFrameName(tick: number, active: boolean): string {
  const a = active ? 1 : 0;
  const f = active ? Math.floor(tick / 3) % DRILL_FRAMES : 0;
  return `drill_${a}_${f}`;
}

export function furnaceFrameName(tick: number, active: boolean): string {
  if (!active) return 'furnace_0';
  return `furnace_${1 + (Math.floor(tick / 8) % (FURNACE_FRAMES - 1))}`;
}
