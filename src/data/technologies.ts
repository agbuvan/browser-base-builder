import type { TechnologyDefinition } from '../types';

export const TECHNOLOGIES: Record<string, TechnologyDefinition> = {
  automation: {
    id: 'automation',
    name: 'Automation',
    sciencePacks: 10,
    packTime: 10,
    unlocksRecipes: [],
    unlocksBuildings: ['assembling-machine-1'],
    prerequisites: [],
  },
  logistics: {
    id: 'logistics',
    name: 'Logistics',
    sciencePacks: 20,
    packTime: 15,
    unlocksRecipes: [],
    unlocksBuildings: [],
    prerequisites: ['automation'],
  },
  electronics: {
    id: 'electronics',
    name: 'Electronics',
    sciencePacks: 30,
    packTime: 15,
    unlocksRecipes: ['electronic-circuit'],
    unlocksBuildings: [],
    prerequisites: ['automation'],
  },
  'steel-processing': {
    id: 'steel-processing',
    name: 'Steel Processing',
    sciencePacks: 50,
    packTime: 5,
    unlocksRecipes: [],
    unlocksBuildings: [],
    prerequisites: ['automation'],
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
