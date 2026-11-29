import {
  BURNER_DRILL_FUEL_PER_TICK,
  BURNER_DRILL_MINING_SPEED,
  UPS,
} from '../../data/buildings';
import { getItem } from '../../data/items';
import type { Building, Direction, WorldState } from '../../types';
import { canInsert, insertItem, takeOne } from '../inventory';
import { tileKey } from '../world/ChunkManager';
import type { ChunkManager } from '../world/ChunkManager';
import { nearLaneFromApproach } from '../world/directions';
import { tryInsertOntoBelt } from './BeltSystem';

function refuelDrill(drill: Building): void {
  if (!drill.drill || !drill.fuelInventory) return;
  if (drill.drill.fuelBuffer > 0) return;
  const fuel = takeOne(drill.fuelInventory);
  if (!fuel) return;
  const value = getItem(fuel.itemId).fuelValue;
  if (!value) {
    // Put non-fuel back
    insertItem(drill.fuelInventory, fuel.itemId, 1);
    return;
  }
  drill.drill.fuelBuffer = value;
}

function tryOutput(world: WorldState, drill: Building, itemId: string): boolean {
  if (!drill.drill) return false;
  const ox = drill.x + drill.drill.outputOffset.x;
  const oy = drill.y + drill.drill.outputOffset.y;

  // Near lane relative to drill body → belt (Factorio-style side of belt).
  const lane = nearLaneFromApproach(beltDirOrFallback(world, ox, oy), drill.x, drill.y, ox, oy);
  if (tryInsertOntoBelt(world, ox, oy, itemId, lane)) return true;

  const targetId = world.buildingByTile.get(tileKey(ox, oy));
  if (!targetId) return false;
  const target = world.buildings.get(targetId);
  if (!target) return false;

  if (target.chest) {
    if (!canInsert(target.chest.inventory, itemId, 1)) return false;
    insertItem(target.chest.inventory, itemId, 1);
    return true;
  }

  // Furnace input
  if (target.type === 'stone-furnace') {
    if (!canInsert(target.inventory, itemId, 1)) return false;
    insertItem(target.inventory, itemId, 1);
    return true;
  }

  return false;
}

function beltDirOrFallback(world: WorldState, x: number, y: number): Direction {
  const id = world.buildingByTile.get(tileKey(x, y));
  if (!id) return 'E';
  const b = world.buildings.get(id);
  return b?.belt?.direction ?? 'E';
}

export function tickMining(world: WorldState, chunks: ChunkManager): void {
  for (const building of world.buildings.values()) {
    if (!building.drill) continue;
    refuelDrill(building);
    if (building.drill.fuelBuffer <= 0) continue;

    // Find richest / any resource under coverage
    let targetTile = null as ReturnType<ChunkManager['getTile']> | null;
    let tx = 0;
    let ty = 0;
    for (const cell of building.drill.coverage) {
      const tile = chunks.getTile(world, cell.x, cell.y);
      if (tile.resource && tile.resource.amount > 0) {
        if (!targetTile || tile.resource.amount > targetTile.resource!.amount) {
          targetTile = tile;
          tx = cell.x;
          ty = cell.y;
        }
      }
    }
    if (!targetTile?.resource) continue;

    building.drill.fuelBuffer -= BURNER_DRILL_FUEL_PER_TICK;
    building.drill.miningProgress += BURNER_DRILL_MINING_SPEED / UPS;

    if (building.drill.miningProgress < 1) continue;

    // Try to output one ore; only deplete on success
    const oreType = targetTile.resource.type;
    if (!tryOutput(world, building, oreType)) {
      // Hold progress at 1 until output clears (Factorio-like blocking)
      building.drill.miningProgress = 1;
      continue;
    }

    building.drill.miningProgress -= 1;
    targetTile.resource.amount -= 1;
    if (targetTile.resource.amount <= 0) {
      targetTile.resource = null;
      void tx;
      void ty;
    }
  }
}
