import type { ItemDefinition } from '../types';

export const ITEMS: Record<string, ItemDefinition> = {
  'iron-ore': { id: 'iron-ore', name: 'Iron Ore', stackSize: 50 },
  'copper-ore': { id: 'copper-ore', name: 'Copper Ore', stackSize: 50 },
  coal: { id: 'coal', name: 'Coal', stackSize: 50, fuelValue: 4 },
  stone: { id: 'stone', name: 'Stone', stackSize: 50 },
  'iron-plate': { id: 'iron-plate', name: 'Iron Plate', stackSize: 100 },
  'copper-plate': { id: 'copper-plate', name: 'Copper Plate', stackSize: 100 },
  'wooden-chest': { id: 'wooden-chest', name: 'Wooden Chest', stackSize: 50 },
  'burner-mining-drill': {
    id: 'burner-mining-drill',
    name: 'Burner Mining Drill',
    stackSize: 50,
  },
  'stone-furnace': { id: 'stone-furnace', name: 'Stone Furnace', stackSize: 50 },
  'transport-belt': {
    id: 'transport-belt',
    name: 'Transport Belt',
    stackSize: 100,
  },
  'burner-inserter': {
    id: 'burner-inserter',
    name: 'Burner Inserter',
    stackSize: 50,
  },
  wood: { id: 'wood', name: 'Wood', stackSize: 100, fuelValue: 2 },
};

export function getItem(id: string): ItemDefinition {
  const item = ITEMS[id];
  if (!item) {
    throw new Error(`Unknown item: ${id}`);
  }
  return item;
}
