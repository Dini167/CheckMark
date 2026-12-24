// תוספת של Claude
import { describe, expect, it } from 'vitest';
import { safeText, toCsv, type PayrollRow } from '../../src/modules/salary/salary.export';

const row = (over: Partial<PayrollRow> = {}): PayrollRow => ({
  team: 'פיתוח',
  name: 'יוסי לוי',
  email: 'yossi@x.com',
  role: 'עובד',
  hourlyRate: 40,
  regularHours: 8.6,
  overtime125Hours: 1.4,
  overtime150Hours: 0,
  restDayHours: 0,
  vacationDays: 1,
  reserveDutyDays: 0,
  unpaidLeaveDays: 0,
  sickDays: 2,
  basePay: 344,
  overtimePay: 70,
  restDayPay: 0,
  bonus: 0,
  total: 414,
  ...over,
});

describe('payroll export — CSV', () => {
  it('starts with a BOM so Excel reads Hebrew, and has a header and one line per employee', () => {
    const csv = toCsv([row()]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).trim().split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('שם העובד');
    expect(lines[1]).toBe('פיתוח,יוסי לוי,yossi@x.com,עובד,40,8.6,1.4,0,0,1,0,0,2,344,70,0,0,414');
  });

  it('quotes commas and quotes, and leaves an empty cell for a missing rate', () => {
    const line = toCsv([row({ name: 'כהן, "דני"', hourlyRate: null })]).slice(1).trim().split('\r\n')[1]!;
    expect(line).toContain('"כהן, ""דני"""');
    expect(line.split(',')[5]).toBe(''); // hourly rate (after the quoted name, which holds one comma)
  });

  it('neutralizes text that Excel would run as a formula', () => {
    expect(safeText('=HYPERLINK("http://evil")')).toBe('\'=HYPERLINK("http://evil")');
    expect(safeText('+972')).toBe("'+972");
    expect(safeText('-1')).toBe("'-1");
    expect(safeText('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(safeText('נועה')).toBe('נועה');
  });
});
