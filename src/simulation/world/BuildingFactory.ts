import {
  BUILDINGS,
  BURNER_DRILL_FUEL_PER_TICK,
  BURNER_DRILL_MINING_SPEED,
  BURNER_INSERTER_FUEL_PER_SWING,
  BURNER_INSERTER_SWING_TICKS,
  ELECTRIC_DRILL_MINING_SPEED,
  ELECTRIC_INSERTER_SWING_TICKS,
  FAST_INSERTER_SWING_TICKS,
  LONG_INSERTER_SWING_TICKS,
  SMALL_POLE_SUPPLY_RADIUS,
  SMALL_POLE_WIRE_REACH,
  UNDERGROUND_MAX_DISTANCE,
  beltTierForBuilding,
  isBeltBuilding,
  isDrillBuilding,
  isFurnaceBuilding,
  isInserterBuilding,
  isSplitterBuilding,
  isUndergroundBuilding,
} from '../../data/buildings';
import type {
  Building,
  BuildingDefinition,
  BuildingType,
  Direction,
  WorldState,
} from '../../types';
import { createInventory } from '../inventory';
import { directionDelta } from './directions';

export function nextId(world: WorldState, prefix: string): string {
  const id = `${prefix}-${world.nextEntityId}`;
  world.nextEntityId += 1;
  return id;
}

function splitterFootprint(
  direction: Direction,
): { width: number; height: number } {
  if (direction === 'E' || direction === 'W') {
    return { width: 1, height: 2 };
  }
  return { width: 2, height: 1 };
}

function drillOutputOffset(
  direction: Direction,
  x: number,
  y: number,
  width: number,
  height: number,
): { x: number; y: number } {
  const outX =
    direction === 'E'
      ? x + width
      : direction === 'W'
        ? x - 1
        : x + Math.floor((width - 1) / 2);
  const outY =
    direction === 'S'
      ? y + height
      : direction === 'N'
        ? y - 1
        : y + Math.floor((height - 1) / 2);
  return { x: outX - x, y: outY - y };
}

function inserterReach(type: BuildingType): number {
  return type === 'long-handed-inserter' ? 2 : 1;
}

function inserterSwingTicks(type: BuildingType): number {
  switch (type) {
    case 'burner-inserter':
      return BURNER_INSERTER_SWING_TICKS;
    case 'inserter':
      return ELECTRIC_INSERTER_SWING_TICKS;
    case 'fast-inserter':
      return FAST_INSERTER_SWING_TICKS;
    case 'long-handed-inserter':
      return LONG_INSERTER_SWING_TICKS;
    default:
      return BURNER_INSERTER_SWING_TICKS;
  }
}

export function createBuilding(
  world: WorldState,
  type: BuildingType,
  x: number,
  y: number,
  direction: Direction,
): Building {
  const def: BuildingDefinition = BUILDINGS[type];
  const id = nextId(world, type);
  let width = def.width;
  let height = def.height;
  if (isSplitterBuilding(type)) {
    const fp = splitterFootprint(direction);
    width = fp.width;
    height = fp.height;
  }

  const building: Building = {
    id,
    type,
    x,
    y,
    width,
    height,
    direction,
    inventory: createInventory(def.inventorySlots),
    fuelInventory: def.fuelSlots ? createInventory(def.fuelSlots) : null,
    outputInventory: def.outputSlots ? createInventory(def.outputSlots) : null,
    powerConsumptionKw: def.powerConsumptionKw,
    powerProductionKw: def.powerProductionKw,
  };

  if (isBeltBuilding(type)) {
    const tier = beltTierForBuilding(type);
    building.belt = {
      direction,
      tier,
      lanes: [{ items: [] }, { items: [] }],
    };
    if (isUndergroundBuilding(type)) {
      building.belt.underground = {
        kind: 'input',
        pairId: null,
        maxDistance: UNDERGROUND_MAX_DISTANCE[tier],
      };
    }
  } else if (isSplitterBuilding(type)) {
    building.splitter = {
      direction,
      tier: beltTierForBuilding(type),
      lanes: [{ items: [] }, { items: [] }],
      nextOutput: [0, 0],
    };
  } else if (isDrillBuilding(type)) {
    const coverage: { x: number; y: number }[] = [];
    for (let dy = 0; dy < height; dy++) {
      for (let dx = 0; dx < width; dx++) {
        coverage.push({ x: x + dx, y: y + dy });
      }
    }
    const electric = type === 'electric-mining-drill';
    building.drill = {
      coverage,
      outputOffset: drillOutputOffset(direction, x, y, width, height),
      miningProgress: 0,
      fuelBuffer: electric ? 0 : 0,
      miningSpeed: electric
        ? ELECTRIC_DRILL_MINING_SPEED
        : BURNER_DRILL_MINING_SPEED,
      fuelPerTick: electric ? 0 : BURNER_DRILL_FUEL_PER_TICK,
    };
  } else if (isFurnaceBuilding(type)) {
    building.furnace = {
      recipeId: null,
      progress: 0,
      fuelBuffer: 0,
    };
  } else if (type === 'assembling-machine-1') {
    building.assembler = {
      recipeId: null,
      progress: 0,
      active: false,
    };
  } else if (isInserterBuilding(type)) {
    const delta = directionDelta(direction);
    const reach = inserterReach(type);
    const electric = type !== 'burner-inserter';
    building.inserter = {
      direction,
      state: 'idle',
      swingProgress: 0,
      heldItem: null,
      pickupOffset: { x: -delta.x * reach, y: -delta.y * reach },
      dropOffset: { x: delta.x * reach, y: delta.y * reach },
      swingTicks: inserterSwingTicks(type),
      fuelPerSwing: electric ? 0 : BURNER_INSERTER_FUEL_PER_SWING,
      electric,
    };
  } else if (type === 'wooden-chest') {
    building.chest = {
      inventory: building.inventory,
    };
  } else if (type === 'small-electric-pole') {
    building.pole = {
      supplyRadius: SMALL_POLE_SUPPLY_RADIUS,
      wireReach: SMALL_POLE_WIRE_REACH,
    };
  } else if (type === 'boiler') {
    building.boiler = {
      fuelBuffer: 0,
      steamBuffer: 0,
    };
  } else if (type === 'steam-engine') {
    building.steamEngine = {
      lastPowerKw: 0,
    };
  } else if (type === 'lab') {
    building.lab = {
      progress: 0,
    };
  }

  return building;
}
