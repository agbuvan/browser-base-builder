import { UPS } from '../../data/buildings';
import {
  getTechnology,
  researchableTechs,
} from '../../data/technologies';
import type { Building, WorldState } from '../../types';
import { countItem, removeItem } from '../inventory';
import { getSatisfaction } from './PowerSystem';

/**
 * Labs consume the selected tech's unit ingredients toward research.
 * Progress is slowed by power satisfaction.
 */
export function tickResearch(world: WorldState): void {
  const techId = world.research.currentTechId;
  if (!techId) return;
  if (world.research.unlocked.includes(techId)) {
    world.research.currentTechId = null;
    world.research.progress = 0;
    return;
  }

  const tech = getTechnology(techId);
  for (const prereq of tech.prerequisites) {
    if (!world.research.unlocked.includes(prereq)) return;
  }

  for (const building of world.buildings.values()) {
    if (!building.lab) continue;
    if (world.research.progress >= tech.unitCount) break;

    const sat = getSatisfaction(world, building.id);
    if (sat <= 0) continue;

    // Need all unit ingredients present before progressing
    let canWork = true;
    for (const ing of tech.unitIngredients) {
      if (countItem(building.inventory, ing.item) < ing.amount) {
        canWork = false;
        break;
      }
    }
    if (!canWork) continue;

    building.lab.progress += sat / (tech.unitTime * UPS);

    if (building.lab.progress < 1) continue;

    let consumed = true;
    for (const ing of tech.unitIngredients) {
      if (removeItem(building.inventory, ing.item, ing.amount) < ing.amount) {
        consumed = false;
      }
    }
    if (!consumed) {
      building.lab.progress = 0;
      continue;
    }

    building.lab.progress -= 1;
    world.research.progress += 1;

    if (world.research.progress >= tech.unitCount) {
      completeResearch(world, techId);
      break;
    }
  }
}

export function completeResearch(world: WorldState, techId: string): void {
  if (world.research.unlocked.includes(techId)) return;
  world.research.unlocked = [...world.research.unlocked, techId];
  world.research.currentTechId = null;
  world.research.progress = 0;
  for (const b of world.buildings.values()) {
    if (b.lab) b.lab.progress = 0;
  }
}

export function selectResearch(world: WorldState, techId: string | null): string {
  if (!techId) {
    world.research.currentTechId = null;
    world.research.progress = 0;
    return 'Research cleared';
  }
  if (world.research.unlocked.includes(techId)) {
    return `Already unlocked: ${techId}`;
  }
  const available = researchableTechs(world.research.unlocked);
  if (!available.some((t) => t.id === techId)) {
    return `Cannot research ${techId} (prereqs or unknown)`;
  }
  if (world.research.currentTechId !== techId) {
    world.research.currentTechId = techId;
    world.research.progress = 0;
    for (const b of world.buildings.values()) {
      if (b.lab) b.lab.progress = 0;
    }
  }
  return `Researching ${techId}`;
}

/** Cycle to the next researchable tech (or clear). */
export function cycleResearch(world: WorldState): string {
  const options = researchableTechs(world.research.unlocked);
  if (options.length === 0) {
    world.research.currentTechId = null;
    return 'No techs available';
  }
  const ids = options.map((t) => t.id);
  const cur = world.research.currentTechId;
  const idx = cur ? ids.indexOf(cur) : -1;
  const next = ids[(idx + 1) % ids.length]!;
  return selectResearch(world, next);
}

export function researchSummary(world: WorldState): string {
  const unlocked = world.research.unlocked.join(',') || 'none';
  const cur = world.research.currentTechId;
  if (!cur) return `Tech unlocked: ${unlocked} · researching: none`;
  const tech = getTechnology(cur);
  return `Tech unlocked: ${unlocked} · ${cur} ${world.research.progress}/${tech.unitCount}`;
}

export function labHasWork(world: WorldState, lab: Building): boolean {
  if (!lab.lab || !world.research.currentTechId) return false;
  const tech = getTechnology(world.research.currentTechId);
  return tech.unitIngredients.every(
    (ing) => countItem(lab.inventory, ing.item) >= ing.amount,
  );
}
