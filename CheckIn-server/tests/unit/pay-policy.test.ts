import { describe, expect, it } from 'vitest';
import { classifyMinutes, DEFAULT_PAY_POLICY, type PayPolicy } from '../../src/modules/salary/pay-policy';

// 2030-01-06 is a Sunday. The week: Sun 06 … Thu 10, Fri 11, Sat 12.
const SUN = '2030-01-06';
const MON = '2030-01-07';
const TUE = '2030-01-08';
const WED = '2030-01-09';
const THU = '2030-01-10';
const FRI = '2030-01-11';
const SAT = '2030-01-12';
const h = (hours: number) => Math.round(hours * 60);
const days = (entries: [string, number][]) => new Map(entries.map(([d, hours]) => [d, h(hours)]));
const inHours = (b: ReturnType<typeof classifyMinutes>) => ({
  regular: b.regular / 60,
  ot125: b.overtimeFirstTwoHours / 60,
  ot150: b.overtimeAfterTwoHours / 60,
  rest: b.restDay / 60,
});

describe('pay policy — private sector, 5-day week', () => {
  it('a full day is 8.6 hours; the first two overtime hours are 125%, the rest 150%', () => {
    const b = classifyMinutes(days([[SUN, 12]]));
    expect(inHours(b)).toEqual({ regular: 8.6, ot125: 2, ot150: 1.4, rest: 0 });
  });

  it('the short day (Thursday by default) is 7.6 hours', () => {
    const b = classifyMinutes(days([[THU, 8.6]]));
    expect(inHours(b)).toEqual({ regular: 7.6, ot125: 1, ot150: 0, rest: 0 });
  });

  it('Saturday and holidays are paid as rest days', () => {
    const b = classifyMinutes(days([[SAT, 5], [MON, 4]]), DEFAULT_PAY_POLICY, new Set([MON]));
    expect(inHours(b)).toEqual({ regular: 0, ot125: 0, ot150: 0, rest: 9 });
  });

  it('Friday hours after a full 42-hour week become weekly overtime', () => {
    const fullWeek: [string, number][] = [[SUN, 8.6], [MON, 8.6], [TUE, 8.6], [WED, 8.6], [THU, 7.6]];
    const b = classifyMinutes(days([...fullWeek, [FRI, 5]]));
    expect(inHours(b)).toEqual({ regular: 42, ot125: 2, ot150: 3, rest: 0 });
  });

  it('Friday hours in a short week stay regular', () => {
    const b = classifyMinutes(days([[SUN, 8], [FRI, 4]]));
    expect(inHours(b)).toEqual({ regular: 12, ot125: 0, ot150: 0, rest: 0 });
  });

  it('counts worked days and ignores empty days', () => {
    expect(classifyMinutes(days([[SUN, 3], [MON, 0]])).workedDays).toBe(1);
  });
});

describe('pay policy — public sector and settings', () => {
  it('public sector: a full day is 8 hours with no short day', () => {
    const policy: PayPolicy = { workWeek: 'PUBLIC_5', shortDay: 4 };
    const b = classifyMinutes(days([[THU, 9]]), policy);
    expect(inHours(b)).toEqual({ regular: 8, ot125: 1, ot150: 0, rest: 0 });
  });

  it('the organization can choose another short day', () => {
    const policy: PayPolicy = { workWeek: 'PRIVATE_5', shortDay: 0 };
    expect(inHours(classifyMinutes(days([[SUN, 8.6]]), policy)).ot125).toBe(1);
    expect(inHours(classifyMinutes(days([[THU, 8.6]]), policy)).ot125).toBe(0);
  });
});
