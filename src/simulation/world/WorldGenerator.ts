import type { ResourceType, TerrainType, TileResource, WorldTile } from '../../types';

/** Deterministic hash noise in [0, 1). */
export function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed * 982451653;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n = n ^ (n >>> 16);
  return (n >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number, seed: number, scale: number): number {
  const sx = x / scale;
  const sy = y / scale;
  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  const fx = sx - x0;
  const fy = sy - y0;
  const sxSmooth = fx * fx * (3 - 2 * fx);
  const sySmooth = fy * fy * (3 - 2 * fy);

  const n00 = hash2(x0, y0, seed);
  const n10 = hash2(x0 + 1, y0, seed);
  const n01 = hash2(x0, y0 + 1, seed);
  const n11 = hash2(x0 + 1, y0 + 1, seed);

  const nx0 = n00 * (1 - sxSmooth) + n10 * sxSmooth;
  const nx1 = n01 * (1 - sxSmooth) + n11 * sxSmooth;
  return nx0 * (1 - sySmooth) + nx1 * sySmooth;
}

const RESOURCE_TYPES: ResourceType[] = ['iron-ore', 'copper-ore', 'coal', 'stone'];

interface PatchSpec {
  type: ResourceType;
  cx: number;
  cy: number;
  radius: number;
  richness: number;
}

function generateStarterPatches(seed: number): PatchSpec[] {
  const patches: PatchSpec[] = [
    { type: 'iron-ore', cx: 8, cy: -6, radius: 5, richness: 8000 },
    { type: 'copper-ore', cx: -10, cy: -4, radius: 4.5, richness: 7000 },
    { type: 'coal', cx: 4, cy: 10, radius: 4, richness: 6000 },
    { type: 'stone', cx: -6, cy: 8, radius: 4, richness: 5000 },
  ];

  // Extra patches further out, deterministic from seed
  for (let i = 0; i < 12; i++) {
    const angle = hash2(i, 1, seed) * Math.PI * 2;
    const dist = 35 + hash2(i, 2, seed) * 40;
    const type = RESOURCE_TYPES[Math.floor(hash2(i, 3, seed) * RESOURCE_TYPES.length)]!;
    patches.push({
      type,
      cx: Math.round(Math.cos(angle) * dist),
      cy: Math.round(Math.sin(angle) * dist),
      radius: 3 + hash2(i, 4, seed) * 4,
      richness: 2000 + hash2(i, 5, seed) * 8000,
    });
  }
  return patches;
}

function resourceAt(
  x: number,
  y: number,
  patches: PatchSpec[],
  seed: number,
): TileResource | null {
  let best: TileResource | null = null;
  let bestStrength = 0;

  for (const patch of patches) {
    const dx = x - patch.cx;
    const dy = y - patch.cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > patch.radius) continue;
    const falloff = 1 - dist / patch.radius;
    const noise = 0.6 + 0.4 * hash2(x, y, seed + patch.type.length);
    const strength = falloff * noise;
    if (strength > bestStrength && strength > 0.25) {
      bestStrength = strength;
      const amount = Math.floor(patch.richness * strength);
      if (amount > 0) {
        best = { type: patch.type, amount };
      }
    }
  }
  return best;
}

export class WorldGenerator {
  readonly seed: number;
  private readonly patches: PatchSpec[];

  constructor(seed: number) {
    this.seed = seed;
    this.patches = generateStarterPatches(seed);
  }

  generateTile(x: number, y: number): WorldTile {
    const waterNoise = valueNoise(x, y, this.seed + 7, 18);
    const shore = valueNoise(x, y, this.seed + 11, 8);
    let terrain: TerrainType = 'grass';

    // Keep spawn area dry
    const distSpawn = Math.sqrt(x * x + y * y);
    if (distSpawn > 18 && waterNoise > 0.72 && shore > 0.45) {
      terrain = 'water';
    } else if (waterNoise > 0.62) {
      terrain = 'dirt';
    }

    const resource =
      terrain === 'water' ? null : resourceAt(x, y, this.patches, this.seed);

    return {
      terrain,
      resource,
      buildingId: null,
    };
  }
}
