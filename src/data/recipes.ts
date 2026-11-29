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
  'stone-brick': {
    id: 'stone-brick',
    category: 'smelting',
    time: 3.2,
    inputs: [{ item: 'stone', amount: 2 }],
    outputs: [{ item: 'stone-brick', amount: 1 }],
    machines: ['stone-furnace', 'steel-furnace', 'electric-furnace'],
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
