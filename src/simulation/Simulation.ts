import { CHUNK_SIZE, UPS, hotbarForTechs, isFurnaceBuilding } from '../data/buildings';
import { STARTING_UNLOCKED_TECHS } from '../data/technologies';
import type { BuildingType, Direction, WorldState } from '../types';
import {
  countItem,
  createInventory,
  insertItem,
  removeItem,
  takeOne,
} from './inventory';
import {
  deserializeWorld,
  loadFromLocalStorage,
  saveToLocalStorage,
  serializeWorld,
} from './saveLoad';
import { tickBelts, tryInsertOntoBelt } from './systems/BeltSystem';
import { tickInserters } from './systems/InserterSystem';
import { tickMining } from './systems/MiningSystem';
import {
  cycleAssemblerRecipe,
  tickProduction,
} from './systems/ProductionSystem';
import { tickPower } from './systems/PowerSystem';
import {
  cycleResearch,
  researchSummary,
  tickResearch,
} from './systems/ResearchSystem';
import { ChunkManager } from './world/ChunkManager';
import { laneFromBeltLocal, rotateClockwise } from './world/directions';
import { canPlaceBuilding, getBuildingAt, placeBuilding } from './world/Placement';
import { WorldGenerator } from './world/WorldGenerator';

const TICK_MS = 1000 / UPS;

export class Simulation {
  world: WorldState;
  readonly chunks: ChunkManager;
  private accumulator = 0;

  constructor(seed = 42, existing?: WorldState) {
    const generator = new WorldGenerator(existing?.seed ?? seed);
    this.chunks = new ChunkManager(generator);
    if (existing) {
      this.world = existing;
    } else {
      this.world = createInitialWorld(seed);
      this.chunks.ensureArea(
        this.world,
        -CHUNK_SIZE,
        -CHUNK_SIZE,
        CHUNK_SIZE,
        CHUNK_SIZE,
      );
      giveStarterItems(this.world);
    }
    this.refreshHotbar();
  }

  static fromSaveJson(json: string): Simulation {
    return new Simulation(42, deserializeWorld(json));
  }

  static tryLoadLocal(fallbackSeed = 42): Simulation {
    const loaded = loadFromLocalStorage();
    if (loaded) return new Simulation(fallbackSeed, loaded);
    return new Simulation(fallbackSeed);
  }

  /** Frame-rate independent fixed tick stepping. */
  update(deltaMs: number): void {
    this.accumulator += deltaMs;
    if (this.accumulator > 250) this.accumulator = 250;
    while (this.accumulator >= TICK_MS) {
      this.tick();
      this.accumulator -= TICK_MS;
    }
  }

  tick(): void {
    this.world.tick += 1;
    tickMining(this.world, this.chunks);
    tickBelts(this.world);
    tickInserters(this.world);
    tickPower(this.world);
    tickProduction(this.world);
    tickResearch(this.world);
    this.refreshHotbar();
  }

  refreshHotbar(): void {
    const next = hotbarForTechs(this.world.research.unlocked);
    const prevSelected =
      this.world.player.hotbar[this.world.player.selectedHotbarIndex] ?? null;
    this.world.player.hotbar = [...next];
    const idx = prevSelected ? next.indexOf(prevSelected) : -1;
    this.world.player.selectedHotbarIndex =
      idx >= 0 ? idx : Math.min(this.world.player.selectedHotbarIndex, next.length - 1);
    if (this.world.player.selectedHotbarIndex < 0) {
      this.world.player.selectedHotbarIndex = 0;
    }
  }

  selectedBuilding(): BuildingType | null {
    return this.world.player.hotbar[this.world.player.selectedHotbarIndex] ?? null;
  }

  setHotbarIndex(index: number): void {
    if (index < 0 || index >= this.world.player.hotbar.length) return;
    this.world.player.selectedHotbarIndex = index;
  }

  rotateBuildDirection(): void {
    this.world.player.buildDirection = rotateClockwise(
      this.world.player.buildDirection,
    );
  }

  tryPlaceAt(tileX: number, tileY: number): boolean {
    const type = this.selectedBuilding();
    if (!type) return false;
    if (
      !canPlaceBuilding(
        this.world,
        this.chunks,
        type,
        tileX,
        tileY,
        this.world.player.buildDirection,
      )
    ) {
      return false;
    }
    if (countItem(this.world.player.inventory, type) <= 0) return false;
    removeItem(this.world.player.inventory, type, 1);
    const ok = placeBuilding(
      this.world,
      this.chunks,
      type,
      tileX,
      tileY,
      this.world.player.buildDirection,
    );
    if (!ok) {
      insertItem(this.world.player.inventory, type, 1);
    }
    return ok;
  }

  inspectTile(tileX: number, tileY: number): string {
    const tile = this.chunks.getTile(this.world, tileX, tileY);
    const parts: string[] = [`(${tileX},${tileY}) ${tile.terrain}`];
    if (tile.resource) {
      parts.push(`${tile.resource.type}:${tile.resource.amount}`);
    }
    const bid = getBuildingAt(this.world, tileX, tileY);
    if (bid) {
      const b = this.world.buildings.get(bid);
      if (b) {
        parts.push(b.type);
        if (b.drill) {
          parts.push(`mine=${b.drill.miningProgress.toFixed(2)}`);
          if (b.drill.fuelPerTick > 0) {
            parts.push(`fuelBuf=${b.drill.fuelBuffer.toFixed(2)}`);
          } else {
            const sat = this.world.power.satisfactionByBuilding.get(b.id);
            if (sat !== undefined) parts.push(`pwr=${(sat * 100).toFixed(0)}%`);
          }
        }
        if (b.furnace) {
          parts.push(`smelt=${b.furnace.progress.toFixed(2)}`);
          if (b.furnace.recipeId) parts.push(b.furnace.recipeId);
        }
        if (b.assembler) {
          parts.push(
            `craft=${b.assembler.recipeId ?? 'none'}@${b.assembler.progress.toFixed(2)}`,
          );
          const sat = this.world.power.satisfactionByBuilding.get(b.id);
          if (sat !== undefined) parts.push(`pwr=${(sat * 100).toFixed(0)}%`);
        }
        if (b.inserter) {
          parts.push(b.inserter.state);
          if (b.inserter.heldItem) {
            parts.push(`held=${b.inserter.heldItem.itemId}`);
          }
        }
        if (b.belt) {
          const left = b.belt.lanes[0].items.length;
          const right = b.belt.lanes[1].items.length;
          parts.push(`belt ${b.belt.tier} L=${left} R=${right} (${b.belt.direction})`);
          if (b.belt.underground) {
            parts.push(
              `ug=${b.belt.underground.kind}${b.belt.underground.pairId ? ' paired' : ' open'}`,
            );
          }
        }
        if (b.splitter) {
          const left = b.splitter.lanes[0].items.length;
          const right = b.splitter.lanes[1].items.length;
          parts.push(
            `splitter ${b.splitter.tier} L=${left} R=${right} (${b.splitter.direction})`,
          );
        }
        if (b.boiler) {
          parts.push(`steam=${b.boiler.steamBuffer.toFixed(1)}`);
          parts.push(`fuelBuf=${b.boiler.fuelBuffer.toFixed(2)}`);
        }
        if (b.steamEngine) {
          parts.push(`gen=${b.steamEngine.lastPowerKw.toFixed(0)}kW`);
        }
        if (b.lab) {
          parts.push(`lab=${b.lab.progress.toFixed(2)}`);
          const sat = this.world.power.satisfactionByBuilding.get(b.id);
          if (sat !== undefined) parts.push(`pwr=${(sat * 100).toFixed(0)}%`);
        }
        if (b.pole) {
          const net = this.world.power.networks.find((n) =>
            n.buildingIds.includes(b.id),
          );
          if (net) {
            parts.push(
              `net ${net.productionKw.toFixed(0)}/${net.consumptionKw.toFixed(0)}kW ${(net.satisfaction * 100).toFixed(0)}%`,
            );
          }
        }
      }
    }
    return parts.join(' | ');
  }

  /**
   * Hand-insert into a building. For belts, `localX`/`localY` (0..1 within the
   * tile) pick the visible left/right lane under the cursor.
   */
  insertIntoBuilding(
    tileX: number,
    tileY: number,
    itemId: string,
    localX = 0.5,
    localY = 0.5,
  ): string {
    const bid = getBuildingAt(this.world, tileX, tileY);
    if (!bid) return 'No building';
    const b = this.world.buildings.get(bid);
    if (!b) return 'No building';
    if (countItem(this.world.player.inventory, itemId) <= 0) {
      return `No ${itemId} in inventory`;
    }

    if (b.belt || b.splitter) {
      const dir = b.belt?.direction ?? b.splitter!.direction;
      const lane = laneFromBeltLocal(dir, localX, localY);
      removeItem(this.world.player.inventory, itemId, 1);
      if (!tryInsertOntoBelt(this.world, tileX, tileY, itemId, lane, true)) {
        insertItem(this.world.player.inventory, itemId, 1);
        return 'Belt lane full';
      }
      const side = lane === 0 ? 'left' : 'right';
      return `Dropped 1 ${itemId} on ${side} lane`;
    }

    let targetInv = b.inventory;
    if (
      itemId === 'coal' &&
      b.fuelInventory &&
      (b.type === 'burner-mining-drill' ||
        b.type === 'burner-inserter' ||
        isFurnaceBuilding(b.type) ||
        b.type === 'boiler')
    ) {
      targetInv = b.fuelInventory;
    } else if (b.chest) {
      targetInv = b.chest.inventory;
    } else if (isFurnaceBuilding(b.type) && itemId !== 'coal') {
      targetInv = b.inventory;
    } else if (
      b.fuelInventory &&
      (b.type === 'burner-mining-drill' ||
        b.type === 'burner-inserter' ||
        b.type === 'boiler')
    ) {
      targetInv = b.fuelInventory;
    } else if (b.assembler || b.lab) {
      targetInv = b.inventory;
    }

    removeItem(this.world.player.inventory, itemId, 1);
    const leftover = insertItem(targetInv, itemId, 1);
    if (leftover > 0) {
      insertItem(this.world.player.inventory, itemId, leftover);
      return 'Target full';
    }
    return `Inserted 1 ${itemId}`;
  }

  /** Predicted hand-drop lane for a belt tile under the cursor (null if not a belt). */
  beltDropLanePreview(
    tileX: number,
    tileY: number,
    localX: number,
    localY: number,
  ): { direction: Direction; lane: 0 | 1 } | null {
    const bid = getBuildingAt(this.world, tileX, tileY);
    if (!bid) return null;
    const b = this.world.buildings.get(bid);
    if (!b) return null;
    if (b.belt) {
      return {
        direction: b.belt.direction,
        lane: laneFromBeltLocal(b.belt.direction, localX, localY),
      };
    }
    if (b.splitter) {
      return {
        direction: b.splitter.direction,
        lane: laneFromBeltLocal(b.splitter.direction, localX, localY),
      };
    }
    return null;
  }

  takeFromBuilding(tileX: number, tileY: number): string {
    const bid = getBuildingAt(this.world, tileX, tileY);
    if (!bid) return 'No building';
    const b = this.world.buildings.get(bid);
    if (!b) return 'No building';

    let stack = null;
    if (b.outputInventory) stack = takeOne(b.outputInventory);
    if (!stack && b.chest) stack = takeOne(b.chest.inventory);
    if (!stack) stack = takeOne(b.inventory);
    if (!stack) return 'Nothing to take';

    const leftover = insertItem(
      this.world.player.inventory,
      stack.itemId,
      stack.count,
    );
    if (leftover > 0) {
      if (b.outputInventory) {
        insertItem(b.outputInventory, stack.itemId, leftover);
      } else if (b.chest) {
        insertItem(b.chest.inventory, stack.itemId, leftover);
      } else {
        insertItem(b.inventory, stack.itemId, leftover);
      }
      return 'Player inventory full';
    }
    return `Took ${stack.itemId}`;
  }

  cycleRecipeAt(tileX: number, tileY: number): string {
    const bid = getBuildingAt(this.world, tileX, tileY);
    if (!bid) return 'No building';
    const b = this.world.buildings.get(bid);
    if (!b) return 'No building';
    return cycleAssemblerRecipe(this.world, b);
  }

  cycleResearch(): string {
    return cycleResearch(this.world);
  }

  researchInfo(): string {
    return researchSummary(this.world);
  }

  powerInfo(): string {
    const nets = this.world.power.networks;
    if (nets.length === 0) return 'Power: no networks';
    return nets
      .map(
        (n) =>
          `Net${n.id}: ${n.productionKw.toFixed(0)}/${n.consumptionKw.toFixed(0)}kW ${(n.satisfaction * 100).toFixed(0)}%`,
      )
      .join(' · ');
  }

  save(): string {
    return saveToLocalStorage(this.world);
  }

  saveJson(): string {
    return serializeWorld(this.world);
  }

  loadJson(json: string): void {
    this.world = deserializeWorld(json);
    this.refreshHotbar();
  }
}

function createInitialWorld(seed: number): WorldState {
  return {
    seed,
    tick: 0,
    chunkSize: CHUNK_SIZE,
    tiles: new Map(),
    buildings: new Map(),
    buildingByTile: new Map(),
    nextEntityId: 1,
    player: {
      x: 0,
      y: 0,
      inventory: createInventory(60),
      hotbar: [],
      selectedHotbarIndex: 0,
      buildDirection: 'E' as Direction,
    },
    research: {
      currentTechId: null,
      progress: 0,
      unlocked: [...STARTING_UNLOCKED_TECHS],
    },
    power: {
      networks: [],
      satisfactionByBuilding: new Map(),
    },
  };
}

function giveStarterItems(world: WorldState): void {
  insertItem(world.player.inventory, 'burner-mining-drill', 10);
  insertItem(world.player.inventory, 'electric-mining-drill', 4);
  insertItem(world.player.inventory, 'stone-furnace', 10);
  insertItem(world.player.inventory, 'steel-furnace', 4);
  insertItem(world.player.inventory, 'transport-belt', 200);
  insertItem(world.player.inventory, 'fast-transport-belt', 50);
  insertItem(world.player.inventory, 'express-transport-belt', 50);
  insertItem(world.player.inventory, 'underground-belt', 40);
  insertItem(world.player.inventory, 'fast-underground-belt', 20);
  insertItem(world.player.inventory, 'express-underground-belt', 20);
  insertItem(world.player.inventory, 'splitter', 20);
  insertItem(world.player.inventory, 'fast-splitter', 10);
  insertItem(world.player.inventory, 'express-splitter', 10);
  insertItem(world.player.inventory, 'burner-inserter', 30);
  insertItem(world.player.inventory, 'inserter', 20);
  insertItem(world.player.inventory, 'fast-inserter', 10);
  insertItem(world.player.inventory, 'long-handed-inserter', 10);
  insertItem(world.player.inventory, 'wooden-chest', 20);
  insertItem(world.player.inventory, 'assembling-machine-1', 10);
  insertItem(world.player.inventory, 'small-electric-pole', 40);
  insertItem(world.player.inventory, 'boiler', 4);
  insertItem(world.player.inventory, 'steam-engine', 4);
  insertItem(world.player.inventory, 'lab', 2);
  insertItem(world.player.inventory, 'coal', 400);
  insertItem(world.player.inventory, 'iron-plate', 100);
  insertItem(world.player.inventory, 'copper-plate', 100);
  insertItem(world.player.inventory, 'wood', 50);
}
