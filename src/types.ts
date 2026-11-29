export type Direction = 'N' | 'E' | 'S' | 'W';

export type TerrainType = 'grass' | 'water' | 'dirt';

export type ResourceType = 'iron-ore' | 'copper-ore' | 'coal' | 'stone';

export type BeltTier = 'yellow' | 'red' | 'blue';

export type BuildingType =
  | 'wooden-chest'
  | 'burner-mining-drill'
  | 'electric-mining-drill'
  | 'stone-furnace'
  | 'steel-furnace'
  | 'transport-belt'
  | 'fast-transport-belt'
  | 'express-transport-belt'
  | 'underground-belt'
  | 'fast-underground-belt'
  | 'express-underground-belt'
  | 'splitter'
  | 'fast-splitter'
  | 'express-splitter'
  | 'burner-inserter'
  | 'inserter'
  | 'fast-inserter'
  | 'long-handed-inserter'
  | 'assembling-machine-1'
  | 'small-electric-pole'
  | 'boiler'
  | 'steam-engine'
  | 'lab';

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

export interface UndergroundBeltData {
  kind: 'input' | 'output';
  pairId: string | null;
  maxDistance: number;
}

export interface BeltComponent {
  direction: Direction;
  tier: BeltTier;
  lanes: [BeltLane, BeltLane];
  underground?: UndergroundBeltData;
}

export interface SplitterComponent {
  direction: Direction;
  tier: BeltTier;
  lanes: [BeltLane, BeltLane];
  /** Next output side (0 = primary/left, 1 = secondary/right) per lane. */
  nextOutput: [0 | 1, 0 | 1];
}

export interface DrillComponent {
  coverage: { x: number; y: number }[];
  outputOffset: { x: number; y: number };
  miningProgress: number;
  fuelBuffer: number;
  miningSpeed: number;
  /** Fuel joules burned per tick while mining (0 for electric). */
  fuelPerTick: number;
}

export interface FurnaceComponent {
  recipeId: string | null;
  progress: number;
  fuelBuffer: number;
}

export interface AssemblerComponent {
  recipeId: string | null;
  progress: number;
  /** Ingredients reserved for the in-progress craft. */
  active: boolean;
}

export interface InserterComponent {
  direction: Direction;
  state: InserterState;
  swingProgress: number;
  heldItem: ItemStack | null;
  pickupOffset: { x: number; y: number };
  dropOffset: { x: number; y: number };
  swingTicks: number;
  /** Burner fuel per completed pickup; 0 for electric. */
  fuelPerSwing: number;
  electric: boolean;
}

export interface ChestComponent {
  inventory: Inventory;
}

export interface PoleComponent {
  supplyRadius: number;
  wireReach: number;
}

export interface BoilerComponent {
  fuelBuffer: number;
  steamBuffer: number;
}

export interface SteamEngineComponent {
  /** kW produced this tick (for UI / debug). */
  lastPowerKw: number;
}

export interface LabComponent {
  /** Fractional progress toward consuming one science unit. */
  progress: number;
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
  splitter?: SplitterComponent;
  drill?: DrillComponent;
  furnace?: FurnaceComponent;
  assembler?: AssemblerComponent;
  inserter?: InserterComponent;
  chest?: ChestComponent;
  pole?: PoleComponent;
  boiler?: BoilerComponent;
  steamEngine?: SteamEngineComponent;
  lab?: LabComponent;
  /** Power draw in kW while working (electric machines). */
  powerConsumptionKw?: number;
  /** Max power output in kW (generators). */
  powerProductionKw?: number;
}

export interface PlayerState {
  x: number;
  y: number;
  inventory: Inventory;
  hotbar: (BuildingType | null)[];
  selectedHotbarIndex: number;
  buildDirection: Direction;
}

export interface ResearchState {
  /** Currently researching tech id, or null. */
  currentTechId: string | null;
  /** Science units completed toward current tech. */
  progress: number;
  unlocked: string[];
}

export interface PowerNetworkSnapshot {
  id: number;
  productionKw: number;
  consumptionKw: number;
  satisfaction: number;
  buildingIds: string[];
}

export interface PowerState {
  networks: PowerNetworkSnapshot[];
  /** Per-building satisfaction (1 if unpowered burner / no electric need). */
  satisfactionByBuilding: Map<string, number>;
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
  research: ResearchState;
  power: PowerState;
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
  /** Tech that must be unlocked to use this recipe (optional). */
  requiredTech?: string;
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
  powerConsumptionKw?: number;
  powerProductionKw?: number;
  craftingSpeed?: number;
  /** Tech required before this building appears in the hotbar. */
  requiredTech?: string;
  /** Underground / splitter belt tier. */
  beltTier?: BeltTier;
}

export interface ScienceIngredient {
  item: string;
  amount: number;
}

export interface TechnologyDefinition {
  id: string;
  name: string;
  /** Ingredients consumed per research unit (Factorio-style). */
  unitIngredients: ScienceIngredient[];
  /** Number of research units required. */
  unitCount: number;
  /** Seconds of lab work per unit. */
  unitTime: number;
  unlocksRecipes: string[];
  unlocksBuildings: BuildingType[];
  prerequisites: string[];
}
