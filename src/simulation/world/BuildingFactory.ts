import {
  BUILDINGS,
  SMALL_POLE_SUPPLY_RADIUS,
  SMALL_POLE_WIRE_REACH,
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

export function createBuilding(
  world: WorldState,
  type: BuildingType,
  x: number,
  y: number,
  direction: Direction,
): Building {
  const def: BuildingDefinition = BUILDINGS[type];
  const id = nextId(world, type);
  const building: Building = {
    id,
    type,
    x,
    y,
    width: def.width,
    height: def.height,
    direction,
    inventory: createInventory(def.inventorySlots),
    fuelInventory: def.fuelSlots ? createInventory(def.fuelSlots) : null,
    outputInventory: def.outputSlots ? createInventory(def.outputSlots) : null,
    powerConsumptionKw: def.powerConsumptionKw,
    powerProductionKw: def.powerProductionKw,
  };

  switch (type) {
    case 'transport-belt':
      building.belt = {
        direction,
        tier: 'yellow',
        lanes: [{ items: [] }, { items: [] }],
      };
      break;
    case 'burner-mining-drill': {
      const coverage: { x: number; y: number }[] = [];
      for (let dy = 0; dy < def.height; dy++) {
        for (let dx = 0; dx < def.width; dx++) {
          coverage.push({ x: x + dx, y: y + dy });
        }
      }
      const outX =
        direction === 'E'
          ? x + def.width
          : direction === 'W'
            ? x - 1
            : x + Math.floor((def.width - 1) / 2);
      const outY =
        direction === 'S'
          ? y + def.height
          : direction === 'N'
            ? y - 1
            : y + Math.floor((def.height - 1) / 2);
      building.drill = {
        coverage,
        outputOffset: { x: outX - x, y: outY - y },
        miningProgress: 0,
        fuelBuffer: 0,
      };
      break;
    }
    case 'stone-furnace':
      building.furnace = {
        recipeId: null,
        progress: 0,
        fuelBuffer: 0,
      };
      break;
    case 'assembling-machine-1':
      building.assembler = {
        recipeId: null,
        progress: 0,
        active: false,
      };
      break;
    case 'burner-inserter': {
      const delta = directionDelta(direction);
      building.inserter = {
        direction,
        state: 'idle',
        swingProgress: 0,
        heldItem: null,
        pickupOffset: { x: -delta.x, y: -delta.y },
        dropOffset: { x: delta.x, y: delta.y },
      };
      break;
    }
    case 'wooden-chest':
      building.chest = {
        inventory: building.inventory,
      };
      break;
    case 'small-electric-pole':
      building.pole = {
        supplyRadius: SMALL_POLE_SUPPLY_RADIUS,
        wireReach: SMALL_POLE_WIRE_REACH,
      };
      break;
    case 'boiler':
      building.boiler = {
        fuelBuffer: 0,
        steamBuffer: 0,
      };
      break;
    case 'steam-engine':
      building.steamEngine = {
        lastPowerKw: 0,
      };
      break;
    case 'lab':
      building.lab = {
        progress: 0,
      };
      break;
  }

  return building;
}
