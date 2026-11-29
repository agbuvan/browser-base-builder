# Browser Base Builder

Phase 1 Factorio-style factory builder in **Phaser 4 + TypeScript**.

Mine ore with burner drills, move it on yellow belts, feed stone furnaces with burner inserters, smelt plates, and store them in wooden chests.

## Run

```bash
npm install
npm run dev
```

Open the printed local URL (default `http://127.0.0.1:5173`).

```bash
npm run build   # production build → dist/
```

## Controls

### Desktop

| Input | Action |
|-------|--------|
| WASD / Arrows | Pan camera |
| Scroll wheel | Zoom |
| Middle mouse drag | Pan camera |
| 1–5 | Select hotbar (drill, furnace, belt, inserter, chest) |
| R | Rotate build direction |
| LMB | Place building (drag for belts) |
| RMB | Inspect tile / building |
| F | Insert coal into hovered burner machine / furnace |
| G | Insert iron ore into hovered furnace / chest |
| T | Take item from hovered building output / chest |
| B / I | Build / Info mode (also via HUD buttons) |

### Touch / mobile

| Input | Action |
|-------|--------|
| One-finger drag | Pan camera |
| Tap | Place (Build mode) or inspect (Info mode) |
| Long-press + drag | Paint belts |
| Pinch | Zoom |
| HUD +/− | Zoom |
| HUD hotbar | Select building 1–5 |
| HUD Rot / Coal / Ore / Take | Rotate, insert fuel/ore, take items |
| HUD Build / Info | Switch tap action |

## What works (Phase 1)

- Seeded chunk world with grass/dirt/water and iron / copper / coal / stone patches near spawn
- Water is unbuildable
- Player inventory with Factorio-like stack sizes
- Burner mining drill (2×2, fuel, depletion, output to belt or chest)
- Stone furnace (ore + fuel → plates, 3.2s recipes)
- Yellow transport belts: two lanes, position 0–1, 1.875 tiles/s, spacing/compression, 60 UPS
- Burner inserter with real swing timing (~50 ticks each way)
- Wooden chests
- Simulation is pure data/systems; Phaser only renders and takes input
- Deterministic after world gen (seed `42`)

## Project layout

```
src/
├── data/           # items, recipes, buildings
├── simulation/     # 60 UPS loop, systems, world
├── rendering/      # Phaser draw helpers
├── scenes/         # GameScene
└── types.ts
```
