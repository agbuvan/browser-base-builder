import Phaser from 'phaser';
import { HOTBAR_BUILDINGS, TILE_SIZE } from '../data/buildings';
import { inventorySummary } from '../simulation/inventory';
import { Simulation } from '../simulation/Simulation';
import { WorldRenderer } from '../rendering/WorldRenderer';

export class GameScene extends Phaser.Scene {
  private sim!: Simulation;
  private worldRenderer!: WorldRenderer;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private uiText!: Phaser.GameObjects.Text;
  private helpText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };
  private ghostTile: { x: number; y: number } | null = null;
  private pointerTile = { x: 0, y: 0 };
  private placeHeld = false;
  private lastStatus = '';

  constructor() {
    super('GameScene');
  }

  create(): void {
    this.sim = new Simulation(42);
    this.worldRenderer = new WorldRenderer(this, this.sim);

    this.cameras.main.setBackgroundColor('#1a1a1a');
    this.cameras.main.centerOn(TILE_SIZE / 2, TILE_SIZE / 2);
    this.cameras.main.setZoom(1.25);

    // Separate UI camera at zoom 1 so HUD stays screen-fixed while world zooms
    this.uiCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.uiCamera.setScroll(0, 0);
    this.uiCamera.setZoom(1);

    this.uiText = this.add
      .text(12, 12, '', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#f0e6c8',
        backgroundColor: '#000000aa',
        padding: { x: 8, y: 6 },
      })
      .setScrollFactor(0)
      .setDepth(100);

    this.helpText = this.add
      .text(12, this.scale.height - 120, '', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#c8c0a8',
        backgroundColor: '#000000aa',
        padding: { x: 8, y: 6 },
      })
      .setScrollFactor(0)
      .setDepth(100);

    this.statusText = this.add
      .text(12, 160, '', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#a8e6a8',
        backgroundColor: '#000000aa',
        padding: { x: 8, y: 6 },
      })
      .setScrollFactor(0)
      .setDepth(100);

    this.helpText.setText(
      [
        'WASD/Arrows: pan camera',
        '1-5: hotbar | R: rotate | LMB: place | RMB: inspect/take',
        'F: insert coal | G: insert iron-ore | T: take from building',
        'Scroll: zoom | Starter: drills, belts, furnaces, inserters, coal',
      ].join('\n'),
    );

    const uiObjects = [this.uiText, this.helpText, this.statusText];
    this.cameras.main.ignore(uiObjects);
    for (const gfx of this.worldRenderer.displayList()) {
      this.uiCamera.ignore(gfx);
    }

    this.scale.on('resize', (gameSize: Phaser.Structs.Size) => {
      this.uiCamera.setSize(gameSize.width, gameSize.height);
      this.helpText.setY(gameSize.height - 120);
    });

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = this.input.keyboard!.addKeys('W,A,S,D') as typeof this.wasd;

    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => {
      this.onKey(event);
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.pointerTile = {
        x: Math.floor(worldPoint.x / TILE_SIZE),
        y: Math.floor(worldPoint.y / TILE_SIZE),
      };
      this.ghostTile = { ...this.pointerTile };
    });

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.leftButtonDown()) {
        this.placeHeld = true;
        this.tryPlace();
      }
      if (pointer.rightButtonDown()) {
        this.lastStatus = this.sim.inspectTile(
          this.pointerTile.x,
          this.pointerTile.y,
        );
      }
    });

    this.input.on('pointerup', () => {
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
        const zoom = Phaser.Math.Clamp(
          this.cameras.main.zoom - dy * 0.001,
          0.5,
          2.5,
        );
        this.cameras.main.setZoom(zoom);
      },
    );

    this.game.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private onKey(event: KeyboardEvent): void {
    const key = event.key;
    if (key >= '1' && key <= '5') {
      this.sim.setHotbarIndex(Number(key) - 1);
      return;
    }
    switch (key.toLowerCase()) {
      case 'r':
        this.sim.rotateBuildDirection();
        break;
      case 'f':
        this.lastStatus = this.sim.insertIntoBuilding(
          this.pointerTile.x,
          this.pointerTile.y,
          'coal',
        );
        break;
      case 'g':
        this.lastStatus = this.sim.insertIntoBuilding(
          this.pointerTile.x,
          this.pointerTile.y,
          'iron-ore',
        );
        break;
      case 't':
        this.lastStatus = this.sim.takeFromBuilding(
          this.pointerTile.x,
          this.pointerTile.y,
        );
        break;
    }
  }

  private tryPlace(): void {
    const ok = this.sim.tryPlaceAt(this.pointerTile.x, this.pointerTile.y);
    this.lastStatus = ok
      ? `Placed ${this.sim.selectedBuilding()} facing ${this.sim.world.player.buildDirection}`
      : 'Cannot place';
  }

  update(_time: number, delta: number): void {
    this.sim.update(delta);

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

    if (this.placeHeld && this.input.activePointer.leftButtonDown()) {
      if (this.sim.selectedBuilding() === 'transport-belt') {
        this.tryPlace();
      }
    }

    this.worldRenderer.render(this.ghostTile);
    this.refreshUi();
  }

  private refreshUi(): void {
    const p = this.sim.world.player;
    const selected = this.sim.selectedBuilding();
    const hotbar = HOTBAR_BUILDINGS.map((b, i) => {
      const mark = i === p.selectedHotbarIndex ? '>' : ' ';
      return `${mark}${i + 1}:${shortName(b)}`;
    }).join('  ');

    this.uiText.setText(
      [
        `Tick ${this.sim.world.tick} (60 UPS)  Zoom ${this.cameras.main.zoom.toFixed(2)}`,
        `Build: ${selected ?? 'none'}  Dir: ${p.buildDirection}`,
        hotbar,
        `Inv: ${inventorySummary(p.inventory)}`,
        `Cursor: ${this.sim.inspectTile(this.pointerTile.x, this.pointerTile.y)}`,
      ].join('\n'),
    );

    if (this.lastStatus) {
      this.statusText.setText(this.lastStatus).setVisible(true);
    } else {
      this.statusText.setVisible(false);
    }
    this.helpText.setY(this.scale.height - 120);
  }
}

function shortName(id: string): string {
  return id
    .replace('burner-mining-drill', 'drill')
    .replace('stone-furnace', 'furnace')
    .replace('transport-belt', 'belt')
    .replace('burner-inserter', 'inserter')
    .replace('wooden-chest', 'chest');
}
