import type { ItemDefinition } from '../types';

export const ITEMS: Record<string, ItemDefinition> = {
  'iron-ore': { id: 'iron-ore', name: 'Iron Ore', stackSize: 50 },
  'copper-ore': { id: 'copper-ore', name: 'Copper Ore', stackSize: 50 },
  coal: { id: 'coal', name: 'Coal', stackSize: 50, fuelValue: 4 },
  stone: { id: 'stone', name: 'Stone', stackSize: 50 },
  'iron-plate': { id: 'iron-plate', name: 'Iron Plate', stackSize: 100 },
  'copper-plate': { id: 'copper-plate', name: 'Copper Plate', stackSize: 100 },
  'steel-plate': { id: 'steel-plate', name: 'Steel Plate', stackSize: 100 },
  'iron-gear-wheel': {
    id: 'iron-gear-wheel',
    name: 'Iron Gear Wheel',
    stackSize: 100,
  },
  'copper-cable': {
    id: 'copper-cable',
    name: 'Copper Cable',
    stackSize: 200,
  },
  'electronic-circuit': {
    id: 'electronic-circuit',
    name: 'Electronic Circuit',
    stackSize: 200,
  },
  'automation-science-pack': {
    id: 'automation-science-pack',
    name: 'Automation Science Pack',
    stackSize: 200,
  },
  'logistic-science-pack': {
    id: 'logistic-science-pack',
    name: 'Logistic Science Pack',
    stackSize: 200,
  },
  'wooden-chest': { id: 'wooden-chest', name: 'Wooden Chest', stackSize: 50 },
  'burner-mining-drill': {
    id: 'burner-mining-drill',
    name: 'Burner Mining Drill',
    stackSize: 50,
  },
  'electric-mining-drill': {
    id: 'electric-mining-drill',
    name: 'Electric Mining Drill',
    stackSize: 50,
  },
  'stone-furnace': { id: 'stone-furnace', name: 'Stone Furnace', stackSize: 50 },
  'steel-furnace': { id: 'steel-furnace', name: 'Steel Furnace', stackSize: 50 },
  'transport-belt': {
    id: 'transport-belt',
    name: 'Transport Belt',
    stackSize: 100,
  },
  'fast-transport-belt': {
    id: 'fast-transport-belt',
    name: 'Fast Transport Belt',
    stackSize: 100,
  },
  'express-transport-belt': {
    id: 'express-transport-belt',
    name: 'Express Transport Belt',
    stackSize: 100,
  },
  'underground-belt': {
    id: 'underground-belt',
    name: 'Underground Belt',
    stackSize: 50,
  },
  'fast-underground-belt': {
    id: 'fast-underground-belt',
    name: 'Fast Underground Belt',
    stackSize: 50,
  },
  'express-underground-belt': {
    id: 'express-underground-belt',
    name: 'Express Underground Belt',
    stackSize: 50,
  },
  splitter: { id: 'splitter', name: 'Splitter', stackSize: 50 },
  'fast-splitter': {
    id: 'fast-splitter',
    name: 'Fast Splitter',
    stackSize: 50,
  },
  'express-splitter': {
    id: 'express-splitter',
    name: 'Express Splitter',
    stackSize: 50,
  },
  'burner-inserter': {
    id: 'burner-inserter',
    name: 'Burner Inserter',
    stackSize: 50,
  },
  inserter: { id: 'inserter', name: 'Inserter', stackSize: 50 },
  'fast-inserter': {
    id: 'fast-inserter',
    name: 'Fast Inserter',
    stackSize: 50,
  },
  'long-handed-inserter': {
    id: 'long-handed-inserter',
    name: 'Long-Handed Inserter',
    stackSize: 50,
  },
  'assembling-machine-1': {
    id: 'assembling-machine-1',
    name: 'Assembling Machine 1',
    stackSize: 50,
  },
  'small-electric-pole': {
    id: 'small-electric-pole',
    name: 'Small Electric Pole',
    stackSize: 50,
  },
  boiler: { id: 'boiler', name: 'Boiler', stackSize: 50 },
  'steam-engine': {
    id: 'steam-engine',
    name: 'Steam Engine',
    stackSize: 10,
  },
  lab: { id: 'lab', name: 'Lab', stackSize: 10 },
  wood: { id: 'wood', name: 'Wood', stackSize: 100, fuelValue: 2 },
};

export function getItem(id: string): ItemDefinition {
  const item = ITEMS[id];
  if (!item) {
    throw new Error(`Unknown item: ${id}`);
  }
  return item;
}
