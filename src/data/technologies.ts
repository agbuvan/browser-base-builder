import type { TechnologyDefinition } from '../types';

export const TECHNOLOGIES: Record<string, TechnologyDefinition> = {
  automation: {
    id: 'automation',
    name: 'Automation',
    unitIngredients: [{ item: 'automation-science-pack', amount: 1 }],
    unitCount: 10,
    unitTime: 10,
    unlocksRecipes: [],
    unlocksBuildings: ['assembling-machine-1'],
    prerequisites: [],
  },
  logistics: {
    id: 'logistics',
    name: 'Logistics',
    unitIngredients: [{ item: 'automation-science-pack', amount: 1 }],
    unitCount: 20,
    unitTime: 15,
    unlocksRecipes: ['logistic-science-pack'],
    unlocksBuildings: [
      'underground-belt',
      'splitter',
      'inserter',
      'long-handed-inserter',
    ],
    prerequisites: ['automation'],
  },
  electronics: {
    id: 'electronics',
    name: 'Electronics',
    unitIngredients: [{ item: 'automation-science-pack', amount: 1 }],
    unitCount: 30,
    unitTime: 15,
    unlocksRecipes: ['electronic-circuit'],
    unlocksBuildings: ['electric-mining-drill'],
    prerequisites: ['automation'],
  },
  'steel-processing': {
    id: 'steel-processing',
    name: 'Steel Processing',
    unitIngredients: [{ item: 'automation-science-pack', amount: 1 }],
    unitCount: 50,
    unitTime: 5,
    unlocksRecipes: ['steel-plate'],
    unlocksBuildings: ['steel-furnace'],
    prerequisites: ['automation'],
  },
  'logistics-2': {
    id: 'logistics-2',
    name: 'Logistics 2',
    unitIngredients: [
      { item: 'automation-science-pack', amount: 1 },
      { item: 'logistic-science-pack', amount: 1 },
    ],
    unitCount: 50,
    unitTime: 30,
    unlocksRecipes: [],
    unlocksBuildings: [
      'fast-transport-belt',
      'fast-underground-belt',
      'fast-splitter',
      'fast-inserter',
    ],
    prerequisites: ['logistics'],
  },
  'logistics-3': {
    id: 'logistics-3',
    name: 'Logistics 3',
    unitIngredients: [
      { item: 'automation-science-pack', amount: 1 },
      { item: 'logistic-science-pack', amount: 1 },
    ],
    unitCount: 100,
    unitTime: 15,
    unlocksRecipes: [],
    unlocksBuildings: [
      'express-transport-belt',
      'express-underground-belt',
      'express-splitter',
    ],
    prerequisites: ['logistics-2'],
  },
};

/** Techs unlocked at game start (assembler available for Phase 2). */
export const STARTING_UNLOCKED_TECHS = ['automation'] as const;

export function getTechnology(id: string): TechnologyDefinition {
  const tech = TECHNOLOGIES[id];
  if (!tech) throw new Error(`Unknown technology: ${id}`);
  return tech;
}

export function researchableTechs(
  unlocked: readonly string[],
): TechnologyDefinition[] {
  const have = new Set(unlocked);
  return Object.values(TECHNOLOGIES).filter((t) => {
    if (have.has(t.id)) return false;
    return t.prerequisites.every((p) => have.has(p));
  });
}
