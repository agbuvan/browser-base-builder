import { BELT_ITEM_SPACING, BELT_SPEEDS, UPS } from '../../data/buildings';
import type {
  BeltItem,
  BeltLane,
  Building,
  Direction,
  WorldState,
} from '../../types';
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

export function canAcceptOnLane(
  lane: BeltLane,
  entryPosition: number,
  spacing: number,
): boolean {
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

function getSplitterAt(
  world: WorldState,
  x: number,
  y: number,
): Building | null {
  const id = world.buildingByTile.get(tileKey(x, y));
  if (!id) return null;
  const building = world.buildings.get(id);
  if (!building?.splitter) return null;
  return building;
}

/** Primary (0) and secondary (1) output tile centers relative to splitter origin. */
function splitterOutputTiles(
  splitter: Building,
): [{ x: number; y: number }, { x: number; y: number }] {
  const dir = splitter.splitter!.direction;
  if (dir === 'E') {
    return [
      { x: splitter.x + 1, y: splitter.y },
      { x: splitter.x + 1, y: splitter.y + 1 },
    ];
  }
  if (dir === 'W') {
    return [
      { x: splitter.x - 1, y: splitter.y },
      { x: splitter.x - 1, y: splitter.y + 1 },
    ];
  }
  if (dir === 'N') {
    return [
      { x: splitter.x, y: splitter.y - 1 },
      { x: splitter.x + 1, y: splitter.y - 1 },
    ];
  }
  // S
  return [
    { x: splitter.x, y: splitter.y + 1 },
    { x: splitter.x + 1, y: splitter.y + 1 },
  ];
}

function tryAcceptBeltOrSplitter(
  world: WorldState,
  x: number,
  y: number,
  fromDir: Direction,
  laneIndex: 0 | 1,
  item: BeltItem,
): boolean {
  const belt = getBeltAt(world, x, y);
  if (belt?.belt) {
    // Underground outputs only accept from their paired entrance (teleport), not side belts
    if (belt.belt.underground?.kind === 'output') return false;
    // Underground inputs accept like normal belts from behind / side
    let targetLane: 0 | 1 = laneIndex;
    if (belt.belt.direction !== fromDir) {
      targetLane = sideLoadLane(fromDir, belt.belt.direction);
    }
    const entryPos = 0;
    const lane = belt.belt.lanes[targetLane]!;
    if (!canAcceptOnLane(lane, entryPos, BELT_ITEM_SPACING)) return false;
    lane.items.push({
      id: item.id,
      itemType: item.itemType,
      position: entryPos,
    });
    sortLane(lane);
    return true;
  }

  const splitter = getSplitterAt(world, x, y);
  if (splitter?.splitter) {
    // Accept from the input side (same travel direction as splitter facing)
    if (fromDir !== splitter.splitter.direction) return false;
    const entryPos = 0;
    const lane = splitter.splitter.lanes[laneIndex]!;
    if (!canAcceptOnLane(lane, entryPos, BELT_ITEM_SPACING)) return false;
    lane.items.push({
      id: item.id,
      itemType: item.itemType,
      position: entryPos,
    });
    sortLane(lane);
    return true;
  }

  return false;
}

function tryHandoff(
  world: WorldState,
  from: Building,
  laneIndex: 0 | 1,
  item: BeltItem,
): boolean {
  const belt = from.belt!;
  const dir = belt.direction;

  // Underground entrance: teleport to paired exit
  if (belt.underground?.kind === 'input' && belt.underground.pairId) {
    const exit = world.buildings.get(belt.underground.pairId);
    if (!exit?.belt?.underground || exit.belt.underground.kind !== 'output') {
      return false;
    }
    const lane = exit.belt.lanes[laneIndex]!;
    if (!canAcceptOnLane(lane, 0, BELT_ITEM_SPACING)) return false;
    lane.items.push({
      id: item.id,
      itemType: item.itemType,
      position: 0,
    });
    sortLane(lane);
    return true;
  }

  // Underground exit / normal belt: hand off forward
  if (belt.underground?.kind === 'input' && !belt.underground.pairId) {
    // Unpaired entrance: items stop at end (cannot leave into void)
    return false;
  }

  const delta = directionDelta(dir);
  const nx = from.x + delta.x;
  const ny = from.y + delta.y;
  return tryAcceptBeltOrSplitter(world, nx, ny, dir, laneIndex, item);
}

function trySplitterHandoff(
  world: WorldState,
  splitter: Building,
  laneIndex: 0 | 1,
  item: BeltItem,
): boolean {
  const sp = splitter.splitter!;
  const outs = splitterOutputTiles(splitter);
  const prefer = sp.nextOutput[laneIndex]!;
  const order: (0 | 1)[] = [prefer, prefer === 0 ? 1 : 0];

  for (const side of order) {
    const tile = outs[side]!;
    const next = getBeltAt(world, tile.x, tile.y);
    if (!next?.belt) continue;
    if (next.belt.underground?.kind === 'output') continue;

    let targetLane: 0 | 1 = laneIndex;
    if (next.belt.direction !== sp.direction) {
      targetLane = sideLoadLane(sp.direction, next.belt.direction);
    }
    const lane = next.belt.lanes[targetLane]!;
    if (!canAcceptOnLane(lane, 0, BELT_ITEM_SPACING)) continue;

    lane.items.push({
      id: item.id,
      itemType: item.itemType,
      position: 0,
    });
    sortLane(lane);
    sp.nextOutput[laneIndex] = side === 0 ? 1 : 0;
    return true;
  }
  return false;
}

function advanceLane(
  world: WorldState,
  building: Building,
  laneIndex: 0 | 1,
  lane: BeltLane,
  step: number,
  isSplitter: boolean,
): void {
  sortLane(lane);
  for (let i = 0; i < lane.items.length; i++) {
    const item = lane.items[i]!;
    if (frontBlocked(lane, i, BELT_ITEM_SPACING)) continue;

    const nextPos = item.position + step;
    if (nextPos < 1) {
      if (i > 0) {
        const front = lane.items[i - 1]!;
        item.position = Math.min(nextPos, front.position - BELT_ITEM_SPACING);
      } else {
        item.position = nextPos;
      }
      continue;
    }

    const handed = isSplitter
      ? trySplitterHandoff(world, building, laneIndex, item)
      : tryHandoff(world, building, laneIndex, item);

    if (handed) {
      lane.items.splice(i, 1);
      i -= 1;
    } else {
      item.position = 1 - 1e-6;
    }
  }
}

export function tickBelts(world: WorldState): void {
  for (const building of world.buildings.values()) {
    if (building.belt) {
      const speed = BELT_SPEEDS[building.belt.tier] ?? BELT_SPEEDS.yellow;
      const step = speed / UPS;
      for (let laneIndex = 0; laneIndex < 2; laneIndex++) {
        advanceLane(
          world,
          building,
          laneIndex as 0 | 1,
          building.belt.lanes[laneIndex as 0 | 1]!,
          step,
          false,
        );
      }
    }
    if (building.splitter) {
      const speed = BELT_SPEEDS[building.splitter.tier] ?? BELT_SPEEDS.yellow;
      const step = speed / UPS;
      for (let laneIndex = 0; laneIndex < 2; laneIndex++) {
        advanceLane(
          world,
          building,
          laneIndex as 0 | 1,
          building.splitter.lanes[laneIndex as 0 | 1]!,
          step,
          true,
        );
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
  if (belt?.belt) {
    if (belt.belt.underground?.kind === 'output') return false;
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

  const splitter = getSplitterAt(world, x, y);
  if (splitter?.splitter) {
    const lanes: (0 | 1)[] = strictLane
      ? [preferredLane]
      : [preferredLane, preferredLane === 0 ? 1 : 0];
    for (const laneIndex of lanes) {
      const lane = splitter.splitter.lanes[laneIndex]!;
      if (!canAcceptOnLane(lane, 0.5, BELT_ITEM_SPACING)) continue;
      lane.items.push({
        id: `belt-item-${world.nextEntityId++}`,
        itemType,
        position: 0.5,
      });
      sortLane(lane);
      return true;
    }
  }

  return false;
}

export function findBeltItemNear(
  belt: Building,
  preferClosestToEnd = true,
): { lane: 0 | 1; index: number; item: BeltItem } | null {
  const lanes = belt.belt?.lanes ?? belt.splitter?.lanes;
  if (!lanes) return null;
  let best: { lane: 0 | 1; index: number; item: BeltItem } | null = null;
  for (let laneIndex = 0; laneIndex < 2; laneIndex++) {
    const lane = lanes[laneIndex as 0 | 1]!;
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
  const lanes = belt.belt?.lanes ?? belt.splitter?.lanes;
  if (!lanes) return null;
  const order: (0 | 1)[] = [preferredLane, preferredLane === 0 ? 1 : 0];
  for (const laneIndex of order) {
    const items = lanes[laneIndex]!.items;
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
  const lanes = belt.belt?.lanes ?? belt.splitter?.lanes;
  if (!lanes) return null;
  const items = lanes[lane]!.items;
  if (index < 0 || index >= items.length) return null;
  return items.splice(index, 1)[0] ?? null;
}
