import Phaser from 'phaser';
import { TILE_SIZE } from '../data/buildings';
import { inventorySummary } from '../simulation/inventory';
import { placeDemoFactory } from '../simulation/demoFactory';
import { loadFromLocalStorage, serializeWorld } from '../simulation/saveLoad';
import { Simulation } from '../simulation/Simulation';
import { WorldRenderer } from '../rendering/WorldRenderer';
import { generateFactoryAtlas } from '../rendering/pixelArt/atlas';
import { HudOverlay, type TouchToolMode } from '../ui/HudOverlay';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.5;
const PAN_THRESHOLD_PX = 12;
const LONG_PRESS_MS = 220;

type GestureKind = 'none' | 'pending' | 'pan' | 'pinch' | 'paint';

interface TouchTrack {
  id: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  startedAt: number;
}

export class GameScene extends Phaser.Scene {
  private sim!: Simulation;
  private worldRenderer!: WorldRenderer;
  private hud!: HudOverlay;
  private cursors: Phaser.Types.Input.Keyboard.CursorKeys | null = null;
  private wasd: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  } | null = null;
  private ghostTile: { x: number; y: number } | null = null;
  private pointerTile = { x: 0, y: 0 };
  /** Sub-tile cursor (0..1) for belt lane targeting. */
  private pointerLocal = { x: 0.5, y: 0.5 };
  private placeHeld = false;
  private lastStatus = '';
  private toolMode: TouchToolMode = 'build';

  private gesture: GestureKind = 'none';
  private activeTouches = new Map<number, TouchTrack>();
  private pinchStartDist = 0;
  private pinchStartZoom = 1;
  private longPressTimer: ReturnType<typeof setTimeout> | null = null;
  private mousePanning = false;
  private mousePanLast: { x: number; y: number } | null = null;

  constructor() {
    super('GameScene');
  }

  create(): void {
    generateFactoryAtlas(this);
    this.sim = new Simulation(42);
    this.worldRenderer = new WorldRenderer(this, this.sim);

    this.cameras.main.setBackgroundColor('#1a2a18');
    this.cameras.main.centerOn(TILE_SIZE / 2, TILE_SIZE / 2);
    this.cameras.main.setZoom(1.25);

    // Visual demo line for screenshots / art review: /?demo=1
    if (new URLSearchParams(window.location.search).has('demo')) {
      const focus = placeDemoFactory(this.sim);
      // Short warmup: items on belts + lit furnace, without burning through demo fuel
      for (let i = 0; i < 60 * 12; i++) this.sim.tick();
      this.cameras.main.centerOn(
        focus.focusX * TILE_SIZE,
        focus.focusY * TILE_SIZE,
      );
      // Zoom in on the belt strip so left/right channels are readable
      this.cameras.main.setZoom(1.4);
      this.lastStatus = 'Demo: Phase 3 logistics + factory loop';
    }

    this.toolMode = 'build';

    const parent = this.game.canvas.parentElement ?? document.body;
    this.hud = new HudOverlay(parent, {
      onHotbar: (index) => this.sim.setHotbarIndex(index),
      onRotate: () => this.sim.rotateBuildDirection(),
      onFuel: () => this.runInsert('coal'),
      onOre: () => this.runInsert('iron-ore'),
      onTake: () => this.runTake(),
      onRecipe: () => {
        this.lastStatus = this.sim.cycleRecipeAt(
          this.pointerTile.x,
          this.pointerTile.y,
        );
      },
      onResearch: () => {
        this.lastStatus = this.sim.cycleResearch();
      },
      onSave: () => {
        this.sim.save();
        this.lastStatus = 'Game saved';
      },
      onLoad: () => {
        this.lastStatus = this.tryLoadGame();
      },
      onZoomIn: () => this.adjustZoom(0.15),
      onZoomOut: () => this.adjustZoom(-0.15),
      onMode: (mode) => {
        this.toolMode = mode;
      },
    });

    this.input.addPointer(2);

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = this.input.keyboard.addKeys('W,A,S,D') as NonNullable<
        typeof this.wasd
      >;
      this.input.keyboard.on('keydown', (event: KeyboardEvent) => {
        this.onKey(event);
      });
    }

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      this.updatePointerTile(pointer.x, pointer.y);

      if (pointer.wasTouch) {
        this.handleTouchMove(pointer);
        return;
      }

      if (this.mousePanning && this.mousePanLast) {
        const dx = pointer.x - this.mousePanLast.x;
        const dy = pointer.y - this.mousePanLast.y;
        this.cameras.main.scrollX -= dx / this.cameras.main.zoom;
        this.cameras.main.scrollY -= dy / this.cameras.main.zoom;
        this.mousePanLast = { x: pointer.x, y: pointer.y };
      }
    });

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.wasTouch) {
        this.handleTouchDown(pointer);
        return;
      }

      if (pointer.middleButtonDown()) {
        this.mousePanning = true;
        this.mousePanLast = { x: pointer.x, y: pointer.y };
        return;
      }

      if (pointer.leftButtonDown()) {
        if (this.toolMode === 'inspect') {
          this.lastStatus = this.sim.inspectTile(
            this.pointerTile.x,
            this.pointerTile.y,
          );
        } else {
          this.placeHeld = true;
          this.tryPlaceBuilding();
        }
      }
      if (pointer.rightButtonDown()) {
        this.lastStatus = this.sim.inspectTile(
          this.pointerTile.x,
          this.pointerTile.y,
        );
      }
    });

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.wasTouch) {
        this.handleTouchUp(pointer);
        return;
      }

      if (pointer.middleButtonReleased()) {
        this.mousePanning = false;
        this.mousePanLast = null;
      }
      this.placeHeld = false;
    });

    this.input.on(
      'wheel',
      (
        _pointer: Phaser.Input.Pointer,
        _over: unknown,
        _dx: number,
        dy: number,
      ) => {
        this.adjustZoom(-dy * 0.001);
      },
    );

    this.game.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    parent.addEventListener(
      'touchmove',
      (e) => {
        if (e.cancelable) e.preventDefault();
      },
      { passive: false },
    );
  }

  private clearLongPress(): void {
    if (this.longPressTimer !== null) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  private handleTouchDown(pointer: Phaser.Input.Pointer): void {
    this.clearLongPress();
    this.activeTouches.set(pointer.id, {
      id: pointer.id,
      startX: pointer.x,
      startY: pointer.y,
      lastX: pointer.x,
      lastY: pointer.y,
      startedAt: performance.now(),
    });

    const touches = [...this.activeTouches.values()];
    if (touches.length >= 2) {
      this.gesture = 'pinch';
      this.placeHeld = false;
      const [a, b] = touches;
      this.pinchStartDist = distance(a.lastX, a.lastY, b.lastX, b.lastY);
      this.pinchStartZoom = this.cameras.main.zoom;
      return;
    }

    this.gesture = 'pending';
    this.updatePointerTile(pointer.x, pointer.y);

    // Long-press then drag paints belts without fighting pan
    this.longPressTimer = setTimeout(() => {
      if (this.gesture !== 'pending') return;
      if (this.toolMode === 'build' && this.sim.selectedBuilding() === 'transport-belt') {
        this.gesture = 'paint';
        this.placeHeld = true;
        this.tryPlaceBuilding();
      }
    }, LONG_PRESS_MS);
  }

  private handleTouchMove(pointer: Phaser.Input.Pointer): void {
    const track = this.activeTouches.get(pointer.id);
    if (!track) return;

    const prevX = track.lastX;
    const prevY = track.lastY;
    track.lastX = pointer.x;
    track.lastY = pointer.y;

    const touches = [...this.activeTouches.values()];
    if (touches.length >= 2 || this.gesture === 'pinch') {
      this.clearLongPress();
      this.gesture = 'pinch';
      if (touches.length >= 2) {
        const [a, b] = touches;
        const dist = distance(a.lastX, a.lastY, b.lastX, b.lastY);
        if (this.pinchStartDist > 0) {
          const scale = dist / this.pinchStartDist;
          this.setZoom(this.pinchStartZoom * scale);
        }
        const panDx = pointer.x - prevX;
        const panDy = pointer.y - prevY;
        this.cameras.main.scrollX -= panDx / (2 * this.cameras.main.zoom);
        this.cameras.main.scrollY -= panDy / (2 * this.cameras.main.zoom);
      }
      return;
    }

    const moved = Math.hypot(track.lastX - track.startX, track.lastY - track.startY);

    if (this.gesture === 'pending' && moved > PAN_THRESHOLD_PX) {
      this.clearLongPress();
      this.gesture = 'pan';
    }

    if (this.gesture === 'pan') {
      const dx = track.lastX - prevX;
      const dy = track.lastY - prevY;
      this.cameras.main.scrollX -= dx / this.cameras.main.zoom;
      this.cameras.main.scrollY -= dy / this.cameras.main.zoom;
      return;
    }

    if (this.gesture === 'paint') {
      this.updatePointerTile(pointer.x, pointer.y);
      if (this.sim.selectedBuilding() === 'transport-belt') {
        this.tryPlaceBuilding();
      }
    }
  }

  private handleTouchUp(pointer: Phaser.Input.Pointer): void {
    const track = this.activeTouches.get(pointer.id);
    this.activeTouches.delete(pointer.id);
    this.clearLongPress();

    if (this.gesture === 'pinch') {
      if (this.activeTouches.size < 2) {
        this.gesture = 'none';
        this.pinchStartDist = 0;
      }
      this.placeHeld = false;
      return;
    }

    if (!track) {
      this.gesture = 'none';
      this.placeHeld = false;
      return;
    }

    if (this.gesture === 'pending') {
      this.updatePointerTile(track.lastX, track.lastY);
      if (this.toolMode === 'inspect') {
        this.lastStatus = this.sim.inspectTile(
          this.pointerTile.x,
          this.pointerTile.y,
        );
      } else {
        this.tryPlaceBuilding();
      }
    }

    this.gesture = 'none';
    this.placeHeld = false;
  }

  private updatePointerTile(screenX: number, screenY: number): void {
    const worldPoint = this.cameras.main.getWorldPoint(screenX, screenY);
    this.pointerTile = {
      x: Math.floor(worldPoint.x / TILE_SIZE),
      y: Math.floor(worldPoint.y / TILE_SIZE),
    };
    this.pointerLocal = {
      x: ((worldPoint.x / TILE_SIZE) % 1 + 1) % 1,
      y: ((worldPoint.y / TILE_SIZE) % 1 + 1) % 1,
    };
    this.ghostTile = { ...this.pointerTile };
  }

  private adjustZoom(delta: number): void {
    this.setZoom(this.cameras.main.zoom + delta);
  }

  private setZoom(zoom: number): void {
    this.cameras.main.setZoom(Phaser.Math.Clamp(zoom, MIN_ZOOM, MAX_ZOOM));
  }

  private runInsert(item: 'coal' | 'iron-ore'): void {
    this.lastStatus = this.sim.insertIntoBuilding(
      this.pointerTile.x,
      this.pointerTile.y,
      item,
      this.pointerLocal.x,
      this.pointerLocal.y,
    );
  }

  private runTake(): void {
    this.lastStatus = this.sim.takeFromBuilding(
      this.pointerTile.x,
      this.pointerTile.y,
    );
  }

  private onKey(event: KeyboardEvent): void {
    const key = event.key;
    if (key >= '1' && key <= '9') {
      this.sim.setHotbarIndex(Number(key) - 1);
      return;
    }
    if (key === '0') {
      this.sim.setHotbarIndex(9);
      return;
    }
    switch (key.toLowerCase()) {
      case 'r':
        this.sim.rotateBuildDirection();
        break;
      case 'f':
        this.runInsert('coal');
        break;
      case 'g':
        this.runInsert('iron-ore');
        break;
      case 't':
        this.runTake();
        break;
      case 'c':
        this.lastStatus = this.sim.cycleRecipeAt(
          this.pointerTile.x,
          this.pointerTile.y,
        );
        break;
      case 'n':
        this.lastStatus = this.sim.cycleResearch();
        break;
      case 'k':
        this.sim.save();
        this.lastStatus = 'Game saved';
        break;
      case 'l':
        this.lastStatus = this.tryLoadGame();
        break;
      case 'b':
        this.toolMode = 'build';
        break;
      case 'i':
        this.toolMode = 'inspect';
        break;
    }
  }

  private tryLoadGame(): string {
    const loaded = loadFromLocalStorage();
    if (!loaded) return 'No save found';
    this.sim.loadJson(serializeWorld(loaded));
    return `Loaded save (tick ${this.sim.world.tick})`;
  }

  private tryPlaceBuilding(): void {
    const ok = this.sim.tryPlaceAt(this.pointerTile.x, this.pointerTile.y);
    this.lastStatus = ok
      ? `Placed ${this.sim.selectedBuilding()} facing ${this.sim.world.player.buildDirection}`
      : 'Cannot place';
  }

  update(_time: number, delta: number): void {
    this.sim.update(delta);

    if (this.cursors && this.wasd) {
      const speed = (320 * (delta / 1000)) / this.cameras.main.zoom;
      if (this.cursors.left.isDown || this.wasd.A.isDown) {
        this.cameras.main.scrollX -= speed;
      }
      if (this.cursors.right.isDown || this.wasd.D.isDown) {
        this.cameras.main.scrollX += speed;
      }
      if (this.cursors.up.isDown || this.wasd.W.isDown) {
        this.cameras.main.scrollY -= speed;
      }
      if (this.cursors.down.isDown || this.wasd.S.isDown) {
        this.cameras.main.scrollY += speed;
      }
    }

    if (
      this.placeHeld &&
      this.input.activePointer.leftButtonDown() &&
      !this.input.activePointer.wasTouch
    ) {
      if (this.sim.selectedBuilding() === 'transport-belt') {
        this.tryPlaceBuilding();
      }
    }

    const lanePreview = this.sim.beltDropLanePreview(
      this.pointerTile.x,
      this.pointerTile.y,
      this.pointerLocal.x,
      this.pointerLocal.y,
    );
    this.worldRenderer.render(
      this.ghostTile,
      lanePreview
        ? {
            tileX: this.pointerTile.x,
            tileY: this.pointerTile.y,
            direction: lanePreview.direction,
            lane: lanePreview.lane,
          }
        : null,
    );
    this.refreshUi();
  }

  private refreshUi(): void {
    const p = this.sim.world.player;
    this.hud.update({
      tick: this.sim.world.tick,
      zoom: this.cameras.main.zoom,
      selected: this.sim.selectedBuilding(),
      direction: p.buildDirection,
      hotbarIndex: p.selectedHotbarIndex,
      hotbarIds: p.hotbar,
      inventory: inventorySummary(p.inventory),
      cursor: this.sim.inspectTile(this.pointerTile.x, this.pointerTile.y),
      status: this.lastStatus,
      mode: this.toolMode,
      research: this.sim.researchInfo(),
      power: this.sim.powerInfo(),
    });
  }
}

function distance(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}
