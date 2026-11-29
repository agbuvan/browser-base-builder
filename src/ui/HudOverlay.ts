import { HOTBAR_BUILDINGS } from '../data/buildings';

export type TouchToolMode = 'build' | 'inspect';

export interface HudCallbacks {
  onHotbar: (index: number) => void;
  onRotate: () => void;
  onFuel: () => void;
  onOre: () => void;
  onTake: () => void;
  onRecipe: () => void;
  onResearch: () => void;
  onSave: () => void;
  onLoad: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onMode: (mode: TouchToolMode) => void;
}

export interface HudState {
  tick: number;
  zoom: number;
  selected: string | null;
  direction: string;
  hotbarIndex: number;
  hotbarIds: (string | null)[];
  inventory: string;
  cursor: string;
  status: string;
  mode: TouchToolMode;
  research: string;
  power: string;
}

const SHORT: Record<string, string> = {
  'burner-mining-drill': 'Drill',
  'electric-mining-drill': 'E-Drill',
  'stone-furnace': 'Furnace',
  'steel-furnace': 'Steel F.',
  'transport-belt': 'Belt',
  'fast-transport-belt': 'Red belt',
  'express-transport-belt': 'Blue belt',
  'underground-belt': 'U-Belt',
  'fast-underground-belt': 'Red U',
  'express-underground-belt': 'Blue U',
  splitter: 'Splitter',
  'fast-splitter': 'Fast split',
  'express-splitter': 'Exp split',
  'burner-inserter': 'B-Ins',
  inserter: 'Inserter',
  'fast-inserter': 'Fast ins',
  'long-handed-inserter': 'Long ins',
  'wooden-chest': 'Chest',
  'assembling-machine-1': 'Assembler',
  'small-electric-pole': 'Pole',
  boiler: 'Boiler',
  'steam-engine': 'Engine',
  lab: 'Lab',
};

export class HudOverlay {
  readonly root: HTMLElement;
  private statsEl: HTMLElement;
  private statusEl: HTMLElement;
  private cursorEl: HTMLElement;
  private invEl: HTMLElement;
  private researchEl: HTMLElement;
  private hotbarEl: HTMLElement;
  private hotbarButtons: HTMLButtonElement[] = [];
  private modeBuildBtn: HTMLButtonElement;
  private modeInspectBtn: HTMLButtonElement;
  private readonly callbacks: HudCallbacks;

  constructor(parent: HTMLElement, callbacks: HudCallbacks) {
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.className = 'hud';
    this.root.setAttribute('role', 'toolbar');
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-panel hud-stats" data-role="stats"></div>
        <div class="hud-panel hud-status" data-role="status"></div>
        <div class="hud-panel hud-cursor" data-role="cursor"></div>
        <div class="hud-panel hud-research" data-role="research"></div>
      </div>
      <div class="hud-right">
        <button type="button" class="hud-btn hud-btn--compact" data-action="zoom-in" aria-label="Zoom in">+</button>
        <button type="button" class="hud-btn hud-btn--compact" data-action="zoom-out" aria-label="Zoom out">−</button>
        <button type="button" class="hud-btn hud-btn--compact" data-action="rotate" aria-label="Rotate">Rot</button>
      </div>
      <div class="hud-bottom">
        <div class="hud-row">
          <button type="button" class="hud-btn hud-btn--wide" data-action="mode-build">Build</button>
          <button type="button" class="hud-btn hud-btn--wide" data-action="mode-inspect">Info</button>
          <button type="button" class="hud-btn hud-btn--wide" data-action="fuel">Coal</button>
          <button type="button" class="hud-btn hud-btn--wide" data-action="ore">Ore</button>
          <button type="button" class="hud-btn hud-btn--wide" data-action="take">Take</button>
          <button type="button" class="hud-btn hud-btn--wide" data-action="recipe">Recipe</button>
          <button type="button" class="hud-btn hud-btn--wide" data-action="research">Tech</button>
          <button type="button" class="hud-btn hud-btn--wide" data-action="save">Save</button>
          <button type="button" class="hud-btn hud-btn--wide" data-action="load">Load</button>
        </div>
        <div class="hud-hotbar" data-role="hotbar"></div>
        <div class="hud-panel hud-inv" data-role="inv"></div>
        <div class="hud-panel hud-hint hud-hint--desktop" data-role="hint-desktop">
          WASD pan · 1–0 hotbar · R rotate · C recipe · N research · K save · L load · LMB place · RMB inspect · F coal · G ore · T take
        </div>
        <div class="hud-panel hud-hint hud-hint--touch" data-role="hint-touch">
          Drag pan · tap build/info · Recipe/Tech/Save/Load · pinch or +/− zoom
        </div>
      </div>
    `;

    this.hotbarEl = this.root.querySelector('[data-role="hotbar"]') as HTMLElement;
    this.rebuildHotbar(HOTBAR_BUILDINGS);

    this.statsEl = this.root.querySelector('[data-role="stats"]') as HTMLElement;
    this.statusEl = this.root.querySelector('[data-role="status"]') as HTMLElement;
    this.cursorEl = this.root.querySelector('[data-role="cursor"]') as HTMLElement;
    this.invEl = this.root.querySelector('[data-role="inv"]') as HTMLElement;
    this.researchEl = this.root.querySelector(
      '[data-role="research"]',
    ) as HTMLElement;
    this.modeBuildBtn = this.root.querySelector(
      '[data-action="mode-build"]',
    ) as HTMLButtonElement;
    this.modeInspectBtn = this.root.querySelector(
      '[data-action="mode-inspect"]',
    ) as HTMLButtonElement;

    const bind = (action: string, fn: () => void) => {
      const el = this.root.querySelector(`[data-action="${action}"]`);
      el?.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        fn();
      });
    };

    bind('zoom-in', callbacks.onZoomIn);
    bind('zoom-out', callbacks.onZoomOut);
    bind('rotate', callbacks.onRotate);
    bind('fuel', callbacks.onFuel);
    bind('ore', callbacks.onOre);
    bind('take', callbacks.onTake);
    bind('recipe', callbacks.onRecipe);
    bind('research', callbacks.onResearch);
    bind('save', callbacks.onSave);
    bind('load', callbacks.onLoad);
    bind('mode-build', () => callbacks.onMode('build'));
    bind('mode-inspect', () => callbacks.onMode('inspect'));

    parent.appendChild(this.root);
  }

  private rebuildHotbar(ids: readonly string[]): void {
    this.hotbarEl.innerHTML = '';
    this.hotbarButtons = [];
    ids.forEach((id, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-btn';
      btn.dataset.hotbar = String(index);
      const slotLabel = index === 9 ? '0' : String(index + 1);
      btn.innerHTML = `<span class="slot">${slotLabel}</span><span>${SHORT[id] ?? id}</span>`;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.callbacks.onHotbar(index);
      });
      this.hotbarEl.appendChild(btn);
      this.hotbarButtons.push(btn);
    });
  }

  update(state: HudState): void {
    const ids = state.hotbarIds.filter((x): x is string => !!x);
    if (
      ids.length !== this.hotbarButtons.length ||
      ids.some((id, i) => {
        const btn = this.hotbarButtons[i];
        return btn && !btn.innerHTML.includes(SHORT[id] ?? id);
      })
    ) {
      this.rebuildHotbar(ids.length ? ids : HOTBAR_BUILDINGS);
    }

    const selectedLabel = state.selected
      ? (SHORT[state.selected] ?? state.selected)
      : 'none';
    this.statsEl.textContent = [
      `Tick ${state.tick} · Zoom ${state.zoom.toFixed(2)}`,
      `Build: ${selectedLabel} · Dir: ${state.direction} · Mode: ${state.mode}`,
      state.power,
    ].join('\n');

    if (state.status) {
      this.statusEl.textContent = state.status;
      this.statusEl.classList.add('is-visible');
    } else {
      this.statusEl.textContent = '';
      this.statusEl.classList.remove('is-visible');
    }

    this.cursorEl.textContent = state.cursor;
    this.invEl.textContent = `Inv: ${state.inventory}`;
    this.researchEl.textContent = state.research;

    this.hotbarButtons.forEach((btn, i) => {
      btn.classList.toggle('is-active', i === state.hotbarIndex);
    });
    this.modeBuildBtn.classList.toggle('is-active', state.mode === 'build');
    this.modeInspectBtn.classList.toggle('is-active', state.mode === 'inspect');
  }

  destroy(): void {
    this.root.remove();
  }
}

export function shortBuildingName(id: string): string {
  return SHORT[id] ?? id;
}
