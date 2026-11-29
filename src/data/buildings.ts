import type { BuildingDefinition, BuildingType } from '../types';

export const BUILDINGS: Record<BuildingType, BuildingDefinition> = {
  'wooden-chest': {
    id: 'wooden-chest',
    name: 'Wooden Chest',
    width: 1,
    height: 1,
    inventorySlots: 16,
    rotatable: false,
  },
  'burner-mining-drill': {
    id: 'burner-mining-drill',
    name: 'Burner Mining Drill',
    width: 2,
    height: 2,
    inventorySlots: 0,
    fuelSlots: 1,
    rotatable: true,
    placeableOnResource: true,
  },
  'stone-furnace': {
    id: 'stone-furnace',
    name: 'Stone Furnace',
    width: 2,
    height: 2,
    inventorySlots: 1,
    fuelSlots: 1,
    outputSlots: 1,
    rotatable: false,
  },
  'transport-belt': {
    id: 'transport-belt',
    name: 'Transport Belt',
    width: 1,
    height: 1,
    inventorySlots: 0,
    rotatable: true,
  },
  'burner-inserter': {
    id: 'burner-inserter',
    name: 'Burner Inserter',
    width: 1,
    height: 1,
    inventorySlots: 0,
    fuelSlots: 1,
    rotatable: true,
  },
};

/** Factorio yellow belt: 1.875 tiles/s */
export const BELT_SPEEDS: Record<string, number> = {
  yellow: 1.875,
  red: 3.75,
  blue: 5.625,
};

/** Minimum spacing between items on the same lane (tile fraction). */
export const BELT_ITEM_SPACING = 0.25;

/** Burner mining drill: 0.25 ore/s (Factorio mining_speed 0.25). */
export const BURNER_DRILL_MINING_SPEED = 0.25;

/** Burner inserter swing: ~50 ticks for 180° at rotation_speed 0.01. */
export const BURNER_INSERTER_SWING_TICKS = 50;

/** Fuel Joules consumed per tick while a burner machine is working (approx). */
export const BURNER_DRILL_FUEL_PER_TICK = 4 / 60 / 4; // coal lasts ~4s of work at 150kW-ish simplified
export const BURNER_INSERTER_FUEL_PER_SWING = 0.05;
export const STONE_FURNACE_FUEL_PER_TICK = 1 / 60 / 4; // ~1 coal per 4 craft seconds simplified

export const TILE_SIZE = 32;
export const UPS = 60;
export const CHUNK_SIZE = 32;

export const HOTBAR_BUILDINGS: BuildingType[] = [
  'burner-mining-drill',
  'stone-furnace',
  'transport-belt',
  'burner-inserter',
  'wooden-chest',
];
