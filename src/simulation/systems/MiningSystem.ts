import { UPS, isFurnaceBuilding } from '../../data/buildings';
import { getItem } from '../../data/items';
import type { Building, Direction, WorldState } from '../../types';
import { canInsert, insertItem, takeOne } from '../inventory';
import { tileKey } from '../world/ChunkManager';
import type { ChunkManager } from '../world/ChunkManager';
import { nearLaneFromApproach } from '../world/directions';
import { tryInsertOntoBelt } from './BeltSystem';
import { getSatisfaction } from './PowerSystem';

function refuelDrill(drill: Building): void {
  if (!drill.drill || !drill.fuelInventory) return;
  if (drill.drill.fuelPerTick <= 0) return;
  if (drill.drill.fuelBuffer > 0) return;
  const fuel = takeOne(drill.fuelInventory);
  if (!fuel) return;
  const value = getItem(fuel.itemId).fuelValue;
  if (!value) {
    insertItem(drill.fuelInventory, fuel.itemId, 1);
    return;
  }
  drill.drill.fuelBuffer = value;
}

function canMine(world: WorldState, drill: Building): boolean {
  if (!drill.drill) return false;
  if (drill.drill.fuelPerTick > 0) {
    return drill.drill.fuelBuffer > 0;
  }
  // Electric
  return getSatisfaction(world, drill.id) > 0;
}

function tryOutput(world: WorldState, drill: Building, itemId: string): boolean {
  if (!drill.drill) return false;
  const ox = drill.x + drill.drill.outputOffset.x;
  const oy = drill.y + drill.drill.outputOffset.y;

  const lane = nearLaneFromApproach(
    beltDirOrFallback(world, ox, oy),
    drill.x,
    drill.y,
    ox,
    oy,
  );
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

  if (isFurnaceBuilding(target.type)) {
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
  return b?.belt?.direction ?? b?.splitter?.direction ?? 'E';
}

export function tickMining(world: WorldState, chunks: ChunkManager): void {
  for (const building of world.buildings.values()) {
    if (!building.drill) continue;
    refuelDrill(building);
    if (!canMine(world, building)) continue;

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

    const sat =
      building.drill.fuelPerTick > 0
        ? 1
        : getSatisfaction(world, building.id);

    if (building.drill.fuelPerTick > 0) {
      building.drill.fuelBuffer -= building.drill.fuelPerTick;
    }

    building.drill.miningProgress +=
      (building.drill.miningSpeed * sat) / UPS;

    if (building.drill.miningProgress < 1) continue;

    const oreType = targetTile.resource.type;
    if (!tryOutput(world, building, oreType)) {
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
