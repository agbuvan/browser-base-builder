import type { Direction } from '../../types';

export const DIRECTIONS: Direction[] = ['N', 'E', 'S', 'W'];

export function directionDelta(dir: Direction): { x: number; y: number } {
  switch (dir) {
    case 'N':
      return { x: 0, y: -1 };
    case 'E':
      return { x: 1, y: 0 };
    case 'S':
      return { x: 0, y: 1 };
    case 'W':
      return { x: -1, y: 0 };
  }
}

export function rotateClockwise(dir: Direction): Direction {
  const i = DIRECTIONS.indexOf(dir);
  return DIRECTIONS[(i + 1) % 4]!;
}

export function opposite(dir: Direction): Direction {
  switch (dir) {
    case 'N':
      return 'S';
    case 'E':
      return 'W';
    case 'S':
      return 'N';
    case 'W':
      return 'E';
  }
}

/**
 * Left (0) / right (1) relative to belt travel.
 * Offset is large enough that 12px items clearly sit in their channel.
 */
export function laneWorldOffset(
  dir: Direction,
  lane: 0 | 1,
  tileSize: number,
): { x: number; y: number } {
  const side = lane === 0 ? -1 : 1;
  const offset = tileSize * 0.28;
  switch (dir) {
    case 'N':
      return { x: side * offset, y: 0 };
    case 'E':
      return { x: 0, y: side * offset };
    case 'S':
      return { x: -side * offset, y: 0 };
    case 'W':
      return { x: 0, y: -side * offset };
  }
}

/**
 * Near lane when inserting from an adjacent tile (Factorio-style).
 * Approach from the left of travel → left lane; from the right → right.
 * Aligned with travel (front/back) defaults to left.
 */
export function nearLaneFromApproach(
  beltDir: Direction,
  fromX: number,
  fromY: number,
  beltX: number,
  beltY: number,
): 0 | 1 {
  const dx = fromX - beltX;
  const dy = fromY - beltY;
  switch (beltDir) {
    case 'N':
      if (dx < 0) return 0;
      if (dx > 0) return 1;
      return 0;
    case 'S':
      if (dx > 0) return 0;
      if (dx < 0) return 1;
      return 0;
    case 'E':
      if (dy < 0) return 0;
      if (dy > 0) return 1;
      return 0;
    case 'W':
      if (dy > 0) return 0;
      if (dy < 0) return 1;
      return 0;
  }
}

/**
 * Far / opposite lane from an adjacent approach (inserter pickup side).
 * Factorio: place on near, take from far.
 */
export function farLaneFromApproach(
  beltDir: Direction,
  fromX: number,
  fromY: number,
  beltX: number,
  beltY: number,
): 0 | 1 {
  return nearLaneFromApproach(beltDir, fromX, fromY, beltX, beltY) === 0
    ? 1
    : 0;
}

/**
 * Lane under a sub-tile cursor (0..1 local coords). Hand-drop predictability.
 */
export function laneFromBeltLocal(
  beltDir: Direction,
  localX: number,
  localY: number,
): 0 | 1 {
  switch (beltDir) {
    case 'N':
      return localX < 0.5 ? 0 : 1;
    case 'S':
      return localX < 0.5 ? 1 : 0;
    case 'E':
      return localY < 0.5 ? 0 : 1;
    case 'W':
      return localY < 0.5 ? 1 : 0;
  }
}

/**
 * Side-load: incoming belt (traveling `fromDir`) feeds the near lane of `ontoDir`.
 * Item traveling N into an E belt approaches from the south → right lane, etc.
 */
export function sideLoadLane(fromDir: Direction, ontoDir: Direction): 0 | 1 {
  if (ontoDir === 'N') return fromDir === 'W' ? 1 : 0;
  if (ontoDir === 'S') return fromDir === 'E' ? 1 : 0;
  if (ontoDir === 'E') return fromDir === 'N' ? 1 : 0;
  return fromDir === 'S' ? 1 : 0; // W
}

export function progressToWorld(
  dir: Direction,
  position: number,
  tileSize: number,
): { x: number; y: number } {
  const t = position - 0.5;
  switch (dir) {
    case 'N':
      return { x: 0, y: -t * tileSize };
    case 'E':
      return { x: t * tileSize, y: 0 };
    case 'S':
      return { x: 0, y: t * tileSize };
    case 'W':
      return { x: -t * tileSize, y: 0 };
  }
}
