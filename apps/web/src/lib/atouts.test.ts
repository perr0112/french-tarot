import { describe, expect, it } from 'vitest';
import { atoutsProblem } from './atouts';

describe('tarot.atouts', () => {
  it.each([
    [3, 21],
    [4, 18],
    [5, 15],
  ] as const)('at %i players, allows up to %i trumps and says so above', (players, max) => {
    expect(atoutsProblem(max, 'code', players)).toBeNull();
    expect(atoutsProblem(max + 1, 'code', players)).toContain(`${max} atouts au plus`);
  });

  it('explains itself when a number or the code is missing', () => {
    expect(atoutsProblem(Number('code'), 12, 4)).toContain('Utilisation');
    expect(atoutsProblem(12, undefined, 4)).toContain('Utilisation');
    expect(atoutsProblem(-1, 'code', 4)).toContain('Utilisation');
  });
});
