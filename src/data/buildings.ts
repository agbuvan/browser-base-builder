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
  'assembling-machine-1': {
    id: 'assembling-machine-1',
    name: 'Assembling Machine 1',
    width: 3,
    height: 3,
    inventorySlots: 2,
    outputSlots: 1,
    rotatable: false,
    powerConsumptionKw: 75,
    craftingSpeed: 0.5,
    requiredTech: 'automation',
  },
  'small-electric-pole': {
    id: 'small-electric-pole',
    name: 'Small Electric Pole',
    width: 1,
    height: 1,
    inventorySlots: 0,
    rotatable: false,
  },
  boiler: {
    id: 'boiler',
    name: 'Boiler',
    width: 2,
    height: 3,
    inventorySlots: 0,
    fuelSlots: 1,
    rotatable: true,
  },
  'steam-engine': {
    id: 'steam-engine',
    name: 'Steam Engine',
    width: 3,
    height: 2,
    inventorySlots: 0,
    rotatable: true,
    powerProductionKw: 900,
  },
  lab: {
    id: 'lab',
    name: 'Lab',
    width: 3,
    height: 3,
    inventorySlots: 1,
    rotatable: false,
    powerConsumptionKw: 60,
    requiredTech: 'automation',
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
export const BURNER_DRILL_FUEL_PER_TICK = 4 / 60 / 4;
export const BURNER_INSERTER_FUEL_PER_SWING = 0.05;
export const STONE_FURNACE_FUEL_PER_TICK = 1 / 60 / 4;

/** Small electric pole (Factorio-ish). */
export const SMALL_POLE_SUPPLY_RADIUS = 2.5;
export const SMALL_POLE_WIRE_REACH = 7.5;

/** Boiler: coal → steam. Steam units are abstract (no fluid pipes yet). */
export const BOILER_FUEL_PER_TICK = 1 / 60 / 3;
export const BOILER_STEAM_PER_TICK = 0.5;
export const BOILER_STEAM_CAPACITY = 100;

/**
 * Max tile-center distance for a steam engine to pull from a boiler.
 * Phase 2 skips pipes: place engines near boilers.
 */
export const STEAM_TRANSFER_RANGE = 5;

/** Steam consumed per tick at full engine load. */
export const STEAM_ENGINE_STEAM_PER_TICK = 0.5;

export const TILE_SIZE = 32;
export const UPS = 60;
export const CHUNK_SIZE = 32;

/** Default hotbar order (locked buildings filtered at runtime by research). */
export const HOTBAR_BUILDINGS: BuildingType[] = [
  'burner-mining-drill',
  'stone-furnace',
  'transport-belt',
  'burner-inserter',
  'wooden-chest',
  'assembling-machine-1',
  'small-electric-pole',
  'boiler',
  'steam-engine',
  'lab',
];

export function hotbarForTechs(unlocked: readonly string[]): BuildingType[] {
  const have = new Set(unlocked);
  return HOTBAR_BUILDINGS.filter((id) => {
    const req = BUILDINGS[id].requiredTech;
    return !req || have.has(req);
  });
}
