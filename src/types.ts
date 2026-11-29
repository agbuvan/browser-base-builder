export type Direction = 'N' | 'E' | 'S' | 'W';

export type TerrainType = 'grass' | 'water' | 'dirt';

export type ResourceType = 'iron-ore' | 'copper-ore' | 'coal' | 'stone';

export type BeltTier = 'yellow' | 'red' | 'blue';

export type BuildingType =
  | 'wooden-chest'
  | 'burner-mining-drill'
  | 'stone-furnace'
  | 'transport-belt'
  | 'burner-inserter';

export type InserterState =
  | 'idle'
  | 'swing-to-pickup'
  | 'holding'
  | 'swing-to-drop';

export interface ItemStack {
  itemId: string;
  count: number;
}

export interface Inventory {
  slots: (ItemStack | null)[];
}

export interface TileResource {
  type: ResourceType;
  amount: number;
}

export interface WorldTile {
  terrain: TerrainType;
  resource: TileResource | null;
  buildingId: string | null;
}

export interface BeltItem {
  id: string;
  itemType: string;
  position: number;
}

export interface BeltLane {
  items: BeltItem[];
}

export interface BeltComponent {
  direction: Direction;
  tier: BeltTier;
  lanes: [BeltLane, BeltLane];
}

export interface DrillComponent {
  coverage: { x: number; y: number }[];
  outputOffset: { x: number; y: number };
  miningProgress: number;
  fuelBuffer: number;
}

export interface FurnaceComponent {
  recipeId: string | null;
  progress: number;
  fuelBuffer: number;
}

export interface InserterComponent {
  direction: Direction;
  state: InserterState;
  swingProgress: number;
  heldItem: ItemStack | null;
  pickupOffset: { x: number; y: number };
  dropOffset: { x: number; y: number };
}

export interface ChestComponent {
  inventory: Inventory;
}

export interface Building {
  id: string;
  type: BuildingType;
  x: number;
  y: number;
  width: number;
  height: number;
  direction: Direction;
  inventory: Inventory;
  fuelInventory: Inventory | null;
  outputInventory: Inventory | null;
  belt?: BeltComponent;
  drill?: DrillComponent;
  furnace?: FurnaceComponent;
  inserter?: InserterComponent;
  chest?: ChestComponent;
}

export interface PlayerState {
  x: number;
  y: number;
  inventory: Inventory;
  hotbar: (BuildingType | null)[];
  selectedHotbarIndex: number;
  buildDirection: Direction;
}

export interface WorldState {
  seed: number;
  tick: number;
  chunkSize: number;
  tiles: Map<string, WorldTile>;
  buildings: Map<string, Building>;
  buildingByTile: Map<string, string>;
  nextEntityId: number;
  player: PlayerState;
}

export interface ItemDefinition {
  id: string;
  name: string;
  stackSize: number;
  fuelValue?: number;
}

export interface RecipeDefinition {
  id: string;
  category: 'smelting' | 'crafting';
  time: number;
  inputs: { item: string; amount: number }[];
  outputs: { item: string; amount: number }[];
  machines: string[];
}

export interface BuildingDefinition {
  id: BuildingType;
  name: string;
  width: number;
  height: number;
  inventorySlots: number;
  fuelSlots?: number;
  outputSlots?: number;
  rotatable: boolean;
  placeableOnResource?: boolean;
}
