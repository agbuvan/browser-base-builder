import { CHUNK_SIZE } from '../data/buildings';
import type {
  Building,
  Inventory,
  ItemStack,
  PowerState,
  WorldState,
  WorldTile,
} from '../types';

const SAVE_KEY = 'factorio-clone-save-v1';

interface SerializedWorld {
  version: 1;
  seed: number;
  tick: number;
  chunkSize: number;
  nextEntityId: number;
  tiles: [string, WorldTile][];
  buildings: Building[];
  buildingByTile: [string, string][];
  player: WorldState['player'];
  research: WorldState['research'];
}

function cloneInventory(inv: Inventory): Inventory {
  return {
    slots: inv.slots.map((s) =>
      s ? ({ itemId: s.itemId, count: s.count } as ItemStack) : null,
    ),
  };
}

function cloneBuilding(b: Building): Building {
  const copy: Building = {
    ...b,
    inventory: cloneInventory(b.inventory),
    fuelInventory: b.fuelInventory ? cloneInventory(b.fuelInventory) : null,
    outputInventory: b.outputInventory
      ? cloneInventory(b.outputInventory)
      : null,
    belt: b.belt
      ? {
          ...b.belt,
          lanes: [
            { items: b.belt.lanes[0].items.map((i) => ({ ...i })) },
            { items: b.belt.lanes[1].items.map((i) => ({ ...i })) },
          ],
          underground: b.belt.underground
            ? { ...b.belt.underground }
            : undefined,
        }
      : undefined,
    splitter: b.splitter
      ? {
          ...b.splitter,
          lanes: [
            { items: b.splitter.lanes[0].items.map((i) => ({ ...i })) },
            { items: b.splitter.lanes[1].items.map((i) => ({ ...i })) },
          ],
          nextOutput: [...b.splitter.nextOutput] as [0 | 1, 0 | 1],
        }
      : undefined,
    drill: b.drill
      ? {
          ...b.drill,
          coverage: b.drill.coverage.map((c) => ({ ...c })),
          outputOffset: { ...b.drill.outputOffset },
        }
      : undefined,
    furnace: b.furnace ? { ...b.furnace } : undefined,
    assembler: b.assembler ? { ...b.assembler } : undefined,
    inserter: b.inserter
      ? {
          ...b.inserter,
          heldItem: b.inserter.heldItem
            ? { ...b.inserter.heldItem }
            : null,
          pickupOffset: { ...b.inserter.pickupOffset },
          dropOffset: { ...b.inserter.dropOffset },
        }
      : undefined,
    chest: b.chest
      ? {
          // Chest shares inventory reference with building.inventory in live world;
          // after clone, re-link to the cloned inventory.
          inventory: cloneInventory(b.chest.inventory),
        }
      : undefined,
    pole: b.pole ? { ...b.pole } : undefined,
    boiler: b.boiler ? { ...b.boiler } : undefined,
    steamEngine: b.steamEngine ? { ...b.steamEngine } : undefined,
    lab: b.lab ? { ...b.lab } : undefined,
  };
  if (copy.chest) {
    copy.chest.inventory = copy.inventory;
  }
  return copy;
}

export function serializeWorld(world: WorldState): string {
  const payload: SerializedWorld = {
    version: 1,
    seed: world.seed,
    tick: world.tick,
    chunkSize: world.chunkSize,
    nextEntityId: world.nextEntityId,
    tiles: [...world.tiles.entries()].map(([k, t]) => [
      k,
      {
        terrain: t.terrain,
        resource: t.resource ? { ...t.resource } : null,
        buildingId: t.buildingId,
      },
    ]),
    buildings: [...world.buildings.values()].map(cloneBuilding),
    buildingByTile: [...world.buildingByTile.entries()],
    player: {
      ...world.player,
      inventory: cloneInventory(world.player.inventory),
      hotbar: [...world.player.hotbar],
    },
    research: {
      ...world.research,
      unlocked: [...world.research.unlocked],
    },
  };
  return JSON.stringify(payload);
}

export function deserializeWorld(json: string): WorldState {
  const data = JSON.parse(json) as SerializedWorld;
  if (data.version !== 1) {
    throw new Error(`Unsupported save version: ${(data as { version: number }).version}`);
  }

  const emptyPower: PowerState = {
    networks: [],
    satisfactionByBuilding: new Map(),
  };

  const buildings = new Map<string, Building>();
  for (const b of data.buildings) {
    const restored = cloneBuilding(b);
    // Ensure chest inventory alias
    if (restored.chest) {
      restored.chest.inventory = restored.inventory;
    }
    buildings.set(restored.id, restored);
  }

  return {
    seed: data.seed,
    tick: data.tick,
    chunkSize: data.chunkSize ?? CHUNK_SIZE,
    tiles: new Map(
      data.tiles.map(([k, t]) => [
        k,
        {
          terrain: t.terrain,
          resource: t.resource ? { ...t.resource } : null,
          buildingId: t.buildingId,
        },
      ]),
    ),
    buildings,
    buildingByTile: new Map(data.buildingByTile),
    nextEntityId: data.nextEntityId,
    player: {
      ...data.player,
      inventory: cloneInventory(data.player.inventory),
      hotbar: [...data.player.hotbar],
    },
    research: {
      ...data.research,
      unlocked: [...data.research.unlocked],
    },
    power: emptyPower,
  };
}

export function saveToLocalStorage(world: WorldState): string {
  const json = serializeWorld(world);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(SAVE_KEY, json);
  }
  return json;
}

export function loadFromLocalStorage(): WorldState | null {
  if (typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) return null;
  return deserializeWorld(raw);
}

export function hasLocalSave(): boolean {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem(SAVE_KEY) !== null;
}

export { SAVE_KEY };
