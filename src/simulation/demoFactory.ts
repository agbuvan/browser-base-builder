import type { Simulation } from './Simulation';
import { insertItem } from './inventory';
import { getBuildingAt, placeBuilding } from './world/Placement';

/**
 * Places a small iron smelting line near spawn for visual demos / screenshots.
 * Uses the same placement APIs as gameplay — no simulation rule changes.
 */
export function placeDemoFactory(sim: Simulation): { focusX: number; focusY: number } {
  const w = sim.world;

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
  const furnace = w.buildings.get(getBuildingAt(w, furnX, furnY)!)!;
  // Extra fuel so the firebox stays lit through warmup + screenshot/video capture
  insertItem(furnace.fuelInventory!, 'coal', 80);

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

  return {
    focusX: (ironX + chestX) / 2,
    focusY: (ironY + furnY) / 2,
  };
}
