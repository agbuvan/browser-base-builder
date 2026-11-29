import { Simulation } from '../src/simulation/Simulation';
import { placeBuilding } from '../src/simulation/world/Placement';
import { insertItem, countItem } from '../src/simulation/inventory';
import { getBuildingAt } from '../src/simulation/world/Placement';
import { tryInsertOntoBelt } from '../src/simulation/systems/BeltSystem';
import { setAssemblerRecipe } from '../src/simulation/systems/ProductionSystem';
import { selectResearch } from '../src/simulation/systems/ResearchSystem';
import {
  farLaneFromApproach,
  laneFromBeltLocal,
  nearLaneFromApproach,
  sideLoadLane,
} from '../src/simulation/world/directions';
import { findBeltItemPreferringLane } from '../src/simulation/systems/BeltSystem';

/**
 * Phase 1 smelting loop + Phase 2 assembler/power/research loop (no Phaser).
 */
function main(): void {
  smokeBeltLanes();
  smokePhase1Smelting();
  smokePhase2Automation();
  console.log('SMOKE OK: Phase 1 smelting + Phase 2 automation/research + belt lanes');
}

function smokeBeltLanes(): void {
  // Local cursor → lane mapping (eastbound: north half = left, south = right)
  if (laneFromBeltLocal('E', 0.25, 0.25) !== 0) throw new Error('lane local E top');
  if (laneFromBeltLocal('E', 0.25, 0.75) !== 1) throw new Error('lane local E bot');
  if (laneFromBeltLocal('N', 0.25, 0.5) !== 0) throw new Error('lane local N left');
  if (laneFromBeltLocal('N', 0.75, 0.5) !== 1) throw new Error('lane local N right');

  // Near-lane from approach
  if (nearLaneFromApproach('E', 5, 4, 5, 5) !== 0) {
    throw new Error('near lane from north of E belt');
  }
  if (nearLaneFromApproach('E', 5, 6, 5, 5) !== 1) {
    throw new Error('near lane from south of E belt');
  }
  // Inserter south of E belt: drop near=right, take far=left
  if (farLaneFromApproach('E', 5, 6, 5, 5) !== 0) {
    throw new Error('far lane from south of E belt should be left');
  }
  if (farLaneFromApproach('E', 5, 4, 5, 5) !== 1) {
    throw new Error('far lane from north of E belt should be right');
  }
  if (sideLoadLane('N', 'E') !== 1) throw new Error('side-load N→E = right (from south)');
  if (sideLoadLane('S', 'E') !== 0) throw new Error('side-load S→E = left (from north)');

  const sim = new Simulation(42);
  const w = sim.world;
  const bx = 0;
  const by = 0;
  if (!placeBuilding(w, sim.chunks, 'transport-belt', bx, by, 'E')) {
    throw new Error('lane smoke: belt');
  }
  if (!tryInsertOntoBelt(w, bx, by, 'iron-ore', 0)) {
    throw new Error('lane smoke: insert left');
  }
  if (!tryInsertOntoBelt(w, bx, by, 'copper-ore', 1)) {
    throw new Error('lane smoke: insert right');
  }
  const belt = w.buildings.get(getBuildingAt(w, bx, by)!)!;
  if (belt.belt!.lanes[0].items.length !== 1) throw new Error('left lane empty');
  if (belt.belt!.lanes[1].items.length !== 1) throw new Error('right lane empty');
  if (belt.belt!.lanes[0].items[0]!.itemType !== 'iron-ore') {
    throw new Error('left lane wrong item');
  }
  if (belt.belt!.lanes[1].items[0]!.itemType !== 'copper-ore') {
    throw new Error('right lane wrong item');
  }

  // Hand-drop uses sub-tile local coords on empty belts
  if (!placeBuilding(w, sim.chunks, 'transport-belt', bx + 1, by, 'E')) {
    throw new Error('lane smoke: belt2');
  }
  if (!placeBuilding(w, sim.chunks, 'transport-belt', bx + 3, by, 'E')) {
    throw new Error('lane smoke: belt3');
  }
  insertItem(w.player.inventory, 'coal', 4);
  const dropLeft = sim.insertIntoBuilding(bx + 1, by, 'coal', 0.2, 0.2);
  if (!dropLeft.includes('left')) throw new Error(`hand drop left: ${dropLeft}`);
  const dropRight = sim.insertIntoBuilding(bx + 3, by, 'coal', 0.2, 0.8);
  if (!dropRight.includes('right')) throw new Error(`hand drop right: ${dropRight}`);
  // Strict lane: full preferred lane must not spill
  tryInsertOntoBelt(w, bx + 1, by, 'iron-ore', 0);
  insertItem(w.player.inventory, 'coal', 1);
  const blocked = sim.insertIntoBuilding(bx + 1, by, 'coal', 0.2, 0.2);
  if (blocked !== 'Belt lane full') {
    throw new Error(`expected lane full, got: ${blocked}`);
  }

  // Side-load handoff: northbound feeder into eastbound (isolated x=10 so item stays)
  const sx = 10;
  if (!placeBuilding(w, sim.chunks, 'transport-belt', sx, by, 'E')) {
    throw new Error('lane smoke: main');
  }
  if (!placeBuilding(w, sim.chunks, 'transport-belt', sx, by + 1, 'N')) {
    throw new Error('lane smoke: feeder');
  }
  tryInsertOntoBelt(w, sx, by + 1, 'stone', 0);
  // Enough ticks to cross feeder (~0.5→1.0) and enter main, not leave it
  for (let i = 0; i < 50; i++) sim.tick();
  const main = w.buildings.get(getBuildingAt(w, sx, by)!)!;
  const rightHas = main.belt!.lanes[1].items.some((it) => it.itemType === 'stone');
  const leftHas = main.belt!.lanes[0].items.some((it) => it.itemType === 'stone');
  // Feeder from south of E belt → near lane is right (1) via sideLoadLane('N','E')
  if (!rightHas && !leftHas) throw new Error('side-load never arrived');
  if (!rightHas) {
    throw new Error('side-load from south should enter right lane of E belt');
  }

  // Inserter take prefers far lane: south of E belt → far = left
  if (!placeBuilding(w, sim.chunks, 'transport-belt', 20, 0, 'E')) {
    throw new Error('lane smoke: take belt');
  }
  tryInsertOntoBelt(w, 20, 0, 'iron-ore', 0); // left / far from south
  tryInsertOntoBelt(w, 20, 0, 'copper-ore', 1); // right / near from south
  const takeBelt = w.buildings.get(getBuildingAt(w, 20, 0)!)!;
  const preferFar = findBeltItemPreferringLane(
    takeBelt,
    farLaneFromApproach('E', 20, 1, 20, 0),
  );
  if (!preferFar || preferFar.lane !== 0 || preferFar.item.itemType !== 'iron-ore') {
    throw new Error('inserter take should prefer far (left) iron-ore');
  }
  const preferNearDrop = nearLaneFromApproach('E', 20, 1, 20, 0);
  if (preferNearDrop !== 1) {
    throw new Error('inserter drop from south should be near (right)');
  }

  console.log('SMOKE OK: belt left/right lanes + hand-drop + side-load + take/place');
}

function smokePhase1Smelting(): void {
  const sim = new Simulation(42);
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
  if (!found) throw new Error('No iron patch found');

  if (!placeBuilding(w, sim.chunks, 'burner-mining-drill', ironX, ironY, 'E')) {
    throw new Error('Failed to place drill');
  }
  const drillId = getBuildingAt(w, ironX, ironY)!;
  const drill = w.buildings.get(drillId)!;
  insertItem(drill.fuelInventory!, 'coal', 50);

  const outX = ironX + drill.drill!.outputOffset.x;
  const outY = ironY + drill.drill!.outputOffset.y;

  for (let i = 0; i < 6; i++) {
    if (!placeBuilding(w, sim.chunks, 'transport-belt', outX + i, outY, 'E')) {
      throw new Error(`Failed belt at ${outX + i},${outY}`);
    }
  }

  const insX = outX + 5;
  const insY = outY + 1;
  if (!placeBuilding(w, sim.chunks, 'burner-inserter', insX, insY, 'S')) {
    throw new Error('Failed inserter to furnace');
  }
  insertItem(w.buildings.get(getBuildingAt(w, insX, insY)!)!.fuelInventory!, 'coal', 20);

  const furnX = insX;
  const furnY = insY + 1;
  if (!placeBuilding(w, sim.chunks, 'stone-furnace', furnX, furnY, 'N')) {
    throw new Error('Failed furnace');
  }
  const furnId = getBuildingAt(w, furnX, furnY)!;
  insertItem(w.buildings.get(furnId)!.fuelInventory!, 'coal', 50);

  const outInsX = furnX + 2;
  const outInsY = furnY;
  if (!placeBuilding(w, sim.chunks, 'burner-inserter', outInsX, outInsY, 'E')) {
    throw new Error('Failed output inserter');
  }
  insertItem(w.buildings.get(getBuildingAt(w, outInsX, outInsY)!)!.fuelInventory!, 'coal', 20);

  const chestX = outInsX + 1;
  const chestY = outInsY;
  if (!placeBuilding(w, sim.chunks, 'wooden-chest', chestX, chestY, 'N')) {
    throw new Error('Failed chest');
  }

  const maxTicks = 60 * 90;
  for (let i = 0; i < maxTicks; i++) sim.tick();

  const chest = w.buildings.get(getBuildingAt(w, chestX, chestY)!)!;
  const platesInChest = countItem(chest.inventory, 'iron-plate');
  const platesInFurnace = countItem(
    w.buildings.get(furnId)!.outputInventory!,
    'iron-plate',
  );

  console.log('Phase1', {
    ticks: w.tick,
    platesInChest,
    platesInFurnace,
  });

  if (platesInChest + platesInFurnace < 1) {
    throw new Error('Smoke test failed: no iron plates produced');
  }
  console.log('SMOKE OK: smelting loop produced iron plates');
}

function smokePhase2Automation(): void {
  const sim = new Simulation(42);
  const w = sim.world;

  // Clear grass near origin for a compact powered craft/research setup
  const originX = 2;
  const originY = 2;

  if (!placeBuilding(w, sim.chunks, 'boiler', originX, originY, 'E')) {
    throw new Error('P2: boiler');
  }
  const boiler = w.buildings.get(getBuildingAt(w, originX, originY)!)!;
  insertItem(boiler.fuelInventory!, 'coal', 50);
  // Keep a large fuel buffer so long research runs don't brown out
  boiler.boiler!.fuelBuffer = 500;

  if (!placeBuilding(w, sim.chunks, 'steam-engine', originX + 3, originY, 'E')) {
    throw new Error('P2: engine');
  }

  // Layout (no overlaps):
  // boiler(2,2) engine(5,2) | gear(9,0) cable(13,0)
  // poles along the corridor between rows
  // science(9,5) lab(13,5)
  const gearX = originX + 7; // 9
  const gearY = originY - 2; // 0
  const cableX = originX + 11; // 13
  const cableY = originY - 2; // 0
  const sciX = originX + 7; // 9
  const sciY = originY + 3; // 5
  const labX = originX + 11; // 13
  const labY = originY + 3; // 5

  const poles: [number, number][] = [
    [originX + 4, originY - 1], // 6,1 — engine
    [originX + 8, originY + 1], // 10,3 — gear
    [originX + 12, originY + 1], // 14,3 — cable
    [originX + 8, originY + 6], // 10,8 — science asm
    [originX + 12, originY + 6], // 14,8 — lab
  ];
  for (const [px, py] of poles) {
    if (!placeBuilding(w, sim.chunks, 'small-electric-pole', px, py, 'N')) {
      throw new Error(`P2: pole ${px},${py}`);
    }
  }

  if (!placeBuilding(w, sim.chunks, 'assembling-machine-1', gearX, gearY, 'N')) {
    throw new Error('P2: gear assembler');
  }
  const gearAsm = w.buildings.get(getBuildingAt(w, gearX, gearY)!)!;
  setAssemblerRecipe(gearAsm, 'iron-gear-wheel');
  insertItem(gearAsm.inventory, 'iron-plate', 40);

  if (!placeBuilding(w, sim.chunks, 'assembling-machine-1', cableX, cableY, 'N')) {
    throw new Error('P2: cable assembler');
  }
  const cableAsm = w.buildings.get(getBuildingAt(w, cableX, cableY)!)!;
  setAssemblerRecipe(cableAsm, 'copper-cable');
  insertItem(cableAsm.inventory, 'copper-plate', 20);

  if (!placeBuilding(w, sim.chunks, 'assembling-machine-1', sciX, sciY, 'N')) {
    throw new Error('P2: science assembler');
  }
  const sciAsm = w.buildings.get(getBuildingAt(w, sciX, sciY)!)!;
  setAssemblerRecipe(sciAsm, 'automation-science-pack');
  insertItem(sciAsm.inventory, 'iron-gear-wheel', 10);
  insertItem(sciAsm.inventory, 'copper-plate', 10);

  if (!placeBuilding(w, sim.chunks, 'lab', labX, labY, 'N')) {
    throw new Error('P2: lab');
  }
  const lab = w.buildings.get(getBuildingAt(w, labX, labY)!)!;
  insertItem(lab.inventory, 'automation-science-pack', 25);
  selectResearch(w, 'logistics');

  // Warm up power + craft
  for (let i = 0; i < 60 * 5; i++) sim.tick();

  const gears = countItem(gearAsm.outputInventory!, 'iron-gear-wheel');
  const cables = countItem(cableAsm.outputInventory!, 'copper-cable');
  const packs = countItem(sciAsm.outputInventory!, 'automation-science-pack');
  const nets = w.power.networks;
  const powered = nets.some((n) => n.productionKw > 10);

  console.log('Phase2 mid', {
    gears,
    cables,
    packs,
    powered,
    networks: nets.map((n) => ({
      prod: n.productionKw,
      cons: n.consumptionKw,
      sat: n.satisfaction,
    })),
    research: w.research,
  });

  if (gears < 1) throw new Error('P2: no gears crafted');
  if (cables < 1) throw new Error('P2: no cables crafted');
  if (!powered) throw new Error('P2: steam engine produced no power');

  // Run until logistics unlocks (20 packs × 15s = 300s worst case; packs already in lab)
  const maxTicks = 60 * 400;
  for (let i = 0; i < maxTicks; i++) {
    sim.tick();
    if (w.research.unlocked.includes('logistics')) break;
  }

  if (!w.research.unlocked.includes('logistics')) {
    console.log('Research stuck', {
      progress: w.research.progress,
      labInv: lab.inventory.slots,
      labProg: lab.lab?.progress,
      sat: w.power.satisfactionByBuilding.get(lab.id),
      nets: w.power.networks,
    });
    throw new Error('P2: logistics research did not complete');
  }

  // Electronics unlocks electronic-circuit recipe — craft one
  selectResearch(w, 'electronics');
  insertItem(lab.inventory, 'automation-science-pack', 40);
  boiler.boiler!.fuelBuffer = 500;
  for (let i = 0; i < 60 * 600; i++) {
    sim.tick();
    if (w.research.unlocked.includes('electronics')) break;
  }
  if (!w.research.unlocked.includes('electronics')) {
    throw new Error('P2: electronics research did not complete');
  }

  const circuitAsm = gearAsm;
  // Clear leftover gears so the single output slot can accept circuits
  for (let i = 0; i < circuitAsm.outputInventory!.slots.length; i++) {
    circuitAsm.outputInventory!.slots[i] = null;
  }
  for (let i = 0; i < circuitAsm.inventory.slots.length; i++) {
    circuitAsm.inventory.slots[i] = null;
  }
  setAssemblerRecipe(circuitAsm, 'electronic-circuit');
  insertItem(circuitAsm.inventory, 'iron-plate', 10);
  insertItem(circuitAsm.inventory, 'copper-cable', 30);
  boiler.boiler!.fuelBuffer = 100;
  for (let i = 0; i < 60 * 30; i++) sim.tick();
  const circuits = countItem(circuitAsm.outputInventory!, 'electronic-circuit');
  if (circuits < 1) throw new Error('P2: no electronic circuits after unlock');

  console.log('Phase2 done', {
    unlocked: w.research.unlocked,
    gears,
    cables,
    packsMade: packs,
    circuits,
  });
  console.log('SMOKE OK: assembler + power + research + circuit unlock');
}

main();
