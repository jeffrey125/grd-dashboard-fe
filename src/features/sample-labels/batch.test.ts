import { describe, expect, it } from 'vitest';
import {
  assign,
  copies,
  type Entry,
  labelPdfFilename,
  makeBatch,
  sequential,
  updateRows,
} from './batch';

const ginger: Entry = {
  sampleNumber: '15483',
  ingredientId: 'ginger',
  ingredient: 'Ginger',
  original: 'Ginger',
  quantity: 3,
};
const garlic: Entry = {
  sampleNumber: '15484',
  ingredientId: 'garlic',
  ingredient: 'Garlic',
  original: 'Garlic',
  quantity: 1,
};

describe('label PDF filenames', () => {
  it('keeps first-seen order across ingredients and copies', () => {
    const rows = [garlic, ginger, { ...ginger, sampleNumber: garlic.sampleNumber }];
    expect(labelPdfFilename(rows)).toBe('AveryLabel_GRDSample_15484_15483.pdf');
  });

  it('keeps whole numbers and counts omitted samples for a full batch', () => {
    const rows = Array.from({ length: 1000 }, (_, index) => ({
      ...garlic,
      sampleNumber: String(10000 + index),
    }));
    const filename = labelPdfFilename(rows);
    const included = rows.slice(0, 34).map((row) => row.sampleNumber);
    expect(filename).toBe(`AveryLabel_GRDSample_${included.join('_')}_plus966.pdf`);
    expect(filename.length).toBeLessThanOrEqual(240);
  });
});

describe('custom label placements', () => {
  it('removes the last assignment first and preserves the other ingredient when quantity decreases', () => {
    const store = makeBatch(),
      rows = [ginger, garlic];
    updateRows(store, rows);
    store.setState({ custom: true, slots: sequential(rows, 4) });
    const first = copies(rows)[0];
    if (!first) throw new Error('Missing fixture label');
    assign(store, first.key, 9);
    updateRows(store, [{ ...ginger, quantity: 2 }, garlic]);
    const positions = Object.values(store.getState().slots).sort((a, b) => a - b);
    expect(positions).toEqual([4, 5, 6]);
    updateRows(store, [{ ...ginger, quantity: 4 }, garlic]);
    expect(Object.values(store.getState().slots).sort((a, b) => a - b)).toEqual(positions);
  });
  it('leaves an existing batch intact if a merge exceeds the print limit', () => {
    const store = makeBatch();
    updateRows(store, [ginger]);
    expect(() => updateRows(store, [{ ...ginger, quantity: 1001 }])).toThrow();
    expect(store.getState().rows).toEqual([ginger]);
  });
});
