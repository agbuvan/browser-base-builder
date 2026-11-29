import type { BeltTier, BuildingDefinition, BuildingType } from '../types';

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
  'electric-mining-drill': {
    id: 'electric-mining-drill',
    name: 'Electric Mining Drill',
    width: 3,
    height: 3,
    inventorySlots: 0,
    rotatable: true,
    placeableOnResource: true,
    powerConsumptionKw: 90,
    requiredTech: 'electronics',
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
    craftingSpeed: 1,
  },
  'steel-furnace': {
    id: 'steel-furnace',
    name: 'Steel Furnace',
    width: 2,
    height: 2,
    inventorySlots: 1,
    fuelSlots: 1,
    outputSlots: 1,
    rotatable: false,
    craftingSpeed: 2,
    requiredTech: 'steel-processing',
  },
  'transport-belt': {
    id: 'transport-belt',
    name: 'Transport Belt',
    width: 1,
    height: 1,
    inventorySlots: 0,
    rotatable: true,
    beltTier: 'yellow',
  },
  'fast-transport-belt': {
    id: 'fast-transport-belt',
    name: 'Fast Transport Belt',
    width: 1,
    height: 1,
    inventorySlots: 0,
    rotatable: true,
    beltTier: 'red',
    requiredTech: 'logistics-2',
  },
  'express-transport-belt': {
    id: 'express-transport-belt',
    name: 'Express Transport Belt',
    width: 1,
    height: 1,
    inventorySlots: 0,
    rotatable: true,
    beltTier: 'blue',
    requiredTech: 'logistics-3',
  },
  'underground-belt': {
    id: 'underground-belt',
    name: 'Underground Belt',
    width: 1,
    height: 1,
    inventorySlots: 0,
    rotatable: true,
    beltTier: 'yellow',
    requiredTech: 'logistics',
  },
  'fast-underground-belt': {
    id: 'fast-underground-belt',
    name: 'Fast Underground Belt',
    width: 1,
    height: 1,
    inventorySlots: 0,
    rotatable: true,
    beltTier: 'red',
    requiredTech: 'logistics-2',
  },
  'express-underground-belt': {
    id: 'express-underground-belt',
    name: 'Express Underground Belt',
    width: 1,
    height: 1,
    inventorySlots: 0,
    rotatable: true,
    beltTier: 'blue',
    requiredTech: 'logistics-3',
  },
  splitter: {
    id: 'splitter',
    name: 'Splitter',
    width: 1,
    height: 2,
    inventorySlots: 0,
    rotatable: true,
    beltTier: 'yellow',
    requiredTech: 'logistics',
  },
  'fast-splitter': {
    id: 'fast-splitter',
    name: 'Fast Splitter',
    width: 1,
    height: 2,
    inventorySlots: 0,
    rotatable: true,
    beltTier: 'red',
    requiredTech: 'logistics-2',
  },
  'express-splitter': {
    id: 'express-splitter',
    name: 'Express Splitter',
    width: 1,
    height: 2,
    inventorySlots: 0,
    rotatable: true,
    beltTier: 'blue',
    requiredTech: 'logistics-3',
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
  inserter: {
    id: 'inserter',
    name: 'Inserter',
    width: 1,
    height: 1,
    inventorySlots: 0,
    rotatable: true,
    powerConsumptionKw: 13.6,
    requiredTech: 'logistics',
  },
  'fast-inserter': {
    id: 'fast-inserter',
    name: 'Fast Inserter',
    width: 1,
    height: 1,
    inventorySlots: 0,
    rotatable: true,
    powerConsumptionKw: 46.2,
    requiredTech: 'logistics-2',
  },
  'long-handed-inserter': {
    id: 'long-handed-inserter',
    name: 'Long-Handed Inserter',
    width: 1,
    height: 1,
    inventorySlots: 0,
    rotatable: true,
    powerConsumptionKw: 18,
    requiredTech: 'logistics',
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
    inventorySlots: 2,
    rotatable: false,
    powerConsumptionKw: 60,
    requiredTech: 'automation',
  },
};

/** Factorio belt speeds (tiles/second). */
export const BELT_SPEEDS: Record<BeltTier, number> = {
  yellow: 1.875,
  red: 3.75,
  blue: 5.625,
};

/** Max underground gap (tiles between entrance and exit). */
export const UNDERGROUND_MAX_DISTANCE: Record<BeltTier, number> = {
  yellow: 4,
  red: 6,
  blue: 8,
};

/** Minimum spacing between items on the same lane (tile fraction). */
export const BELT_ITEM_SPACING = 0.25;

/** Burner mining drill: 0.25 ore/s (Factorio mining_speed 0.25). */
export const BURNER_DRILL_MINING_SPEED = 0.25;
/** Electric mining drill: 0.5 ore/s. */
export const ELECTRIC_DRILL_MINING_SPEED = 0.5;

/** Inserter swing ticks for ~180° (derived from Factorio rotation_speed). */
export const BURNER_INSERTER_SWING_TICKS = 50;
export const ELECTRIC_INSERTER_SWING_TICKS = 36;
export const FAST_INSERTER_SWING_TICKS = 13;
export const LONG_INSERTER_SWING_TICKS = 26;

/** Fuel Joules consumed per tick while a burner machine is working (approx). */
export const BURNER_DRILL_FUEL_PER_TICK = 4 / 60 / 4;
export const BURNER_INSERTER_FUEL_PER_SWING = 0.05;
export const STONE_FURNACE_FUEL_PER_TICK = 1 / 60 / 4;
export const STEEL_FURNACE_FUEL_PER_TICK = 1 / 60 / 2;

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
  'electric-mining-drill',
  'stone-furnace',
  'steel-furnace',
  'transport-belt',
  'fast-transport-belt',
  'express-transport-belt',
  'underground-belt',
  'fast-underground-belt',
  'express-underground-belt',
  'splitter',
  'fast-splitter',
  'express-splitter',
  'burner-inserter',
  'inserter',
  'fast-inserter',
  'long-handed-inserter',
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

export function beltTierForBuilding(type: BuildingType): BeltTier {
  return BUILDINGS[type].beltTier ?? 'yellow';
}

export function isBeltBuilding(type: BuildingType): boolean {
  return (
    type === 'transport-belt' ||
    type === 'fast-transport-belt' ||
    type === 'express-transport-belt' ||
    type === 'underground-belt' ||
    type === 'fast-underground-belt' ||
    type === 'express-underground-belt'
  );
}

export function isUndergroundBuilding(type: BuildingType): boolean {
  return (
    type === 'underground-belt' ||
    type === 'fast-underground-belt' ||
    type === 'express-underground-belt'
  );
}

export function isSplitterBuilding(type: BuildingType): boolean {
  return (
    type === 'splitter' ||
    type === 'fast-splitter' ||
    type === 'express-splitter'
  );
}

export function isInserterBuilding(type: BuildingType): boolean {
  return (
    type === 'burner-inserter' ||
    type === 'inserter' ||
    type === 'fast-inserter' ||
    type === 'long-handed-inserter'
  );
}

export function isDrillBuilding(type: BuildingType): boolean {
  return type === 'burner-mining-drill' || type === 'electric-mining-drill';
}

export function isFurnaceBuilding(type: BuildingType): boolean {
  return type === 'stone-furnace' || type === 'steel-furnace';
}
