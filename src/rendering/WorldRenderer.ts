import Phaser from 'phaser';
import { TILE_SIZE } from '../data/buildings';
import type { Simulation } from '../simulation/Simulation';
import { COLORS, itemColor } from './colors';
import {
  laneWorldOffset,
  progressToWorld,
} from '../simulation/world/directions';
import { BUILDINGS } from '../data/buildings';

export class WorldRenderer {
  private readonly scene: Phaser.Scene;
  private readonly sim: Simulation;
  private readonly tileGfx: Phaser.GameObjects.Graphics;
  private readonly buildingGfx: Phaser.GameObjects.Graphics;
  private readonly itemGfx: Phaser.GameObjects.Graphics;
  private readonly ghostGfx: Phaser.GameObjects.Graphics;
  private lastCamKey = '';

  constructor(scene: Phaser.Scene, sim: Simulation) {
    this.scene = scene;
    this.sim = sim;
    this.tileGfx = scene.add.graphics().setDepth(0);
    this.buildingGfx = scene.add.graphics().setDepth(2);
    this.itemGfx = scene.add.graphics().setDepth(3);
    this.ghostGfx = scene.add.graphics().setDepth(4);
  }

  displayList(): Phaser.GameObjects.GameObject[] {
    return [this.tileGfx, this.buildingGfx, this.itemGfx, this.ghostGfx];
  }

  render(ghostTile: { x: number; y: number } | null): void {
    const cam = this.scene.cameras.main;
    const pad = 2;
    const minX = Math.floor(cam.worldView.x / TILE_SIZE) - pad;
    const minY = Math.floor(cam.worldView.y / TILE_SIZE) - pad;
    const maxX = Math.ceil(cam.worldView.right / TILE_SIZE) + pad;
    const maxY = Math.ceil(cam.worldView.bottom / TILE_SIZE) + pad;

    this.sim.chunks.ensureArea(this.sim.world, minX, minY, maxX, maxY);

    const camKey = `${minX},${minY},${maxX},${maxY},${this.sim.world.tick}`;
    // Always redraw buildings/items each frame; tiles only when camera moves a lot
    this.drawTiles(minX, minY, maxX, maxY, camKey);
    this.drawBuildings(minX, minY, maxX, maxY);
    this.drawBeltItems(minX, minY, maxX, maxY);
    this.drawGhost(ghostTile);
  }

  private drawTiles(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    camKey: string,
  ): void {
    const tileCamKey = camKey.replace(/,\d+$/, '');
    if (tileCamKey === this.lastCamKey && this.sim.world.tick % 15 !== 0) {
      // Still refresh periodically for resource depletion visuals
      // but skip most frames for tiles
    }
    this.lastCamKey = tileCamKey;

    this.tileGfx.clear();
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const tile = this.sim.chunks.getTile(this.sim.world, x, y);
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;
        const terrainColor =
          tile.terrain === 'water'
            ? COLORS.water
            : tile.terrain === 'dirt'
              ? COLORS.dirt
              : COLORS.grass;
        this.tileGfx.fillStyle(terrainColor, 1);
        this.tileGfx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

        if (tile.resource) {
          const c = itemColor(tile.resource.type);
          const density = Math.min(1, tile.resource.amount / 5000);
          this.tileGfx.fillStyle(c, 0.35 + density * 0.55);
          this.tileGfx.fillCircle(
            px + TILE_SIZE / 2,
            py + TILE_SIZE / 2,
            4 + density * 8,
          );
        }

        this.tileGfx.lineStyle(1, COLORS.grid, 0.15);
        this.tileGfx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);
      }
    }
  }

  private drawBuildings(minX: number, minY: number, maxX: number, maxY: number): void {
    this.buildingGfx.clear();
    for (const building of this.sim.world.buildings.values()) {
      if (
        building.x + building.width < minX ||
        building.y + building.height < minY ||
        building.x > maxX ||
        building.y > maxY
      ) {
        continue;
      }
      const px = building.x * TILE_SIZE;
      const py = building.y * TILE_SIZE;
      const w = building.width * TILE_SIZE;
      const h = building.height * TILE_SIZE;
      const color = itemColor(building.type);

      this.buildingGfx.fillStyle(color, 0.95);
      this.buildingGfx.fillRect(px + 2, py + 2, w - 4, h - 4);
      this.buildingGfx.lineStyle(2, 0x111111, 0.8);
      this.buildingGfx.strokeRect(px + 2, py + 2, w - 4, h - 4);

      // Direction marker
      const cx = px + w / 2;
      const cy = py + h / 2;
      this.buildingGfx.fillStyle(0xffffff, 0.85);
      const arrow = 6;
      switch (building.direction) {
        case 'N':
          this.buildingGfx.fillTriangle(cx, cy - arrow, cx - 4, cy, cx + 4, cy);
          break;
        case 'E':
          this.buildingGfx.fillTriangle(cx + arrow, cy, cx, cy - 4, cx, cy + 4);
          break;
        case 'S':
          this.buildingGfx.fillTriangle(cx, cy + arrow, cx - 4, cy, cx + 4, cy);
          break;
        case 'W':
          this.buildingGfx.fillTriangle(cx - arrow, cy, cx, cy - 4, cx, cy + 4);
          break;
      }

      // Inserter arm angle based on swing
      if (building.inserter) {
        const ins = building.inserter;
        let t = 0;
        if (ins.state === 'swing-to-pickup') {
          t = ins.swingProgress / 50;
        } else if (ins.state === 'swing-to-drop' || ins.state === 'holding') {
          t = 1 - ins.swingProgress / 50;
          if (ins.state === 'holding') t = 0;
        } else if (ins.heldItem) {
          t = 0;
        } else {
          t = 1;
        }
        // t=1 at pickup side, t=0 at drop side
        const ang = this.inserterAngle(building.direction, t);
        this.buildingGfx.lineStyle(3, 0xffcc66, 1);
        this.buildingGfx.lineBetween(
          cx,
          cy,
          cx + Math.cos(ang) * 12,
          cy + Math.sin(ang) * 12,
        );
        if (ins.heldItem) {
          this.buildingGfx.fillStyle(itemColor(ins.heldItem.itemId), 1);
          this.buildingGfx.fillCircle(
            cx + Math.cos(ang) * 12,
            cy + Math.sin(ang) * 12,
            4,
          );
        }
      }
    }
  }

  private inserterAngle(dir: import('../types').Direction, tPickup: number): number {
    // Drop direction angle, lerp toward pickup (opposite)
    const dropAng = {
      N: -Math.PI / 2,
      E: 0,
      S: Math.PI / 2,
      W: Math.PI,
    }[dir];
    const pickupAng = dropAng + Math.PI;
    return dropAng + (pickupAng - dropAng) * tPickup;
  }

  private drawBeltItems(minX: number, minY: number, maxX: number, maxY: number): void {
    this.itemGfx.clear();
    for (const building of this.sim.world.buildings.values()) {
      if (!building.belt) continue;
      if (
        building.x < minX - 1 ||
        building.y < minY - 1 ||
        building.x > maxX + 1 ||
        building.y > maxY + 1
      ) {
        continue;
      }
      const baseX = building.x * TILE_SIZE + TILE_SIZE / 2;
      const baseY = building.y * TILE_SIZE + TILE_SIZE / 2;
      for (let lane = 0; lane < 2; lane++) {
        const laneOff = laneWorldOffset(
          building.belt.direction,
          lane as 0 | 1,
          TILE_SIZE,
        );
        for (const item of building.belt.lanes[lane as 0 | 1]!.items) {
          const prog = progressToWorld(
            building.belt.direction,
            item.position,
            TILE_SIZE,
          );
          this.itemGfx.fillStyle(itemColor(item.itemType), 1);
          this.itemGfx.fillCircle(
            baseX + laneOff.x + prog.x,
            baseY + laneOff.y + prog.y,
            5,
          );
        }
      }
    }
  }

  private drawGhost(ghostTile: { x: number; y: number } | null): void {
    this.ghostGfx.clear();
    if (!ghostTile) return;
    const type = this.sim.selectedBuilding();
    if (!type) return;
    const def = BUILDINGS[type];
    const px = ghostTile.x * TILE_SIZE;
    const py = ghostTile.y * TILE_SIZE;
    this.ghostGfx.fillStyle(COLORS.ghost, 0.25);
    this.ghostGfx.fillRect(
      px,
      py,
      def.width * TILE_SIZE,
      def.height * TILE_SIZE,
    );
    this.ghostGfx.lineStyle(2, COLORS.uiAccent, 0.8);
    this.ghostGfx.strokeRect(
      px,
      py,
      def.width * TILE_SIZE,
      def.height * TILE_SIZE,
    );
  }
}
