import type { RecipeDefinition } from '../types';

export const RECIPES: Record<string, RecipeDefinition> = {
  'iron-plate': {
    id: 'iron-plate',
    category: 'smelting',
    time: 3.2,
    inputs: [{ item: 'iron-ore', amount: 1 }],
    outputs: [{ item: 'iron-plate', amount: 1 }],
    machines: ['stone-furnace', 'steel-furnace', 'electric-furnace'],
  },
  'copper-plate': {
    id: 'copper-plate',
    category: 'smelting',
    time: 3.2,
    inputs: [{ item: 'copper-ore', amount: 1 }],
    outputs: [{ item: 'copper-plate', amount: 1 }],
    machines: ['stone-furnace', 'steel-furnace', 'electric-furnace'],
  },
  'steel-plate': {
    id: 'steel-plate',
    category: 'smelting',
    time: 16,
    inputs: [{ item: 'iron-plate', amount: 5 }],
    outputs: [{ item: 'steel-plate', amount: 1 }],
    machines: ['stone-furnace', 'steel-furnace', 'electric-furnace'],
    requiredTech: 'steel-processing',
  },
  'stone-brick': {
    id: 'stone-brick',
    category: 'smelting',
    time: 3.2,
    inputs: [{ item: 'stone', amount: 2 }],
    outputs: [{ item: 'stone-brick', amount: 1 }],
    machines: ['stone-furnace', 'steel-furnace', 'electric-furnace'],
  },
  'iron-gear-wheel': {
    id: 'iron-gear-wheel',
    category: 'crafting',
    time: 0.5,
    inputs: [{ item: 'iron-plate', amount: 2 }],
    outputs: [{ item: 'iron-gear-wheel', amount: 1 }],
    machines: [
      'assembling-machine-1',
      'assembling-machine-2',
      'assembling-machine-3',
    ],
  },
  'copper-cable': {
    id: 'copper-cable',
    category: 'crafting',
    time: 0.5,
    inputs: [{ item: 'copper-plate', amount: 1 }],
    outputs: [{ item: 'copper-cable', amount: 2 }],
    machines: [
      'assembling-machine-1',
      'assembling-machine-2',
      'assembling-machine-3',
    ],
  },
  'electronic-circuit': {
    id: 'electronic-circuit',
    category: 'crafting',
    time: 0.5,
    inputs: [
      { item: 'iron-plate', amount: 1 },
      { item: 'copper-cable', amount: 3 },
    ],
    outputs: [{ item: 'electronic-circuit', amount: 1 }],
    machines: [
      'assembling-machine-1',
      'assembling-machine-2',
      'assembling-machine-3',
    ],
    requiredTech: 'electronics',
  },
  'automation-science-pack': {
    id: 'automation-science-pack',
    category: 'crafting',
    time: 5,
    inputs: [
      { item: 'copper-plate', amount: 1 },
      { item: 'iron-gear-wheel', amount: 1 },
    ],
    outputs: [{ item: 'automation-science-pack', amount: 1 }],
    machines: [
      'assembling-machine-1',
      'assembling-machine-2',
      'assembling-machine-3',
    ],
  },
  /** Factorio green science: inserter + transport-belt. */
  'logistic-science-pack': {
    id: 'logistic-science-pack',
    category: 'crafting',
    time: 6,
    inputs: [
      { item: 'inserter', amount: 1 },
      { item: 'transport-belt', amount: 1 },
    ],
    outputs: [{ item: 'logistic-science-pack', amount: 1 }],
    machines: [
      'assembling-machine-1',
      'assembling-machine-2',
      'assembling-machine-3',
    ],
    requiredTech: 'logistics',
  },
};

export function getRecipe(id: string): RecipeDefinition {
  const recipe = RECIPES[id];
  if (!recipe) {
    throw new Error(`Unknown recipe: ${id}`);
  }
  return recipe;
}

export function findSmeltingRecipe(itemId: string): RecipeDefinition | null {
  for (const recipe of Object.values(RECIPES)) {
    if (
      recipe.category === 'smelting' &&
      recipe.inputs.some((input) => input.item === itemId)
    ) {
      return recipe;
    }
  }
  return null;
}

/** Crafting recipes an assembler may run given unlocked techs. */
export function craftingRecipesForMachine(
  machineType: string,
  unlockedTechs: readonly string[],
): RecipeDefinition[] {
  const unlocked = new Set(unlockedTechs);
  return Object.values(RECIPES).filter(
    (r) =>
      r.category === 'crafting' &&
      r.machines.includes(machineType) &&
      (!r.requiredTech || unlocked.has(r.requiredTech)),
  );
}
