import {
  BUILDINGS,
  isDrillBuilding,
  isSplitterBuilding,
  isUndergroundBuilding,
} from '../../data/buildings';
import type { BuildingType, Direction, WorldState } from '../../types';
import { createBuilding } from './BuildingFactory';
import type { ChunkManager } from './ChunkManager';
import { tileKey } from './ChunkManager';
import { directionDelta, opposite } from './directions';

function footprintFor(
  type: BuildingType,
  direction: Direction,
): { width: number; height: number } {
  if (isSplitterBuilding(type)) {
    if (direction === 'E' || direction === 'W') {
      return { width: 1, height: 2 };
    }
    return { width: 2, height: 1 };
  }
  const def = BUILDINGS[type];
  return { width: def.width, height: def.height };
}

export function canPlaceBuilding(
  world: WorldState,
  chunks: ChunkManager,
  type: BuildingType,
  x: number,
  y: number,
  direction: Direction = 'E',
): boolean {
  const { width, height } = footprintFor(type, direction);
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      const tx = x + dx;
      const ty = y + dy;
      const tile = chunks.getTile(world, tx, ty);
      if (tile.terrain === 'water') return false;
      if (world.buildingByTile.has(tileKey(tx, ty))) return false;
    }
  }

  if (isDrillBuilding(type)) {
    let hasResource = false;
    for (let dy = 0; dy < height; dy++) {
      for (let dx = 0; dx < width; dx++) {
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

function tryPairUnderground(
  world: WorldState,
  buildingId: string,
): void {
  const building = world.buildings.get(buildingId);
  if (!building?.belt?.underground) return;
  const ug = building.belt.underground;
  const tier = building.belt.tier;
  const dir = building.belt.direction;
  const forward = directionDelta(dir);
  const backward = directionDelta(opposite(dir));

  // Look behind for an unpaired entrance facing the same way → we are the exit
  // (Factorio: place entrance, then exit further along travel direction)
  for (let dist = 1; dist <= ug.maxDistance; dist++) {
    const tx = building.x + backward.x * dist;
    const ty = building.y + backward.y * dist;
    const otherId = world.buildingByTile.get(tileKey(tx, ty));
    if (!otherId) continue;
    const other = world.buildings.get(otherId);
    if (!other?.belt?.underground) continue;
    if (other.belt.tier !== tier) continue;
    if (other.belt.direction !== dir) continue;
    if (other.belt.underground.kind !== 'input') continue;
    if (other.belt.underground.pairId) continue;

    ug.kind = 'output';
    ug.pairId = other.id;
    other.belt.underground.pairId = building.id;
    return;
  }

  // Look ahead for an unpaired exit facing the same way → we are the entrance
  for (let dist = 1; dist <= ug.maxDistance; dist++) {
    const tx = building.x + forward.x * dist;
    const ty = building.y + forward.y * dist;
    const otherId = world.buildingByTile.get(tileKey(tx, ty));
    if (!otherId) continue;
    const other = world.buildings.get(otherId);
    if (!other?.belt?.underground) continue;
    if (other.belt.tier !== tier) continue;
    if (other.belt.direction !== dir) continue;
    if (other.belt.underground.kind !== 'output') continue;
    if (other.belt.underground.pairId) continue;

    ug.kind = 'input';
    ug.pairId = other.id;
    other.belt.underground.pairId = building.id;
    return;
  }

  // Default: unpaired entrance
  ug.kind = 'input';
  ug.pairId = null;
}

export function placeBuilding(
  world: WorldState,
  chunks: ChunkManager,
  type: BuildingType,
  x: number,
  y: number,
  direction: Direction,
): boolean {
  if (!canPlaceBuilding(world, chunks, type, x, y, direction)) return false;
  const building = createBuilding(world, type, x, y, direction);
  world.buildings.set(building.id, building);
  for (let dy = 0; dy < building.height; dy++) {
    for (let dx = 0; dx < building.width; dx++) {
      const tx = x + dx;
      const ty = y + dy;
      const tile = chunks.getTile(world, tx, ty);
      tile.buildingId = building.id;
      world.buildingByTile.set(tileKey(tx, ty), building.id);
    }
  }

  if (isUndergroundBuilding(type)) {
    tryPairUnderground(world, building.id);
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
