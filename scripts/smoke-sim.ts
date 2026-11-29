import { Simulation } from '../src/simulation/Simulation';
import { placeBuilding } from '../src/simulation/world/Placement';
import { insertItem, countItem } from '../src/simulation/inventory';
import { getBuildingAt } from '../src/simulation/world/Placement';
import { tryInsertOntoBelt } from '../src/simulation/systems/BeltSystem';
import { setAssemblerRecipe } from '../src/simulation/systems/ProductionSystem';
import {
  completeResearch,
  selectResearch,
} from '../src/simulation/systems/ResearchSystem';
import {
  deserializeWorld,
  serializeWorld,
} from '../src/simulation/saveLoad';
import {
  farLaneFromApproach,
  laneFromBeltLocal,
  nearLaneFromApproach,
  sideLoadLane,
} from '../src/simulation/world/directions';
import { findBeltItemPreferringLane } from '../src/simulation/systems/BeltSystem';
import { BELT_SPEEDS } from '../src/data/buildings';

/**
 * Phase 1–3 simulation smoke (no Phaser).
 */
function main(): void {
  smokeBeltLanes();
  smokePhase1Smelting();
  smokePhase2Automation();
  smokePhase3Depth();
  console.log(
    'SMOKE OK: Phase 1–3 (belts/inserters/drills/furnaces/green science/save)',
  );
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

function smokePhase3Depth(): void {
  smokeRedBlueBelts();
  smokeUnderground();
  smokeSplitter();
  smokeFastLongInserters();
  smokeElectricDrillAndSteelFurnace();
  smokeGreenScienceAndLogistics2();
  smokeSaveLoad();
  console.log('SMOKE OK: Phase 3 Factorio depth');
}

function smokeRedBlueBelts(): void {
  if (BELT_SPEEDS.red !== 3.75) throw new Error('red belt speed');
  if (BELT_SPEEDS.blue !== 5.625) throw new Error('blue belt speed');

  const sim = new Simulation(42);
  const w = sim.world;
  completeResearch(w, 'logistics');
  completeResearch(w, 'logistics-2');
  completeResearch(w, 'logistics-3');
  sim.refreshHotbar();

  if (!placeBuilding(w, sim.chunks, 'fast-transport-belt', 0, 30, 'E')) {
    throw new Error('P3: red belt');
  }
  if (!placeBuilding(w, sim.chunks, 'express-transport-belt', 1, 30, 'E')) {
    throw new Error('P3: blue belt');
  }
  tryInsertOntoBelt(w, 0, 30, 'iron-ore', 0);
  const red = w.buildings.get(getBuildingAt(w, 0, 30)!)!;
  const start = red.belt!.lanes[0].items[0]!.position;
  // Red is 2× yellow: after same ticks, should travel farther
  for (let i = 0; i < 10; i++) sim.tick();
  const after = red.belt!.lanes[0].items[0]?.position;
  // May have handed off to blue belt
  const blue = w.buildings.get(getBuildingAt(w, 1, 30)!)!;
  const onBlue = blue.belt!.lanes[0].items.length > 0;
  if (after === undefined && !onBlue) {
    throw new Error('P3: red belt item vanished');
  }
  if (after !== undefined && after <= start) {
    throw new Error('P3: red belt did not advance');
  }
  console.log('SMOKE OK: red/blue belt tiers');
}

function smokeUnderground(): void {
  const sim = new Simulation(99);
  const w = sim.world;
  completeResearch(w, 'logistics');
  sim.refreshHotbar();

  const y = 40;
  if (!placeBuilding(w, sim.chunks, 'transport-belt', 0, y, 'E')) {
    throw new Error('P3 ug: feeder');
  }
  if (!placeBuilding(w, sim.chunks, 'underground-belt', 1, y, 'E')) {
    throw new Error('P3 ug: entrance');
  }
  // Gap of 3 tiles, exit at x=5 (distance 4 from entrance at x=1)
  if (!placeBuilding(w, sim.chunks, 'underground-belt', 5, y, 'E')) {
    throw new Error('P3 ug: exit');
  }
  if (!placeBuilding(w, sim.chunks, 'transport-belt', 6, y, 'E')) {
    throw new Error('P3 ug: out belt');
  }

  const entrance = w.buildings.get(getBuildingAt(w, 1, y)!)!;
  const exit = w.buildings.get(getBuildingAt(w, 5, y)!)!;
  if (entrance.belt!.underground?.kind !== 'input') {
    throw new Error('P3 ug: first should be input');
  }
  if (exit.belt!.underground?.kind !== 'output') {
    throw new Error('P3 ug: second should be output');
  }
  if (entrance.belt!.underground?.pairId !== exit.id) {
    throw new Error('P3 ug: not paired');
  }

  tryInsertOntoBelt(w, 0, y, 'copper-ore', 0);
  for (let i = 0; i < 60 * 5; i++) sim.tick();

  const out = w.buildings.get(getBuildingAt(w, 6, y)!)!;
  const arrived =
    out.belt!.lanes[0].items.some((it) => it.itemType === 'copper-ore') ||
    out.belt!.lanes[1].items.some((it) => it.itemType === 'copper-ore') ||
    exit.belt!.lanes[0].items.some((it) => it.itemType === 'copper-ore') ||
    exit.belt!.lanes[1].items.some((it) => it.itemType === 'copper-ore');
  if (!arrived) {
    throw new Error('P3 ug: item never teleported through underground');
  }
  console.log('SMOKE OK: underground belt pair + teleport');
}

function smokeSplitter(): void {
  const sim = new Simulation(77);
  const w = sim.world;
  completeResearch(w, 'logistics');
  sim.refreshHotbar();

  const y = 50;
  // Input belt into splitter facing E at (2,50) spanning y=50..51
  if (!placeBuilding(w, sim.chunks, 'transport-belt', 1, y, 'E')) {
    throw new Error('P3 split: in');
  }
  if (!placeBuilding(w, sim.chunks, 'splitter', 2, y, 'E')) {
    throw new Error('P3 split: splitter');
  }
  if (!placeBuilding(w, sim.chunks, 'transport-belt', 3, y, 'E')) {
    throw new Error('P3 split: out0');
  }
  if (!placeBuilding(w, sim.chunks, 'transport-belt', 3, y + 1, 'E')) {
    throw new Error('P3 split: out1');
  }

  for (let i = 0; i < 8; i++) {
    tryInsertOntoBelt(w, 1, y, 'coal', 0);
    for (let t = 0; t < 20; t++) sim.tick();
  }
  for (let i = 0; i < 60 * 3; i++) sim.tick();

  const out0 = w.buildings.get(getBuildingAt(w, 3, y)!)!;
  const out1 = w.buildings.get(getBuildingAt(w, 3, y + 1)!)!;
  const c0 =
    out0.belt!.lanes[0].items.length + out0.belt!.lanes[1].items.length;
  const c1 =
    out1.belt!.lanes[0].items.length + out1.belt!.lanes[1].items.length;
  if (c0 < 1 || c1 < 1) {
    throw new Error(`P3 split: uneven/empty outputs c0=${c0} c1=${c1}`);
  }
  console.log('SMOKE OK: splitter even split', { c0, c1 });
}

function smokeFastLongInserters(): void {
  const sim = new Simulation(55);
  const w = sim.world;
  completeResearch(w, 'logistics');
  completeResearch(w, 'logistics-2');
  sim.refreshHotbar();

  const y = 60;
  if (!placeBuilding(w, sim.chunks, 'wooden-chest', 0, y, 'N')) {
    throw new Error('P3 ins: src');
  }
  if (!placeBuilding(w, sim.chunks, 'wooden-chest', 2, y, 'N')) {
    throw new Error('P3 ins: dst');
  }
  if (!placeBuilding(w, sim.chunks, 'fast-inserter', 1, y, 'E')) {
    throw new Error('P3 ins: fast');
  }
  // Power for electric inserter
  if (!placeBuilding(w, sim.chunks, 'boiler', 4, y, 'E')) {
    throw new Error('P3 ins: boiler');
  }
  const boiler = w.buildings.get(getBuildingAt(w, 4, y)!)!;
  insertItem(boiler.fuelInventory!, 'coal', 20);
  boiler.boiler!.fuelBuffer = 50;
  if (!placeBuilding(w, sim.chunks, 'steam-engine', 7, y, 'E')) {
    throw new Error('P3 ins: engine');
  }
  if (!placeBuilding(w, sim.chunks, 'small-electric-pole', 1, y + 1, 'N')) {
    throw new Error('P3 ins: pole near inserter');
  }
  if (!placeBuilding(w, sim.chunks, 'small-electric-pole', 6, y + 1, 'N')) {
    throw new Error('P3 ins: pole near engine');
  }

  insertItem(w.buildings.get(getBuildingAt(w, 0, y)!)!.inventory, 'iron-plate', 5);
  for (let i = 0; i < 60 * 5; i++) sim.tick();
  const dst = countItem(
    w.buildings.get(getBuildingAt(w, 2, y)!)!.inventory,
    'iron-plate',
  );
  if (dst < 1) throw new Error('P3: fast inserter did not transfer');

  // Long-handed: reach 2 tiles — src at 10, inserter at 12, dst at 14
  const ly = y + 5;
  if (!placeBuilding(w, sim.chunks, 'wooden-chest', 10, ly, 'N')) {
    throw new Error('P3 long: src');
  }
  if (!placeBuilding(w, sim.chunks, 'wooden-chest', 14, ly, 'N')) {
    throw new Error('P3 long: dst');
  }
  if (!placeBuilding(w, sim.chunks, 'long-handed-inserter', 12, ly, 'E')) {
    throw new Error('P3 long: inserter');
  }
  if (!placeBuilding(w, sim.chunks, 'small-electric-pole', 9, ly + 1, 'N')) {
    throw new Error('P3 long: pole bridge');
  }
  if (!placeBuilding(w, sim.chunks, 'small-electric-pole', 12, ly + 1, 'N')) {
    throw new Error('P3 long: pole');
  }
  const longIns = w.buildings.get(getBuildingAt(w, 12, ly)!)!;
  if (
    longIns.inserter!.pickupOffset.x !== -2 ||
    longIns.inserter!.dropOffset.x !== 2
  ) {
    throw new Error('P3 long: reach should be 2');
  }
  insertItem(
    w.buildings.get(getBuildingAt(w, 10, ly)!)!.inventory,
    'copper-plate',
    3,
  );
  for (let i = 0; i < 60 * 8; i++) sim.tick();
  const longDst = countItem(
    w.buildings.get(getBuildingAt(w, 14, ly)!)!.inventory,
    'copper-plate',
  );
  if (longDst < 1) throw new Error('P3: long inserter did not transfer');
  console.log('SMOKE OK: fast + long inserters');
}

function smokeElectricDrillAndSteelFurnace(): void {
  const sim = new Simulation(42);
  const w = sim.world;
  completeResearch(w, 'electronics');
  completeResearch(w, 'steel-processing');
  sim.refreshHotbar();

  // Find 3×3 iron patch
  let ironX = 0;
  let ironY = 0;
  let found = false;
  for (let y = -30; y <= 30 && !found; y++) {
    for (let x = -30; x <= 30 && !found; x++) {
      let ok = true;
      for (let dy = 0; dy < 3 && ok; dy++) {
        for (let dx = 0; dx < 3 && ok; dx++) {
          const t = sim.chunks.getTile(w, x + dx, y + dy);
          if (!t.resource || t.resource.type !== 'iron-ore' || t.terrain === 'water') {
            ok = false;
          }
        }
      }
      if (ok) {
        ironX = x;
        ironY = y;
        found = true;
      }
    }
  }
  if (!found) throw new Error('P3: no 3x3 iron for electric drill');

  if (!placeBuilding(w, sim.chunks, 'electric-mining-drill', ironX, ironY, 'E')) {
    throw new Error('P3: electric drill');
  }
  const drill = w.buildings.get(getBuildingAt(w, ironX, ironY)!)!;
  const outX = ironX + drill.drill!.outputOffset.x;
  const outY = ironY + drill.drill!.outputOffset.y;
  if (!placeBuilding(w, sim.chunks, 'wooden-chest', outX, outY, 'N')) {
    throw new Error('P3: drill chest');
  }

  // Power
  const bx = ironX + 6;
  const by = ironY;
  if (!placeBuilding(w, sim.chunks, 'boiler', bx, by, 'E')) {
    throw new Error('P3: boiler');
  }
  insertItem(w.buildings.get(getBuildingAt(w, bx, by)!)!.fuelInventory!, 'coal', 40);
  w.buildings.get(getBuildingAt(w, bx, by)!)!.boiler!.fuelBuffer = 200;
  if (!placeBuilding(w, sim.chunks, 'steam-engine', bx + 3, by, 'E')) {
    throw new Error('P3: engine');
  }
  const poles: [number, number][] = [
    [ironX + 1, ironY + 3],
    [ironX + 5, ironY + 2],
    [bx + 1, by + 3],
    [bx + 4, by - 1],
  ];
  for (const [px, py] of poles) {
    if (!placeBuilding(w, sim.chunks, 'small-electric-pole', px, py, 'N')) {
      throw new Error(`P3: pole ${px},${py}`);
    }
  }

  for (let i = 0; i < 60 * 30; i++) sim.tick();
  const chestId = getBuildingAt(w, outX, outY);
  if (!chestId) throw new Error('P3: drill output chest missing');
  const ore = countItem(w.buildings.get(chestId)!.inventory, 'iron-ore');
  const sat = w.power.satisfactionByBuilding.get(drill.id) ?? -1;
  if (ore < 1) {
    throw new Error(
      `P3: electric drill produced no ore (sat=${sat}, nets=${w.power.networks.length}, prog=${drill.drill!.miningProgress})`,
    );
  }

  // Steel furnace 2× speed
  if (!placeBuilding(w, sim.chunks, 'steel-furnace', bx, by + 5, 'N')) {
    throw new Error('P3: steel furnace');
  }
  const sf = w.buildings.get(getBuildingAt(w, bx, by + 5)!)!;
  insertItem(sf.fuelInventory!, 'coal', 20);
  insertItem(sf.inventory, 'iron-ore', 10);
  for (let i = 0; i < 60 * 4; i++) sim.tick(); // 3.2s / 2 speed ≈ 1.6s per plate
  const plates = countItem(sf.outputInventory!, 'iron-plate');
  if (plates < 1) throw new Error('P3: steel furnace no plates');

  // Steel plate recipe
  for (let i = 0; i < sf.inventory.slots.length; i++) sf.inventory.slots[i] = null;
  for (let i = 0; i < sf.outputInventory!.slots.length; i++) {
    sf.outputInventory!.slots[i] = null;
  }
  insertItem(sf.fuelInventory!, 'coal', 20);
  insertItem(sf.inventory, 'iron-plate', 20);
  for (let i = 0; i < 60 * 20; i++) sim.tick();
  const steel = countItem(sf.outputInventory!, 'steel-plate');
  if (steel < 1) throw new Error('P3: no steel plate smelted');

  console.log('SMOKE OK: electric drill + steel furnace', { ore, plates, steel });
}

function smokeGreenScienceAndLogistics2(): void {
  const sim = new Simulation(42);
  const w = sim.world;
  completeResearch(w, 'logistics');
  sim.refreshHotbar();

  const originX = 2;
  const originY = 70;
  if (!placeBuilding(w, sim.chunks, 'boiler', originX, originY, 'E')) {
    throw new Error('P3 green: boiler');
  }
  const boiler = w.buildings.get(getBuildingAt(w, originX, originY)!)!;
  insertItem(boiler.fuelInventory!, 'coal', 50);
  boiler.boiler!.fuelBuffer = 500;
  if (!placeBuilding(w, sim.chunks, 'steam-engine', originX + 3, originY, 'E')) {
    throw new Error('P3 green: engine');
  }

  const asmX = originX + 7;
  const asmY = originY;
  if (!placeBuilding(w, sim.chunks, 'assembling-machine-1', asmX, asmY, 'N')) {
    throw new Error('P3 green: asm');
  }
  const asm = w.buildings.get(getBuildingAt(w, asmX, asmY)!)!;
  setAssemblerRecipe(asm, 'logistic-science-pack');
  insertItem(asm.inventory, 'inserter', 10);
  insertItem(asm.inventory, 'transport-belt', 10);

  if (!placeBuilding(w, sim.chunks, 'lab', asmX + 4, asmY, 'N')) {
    throw new Error('P3 green: lab');
  }
  const lab = w.buildings.get(getBuildingAt(w, asmX + 4, asmY)!)!;

  for (const [px, py] of [
    [originX + 4, originY - 1],
    [asmX + 1, asmY + 3],
    [asmX + 5, asmY + 3],
  ] as [number, number][]) {
    if (!placeBuilding(w, sim.chunks, 'small-electric-pole', px, py, 'N')) {
      throw new Error(`P3 green: pole ${px},${py}`);
    }
  }

  for (let i = 0; i < 60 * 30; i++) sim.tick();
  const green = countItem(asm.outputInventory!, 'logistic-science-pack');
  if (green < 1) throw new Error('P3: no green science crafted');

  // Feed lab and research logistics-2
  insertItem(lab.inventory, 'logistic-science-pack', 60);
  insertItem(lab.inventory, 'automation-science-pack', 60);
  selectResearch(w, 'logistics-2');
  boiler.boiler!.fuelBuffer = 500;
  for (let i = 0; i < 60 * 2000; i++) {
    sim.tick();
    if (w.research.unlocked.includes('logistics-2')) break;
  }
  if (!w.research.unlocked.includes('logistics-2')) {
    throw new Error(
      `P3: logistics-2 not unlocked (progress ${w.research.progress})`,
    );
  }
  if (!w.player.hotbar.includes('fast-transport-belt')) {
    throw new Error('P3: red belt not in hotbar after logistics-2');
  }
  console.log('SMOKE OK: green science + logistics-2', { green });
}

function smokeSaveLoad(): void {
  const sim = new Simulation(123);
  const w = sim.world;
  completeResearch(w, 'logistics');
  if (!placeBuilding(w, sim.chunks, 'transport-belt', 0, 80, 'E')) {
    throw new Error('P3 save: belt');
  }
  tryInsertOntoBelt(w, 0, 80, 'stone', 0);
  for (let i = 0; i < 30; i++) sim.tick();
  const tickBefore = w.tick;
  const json = serializeWorld(w);
  const restored = deserializeWorld(json);
  if (restored.tick !== tickBefore) throw new Error('P3 save: tick mismatch');
  if (!restored.research.unlocked.includes('logistics')) {
    throw new Error('P3 save: research lost');
  }
  const beltId = [...restored.buildings.values()].find((b) => b.belt)?.id;
  if (!beltId) throw new Error('P3 save: belt missing');
  const belt = restored.buildings.get(beltId)!;
  const items =
    belt.belt!.lanes[0].items.length + belt.belt!.lanes[1].items.length;
  if (items < 1) throw new Error('P3 save: belt items lost');

  const sim2 = Simulation.fromSaveJson(json);
  sim2.tick();
  if (sim2.world.tick !== tickBefore + 1) {
    throw new Error('P3 save: fromSaveJson tick');
  }
  console.log('SMOKE OK: save/load round-trip');
}

main();
