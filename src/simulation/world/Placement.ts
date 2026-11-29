import { BUILDINGS } from '../../data/buildings';
import type { BuildingType, Direction, WorldState } from '../../types';
import { createBuilding } from './BuildingFactory';
import type { ChunkManager } from './ChunkManager';
import { tileKey } from './ChunkManager';

export function canPlaceBuilding(
  world: WorldState,
  chunks: ChunkManager,
  type: BuildingType,
  x: number,
  y: number,
): boolean {
  const def = BUILDINGS[type];
  for (let dy = 0; dy < def.height; dy++) {
    for (let dx = 0; dx < def.width; dx++) {
      const tx = x + dx;
      const ty = y + dy;
      const tile = chunks.getTile(world, tx, ty);
      if (tile.terrain === 'water') return false;
      if (world.buildingByTile.has(tileKey(tx, ty))) return false;
      if (tile.resource && !def.placeableOnResource && type !== 'transport-belt') {
        // Belts and inserters/chests/furnaces shouldn't sit on ore for Phase 1
        // except drills. Allow belts/inserters/chests on resource for convenience
        // like Factorio (buildings can cover ore but don't mine it).
      }
    }
  }

  // Drills should cover at least one resource tile
  if (type === 'burner-mining-drill') {
    let hasResource = false;
    for (let dy = 0; dy < def.height; dy++) {
      for (let dx = 0; dx < def.width; dx++) {
        const tile = chunks.getTile(world, x + dx, y + dy);
        if (tile.resource && tile.resource.amount > 0) {
          hasResource = true;
        }
      }
    }
    if (!hasResource) return false;
  }

  return true;
}

export function placeBuilding(
  world: WorldState,
  chunks: ChunkManager,
  type: BuildingType,
  x: number,
  y: number,
  direction: Direction,
): boolean {
  if (!canPlaceBuilding(world, chunks, type, x, y)) return false;
  const building = createBuilding(world, type, x, y, direction);
  world.buildings.set(building.id, building);
  const def = BUILDINGS[type];
  for (let dy = 0; dy < def.height; dy++) {
    for (let dx = 0; dx < def.width; dx++) {
      const tx = x + dx;
      const ty = y + dy;
      const tile = chunks.getTile(world, tx, ty);
      tile.buildingId = building.id;
      world.buildingByTile.set(tileKey(tx, ty), building.id);
    }
  }
  return true;
}

export function getBuildingAt(
  world: WorldState,
  x: number,
  y: number,
): string | undefined {
  return world.buildingByTile.get(tileKey(x, y));
}
