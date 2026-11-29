import { BELT_ITEM_SPACING, BELT_SPEEDS, UPS } from '../../data/buildings';
import type { BeltItem, BeltLane, Building, WorldState } from '../../types';
import { directionDelta, sideLoadLane } from '../world/directions';
import { tileKey } from '../world/ChunkManager';

function sortLane(lane: BeltLane): void {
  lane.items.sort((a, b) => b.position - a.position);
}

function frontBlocked(lane: BeltLane, index: number, spacing: number): boolean {
  if (index === 0) return false;
  const item = lane.items[index]!;
  const front = lane.items[index - 1]!;
  return front.position - item.position < spacing;
}

function canAcceptOnLane(lane: BeltLane, entryPosition: number, spacing: number): boolean {
  for (const item of lane.items) {
    if (Math.abs(item.position - entryPosition) < spacing) return false;
  }
  return true;
}

function getBeltAt(world: WorldState, x: number, y: number): Building | null {
  const id = world.buildingByTile.get(tileKey(x, y));
  if (!id) return null;
  const building = world.buildings.get(id);
  if (!building?.belt) return null;
  return building;
}

function tryHandoff(
  world: WorldState,
  from: Building,
  laneIndex: 0 | 1,
  item: BeltItem,
): boolean {
  const dir = from.belt!.direction;
  const delta = directionDelta(dir);
  const nx = from.x + delta.x;
  const ny = from.y + delta.y;
  const next = getBeltAt(world, nx, ny);
  if (!next?.belt) return false;

  // Same direction: keep lane. Side-loading handled separately when directions differ.
  let targetLane: 0 | 1 = laneIndex;
  if (next.belt.direction !== dir) {
    // Entering from the side — pick lane based on approach
    targetLane = sideLoadLane(dir, next.belt.direction);
  }

  const entryPos = 0;
  const lane = next.belt.lanes[targetLane]!;
  if (!canAcceptOnLane(lane, entryPos, BELT_ITEM_SPACING)) return false;

  lane.items.push({
    id: item.id,
    itemType: item.itemType,
    position: entryPos,
  });
  sortLane(lane);
  return true;
}

export function tickBelts(world: WorldState): void {
  for (const building of world.buildings.values()) {
    if (!building.belt) continue;
    const speed = BELT_SPEEDS[building.belt.tier] ?? BELT_SPEEDS.yellow!;
    const step = speed / UPS;

    for (let laneIndex = 0; laneIndex < 2; laneIndex++) {
      const lane = building.belt.lanes[laneIndex as 0 | 1]!;
      sortLane(lane);

      for (let i = 0; i < lane.items.length; i++) {
        const item = lane.items[i]!;
        if (frontBlocked(lane, i, BELT_ITEM_SPACING)) continue;

        const nextPos = item.position + step;
        if (nextPos < 1) {
          // Cap against front item
          if (i > 0) {
            const front = lane.items[i - 1]!;
            item.position = Math.min(nextPos, front.position - BELT_ITEM_SPACING);
          } else {
            item.position = nextPos;
          }
          continue;
        }

        // At end of tile — try handoff
        if (tryHandoff(world, building, laneIndex as 0 | 1, item)) {
          lane.items.splice(i, 1);
          i -= 1;
        } else {
          item.position = 1 - 1e-6;
        }
      }
    }
  }
}

export function tryInsertOntoBelt(
  world: WorldState,
  x: number,
  y: number,
  itemType: string,
  preferredLane: 0 | 1 = 0,
  /** When true, only the preferred lane is tried (hand-drop / preview fidelity). */
  strictLane = false,
): boolean {
  const belt = getBeltAt(world, x, y);
  if (!belt?.belt) return false;

  const lanes: (0 | 1)[] = strictLane
    ? [preferredLane]
    : [preferredLane, preferredLane === 0 ? 1 : 0];
  for (const laneIndex of lanes) {
    const lane = belt.belt.lanes[laneIndex]!;
    if (!canAcceptOnLane(lane, 0.5, BELT_ITEM_SPACING)) continue;
    lane.items.push({
      id: `belt-item-${world.nextEntityId++}`,
      itemType,
      position: 0.5,
    });
    sortLane(lane);
    return true;
  }
  return false;
}

export function findBeltItemNear(
  belt: Building,
  preferClosestToEnd = true,
): { lane: 0 | 1; index: number; item: BeltItem } | null {
  if (!belt.belt) return null;
  let best: { lane: 0 | 1; index: number; item: BeltItem } | null = null;
  for (let laneIndex = 0; laneIndex < 2; laneIndex++) {
    const lane = belt.belt.lanes[laneIndex as 0 | 1]!;
    for (let i = 0; i < lane.items.length; i++) {
      const item = lane.items[i]!;
      if (
        !best ||
        (preferClosestToEnd && item.position > best.item.position) ||
        (!preferClosestToEnd && item.position < best.item.position)
      ) {
        best = { lane: laneIndex as 0 | 1, index: i, item };
      }
    }
  }
  return best;
}

/**
 * Prefer `preferredLane` (Factorio inserter take = far lane), then the other.
 * Within a lane, prefer the item closest to the end of the tile.
 */
export function findBeltItemPreferringLane(
  belt: Building,
  preferredLane: 0 | 1,
): { lane: 0 | 1; index: number; item: BeltItem } | null {
  if (!belt.belt) return null;
  const order: (0 | 1)[] = [preferredLane, preferredLane === 0 ? 1 : 0];
  for (const laneIndex of order) {
    const items = belt.belt.lanes[laneIndex]!.items;
    if (items.length === 0) continue;
    let bestIndex = 0;
    for (let i = 1; i < items.length; i++) {
      if (items[i]!.position > items[bestIndex]!.position) bestIndex = i;
    }
    return { lane: laneIndex, index: bestIndex, item: items[bestIndex]! };
  }
  return null;
}

export function removeBeltItem(
  belt: Building,
  lane: 0 | 1,
  index: number,
): BeltItem | null {
  if (!belt.belt) return null;
  const items = belt.belt.lanes[lane]!.items;
  if (index < 0 || index >= items.length) return null;
  return items.splice(index, 1)[0] ?? null;
}
