import { getItem } from '../data/items';
import type { Inventory, ItemStack } from '../types';

export function createInventory(slots: number): Inventory {
  return { slots: Array.from({ length: slots }, () => null) };
}

export function cloneStack(stack: ItemStack): ItemStack {
  return { itemId: stack.itemId, count: stack.count };
}

/** Try to insert items; returns leftover count. */
export function insertItem(
  inventory: Inventory,
  itemId: string,
  count: number,
): number {
  if (count <= 0) return 0;
  const stackSize = getItem(itemId).stackSize;
  let remaining = count;

  for (const slot of inventory.slots) {
    if (slot && slot.itemId === itemId && slot.count < stackSize) {
      const space = stackSize - slot.count;
      const moved = Math.min(space, remaining);
      slot.count += moved;
      remaining -= moved;
      if (remaining === 0) return 0;
    }
  }

  for (let i = 0; i < inventory.slots.length; i++) {
    if (inventory.slots[i] === null) {
      const moved = Math.min(stackSize, remaining);
      inventory.slots[i] = { itemId, count: moved };
      remaining -= moved;
      if (remaining === 0) return 0;
    }
  }

  return remaining;
}

export function canInsert(inventory: Inventory, itemId: string, count = 1): boolean {
  const leftover = insertItem(
    { slots: inventory.slots.map((s) => (s ? cloneStack(s) : null)) },
    itemId,
    count,
  );
  return leftover === 0;
}

export function removeItem(
  inventory: Inventory,
  itemId: string,
  count: number,
): number {
  let remaining = count;
  for (let i = inventory.slots.length - 1; i >= 0; i--) {
    const slot = inventory.slots[i];
    if (!slot || slot.itemId !== itemId) continue;
    const taken = Math.min(slot.count, remaining);
    slot.count -= taken;
    remaining -= taken;
    if (slot.count === 0) inventory.slots[i] = null;
    if (remaining === 0) break;
  }
  return count - remaining;
}

export function countItem(inventory: Inventory, itemId: string): number {
  let total = 0;
  for (const slot of inventory.slots) {
    if (slot?.itemId === itemId) total += slot.count;
  }
  return total;
}

export function findFirstItem(inventory: Inventory): ItemStack | null {
  for (const slot of inventory.slots) {
    if (slot && slot.count > 0) return slot;
  }
  return null;
}

export function takeOne(inventory: Inventory, itemId?: string): ItemStack | null {
  for (let i = 0; i < inventory.slots.length; i++) {
    const slot = inventory.slots[i];
    if (!slot || slot.count <= 0) continue;
    if (itemId && slot.itemId !== itemId) continue;
    const taken: ItemStack = { itemId: slot.itemId, count: 1 };
    slot.count -= 1;
    if (slot.count === 0) inventory.slots[i] = null;
    return taken;
  }
  return null;
}

export function inventorySummary(inventory: Inventory): string {
  const parts: string[] = [];
  for (const slot of inventory.slots) {
    if (slot) parts.push(`${slot.itemId}×${slot.count}`);
  }
  return parts.length ? parts.join(', ') : 'empty';
}
