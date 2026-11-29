import type { Simulation } from './Simulation';
import { insertItem } from './inventory';
import { tryInsertOntoBelt } from './systems/BeltSystem';
import { setAssemblerRecipe } from './systems/ProductionSystem';
import {
  completeResearch,
  selectResearch,
} from './systems/ResearchSystem';
import { getBuildingAt, placeBuilding } from './world/Placement';

/**
 * Places a Phase 2–3 demo: smelting line + power + science + red/underground/splitter.
 * Uses the same placement APIs as gameplay — no simulation rule changes.
 */
export function placeDemoFactory(sim: Simulation): { focusX: number; focusY: number } {
  const w = sim.world;
  // Unlock Phase 3 logistics buildings for the visual demo
  completeResearch(w, 'logistics');
  completeResearch(w, 'logistics-2');
  sim.refreshHotbar();

  let ironX = 0;
  let ironY = 0;
  let found = false;
  for (let y = -20; y <= 20 && !found; y++) {
    for (let x = -20; x <= 20 && !found; x++) {
      const t = sim.chunks.getTile(w, x, y);
      if (t.resource?.type === 'iron-ore' && t.resource.amount > 100) {
        let ok = true;
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const tt = sim.chunks.getTile(w, x + dx, y + dy);
            if (!tt.resource || tt.terrain === 'water') ok = false;
          }
        }
        if (ok) {
          ironX = x;
          ironY = y;
          found = true;
        }
      }
    }
  }
  if (!found) {
    throw new Error('No iron patch found for demo factory');
  }

  // --- Phase 1 smelting strip ---
  if (!placeBuilding(w, sim.chunks, 'burner-mining-drill', ironX, ironY, 'E')) {
    throw new Error('Demo: failed drill');
  }
  const drill = w.buildings.get(getBuildingAt(w, ironX, ironY)!)!;
  insertItem(drill.fuelInventory!, 'coal', 80);

  const outX = ironX + drill.drill!.outputOffset.x;
  const outY = ironY + drill.drill!.outputOffset.y;

  for (let i = 0; i < 6; i++) {
    if (!placeBuilding(w, sim.chunks, 'transport-belt', outX + i, outY, 'E')) {
      throw new Error(`Demo: failed belt ${i}`);
    }
  }

  // Side-load feeder from the south → right lane of the eastbound main belt
  for (let i = 1; i <= 2; i++) {
    if (!placeBuilding(w, sim.chunks, 'transport-belt', outX + 2, outY + i, 'N')) {
      throw new Error(`Demo: failed side belt ${i}`);
    }
  }
  // Seed both lanes so left/right are obvious before mining fills more
  tryInsertOntoBelt(w, outX + 1, outY, 'iron-ore', 0);
  tryInsertOntoBelt(w, outX + 1, outY, 'copper-ore', 1);
  tryInsertOntoBelt(w, outX + 2, outY + 2, 'copper-ore', 0);
  tryInsertOntoBelt(w, outX + 3, outY, 'iron-ore', 0);
  tryInsertOntoBelt(w, outX + 3, outY, 'copper-ore', 1);

  const insX = outX + 5;
  const insY = outY + 1;
  if (!placeBuilding(w, sim.chunks, 'burner-inserter', insX, insY, 'S')) {
    throw new Error('Demo: failed inserter→furnace');
  }
  insertItem(w.buildings.get(getBuildingAt(w, insX, insY)!)!.fuelInventory!, 'coal', 20);

  const furnX = insX;
  const furnY = insY + 1;
  if (!placeBuilding(w, sim.chunks, 'stone-furnace', furnX, furnY, 'N')) {
    throw new Error('Demo: failed furnace');
  }
  insertItem(w.buildings.get(getBuildingAt(w, furnX, furnY)!)!.fuelInventory!, 'coal', 80);

  const outInsX = furnX + 2;
  const outInsY = furnY;
  if (!placeBuilding(w, sim.chunks, 'burner-inserter', outInsX, outInsY, 'E')) {
    throw new Error('Demo: failed inserter→chest');
  }
  insertItem(w.buildings.get(getBuildingAt(w, outInsX, outInsY)!)!.fuelInventory!, 'coal', 20);

  const chestX = outInsX + 1;
  const chestY = outInsY;
  if (!placeBuilding(w, sim.chunks, 'wooden-chest', chestX, chestY, 'N')) {
    throw new Error('Demo: failed chest');
  }

  // --- Phase 2 island well south of the furnace (fixed relative layout) ---
  const baseX = furnX - 2;
  const baseY = furnY + 5;

  if (!placeBuilding(w, sim.chunks, 'boiler', baseX, baseY, 'E')) {
    throw new Error('Demo: failed boiler');
  }
  const boiler = w.buildings.get(getBuildingAt(w, baseX, baseY)!)!;
  insertItem(boiler.fuelInventory!, 'coal', 80);
  boiler.boiler!.fuelBuffer = 20;

  if (!placeBuilding(w, sim.chunks, 'steam-engine', baseX + 3, baseY, 'E')) {
    throw new Error('Demo: failed steam engine');
  }

  // gear(9rel, -2) cable(13rel, -2) sci(9rel, 3) lab(13rel, 3) relative to base-ish
  // Use absolute coords matching the verified smoke layout pattern
  const gearX = baseX + 7;
  const gearY = baseY - 2;
  const cableX = baseX + 11;
  const cableY = baseY - 2;
  const sciX = baseX + 7;
  const sciY = baseY + 3;
  const labX = baseX + 11;
  const labY = baseY + 3;

  const poles: [number, number][] = [
    [baseX + 4, baseY - 1],
    [baseX + 8, baseY + 1],
    [baseX + 12, baseY + 1],
    [baseX + 8, baseY + 6],
    [baseX + 12, baseY + 6],
  ];
  for (const [px, py] of poles) {
    if (!placeBuilding(w, sim.chunks, 'small-electric-pole', px, py, 'N')) {
      throw new Error(`Demo: failed pole at ${px},${py}`);
    }
  }

  if (!placeBuilding(w, sim.chunks, 'assembling-machine-1', gearX, gearY, 'N')) {
    throw new Error('Demo: failed gear assembler');
  }
  const gearAsm = w.buildings.get(getBuildingAt(w, gearX, gearY)!)!;
  setAssemblerRecipe(gearAsm, 'iron-gear-wheel');
  insertItem(gearAsm.inventory, 'iron-plate', 40);

  if (!placeBuilding(w, sim.chunks, 'assembling-machine-1', cableX, cableY, 'N')) {
    throw new Error('Demo: failed cable assembler');
  }
  const cableAsm = w.buildings.get(getBuildingAt(w, cableX, cableY)!)!;
  setAssemblerRecipe(cableAsm, 'copper-cable');
  insertItem(cableAsm.inventory, 'copper-plate', 20);

  if (!placeBuilding(w, sim.chunks, 'assembling-machine-1', sciX, sciY, 'N')) {
    throw new Error('Demo: failed science assembler');
  }
  const sciAsm = w.buildings.get(getBuildingAt(w, sciX, sciY)!)!;
  setAssemblerRecipe(sciAsm, 'automation-science-pack');
  insertItem(sciAsm.inventory, 'iron-gear-wheel', 20);
  insertItem(sciAsm.inventory, 'copper-plate', 20);

  if (!placeBuilding(w, sim.chunks, 'lab', labX, labY, 'N')) {
    throw new Error('Demo: failed lab');
  }
  const lab = w.buildings.get(getBuildingAt(w, labX, labY)!)!;
  insertItem(lab.inventory, 'automation-science-pack', 30);
  insertItem(lab.inventory, 'logistic-science-pack', 20);
  selectResearch(w, 'logistics-3');

  // --- Phase 3 logistics strip north of the mining line ---
  const p3y = outY - 4;
  if (!placeBuilding(w, sim.chunks, 'fast-transport-belt', outX, p3y, 'E')) {
    throw new Error('Demo: failed red belt');
  }
  if (!placeBuilding(w, sim.chunks, 'underground-belt', outX + 1, p3y, 'E')) {
    throw new Error('Demo: failed ug entrance');
  }
  if (!placeBuilding(w, sim.chunks, 'underground-belt', outX + 4, p3y, 'E')) {
    throw new Error('Demo: failed ug exit');
  }
  if (!placeBuilding(w, sim.chunks, 'splitter', outX + 5, p3y, 'E')) {
    throw new Error('Demo: failed splitter');
  }
  if (!placeBuilding(w, sim.chunks, 'fast-transport-belt', outX + 6, p3y, 'E')) {
    throw new Error('Demo: failed splitter out0');
  }
  if (!placeBuilding(w, sim.chunks, 'fast-transport-belt', outX + 6, p3y + 1, 'E')) {
    throw new Error('Demo: failed splitter out1');
  }
  tryInsertOntoBelt(w, outX, p3y, 'iron-ore', 0);
  tryInsertOntoBelt(w, outX, p3y, 'copper-ore', 1);
  tryInsertOntoBelt(w, outX, p3y, 'coal', 0);

  return {
    // Prefer the Phase 3 logistics strip (red / underground / splitter)
    focusX: outX + 3.5,
    focusY: p3y + 0.5,
  };
}
