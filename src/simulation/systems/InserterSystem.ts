import { getItem } from '../../data/items';
import { isFurnaceBuilding } from '../../data/buildings';
import type { Building, ItemStack, WorldState } from '../../types';
import {
  canInsert,
  findFirstItem,
  insertItem,
  takeOne,
} from '../inventory';
import { tileKey } from '../world/ChunkManager';
import {
  farLaneFromApproach,
  nearLaneFromApproach,
} from '../world/directions';
import {
  findBeltItemPreferringLane,
  removeBeltItem,
  tryInsertOntoBelt,
} from './BeltSystem';
import { getSatisfaction } from './PowerSystem';

/** Fractional fuel debt per inserter id (coal units). */
const fuelDebt = new Map<string, number>();

function hasFuel(inserter: Building): boolean {
  if (inserter.inserter?.electric) return true;
  if (!inserter.fuelInventory) return false;
  const fuel = findFirstItem(inserter.fuelInventory);
  if (!fuel) return false;
  return !!getItem(fuel.itemId).fuelValue;
}

function hasPower(world: WorldState, inserter: Building): boolean {
  if (!inserter.inserter?.electric) return true;
  return getSatisfaction(world, inserter.id) > 0;
}

function consumeFuel(inserter: Building): void {
  if (!inserter.inserter || inserter.inserter.electric) return;
  if (!inserter.fuelInventory) return;
  const fuel = findFirstItem(inserter.fuelInventory);
  if (!fuel) return;
  const debt =
    (fuelDebt.get(inserter.id) ?? 0) + inserter.inserter.fuelPerSwing;
  if (debt >= 1) {
    takeOne(inserter.fuelInventory, fuel.itemId);
    fuelDebt.set(inserter.id, debt - 1);
  } else {
    fuelDebt.set(inserter.id, debt);
  }
}

function buildingAt(world: WorldState, x: number, y: number): Building | null {
  const id = world.buildingByTile.get(tileKey(x, y));
  if (!id) return null;
  return world.buildings.get(id) ?? null;
}

function pickupFromTarget(
  _world: WorldState,
  target: Building,
  fromX: number,
  fromY: number,
  targetX: number,
  targetY: number,
): ItemStack | null {
  if (target.belt || target.splitter) {
    const dir = target.belt?.direction ?? target.splitter!.direction;
    const far = farLaneFromApproach(dir, fromX, fromY, targetX, targetY);
    const found = findBeltItemPreferringLane(target, far);
    if (!found) return null;
    const removed = removeBeltItem(target, found.lane, found.index);
    if (!removed) return null;
    return { itemId: removed.itemType, count: 1 };
  }

  if (target.chest) {
    return takeOne(target.chest.inventory);
  }

  if (target.outputInventory) {
    return takeOne(target.outputInventory);
  }

  return null;
}

function dropIntoTarget(
  world: WorldState,
  target: Building,
  item: ItemStack,
  tx: number,
  ty: number,
  fromX: number,
  fromY: number,
): boolean {
  if (target.belt || target.splitter) {
    const dir = target.belt?.direction ?? target.splitter!.direction;
    const lane = nearLaneFromApproach(dir, fromX, fromY, tx, ty);
    return tryInsertOntoBelt(world, tx, ty, item.itemId, lane);
  }

  if (target.chest) {
    if (!canInsert(target.chest.inventory, item.itemId, item.count)) return false;
    insertItem(target.chest.inventory, item.itemId, item.count);
    return true;
  }

  if (isFurnaceBuilding(target.type) || target.type === 'boiler') {
    const def = getItem(item.itemId);
    if (def.fuelValue && target.fuelInventory) {
      if (!canInsert(target.fuelInventory, item.itemId, item.count)) return false;
      insertItem(target.fuelInventory, item.itemId, item.count);
      return true;
    }
    if (target.type === 'boiler') return false;
    if (!canInsert(target.inventory, item.itemId, item.count)) return false;
    insertItem(target.inventory, item.itemId, item.count);
    return true;
  }

  if (
    target.type === 'burner-mining-drill' ||
    target.type === 'burner-inserter'
  ) {
    if (!target.fuelInventory) return false;
    if (!canInsert(target.fuelInventory, item.itemId, item.count)) return false;
    insertItem(target.fuelInventory, item.itemId, item.count);
    return true;
  }

  if (target.assembler || target.lab) {
    if (!canInsert(target.inventory, item.itemId, item.count)) return false;
    insertItem(target.inventory, item.itemId, item.count);
    return true;
  }

  if (target.inventory.slots.length > 0) {
    if (!canInsert(target.inventory, item.itemId, item.count)) return false;
    insertItem(target.inventory, item.itemId, item.count);
    return true;
  }

  return false;
}

function hasPickup(
  target: Building | null,
  fromX: number,
  fromY: number,
  targetX: number,
  targetY: number,
): boolean {
  if (!target) return false;
  if (target.belt || target.splitter) {
    const dir = target.belt?.direction ?? target.splitter!.direction;
    const far = farLaneFromApproach(dir, fromX, fromY, targetX, targetY);
    return !!findBeltItemPreferringLane(target, far);
  }
  if (target.chest) return !!findFirstItem(target.chest.inventory);
  if (target.outputInventory) return !!findFirstItem(target.outputInventory);
  return false;
}

export function tickInserters(world: WorldState): void {
  for (const building of world.buildings.values()) {
    if (!building.inserter) continue;
    const ins = building.inserter;

    if (!hasFuel(building) && !ins.heldItem) continue;
    if (!hasPower(world, building) && !ins.heldItem) continue;

    const pickupX = building.x + ins.pickupOffset.x;
    const pickupY = building.y + ins.pickupOffset.y;
    const dropX = building.x + ins.dropOffset.x;
    const dropY = building.y + ins.dropOffset.y;
    const pickupTarget = buildingAt(world, pickupX, pickupY);
    const dropTarget = buildingAt(world, dropX, dropY);
    const swingTicks = ins.swingTicks;

    switch (ins.state) {
      case 'idle': {
        if (
          !hasPickup(pickupTarget, building.x, building.y, pickupX, pickupY)
        ) {
          break;
        }
        if (!hasFuel(building) || !hasPower(world, building)) break;
        ins.state = 'swing-to-pickup';
        ins.swingProgress = 0;
        break;
      }
      case 'swing-to-pickup': {
        // Electric inserters stall without power mid-swing
        if (ins.electric && !hasPower(world, building)) break;
        ins.swingProgress += 1;
        if (ins.swingProgress < swingTicks) break;
        if (!pickupTarget) {
          ins.state = 'idle';
          ins.swingProgress = 0;
          break;
        }
        const item = pickupFromTarget(
          world,
          pickupTarget,
          building.x,
          building.y,
          pickupX,
          pickupY,
        );
        if (!item) {
          ins.state = 'idle';
          ins.swingProgress = 0;
          break;
        }
        ins.heldItem = item;
        consumeFuel(building);
        ins.state = 'swing-to-drop';
        ins.swingProgress = 0;
        break;
      }
      case 'holding': {
        ins.state = 'swing-to-drop';
        ins.swingProgress = 0;
        break;
      }
      case 'swing-to-drop': {
        if (ins.electric && !hasPower(world, building)) break;
        ins.swingProgress += 1;
        if (ins.swingProgress < swingTicks) break;
        if (!ins.heldItem) {
          ins.state = 'idle';
          ins.swingProgress = 0;
          break;
        }
        if (!dropTarget) break;
        if (
          !dropIntoTarget(
            world,
            dropTarget,
            ins.heldItem,
            dropX,
            dropY,
            building.x,
            building.y,
          )
        ) {
          break;
        }
        ins.heldItem = null;
        ins.state = 'idle';
        ins.swingProgress = 0;
        break;
      }
    }
  }
}
