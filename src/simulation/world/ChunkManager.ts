import type { WorldState, WorldTile } from '../../types';
import { WorldGenerator } from './WorldGenerator';

export function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

export class ChunkManager {
  private readonly generator: WorldGenerator;

  constructor(generator: WorldGenerator) {
    this.generator = generator;
  }

  getTile(world: WorldState, x: number, y: number): WorldTile {
    const key = tileKey(x, y);
    let tile = world.tiles.get(key);
    if (!tile) {
      tile = this.generator.generateTile(x, y);
      world.tiles.set(key, tile);
    }
    return tile;
  }

  ensureArea(world: WorldState, minX: number, minY: number, maxX: number, maxY: number): void {
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        this.getTile(world, x, y);
      }
    }
  }
}
