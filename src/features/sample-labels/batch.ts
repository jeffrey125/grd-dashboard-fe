import { createStore } from 'zustand/vanilla';

export interface Entry {
  sampleNumber: string;
  ingredientId: string;
  ingredient: string;
  original: string;
  quantity: number;
}

export function labelPdfFilename(rows: readonly Entry[]) {
  const numbers = new Set(rows.map((row) => row.sampleNumber));
  let stem = `AveryLabel_GRDSample_${[...numbers].join('_')}`;
  let suffix = '.pdf';
  let omitted = 0;

  // Keep complete sample numbers and leave space for browser-added copy suffixes.
  while (stem.length + suffix.length > 240) {
    stem = stem.slice(0, stem.lastIndexOf('_'));
    omitted += 1;
    suffix = `_plus${omitted}.pdf`;
  }

  return stem + suffix;
}

export const entryKey = (row: Entry) => `${row.sampleNumber}-${row.ingredientId}`;
const copyKey = (row: Entry, copy: number) => `${entryKey(row)}/${copy}`;
export const copies = (rows: Entry[]) =>
  rows.flatMap((row) =>
    Array.from({ length: row.quantity }, (_, i) => ({
      row,
      key: copyKey(row, i + 1),
      copy: i + 1,
    })),
  );
export type Slots = Record<string, number>;
export function sequential(rows: Entry[], start: number): Slots {
  return Object.fromEntries(copies(rows).map(({ key }, index) => [key, start - 1 + index]));
}

export function makeBatch() {
  return createStore(() => ({
    rows: [] as Entry[],
    custom: false,
    start: 1,
    slots: {} as Slots,
    sheets: 1,
    undo: [] as Slots[],
  }));
}
export type BatchStore = ReturnType<typeof makeBatch>;

export function updateRows(store: BatchStore, rows: Entry[]) {
  if (
    rows.some((r) => !Number.isSafeInteger(r.quantity) || r.quantity < 1) ||
    rows.reduce((n, r) => n + r.quantity, 0) > 1000
  )
    throw new Error('Choose whole quantities totaling 1–1000 labels.');
  const previous = store.getState();
  const slots: Slots = {};
  // Keep earlier assignments first, including after a copy is moved to a new slot.
  for (const row of rows) {
    const oldRow = previous.rows.find((r) => entryKey(r) === entryKey(row));
    if (!oldRow) continue;
    const priorKeys = new Set(copies([oldRow]).map((c) => c.key));
    const kept = Object.entries(previous.slots)
      .filter(([key]) => priorKeys.has(key))
      .slice(0, row.quantity);
    const freeKeys = copies([row])
      .map((c) => c.key)
      .filter((key) => !kept.some(([old]) => old === key));
    for (const [key, slot] of kept) {
      const retainedKey = Number(key.split('/').at(-1)) <= row.quantity ? key : freeKeys.shift();
      if (retainedKey) slots[retainedKey] = slot;
    }
  }
  store.setState({ rows, slots, undo: [] });
}

export function assign(store: BatchStore, key: string, slot: number) {
  const state = store.getState();
  if (Object.values(state.slots).includes(slot)) return;
  const next = { ...state.slots };
  delete next[key];
  next[key] = slot;
  store.setState({ slots: next, undo: [...state.undo.slice(-99), state.slots] });
}
