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

/** Left lane is to the left relative to travel direction. */
export function laneWorldOffset(
  dir: Direction,
  lane: 0 | 1,
  tileSize: number,
): { x: number; y: number } {
  const side = lane === 0 ? -1 : 1;
  const offset = tileSize * 0.22;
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
