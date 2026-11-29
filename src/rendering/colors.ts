export const COLORS = {
  grass: 0x3d6b3a,
  dirt: 0x6b542f,
  water: 0x2a5f8f,
  grid: 0x2a2a2a,
  'iron-ore': 0x6e8fa8,
  'copper-ore': 0xb86b3c,
  coal: 0x222222,
  stone: 0x9a9a8a,
  'iron-plate': 0xa8c4d8,
  'copper-plate': 0xd4925a,
  wood: 0x8b5a2b,
  'transport-belt': 0xd4b43c,
  'burner-mining-drill': 0x6a6a6a,
  'stone-furnace': 0x8a7a6a,
  'burner-inserter': 0x7a5a3a,
  'wooden-chest': 0x9a6a3a,
  player: 0xf0e6c8,
  ghost: 0xffffff,
  uiBg: 0x1c1c1c,
  uiAccent: 0xc4a035,
} as const;

export function itemColor(itemId: string): number {
  return (COLORS as Record<string, number>)[itemId] ?? 0xcccccc;
}
