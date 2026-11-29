import {
  BUILDINGS,
  STEEL_FURNACE_FUEL_PER_TICK,
  STONE_FURNACE_FUEL_PER_TICK,
  UPS,
} from '../../data/buildings';
import { getItem } from '../../data/items';
import {
  craftingRecipesForMachine,
  findSmeltingRecipe,
  getRecipe,
} from '../../data/recipes';
import type { Building, WorldState } from '../../types';
import {
  canInsert,
  countItem,
  findFirstItem,
  insertItem,
  removeItem,
  takeOne,
} from '../inventory';
import { getSatisfaction } from './PowerSystem';

function furnaceFuelPerTick(type: Building['type']): number {
  return type === 'steel-furnace'
    ? STEEL_FURNACE_FUEL_PER_TICK
    : STONE_FURNACE_FUEL_PER_TICK;
}

function refuelFurnace(furnace: Building): void {
  if (!furnace.furnace || !furnace.fuelInventory) return;
  if (furnace.furnace.fuelBuffer > 0) return;
  const fuel = takeOne(furnace.fuelInventory);
  if (!fuel) return;
  const value = getItem(fuel.itemId).fuelValue;
  if (!value) {
    insertItem(furnace.fuelInventory, fuel.itemId, 1);
    return;
  }
  furnace.furnace.fuelBuffer = value;
}

function ensureRecipe(world: WorldState, furnace: Building): boolean {
  if (!furnace.furnace) return false;
  if (furnace.furnace.recipeId) {
    const recipe = getRecipe(furnace.furnace.recipeId);
    if (
      recipe.requiredTech &&
      !world.research.unlocked.includes(recipe.requiredTech)
    ) {
      furnace.furnace.recipeId = null;
      furnace.furnace.progress = 0;
    } else {
      const input = recipe.inputs[0]!;
      if (countItem(furnace.inventory, input.item) >= input.amount) return true;
      furnace.furnace.recipeId = null;
      furnace.furnace.progress = 0;
    }
  }

  const stack = findFirstItem(furnace.inventory);
  if (!stack) return false;
  const recipe = findSmeltingRecipe(stack.itemId);
  if (!recipe) return false;
  if (
    recipe.requiredTech &&
    !world.research.unlocked.includes(recipe.requiredTech)
  ) {
    return false;
  }
  if (!recipe.machines.includes(furnace.type)) return false;
  furnace.furnace.recipeId = recipe.id;
  return true;
}

function hasAllInputs(inv: Building['inventory'], recipeId: string): boolean {
  const recipe = getRecipe(recipeId);
  for (const input of recipe.inputs) {
    if (countItem(inv, input.item) < input.amount) return false;
  }
  return true;
}

function canOutputAll(
  inv: Building['inventory'],
  recipeId: string,
): boolean {
  const recipe = getRecipe(recipeId);
  for (const output of recipe.outputs) {
    if (!canInsert(inv, output.item, output.amount)) return false;
  }
  return true;
}

function tickFurnaces(world: WorldState): void {
  for (const building of world.buildings.values()) {
    if (!building.furnace || !building.outputInventory) continue;

    refuelFurnace(building);
    if (building.furnace.fuelBuffer <= 0) continue;
    if (!ensureRecipe(world, building)) continue;

    const recipe = getRecipe(building.furnace.recipeId!);
    const output = recipe.outputs[0]!;
    if (!canInsert(building.outputInventory, output.item, output.amount)) {
      continue;
    }

    if (!hasAllInputs(building.inventory, recipe.id)) {
      building.furnace.progress = 0;
      building.furnace.recipeId = null;
      continue;
    }

    const speed = BUILDINGS[building.type].craftingSpeed ?? 1;
    building.furnace.fuelBuffer -= furnaceFuelPerTick(building.type);
    building.furnace.progress += speed / (recipe.time * UPS);

    if (building.furnace.progress < 1) continue;

    let ok = true;
    for (const input of recipe.inputs) {
      if (removeItem(building.inventory, input.item, input.amount) < input.amount) {
        ok = false;
      }
    }
    if (!ok) {
      building.furnace.progress = 0;
      continue;
    }

    insertItem(building.outputInventory, output.item, output.amount);
    building.furnace.progress -= 1;

    if (!hasAllInputs(building.inventory, recipe.id)) {
      building.furnace.recipeId = null;
      building.furnace.progress = 0;
    }
  }
}

function tickAssemblers(world: WorldState): void {
  for (const building of world.buildings.values()) {
    if (!building.assembler || !building.outputInventory) continue;
    const asm = building.assembler;
    if (!asm.recipeId) continue;

    const recipe = getRecipe(asm.recipeId);
    if (
      recipe.requiredTech &&
      !world.research.unlocked.includes(recipe.requiredTech)
    ) {
      continue;
    }

    const sat = getSatisfaction(world, building.id);
    if (sat <= 0) continue;

    const speed = BUILDINGS[building.type].craftingSpeed ?? 1;

    if (!asm.active) {
      if (!hasAllInputs(building.inventory, recipe.id)) continue;
      if (!canOutputAll(building.outputInventory, recipe.id)) continue;
      for (const input of recipe.inputs) {
        removeItem(building.inventory, input.item, input.amount);
      }
      asm.active = true;
      asm.progress = 0;
    }

    if (!canOutputAll(building.outputInventory, recipe.id)) continue;

    asm.progress += (sat * speed) / (recipe.time * UPS);

    if (asm.progress < 1) continue;

    for (const output of recipe.outputs) {
      insertItem(building.outputInventory, output.item, output.amount);
    }
    asm.progress = 0;
    asm.active = false;
  }
}

export function tickProduction(world: WorldState): void {
  tickFurnaces(world);
  tickAssemblers(world);
}

export function setAssemblerRecipe(
  building: Building,
  recipeId: string | null,
): string {
  if (!building.assembler) return 'Not an assembler';
  if (recipeId) {
    const recipe = getRecipe(recipeId);
    if (!recipe.machines.includes(building.type)) {
      return `Recipe ${recipeId} not for ${building.type}`;
    }
  }
  building.assembler.recipeId = recipeId;
  building.assembler.progress = 0;
  building.assembler.active = false;
  return recipeId ? `Recipe: ${recipeId}` : 'Recipe cleared';
}

export function cycleAssemblerRecipe(
  world: WorldState,
  building: Building,
): string {
  if (!building.assembler) return 'Not an assembler';
  const recipes = craftingRecipesForMachine(
    building.type,
    world.research.unlocked,
  );
  if (recipes.length === 0) return 'No recipes unlocked';
  const ids = recipes.map((r) => r.id);
  const cur = building.assembler.recipeId;
  const idx = cur ? ids.indexOf(cur) : -1;
  const next = ids[(idx + 1) % ids.length]!;
  return setAssemblerRecipe(building, next);
}
