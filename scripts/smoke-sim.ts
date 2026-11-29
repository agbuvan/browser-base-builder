import { Simulation } from '../src/simulation/Simulation';
import { placeBuilding } from '../src/simulation/world/Placement';
import { insertItem, countItem } from '../src/simulation/inventory';
import { getBuildingAt } from '../src/simulation/world/Placement';

/**
 * Build a tiny automated iron smelting line without Phaser and tick until plates exist.
 */
function main(): void {
  const sim = new Simulation(42);
  const w = sim.world;

  // Find an iron tile near spawn
  let ironX = 0;
  let ironY = 0;
  let found = false;
  for (let y = -20; y <= 20 && !found; y++) {
    for (let x = -20; x <= 20 && !found; x++) {
      const t = sim.chunks.getTile(w, x, y);
      if (t.resource?.type === 'iron-ore' && t.resource.amount > 100) {
        // Need 2x2 clear resource coverage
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
  if (!found) throw new Error('No iron patch found');

  // Layout (facing E):
  // drill(2x2) at iron → output to belt at ironX+2,ironY
  // belt line to the east
  // inserter picks from belt into furnace
  // furnace outputs via inserter into chest

  const drillDir = 'E' as const;
  if (!placeBuilding(w, sim.chunks, 'burner-mining-drill', ironX, ironY, drillDir)) {
    throw new Error('Failed to place drill');
  }
  const drillId = getBuildingAt(w, ironX, ironY)!;
  const drill = w.buildings.get(drillId)!;
  insertItem(drill.fuelInventory!, 'coal', 50);

  const outX = ironX + drill.drill!.outputOffset.x;
  const outY = ironY + drill.drill!.outputOffset.y;

  // Belts eastward
  const beltStartX = outX;
  const beltY = outY;
  for (let i = 0; i < 6; i++) {
    if (!placeBuilding(w, sim.chunks, 'transport-belt', beltStartX + i, beltY, 'E')) {
      throw new Error(`Failed belt at ${beltStartX + i},${beltY}`);
    }
  }

  // Inserter facing S: pickup north (belt), drop south (furnace)
  const insX = beltStartX + 5;
  const insY = beltY + 1;
  if (!placeBuilding(w, sim.chunks, 'burner-inserter', insX, insY, 'S')) {
    throw new Error('Failed inserter to furnace');
  }
  const insId = getBuildingAt(w, insX, insY)!;
  insertItem(w.buildings.get(insId)!.fuelInventory!, 'coal', 20);

  // Furnace south of inserter (2x2) — place so top-left is at insX-0, insY+1
  const furnX = insX;
  const furnY = insY + 1;
  if (!placeBuilding(w, sim.chunks, 'stone-furnace', furnX, furnY, 'N')) {
    throw new Error('Failed furnace');
  }
  const furnId = getBuildingAt(w, furnX, furnY)!;
  insertItem(w.buildings.get(furnId)!.fuelInventory!, 'coal', 50);

  // Output inserter on east side of furnace, facing E: pickup west (furnace), drop east (chest)
  // Furnace occupies furnX..furnX+1, furnY..furnY+1
  const outInsX = furnX + 2;
  const outInsY = furnY;
  if (!placeBuilding(w, sim.chunks, 'burner-inserter', outInsX, outInsY, 'E')) {
    throw new Error('Failed output inserter');
  }
  const outInsId = getBuildingAt(w, outInsX, outInsY)!;
  insertItem(w.buildings.get(outInsId)!.fuelInventory!, 'coal', 20);

  const chestX = outInsX + 1;
  const chestY = outInsY;
  if (!placeBuilding(w, sim.chunks, 'wooden-chest', chestX, chestY, 'N')) {
    throw new Error('Failed chest');
  }

  console.log(`Drill at ${ironX},${ironY} output ${outX},${outY}`);
  console.log(`Furnace at ${furnX},${furnY}; chest at ${chestX},${chestY}`);

  const maxTicks = 60 * 90; // 90 seconds
  for (let i = 0; i < maxTicks; i++) {
    sim.tick();
  }

  const chest = w.buildings.get(getBuildingAt(w, chestX, chestY)!)!;
  const platesInChest = countItem(chest.inventory, 'iron-plate');
  const platesInFurnace = countItem(
    w.buildings.get(furnId)!.outputInventory!,
    'iron-plate',
  );
  const oreOnBelts = [...w.buildings.values()]
    .filter((b) => b.belt)
    .reduce(
      (n, b) =>
        n +
        b.belt!.lanes[0].items.filter((it) => it.itemType === 'iron-ore').length +
        b.belt!.lanes[1].items.filter((it) => it.itemType === 'iron-ore').length,
      0,
    );

  console.log({
    ticks: w.tick,
    platesInChest,
    platesInFurnace,
    oreOnBelts,
    furnaceProgress: w.buildings.get(furnId)!.furnace!.progress,
    drillProgress: drill.drill!.miningProgress,
  });

  if (platesInChest + platesInFurnace < 1) {
    // Debug inventories
    for (const b of w.buildings.values()) {
      console.log(
        b.id,
        b.type,
        'inv',
        b.inventory.slots.filter(Boolean),
        'fuel',
        b.fuelInventory?.slots.filter(Boolean),
        'out',
        b.outputInventory?.slots.filter(Boolean),
        b.inserter?.state,
        b.inserter?.heldItem,
      );
    }
    throw new Error('Smoke test failed: no iron plates produced');
  }

  console.log('SMOKE OK: smelting loop produced iron plates');
}

main();
