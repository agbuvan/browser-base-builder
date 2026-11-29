import { CHUNK_SIZE, HOTBAR_BUILDINGS, UPS } from '../data/buildings';
import type { BuildingType, Direction, WorldState } from '../types';
import {
  countItem,
  createInventory,
  insertItem,
  removeItem,
  takeOne,
} from './inventory';
import { tickBelts } from './systems/BeltSystem';
import { tickInserters } from './systems/InserterSystem';
import { tickMining } from './systems/MiningSystem';
import { tickProduction } from './systems/ProductionSystem';
import { ChunkManager } from './world/ChunkManager';
import { rotateClockwise } from './world/directions';
import { canPlaceBuilding, getBuildingAt, placeBuilding } from './world/Placement';
import { WorldGenerator } from './world/WorldGenerator';

const TICK_MS = 1000 / UPS;

export class Simulation {
  readonly world: WorldState;
  readonly chunks: ChunkManager;
  private accumulator = 0;

  constructor(seed = 42) {
    const generator = new WorldGenerator(seed);
    this.chunks = new ChunkManager(generator);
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
    tickProduction(this.world);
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
    if (!canPlaceBuilding(this.world, this.chunks, type, tileX, tileY)) {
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
          parts.push(`fuelBuf=${b.drill.fuelBuffer.toFixed(2)}`);
        }
        if (b.furnace) {
          parts.push(`smelt=${b.furnace.progress.toFixed(2)}`);
          if (b.furnace.recipeId) parts.push(b.furnace.recipeId);
        }
        if (b.inserter) {
          parts.push(b.inserter.state);
          if (b.inserter.heldItem) {
            parts.push(`held=${b.inserter.heldItem.itemId}`);
          }
        }
        if (b.belt) {
          const n =
            b.belt.lanes[0].items.length + b.belt.lanes[1].items.length;
          parts.push(`beltItems=${n}`);
        }
      }
    }
    return parts.join(' | ');
  }

  insertIntoBuilding(tileX: number, tileY: number, itemId: string): string {
    const bid = getBuildingAt(this.world, tileX, tileY);
    if (!bid) return 'No building';
    const b = this.world.buildings.get(bid);
    if (!b) return 'No building';
    if (countItem(this.world.player.inventory, itemId) <= 0) {
      return `No ${itemId} in inventory`;
    }

    let targetInv = b.inventory;
    if (
      itemId === 'coal' &&
      b.fuelInventory &&
      (b.type === 'burner-mining-drill' ||
        b.type === 'burner-inserter' ||
        b.type === 'stone-furnace')
    ) {
      targetInv = b.fuelInventory;
    } else if (b.chest) {
      targetInv = b.chest.inventory;
    } else if (b.type === 'stone-furnace' && itemId !== 'coal') {
      targetInv = b.inventory;
    } else if (
      b.fuelInventory &&
      (b.type === 'burner-mining-drill' || b.type === 'burner-inserter')
    ) {
      targetInv = b.fuelInventory;
    }

    removeItem(this.world.player.inventory, itemId, 1);
    const leftover = insertItem(targetInv, itemId, 1);
    if (leftover > 0) {
      insertItem(this.world.player.inventory, itemId, leftover);
      return 'Target full';
    }
    return `Inserted 1 ${itemId}`;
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
      inventory: createInventory(40),
      hotbar: [...HOTBAR_BUILDINGS],
      selectedHotbarIndex: 0,
      buildDirection: 'E' as Direction,
    },
  };
}

function giveStarterItems(world: WorldState): void {
  insertItem(world.player.inventory, 'burner-mining-drill', 10);
  insertItem(world.player.inventory, 'stone-furnace', 10);
  insertItem(world.player.inventory, 'transport-belt', 200);
  insertItem(world.player.inventory, 'burner-inserter', 20);
  insertItem(world.player.inventory, 'wooden-chest', 20);
  insertItem(world.player.inventory, 'coal', 200);
  insertItem(world.player.inventory, 'iron-plate', 50);
  insertItem(world.player.inventory, 'wood', 50);
}
