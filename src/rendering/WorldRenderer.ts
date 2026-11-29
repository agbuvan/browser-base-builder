import Phaser from 'phaser';
import {
  BUILDINGS,
  TILE_SIZE,
  isInserterBuilding,
  isSplitterBuilding,
} from '../data/buildings';
import type { Simulation } from '../simulation/Simulation';
import {
  laneWorldOffset,
  progressToWorld,
} from '../simulation/world/directions';
import type { Building, BuildingType, Direction } from '../types';
import { poleWirePairs } from '../simulation/systems/PowerSystem';
import { labHasWork } from '../simulation/systems/ResearchSystem';
import {
  ATLAS_KEY,
  assemblerFrameName,
  beltFrameName,
  boilerFrameName,
  drillFrameName,
  electricDrillFrameName,
  engineFrameName,
  furnaceFrameName,
  labFrameName,
  splitterFrameName,
  steelFurnaceFrameName,
  undergroundFrameName,
  waterFrameName,
} from './pixelArt/atlas';
import { variantIndex } from './pixelArt/draw';

interface BuildingVisual {
  root: Phaser.GameObjects.Image;
  arm?: Phaser.GameObjects.Image;
  held?: Phaser.GameObjects.Image;
}

/**
 * Sprite/atlas renderer — simulation stays pure; this only reads world state.
 * Terrain + belt items use Blitters; buildings use pooled Images for animation.
 */
export class WorldRenderer {
  private readonly scene: Phaser.Scene;
  private readonly sim: Simulation;
  private readonly terrainBlitter: Phaser.GameObjects.Blitter;
  private readonly resourceBlitter: Phaser.GameObjects.Blitter;
  private readonly itemBlitter: Phaser.GameObjects.Blitter;
  private readonly ghostImage: Phaser.GameObjects.Image;
  private readonly lanePreviewImage: Phaser.GameObjects.Image;
  private readonly wireGfx: Phaser.GameObjects.Graphics;
  private readonly buildingVisuals = new Map<string, BuildingVisual>();
  private lastTerrainKey = '';
  private readonly displayObjects: Phaser.GameObjects.GameObject[];

  constructor(scene: Phaser.Scene, sim: Simulation) {
    this.scene = scene;
    this.sim = sim;

    this.terrainBlitter = scene.add.blitter(0, 0, ATLAS_KEY).setDepth(0);
    this.resourceBlitter = scene.add.blitter(0, 0, ATLAS_KEY).setDepth(1);
    this.wireGfx = scene.add.graphics().setDepth(2.5);
    this.itemBlitter = scene.add.blitter(0, 0, ATLAS_KEY).setDepth(5);
    this.ghostImage = scene.add
      .image(0, 0, ATLAS_KEY, 'ghost')
      .setDepth(6)
      .setOrigin(0, 0)
      .setVisible(false)
      .setAlpha(0.45);
    this.lanePreviewImage = scene.add
      .image(0, 0, ATLAS_KEY, 'lane_preview')
      .setDepth(5.5)
      .setOrigin(0.5, 0.5)
      .setVisible(false)
      .setAlpha(0.85);

    this.displayObjects = [
      this.terrainBlitter,
      this.resourceBlitter,
      this.wireGfx,
      this.itemBlitter,
      this.ghostImage,
      this.lanePreviewImage,
    ];
  }

  displayList(): Phaser.GameObjects.GameObject[] {
    const extras: Phaser.GameObjects.GameObject[] = [];
    for (const v of this.buildingVisuals.values()) {
      extras.push(v.root);
      if (v.arm) extras.push(v.arm);
      if (v.held) extras.push(v.held);
    }
    return [...this.displayObjects, ...extras];
  }

  render(
    ghostTile: { x: number; y: number } | null,
    lanePreview: {
      tileX: number;
      tileY: number;
      direction: Direction;
      lane: 0 | 1;
    } | null = null,
  ): void {
    const cam = this.scene.cameras.main;
    const pad = 2;
    const minX = Math.floor(cam.worldView.x / TILE_SIZE) - pad;
    const minY = Math.floor(cam.worldView.y / TILE_SIZE) - pad;
    const maxX = Math.ceil(cam.worldView.right / TILE_SIZE) + pad;
    const maxY = Math.ceil(cam.worldView.bottom / TILE_SIZE) + pad;

    this.sim.chunks.ensureArea(this.sim.world, minX, minY, maxX, maxY);

    this.drawTerrain(minX, minY, maxX, maxY);
    this.drawPowerWires();
    this.syncBuildings(minX, minY, maxX, maxY);
    this.drawBeltItems(minX, minY, maxX, maxY);
    this.drawLanePreview(lanePreview);
    this.drawGhost(ghostTile);
  }

  private drawPowerWires(): void {
    this.wireGfx.clear();
    const pairs = poleWirePairs(this.sim.world);
    this.wireGfx.lineStyle(2, 0xc8a878, 0.85);
    for (const p of pairs) {
      this.wireGfx.lineBetween(
        p.ax * TILE_SIZE,
        p.ay * TILE_SIZE,
        p.bx * TILE_SIZE,
        p.by * TILE_SIZE,
      );
    }
  }

  private drawTerrain(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
  ): void {
    const tick = this.sim.world.tick;
    const waterFrame = waterFrameName(tick);
    const terrainKey = `${minX},${minY},${maxX},${maxY},${waterFrame},${Math.floor(tick / 15)}`;
    if (terrainKey === this.lastTerrainKey) return;
    this.lastTerrainKey = terrainKey;

    this.terrainBlitter.clear();
    this.resourceBlitter.clear();

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const tile = this.sim.chunks.getTile(this.sim.world, x, y);
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;
        const v = variantIndex(x, y, 4);

        let frame: string;
        if (tile.terrain === 'water') {
          frame = waterFrame;
        } else if (tile.terrain === 'dirt') {
          frame = `dirt_${v}`;
        } else {
          frame = `grass_${v}`;
        }
        this.terrainBlitter.create(px, py, frame);

        if (tile.resource) {
          const density =
            tile.resource.amount > 4000 ? 2 : tile.resource.amount > 1500 ? 1 : 0;
          const resFrame = `res_${tile.resource.type}_${density}`;
          this.resourceBlitter.create(px, py, resFrame);
        }
      }
    }
  }

  private syncBuildings(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
  ): void {
    const seen = new Set<string>();
    const tick = this.sim.world.tick;

    for (const building of this.sim.world.buildings.values()) {
      if (
        building.x + building.width < minX ||
        building.y + building.height < minY ||
        building.x > maxX ||
        building.y > maxY
      ) {
        const existing = this.buildingVisuals.get(building.id);
        if (existing) {
          existing.root.setVisible(false);
          existing.arm?.setVisible(false);
          existing.held?.setVisible(false);
        }
        continue;
      }

      seen.add(building.id);
      let visual = this.buildingVisuals.get(building.id);
      if (!visual) {
        visual = this.createBuildingVisual(building);
        this.buildingVisuals.set(building.id, visual);
      }

      this.updateBuildingVisual(visual, building, tick);
    }

    for (const [id, visual] of this.buildingVisuals) {
      if (!this.sim.world.buildings.has(id)) {
        visual.root.destroy();
        visual.arm?.destroy();
        visual.held?.destroy();
        this.buildingVisuals.delete(id);
      }
    }
  }

  private createBuildingVisual(building: Building): BuildingVisual {
    const frame = this.staticFrameFor(building);
    const root = this.scene.add
      .image(0, 0, ATLAS_KEY, frame)
      .setDepth(3)
      .setOrigin(0.5, 0.5);

    const visual: BuildingVisual = { root };

    if (isInserterBuilding(building.type)) {
      visual.arm = this.scene.add
        .image(0, 0, ATLAS_KEY, 'inserter_arm')
        .setDepth(4)
        .setOrigin(0.5, 0.5);
      visual.held = this.scene.add
        .image(0, 0, ATLAS_KEY, 'item_iron-ore')
        .setDepth(4.5)
        .setOrigin(0.5, 0.5)
        .setVisible(false);
    }

    return visual;
  }

  private staticFrameFor(building: Building): string {
    switch (building.type) {
      case 'transport-belt':
        return 'belt_yellow_0';
      case 'fast-transport-belt':
        return 'belt_red_0';
      case 'express-transport-belt':
        return 'belt_blue_0';
      case 'underground-belt':
        return 'ug_input_yellow_0';
      case 'fast-underground-belt':
        return 'ug_input_red_0';
      case 'express-underground-belt':
        return 'ug_input_blue_0';
      case 'splitter':
        return 'splitter_yellow_0';
      case 'fast-splitter':
        return 'splitter_red_0';
      case 'express-splitter':
        return 'splitter_blue_0';
      case 'burner-mining-drill':
        return 'drill_0_0';
      case 'electric-mining-drill':
        return 'edrill_0_0';
      case 'stone-furnace':
        return 'furnace_0';
      case 'steel-furnace':
        return 'sfurnace_0';
      case 'assembling-machine-1':
        return 'assembler_0_0';
      case 'small-electric-pole':
        return 'pole';
      case 'boiler':
        return 'boiler_0_0';
      case 'steam-engine':
        return 'engine_0_0';
      case 'lab':
        return 'lab_0_0';
      case 'burner-inserter':
        return 'inserter_base';
      case 'inserter':
        return 'inserter_base_electric';
      case 'fast-inserter':
        return 'inserter_base_fast';
      case 'long-handed-inserter':
        return 'inserter_base_long';
      case 'wooden-chest':
        return 'chest';
      default:
        return 'chest';
    }
  }

  private updateBuildingVisual(
    visual: BuildingVisual,
    building: Building,
    tick: number,
  ): void {
    const w = building.width * TILE_SIZE;
    const h = building.height * TILE_SIZE;
    const cx = building.x * TILE_SIZE + w / 2;
    const cy = building.y * TILE_SIZE + h / 2;

    visual.root.setVisible(true).setPosition(cx, cy);

    switch (building.type) {
      case 'transport-belt':
      case 'fast-transport-belt':
      case 'express-transport-belt': {
        visual.root.setTexture(
          ATLAS_KEY,
          beltFrameName(tick, building.belt!.tier),
        );
        visual.root.setAngle(dirToAngle(building.direction));
        break;
      }
      case 'underground-belt':
      case 'fast-underground-belt':
      case 'express-underground-belt': {
        const ug = building.belt!.underground!;
        visual.root.setTexture(
          ATLAS_KEY,
          undergroundFrameName(tick, building.belt!.tier, ug.kind),
        );
        visual.root.setAngle(dirToAngle(building.direction));
        break;
      }
      case 'splitter':
      case 'fast-splitter':
      case 'express-splitter': {
        visual.root.setTexture(
          ATLAS_KEY,
          splitterFrameName(tick, building.splitter!.tier),
        );
        visual.root.setAngle(dirToAngle(building.direction));
        break;
      }
      case 'burner-mining-drill': {
        const active = (building.drill?.fuelBuffer ?? 0) > 0.01;
        visual.root.setTexture(ATLAS_KEY, drillFrameName(tick, active));
        visual.root.setAngle(dirToAngle(building.direction));
        break;
      }
      case 'electric-mining-drill': {
        const sat =
          this.sim.world.power.satisfactionByBuilding.get(building.id) ?? 0;
        const active = sat > 0.01 && (building.drill?.miningProgress ?? 0) >= 0;
        visual.root.setTexture(ATLAS_KEY, electricDrillFrameName(tick, active));
        visual.root.setAngle(dirToAngle(building.direction));
        break;
      }
      case 'stone-furnace': {
        const furnace = building.furnace;
        const lit =
          !!furnace && furnace.progress > 0 && furnace.fuelBuffer > 0;
        visual.root.setTexture(ATLAS_KEY, furnaceFrameName(tick, lit));
        visual.root.setAngle(0);
        break;
      }
      case 'steel-furnace': {
        const furnace = building.furnace;
        const lit =
          !!furnace && furnace.progress > 0 && furnace.fuelBuffer > 0;
        visual.root.setTexture(ATLAS_KEY, steelFurnaceFrameName(tick, lit));
        visual.root.setAngle(0);
        break;
      }
      case 'assembling-machine-1': {
        const active =
          !!building.assembler &&
          (building.assembler.active || building.assembler.progress > 0);
        visual.root.setTexture(ATLAS_KEY, assemblerFrameName(tick, active));
        visual.root.setAngle(0);
        break;
      }
      case 'small-electric-pole': {
        visual.root.setTexture(ATLAS_KEY, 'pole');
        visual.root.setAngle(0);
        break;
      }
      case 'boiler': {
        const lit = (building.boiler?.fuelBuffer ?? 0) > 0.01;
        visual.root.setTexture(ATLAS_KEY, boilerFrameName(tick, lit));
        visual.root.setAngle(0);
        break;
      }
      case 'steam-engine': {
        const active = (building.steamEngine?.lastPowerKw ?? 0) > 1;
        visual.root.setTexture(ATLAS_KEY, engineFrameName(tick, active));
        visual.root.setAngle(0);
        break;
      }
      case 'lab': {
        const active = labHasWork(this.sim.world, building);
        visual.root.setTexture(ATLAS_KEY, labFrameName(tick, active));
        visual.root.setAngle(0);
        break;
      }
      case 'burner-inserter':
      case 'inserter':
      case 'fast-inserter':
      case 'long-handed-inserter': {
        visual.root.setTexture(ATLAS_KEY, inserterBaseFrame(building.type));
        visual.root.setAngle(0);
        if (visual.arm && building.inserter) {
          const ang = this.inserterAngleRad(building);
          const reach =
            building.type === 'long-handed-inserter' ? 20 : 12;
          visual.arm.setVisible(true).setPosition(cx, cy).setRotation(ang);
          if (visual.held && building.inserter.heldItem) {
            visual.held
              .setVisible(true)
              .setPosition(cx + Math.cos(ang) * reach, cy + Math.sin(ang) * reach)
              .setTexture(
                ATLAS_KEY,
                itemFrame(building.inserter.heldItem.itemId),
              );
          } else {
            visual.held?.setVisible(false);
          }
        }
        break;
      }
      case 'wooden-chest': {
        visual.root.setTexture(ATLAS_KEY, 'chest');
        visual.root.setAngle(0);
        break;
      }
    }
  }

  private inserterAngleRad(building: Building): number {
    const ins = building.inserter!;
    const swing = Math.max(1, ins.swingTicks);
    let tPickup = 1;
    if (ins.state === 'swing-to-pickup') {
      tPickup = ins.swingProgress / swing;
    } else if (ins.state === 'swing-to-drop') {
      tPickup = 1 - ins.swingProgress / swing;
    } else if (ins.state === 'holding') {
      tPickup = 0;
    } else if (ins.heldItem) {
      tPickup = 0;
    } else {
      tPickup = 1;
    }
    const dropAng = dirToRad(building.direction);
    const pickupAng = dropAng + Math.PI;
    return dropAng + (pickupAng - dropAng) * tPickup;
  }

  private drawBeltItems(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
  ): void {
    this.itemBlitter.clear();
    for (const building of this.sim.world.buildings.values()) {
      const lanes = building.belt?.lanes ?? building.splitter?.lanes;
      const dir = building.belt?.direction ?? building.splitter?.direction;
      if (!lanes || !dir) continue;
      if (
        building.x < minX - 1 ||
        building.y < minY - 1 ||
        building.x > maxX + 1 ||
        building.y > maxY + 1
      ) {
        continue;
      }
      // Splitter items render from the primary tile center of the footprint
      const baseX = building.x * TILE_SIZE + TILE_SIZE / 2;
      const baseY = building.y * TILE_SIZE + TILE_SIZE / 2;
      for (let lane = 0; lane < 2; lane++) {
        const laneOff = laneWorldOffset(dir, lane as 0 | 1, TILE_SIZE);
        for (const item of lanes[lane as 0 | 1]!.items) {
          const prog = progressToWorld(dir, item.position, TILE_SIZE);
          this.itemBlitter.create(
            baseX + laneOff.x + prog.x - 6,
            baseY + laneOff.y + prog.y - 6,
            itemFrame(item.itemType),
          );
        }
      }
    }
  }

  private drawLanePreview(
    preview: {
      tileX: number;
      tileY: number;
      direction: Direction;
      lane: 0 | 1;
    } | null,
  ): void {
    if (!preview) {
      this.lanePreviewImage.setVisible(false);
      return;
    }
    const baseX = preview.tileX * TILE_SIZE + TILE_SIZE / 2;
    const baseY = preview.tileY * TILE_SIZE + TILE_SIZE / 2;
    const off = laneWorldOffset(preview.direction, preview.lane, TILE_SIZE);
    this.lanePreviewImage
      .setVisible(true)
      .setPosition(baseX + off.x, baseY + off.y)
      .setAngle(dirToAngle(preview.direction))
      .setDisplaySize(TILE_SIZE * 0.9, TILE_SIZE * 0.38);
  }

  private drawGhost(ghostTile: { x: number; y: number } | null): void {
    if (!ghostTile) {
      this.ghostImage.setVisible(false);
      return;
    }
    const type = this.sim.selectedBuilding();
    if (!type) {
      this.ghostImage.setVisible(false);
      return;
    }
    const def = BUILDINGS[type];
    let width = def.width;
    let height = def.height;
    if (isSplitterBuilding(type)) {
      const dir = this.sim.world.player.buildDirection;
      if (dir === 'E' || dir === 'W') {
        width = 1;
        height = 2;
      } else {
        width = 2;
        height = 1;
      }
    }
    this.ghostImage
      .setVisible(true)
      .setPosition(ghostTile.x * TILE_SIZE, ghostTile.y * TILE_SIZE)
      .setDisplaySize(width * TILE_SIZE, height * TILE_SIZE);
  }
}

function inserterBaseFrame(type: BuildingType): string {
  switch (type) {
    case 'inserter':
      return 'inserter_base_electric';
    case 'fast-inserter':
      return 'inserter_base_fast';
    case 'long-handed-inserter':
      return 'inserter_base_long';
    default:
      return 'inserter_base';
  }
}

function dirToAngle(dir: Direction): number {
  switch (dir) {
    case 'E':
      return 0;
    case 'S':
      return 90;
    case 'W':
      return 180;
    case 'N':
      return -90;
  }
}

function dirToRad(dir: Direction): number {
  switch (dir) {
    case 'E':
      return 0;
    case 'S':
      return Math.PI / 2;
    case 'W':
      return Math.PI;
    case 'N':
      return -Math.PI / 2;
  }
}

function itemFrame(itemId: string): string {
  return `item_${itemId}`;
}
