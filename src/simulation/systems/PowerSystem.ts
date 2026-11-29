import {
  BOILER_FUEL_PER_TICK,
  BOILER_STEAM_CAPACITY,
  BOILER_STEAM_PER_TICK,
  SMALL_POLE_SUPPLY_RADIUS,
  SMALL_POLE_WIRE_REACH,
  STEAM_ENGINE_STEAM_PER_TICK,
  STEAM_TRANSFER_RANGE,
} from '../../data/buildings';
import { getItem } from '../../data/items';
import type {
  Building,
  PowerNetworkSnapshot,
  WorldState,
} from '../../types';
import { findFirstItem, insertItem, takeOne } from '../inventory';

function buildingCenter(b: Building): { x: number; y: number } {
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function refuelBoiler(boiler: Building): void {
  if (!boiler.boiler || !boiler.fuelInventory) return;
  if (boiler.boiler.fuelBuffer > 0) return;
  const fuel = takeOne(boiler.fuelInventory);
  if (!fuel) return;
  const value = getItem(fuel.itemId).fuelValue;
  if (!value) {
    insertItem(boiler.fuelInventory, fuel.itemId, 1);
    return;
  }
  boiler.boiler.fuelBuffer = value;
}

/** Burn coal → steam in boilers (no pipes; local steam buffer). */
function tickBoilers(world: WorldState): void {
  for (const b of world.buildings.values()) {
    if (!b.boiler) continue;
    refuelBoiler(b);
    if (b.boiler.fuelBuffer <= 0) continue;
    if (b.boiler.steamBuffer >= BOILER_STEAM_CAPACITY) continue;
    b.boiler.fuelBuffer -= BOILER_FUEL_PER_TICK;
    b.boiler.steamBuffer = Math.min(
      BOILER_STEAM_CAPACITY,
      b.boiler.steamBuffer + BOILER_STEAM_PER_TICK,
    );
  }
}

function pullSteam(world: WorldState, engine: Building, amount: number): number {
  const ec = buildingCenter(engine);
  const nearby: { b: Building; d: number }[] = [];
  for (const b of world.buildings.values()) {
    if (!b.boiler || b.boiler.steamBuffer <= 0) continue;
    const bc = buildingCenter(b);
    const d = dist(ec.x, ec.y, bc.x, bc.y);
    if (d <= STEAM_TRANSFER_RANGE) nearby.push({ b, d });
  }
  nearby.sort((a, c) => a.d - c.d);

  let need = amount;
  let got = 0;
  for (const { b } of nearby) {
    if (need <= 0) break;
    const take = Math.min(b.boiler!.steamBuffer, need);
    b.boiler!.steamBuffer -= take;
    got += take;
    need -= take;
  }
  return got;
}

/**
 * Build pole connectivity graph (union-find by wire reach),
 * attach electric buildings in supply radius, compute satisfaction.
 * Steam engines produce power proportional to steam pulled.
 */
export function tickPower(world: WorldState): void {
  tickBoilers(world);

  const poles = [...world.buildings.values()].filter((b) => b.pole);
  const electric: Building[] = [];
  for (const b of world.buildings.values()) {
    if (
      b.assembler ||
      b.lab ||
      b.steamEngine ||
      (b.drill && b.powerConsumptionKw) ||
      (b.inserter?.electric && b.powerConsumptionKw)
    ) {
      electric.push(b);
    }
  }

  // Reset engine output
  for (const b of electric) {
    if (b.steamEngine) b.steamEngine.lastPowerKw = 0;
  }

  // Union-find poles
  const parent = new Map<string, string>();
  const find = (id: string): string => {
    let p = parent.get(id) ?? id;
    while (p !== (parent.get(p) ?? p)) p = parent.get(p)!;
    parent.set(id, p);
    return p;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  for (const p of poles) parent.set(p.id, p.id);
  for (let i = 0; i < poles.length; i++) {
    for (let j = i + 1; j < poles.length; j++) {
      const a = poles[i]!;
      const b = poles[j]!;
      const ca = buildingCenter(a);
      const cb = buildingCenter(b);
      const reach = Math.min(
        a.pole?.wireReach ?? SMALL_POLE_WIRE_REACH,
        b.pole?.wireReach ?? SMALL_POLE_WIRE_REACH,
      );
      if (dist(ca.x, ca.y, cb.x, cb.y) <= reach) union(a.id, b.id);
    }
  }

  // Network id → pole buildings
  const netPoles = new Map<string, Building[]>();
  for (const p of poles) {
    const root = find(p.id);
    const list = netPoles.get(root) ?? [];
    list.push(p);
    netPoles.set(root, list);
  }

  // Assign each electric building to at most one network (nearest covering pole)
  const buildingNetwork = new Map<string, string>();
  for (const b of electric) {
    const bc = buildingCenter(b);
    let bestRoot: string | null = null;
    let bestDist = Infinity;
    for (const p of poles) {
      const pc = buildingCenter(p);
      const supply = p.pole?.supplyRadius ?? SMALL_POLE_SUPPLY_RADIUS;
      const d = dist(bc.x, bc.y, pc.x, pc.y);
      if (d <= supply && d < bestDist) {
        bestDist = d;
        bestRoot = find(p.id);
      }
    }
    if (bestRoot) buildingNetwork.set(b.id, bestRoot);
  }

  const satisfactionByBuilding = new Map<string, number>();
  const networks: PowerNetworkSnapshot[] = [];
  let netIndex = 0;

  for (const [root, poleList] of netPoles) {
    const members = electric.filter((b) => buildingNetwork.get(b.id) === root);

    // Demand from electric machines that want to work this tick
    let consumptionKw = 0;
    for (const b of members) {
      if (b.assembler && (b.assembler.active || b.assembler.recipeId)) {
        consumptionKw += b.powerConsumptionKw ?? 0;
      } else if (
        b.lab &&
        world.research.currentTechId &&
        findFirstItem(b.inventory)
      ) {
        consumptionKw += b.powerConsumptionKw ?? 0;
      } else if (b.drill && b.powerConsumptionKw) {
        // Electric drill draws while covering any remaining ore
        const hasOre = b.drill.coverage.some(() => true);
        if (hasOre) consumptionKw += b.powerConsumptionKw;
      } else if (
        b.inserter?.electric &&
        b.powerConsumptionKw &&
        (b.inserter.state !== 'idle' || b.inserter.heldItem)
      ) {
        consumptionKw += b.powerConsumptionKw;
      }
    }

    // Produce only enough steam power to cover demand (avoid dumping unused steam)
    let productionKw = 0;
    let remainingDemand = consumptionKw;
    for (const b of members) {
      if (!b.steamEngine || !b.powerProductionKw) continue;
      if (remainingDemand <= 0 && consumptionKw > 0) {
        b.steamEngine.lastPowerKw = 0;
        continue;
      }
      // If nothing is consuming, still idle (no steam pull)
      if (consumptionKw <= 0) {
        b.steamEngine.lastPowerKw = 0;
        continue;
      }
      const wantFraction = Math.min(1, remainingDemand / b.powerProductionKw);
      const steamWanted = STEAM_ENGINE_STEAM_PER_TICK * wantFraction;
      const steam = pullSteam(world, b, steamWanted);
      const fraction =
        steamWanted > 0 ? steam / STEAM_ENGINE_STEAM_PER_TICK : 0;
      const kw = b.powerProductionKw * fraction;
      b.steamEngine.lastPowerKw = kw;
      productionKw += kw;
      remainingDemand -= kw;
    }

    const satisfaction =
      consumptionKw <= 0
        ? 1
        : Math.min(1, productionKw / Math.max(consumptionKw, 0.0001));

    for (const b of members) {
      if (b.steamEngine) {
        satisfactionByBuilding.set(b.id, 1);
      } else {
        satisfactionByBuilding.set(b.id, satisfaction);
      }
    }

    networks.push({
      id: netIndex++,
      productionKw,
      consumptionKw,
      satisfaction,
      buildingIds: [...poleList.map((p) => p.id), ...members.map((m) => m.id)],
    });
  }

  // Buildings not on a network get 0 satisfaction if they need power
  for (const b of electric) {
    if (satisfactionByBuilding.has(b.id)) continue;
    if (b.steamEngine) {
      satisfactionByBuilding.set(b.id, 1);
      continue;
    }
    satisfactionByBuilding.set(b.id, 0);
  }

  world.power = { networks, satisfactionByBuilding };
}

export function getSatisfaction(world: WorldState, buildingId: string): number {
  return world.power.satisfactionByBuilding.get(buildingId) ?? 1;
}

/** Pole pairs that should draw copper wire (for rendering). */
export function poleWirePairs(
  world: WorldState,
): { ax: number; ay: number; bx: number; by: number }[] {
  const poles = [...world.buildings.values()].filter((b) => b.pole);
  const pairs: { ax: number; ay: number; bx: number; by: number }[] = [];
  for (let i = 0; i < poles.length; i++) {
    for (let j = i + 1; j < poles.length; j++) {
      const a = poles[i]!;
      const b = poles[j]!;
      const ca = buildingCenter(a);
      const cb = buildingCenter(b);
      const reach = Math.min(
        a.pole?.wireReach ?? SMALL_POLE_WIRE_REACH,
        b.pole?.wireReach ?? SMALL_POLE_WIRE_REACH,
      );
      if (dist(ca.x, ca.y, cb.x, cb.y) <= reach) {
        pairs.push({ ax: ca.x, ay: ca.y, bx: cb.x, by: cb.y });
      }
    }
  }
  return pairs;
}
