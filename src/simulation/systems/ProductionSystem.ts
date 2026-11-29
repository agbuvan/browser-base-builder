import { STONE_FURNACE_FUEL_PER_TICK, UPS } from '../../data/buildings';
import { getItem } from '../../data/items';
import { findSmeltingRecipe, getRecipe } from '../../data/recipes';
import type { Building, WorldState } from '../../types';
import {
  canInsert,
  countItem,
  findFirstItem,
  insertItem,
  removeItem,
  takeOne,
} from '../inventory';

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

function ensureRecipe(furnace: Building): boolean {
  if (!furnace.furnace) return false;
  if (furnace.furnace.recipeId) {
    const recipe = getRecipe(furnace.furnace.recipeId);
    const input = recipe.inputs[0]!;
    if (countItem(furnace.inventory, input.item) >= input.amount) return true;
    furnace.furnace.recipeId = null;
    furnace.furnace.progress = 0;
  }

  const stack = findFirstItem(furnace.inventory);
  if (!stack) return false;
  const recipe = findSmeltingRecipe(stack.itemId);
  if (!recipe) return false;
  furnace.furnace.recipeId = recipe.id;
  return true;
}

function hasAllInputs(furnace: Building, recipeId: string): boolean {
  const recipe = getRecipe(recipeId);
  for (const input of recipe.inputs) {
    if (countItem(furnace.inventory, input.item) < input.amount) return false;
  }
  return true;
}

export function tickProduction(world: WorldState): void {
  for (const building of world.buildings.values()) {
    if (!building.furnace || !building.outputInventory) continue;

    refuelFurnace(building);
    if (building.furnace.fuelBuffer <= 0) continue;
    if (!ensureRecipe(building)) continue;

    const recipe = getRecipe(building.furnace.recipeId!);
    const output = recipe.outputs[0]!;
    if (!canInsert(building.outputInventory, output.item, output.amount)) {
      continue;
    }

    if (!hasAllInputs(building, recipe.id)) {
      building.furnace.progress = 0;
      building.furnace.recipeId = null;
      continue;
    }

    building.furnace.fuelBuffer -= STONE_FURNACE_FUEL_PER_TICK;
    building.furnace.progress += 1 / (recipe.time * UPS);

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

    if (!hasAllInputs(building, recipe.id)) {
      building.furnace.recipeId = null;
      building.furnace.progress = 0;
    }
  }
}
