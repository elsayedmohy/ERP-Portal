import { axisTicks } from './chart-axis';

describe('axisTicks', () => {
  it('uses round steps from zero up to at least the highest value', () => {
    expect(axisTicks([0, 87_300, 12_000])).toEqual([100_000, 80_000, 60_000, 40_000, 20_000, 0]);
    expect(axisTicks([106])).toEqual([125, 100, 75, 50, 25, 0]);
    expect(axisTicks([728])).toEqual([800, 600, 400, 200, 0]);
  });

  it('goes below zero when a month was credited more than it sold', () => {
    expect(axisTicks([3_000, -900])).toEqual([3_000, 2_000, 1_000, 0, -1_000]);
    expect(axisTicks([-900, 0])).toEqual([0, -200, -400, -600, -800, -1_000]);
  });

  it('has only zero when nothing was sold', () => {
    expect(axisTicks([0, 0])).toEqual([0]);
  });
});
