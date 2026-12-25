import { describe, expect, it } from 'vitest';
import { emptyTally, mergeTally, type Tally } from './tally';

const tally = (ordenes: number[], electors = 350): Tally => ({
  ...emptyTally(),
  electors,
  entries: ordenes.map((orden) => ({ orden, at: orden })),
});

describe('mergeTally', () => {
  it('keeps both sides’ additions, newest first', () => {
    expect(mergeTally(tally([1]), tally([4, 2, 1]), tally([3, 1]))).toEqual(
      tally([4, 3, 2, 1]),
    );
  });

  it('keeps both sides’ removals', () => {
    expect(mergeTally(tally([3, 2, 1]), tally([3, 2]), tally([3, 1]))).toEqual(
      tally([3]),
    );
  });

  it('does not duplicate a number both sides added', () => {
    expect(mergeTally(tally([]), tally([1]), tally([1]))).toEqual(tally([1]));
  });

  it('keeps votes added elsewhere during an unsaved new day', () => {
    expect(mergeTally(tally([2, 1]), tally([]), tally([3, 2, 1]))).toEqual(
      tally([3]),
    );
  });

  it('takes the total from the side that changed it', () => {
    const base = tally([], 350);

    expect(mergeTally(base, base, tally([], 300)).electors).toBe(300);
    expect(mergeTally(base, tally([], 400), base).electors).toBe(400);
  });

  it('never leaves the total below a merged number', () => {
    expect(mergeTally(tally([]), tally([], 100), tally([200])).electors).toBe(
      200,
    );
  });
});
