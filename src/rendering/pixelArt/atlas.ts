import Phaser from 'phaser';
import {
  ASSEMBLER_FRAMES,
  BELT_FRAMES,
  BOILER_FRAMES,
  DRILL_FRAMES,
  ENGINE_FRAMES,
  FURNACE_FRAMES,
  ITEM,
  LAB_FRAMES,
  TILE,
  WATER_FRAMES,
  paintAssembler,
  paintBelt,
  paintBoiler,
  paintChest,
  paintDirt,
  paintDrill,
  paintElectricDrill,
  paintFurnace,
  paintGhost,
  paintGrass,
  paintInserterArm,
  paintInserterBase,
  paintItem,
  paintLab,
  paintLanePreview,
  paintPole,
  paintResource,
  paintSplitter,
  paintSteamEngine,
  paintSteelFurnace,
  paintUndergroundBelt,
  paintWater,
} from './sprites';
import type { Pix } from './draw';
import type { BeltTier } from '../../types';

export const ATLAS_KEY = 'factory-atlas';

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
  for (const tier of ['yellow', 'red', 'blue'] as const) {
    for (let f = 0; f < BELT_FRAMES; f++) {
      frames.push({ name: `belt_${tier}_${f}`, pix: paintBelt(f, tier) });
      frames.push({
        name: `ug_input_${tier}_${f}`,
        pix: paintUndergroundBelt(f, tier, 'input'),
      });
      frames.push({
        name: `ug_output_${tier}_${f}`,
        pix: paintUndergroundBelt(f, tier, 'output'),
      });
      frames.push({
        name: `splitter_${tier}_${f}`,
        pix: paintSplitter(f, tier),
      });
    }
  }
  for (const active of [0, 1] as const) {
    for (let f = 0; f < DRILL_FRAMES; f++) {
      frames.push({
        name: `drill_${active}_${f}`,
        pix: paintDrill(f, active === 1),
      });
      frames.push({
        name: `edrill_${active}_${f}`,
        pix: paintElectricDrill(f, active === 1),
      });
    }
  }
  for (let f = 0; f < FURNACE_FRAMES; f++) {
    frames.push({ name: `furnace_${f}`, pix: paintFurnace(f) });
    frames.push({ name: `sfurnace_${f}`, pix: paintSteelFurnace(f) });
  }
  for (const active of [0, 1] as const) {
    for (let f = 0; f < ASSEMBLER_FRAMES; f++) {
      frames.push({
        name: `assembler_${active}_${f}`,
        pix: paintAssembler(f, active === 1),
      });
    }
  }
  frames.push({ name: 'pole', pix: paintPole() });
  for (const lit of [0, 1] as const) {
    for (let f = 0; f < BOILER_FRAMES; f++) {
      frames.push({
        name: `boiler_${lit}_${f}`,
        pix: paintBoiler(f, lit === 1),
      });
    }
  }
  for (const active of [0, 1] as const) {
    for (let f = 0; f < ENGINE_FRAMES; f++) {
      frames.push({
        name: `engine_${active}_${f}`,
        pix: paintSteamEngine(f, active === 1),
      });
    }
  }
  for (const active of [0, 1] as const) {
    for (let f = 0; f < LAB_FRAMES; f++) {
      frames.push({
        name: `lab_${active}_${f}`,
        pix: paintLab(f, active === 1),
      });
    }
  }
  frames.push({ name: 'inserter_base', pix: paintInserterBase('burner') });
  frames.push({
    name: 'inserter_base_electric',
    pix: paintInserterBase('electric'),
  });
  frames.push({ name: 'inserter_base_fast', pix: paintInserterBase('fast') });
  frames.push({ name: 'inserter_base_long', pix: paintInserterBase('long') });
  frames.push({ name: 'inserter_arm', pix: paintInserterArm() });
  frames.push({ name: 'chest', pix: paintChest() });
  for (const item of [
    'iron-ore',
    'copper-ore',
    'coal',
    'stone',
    'iron-plate',
    'copper-plate',
    'steel-plate',
    'iron-gear-wheel',
    'copper-cable',
    'electronic-circuit',
    'automation-science-pack',
    'logistic-science-pack',
  ]) {
    frames.push({ name: `item_${item}`, pix: paintItem(item) });
  }
  frames.push({ name: 'ghost', pix: paintGhost() });
  frames.push({ name: 'lane_preview', pix: paintLanePreview() });

  const cell = TILE * 3;
  const cols = 8;
  const rows = Math.ceil(frames.length / cols);
  const canvas = document.createElement('canvas');
  canvas.width = cols * cell;
  canvas.height = rows * cell;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;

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
  });

  texture.refresh();
  void ITEM;
}

export function beltFrameName(tick: number, tier: BeltTier = 'yellow'): string {
  return `belt_${tier}_${Math.floor(tick / 2) % BELT_FRAMES}`;
}

export function undergroundFrameName(
  tick: number,
  tier: BeltTier,
  kind: 'input' | 'output',
): string {
  return `ug_${kind}_${tier}_${Math.floor(tick / 2) % BELT_FRAMES}`;
}

export function splitterFrameName(tick: number, tier: BeltTier): string {
  return `splitter_${tier}_${Math.floor(tick / 2) % BELT_FRAMES}`;
}

export function waterFrameName(tick: number): string {
  return `water_${Math.floor(tick / 20) % WATER_FRAMES}`;
}

export function drillFrameName(tick: number, active: boolean): string {
  const a = active ? 1 : 0;
  const f = active ? Math.floor(tick / 3) % DRILL_FRAMES : 0;
  return `drill_${a}_${f}`;
}

export function electricDrillFrameName(tick: number, active: boolean): string {
  const a = active ? 1 : 0;
  const f = active ? Math.floor(tick / 3) % DRILL_FRAMES : 0;
  return `edrill_${a}_${f}`;
}

export function furnaceFrameName(tick: number, active: boolean): string {
  if (!active) return 'furnace_0';
  return `furnace_${1 + (Math.floor(tick / 8) % (FURNACE_FRAMES - 1))}`;
}

export function steelFurnaceFrameName(tick: number, active: boolean): string {
  if (!active) return 'sfurnace_0';
  return `sfurnace_${1 + (Math.floor(tick / 8) % (FURNACE_FRAMES - 1))}`;
}

export function assemblerFrameName(tick: number, active: boolean): string {
  const a = active ? 1 : 0;
  const f = active ? Math.floor(tick / 4) % ASSEMBLER_FRAMES : 0;
  return `assembler_${a}_${f}`;
}

export function boilerFrameName(tick: number, lit: boolean): string {
  const a = lit ? 1 : 0;
  const f = lit ? Math.floor(tick / 8) % BOILER_FRAMES : 0;
  return `boiler_${a}_${f}`;
}

export function engineFrameName(tick: number, active: boolean): string {
  const a = active ? 1 : 0;
  const f = active ? Math.floor(tick / 3) % ENGINE_FRAMES : 0;
  return `engine_${a}_${f}`;
}

export function labFrameName(tick: number, active: boolean): string {
  const a = active ? 1 : 0;
  const f = active ? Math.floor(tick / 10) % LAB_FRAMES : 0;
  return `lab_${a}_${f}`;
}
