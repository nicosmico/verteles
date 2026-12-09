import { describe, expect, it } from 'vitest';
import { checkChileSanity } from './chileSanity';

const report = (canales: number, tablaSinFuentes: string[] = []) => ({ canales, tablaSinFuentes });

describe('checkChileSanity', () => {
  it('passes a run that keeps its Channels and leaves no Channel of the table without Sources', () => {
    expect(checkChileSanity(report(261), 261)).toEqual({ ok: true, problems: [] });
    expect(checkChileSanity(report(300), 261).ok).toBe(true);
  });

  it('passes a drop of exactly 20 % and fails anything below it', () => {
    expect(checkChileSanity(report(80), 100).ok).toBe(true);

    const result = checkChileSanity(report(79), 100);
    expect(result.ok).toBe(false);
    expect(result.problems).toHaveLength(1);
    expect(result.problems[0]).toContain('79');
    expect(result.problems[0]).toContain('100');
  });

  it('does not compare with a previous run on the first run', () => {
    expect(checkChileSanity(report(5), null).ok).toBe(true);
  });

  it('ignores a previous count of zero', () => {
    expect(checkChileSanity(report(5), 0).ok).toBe(true);
  });

  it('fails an empty Lista even when there is nothing to compare with', () => {
    expect(checkChileSanity(report(0), null).ok).toBe(false);
    expect(checkChileSanity(report(0), 261).problems).toHaveLength(1);
  });

  it('fails when a Channel of the table has no Sources, naming it', () => {
    const result = checkChileSanity(report(261, ['mega [cl]', 'tvn [cl]']), 261);

    expect(result.ok).toBe(false);
    expect(result.problems[0]).toContain('mega [cl]');
    expect(result.problems[0]).toContain('tvn [cl]');
  });

  it('reports every problem at once', () => {
    expect(checkChileSanity(report(10, ['mega [cl]']), 261).problems).toHaveLength(2);
  });
});
