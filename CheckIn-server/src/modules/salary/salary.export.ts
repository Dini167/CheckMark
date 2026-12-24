/**
 * תוספת של Claude: ייצוא שכר חודשי לתוכנת השכר או לאקסל.
 *
 * מייצאים רק חודש נעול: הנתונים נלקחים מצילום השכר שנשמר בנעילה, ולכן הקובץ תמיד זהה למה שאושר.
 */
import ExcelJS from 'exceljs';
import { parseMonthKey } from '../../common/dates';
import { prisma } from '../../common/prisma';

export const EXPORT_FORMATS = ['xlsx', 'csv'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export interface PayrollRow {
  team: string;
  name: string;
  email: string;
  role: string;
  hourlyRate: number | null;
  regularHours: number;
  overtime125Hours: number;
  overtime150Hours: number;
  restDayHours: number;
  vacationDays: number;
  reserveDutyDays: number;
  unpaidLeaveDays: number;
  sickDays: number;
  basePay: number;
  overtimePay: number;
  restDayPay: number;
  bonus: number;
  total: number;
}

const ROLE_NAMES: Record<string, string> = { EMPLOYEE: 'עובד', TEAM_LEADER: 'ראש צוות', ORG_ADMIN: 'מנהל ארגון' };

const NUMBER_FORMATS = { text: '@', hours: '0.00', days: '0', money: '#,##0.00 ₪' } as const;

/** Column order, Hebrew headers and the value type of every column. */
const COLUMNS: { key: keyof PayrollRow; header: string; kind: 'text' | 'hours' | 'days' | 'money' }[] = [
  { key: 'team', header: 'צוות', kind: 'text' },
  { key: 'name', header: 'שם העובד', kind: 'text' },
  { key: 'email', header: 'אימייל', kind: 'text' },
  { key: 'role', header: 'תפקיד', kind: 'text' },
  { key: 'hourlyRate', header: 'שכר שעתי', kind: 'money' },
  { key: 'regularHours', header: 'שעות רגילות', kind: 'hours' },
  { key: 'overtime125Hours', header: 'שעות נוספות 125%', kind: 'hours' },
  { key: 'overtime150Hours', header: 'שעות נוספות 150%', kind: 'hours' },
  { key: 'restDayHours', header: 'שעות שבת וחג 150%', kind: 'hours' },
  { key: 'vacationDays', header: 'ימי חופשה', kind: 'days' },
  { key: 'reserveDutyDays', header: 'ימי מילואים', kind: 'days' },
  { key: 'unpaidLeaveDays', header: 'ימי חל"ת', kind: 'days' },
  { key: 'sickDays', header: 'ימי מחלה', kind: 'days' },
  { key: 'basePay', header: 'שכר בסיס', kind: 'money' },
  { key: 'overtimePay', header: 'תשלום שעות נוספות', kind: 'money' },
  { key: 'restDayPay', header: 'תשלום שבת וחג', kind: 'money' },
  { key: 'bonus', header: 'בונוס', kind: 'money' },
  { key: 'total', header: 'סה"כ לתשלום', kind: 'money' },
];

/** The locked payroll of the given teams for one month, sorted by team and then by name. */
export async function lockedPayrollRows(teamIds: number[], monthKey: string): Promise<PayrollRow[]> {
  const { year, month } = parseMonthKey(monthKey);
  const snapshots = await prisma.payrollSnapshot.findMany({
    where: { teamId: { in: teamIds }, year, month },
    include: { user: { select: { name: true, email: true, role: true } }, team: { select: { name: true } } },
  });
  const n = (d: { toNumber(): number }) => d.toNumber();
  return snapshots
    .map((s) => ({
      team: s.team.name,
      name: s.user.name,
      email: s.user.email,
      role: ROLE_NAMES[s.user.role] ?? s.user.role,
      hourlyRate: s.hourlyRate === null ? null : n(s.hourlyRate),
      regularHours: n(s.regularHours),
      overtime125Hours: n(s.overtime125Hours),
      overtime150Hours: n(s.overtime150Hours),
      restDayHours: n(s.restDayHours),
      vacationDays: s.vacationDays,
      reserveDutyDays: s.reserveDutyDays,
      unpaidLeaveDays: s.unpaidLeaveDays,
      sickDays: s.sickDays,
      basePay: n(s.basePay),
      overtimePay: n(s.overtimePay),
      restDayPay: n(s.restDayPay),
      bonus: n(s.bonus),
      total: n(s.total),
    }))
    .sort((a, b) => a.team.localeCompare(b.team, 'he') || a.name.localeCompare(b.name, 'he'));
}

/**
 * A text cell that starts with = + - @ is run as a formula when the file is opened in Excel
 * ("CSV injection"). Such text is prefixed with an apostrophe, so it is shown as plain text.
 */
export function safeText(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function csvCell(value: string | number | null): string {
  if (value === null) return '';
  const text = typeof value === 'number' ? String(value) : safeText(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV with a UTF-8 BOM, so Excel shows Hebrew correctly. */
export function toCsv(rows: PayrollRow[]): string {
  const lines = [COLUMNS.map((c) => csvCell(c.header)), ...rows.map((row) => COLUMNS.map((c) => csvCell(row[c.key])))];
  return '\uFEFF' + lines.map((cells) => cells.join(',')).join('\r\n') + '\r\n';
}

/** An Excel sheet, right to left, with a header row and a totals row. */
export async function toXlsx(rows: PayrollRow[], title: string): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'CheckIn';
  const sheet = workbook.addWorksheet(title.slice(0, 31), { views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }] });

  sheet.columns = COLUMNS.map((c) => ({
    header: c.header,
    key: c.key,
    width: c.kind === 'text' ? (c.key === 'email' ? 28 : 18) : c.kind === 'days' ? 12 : 16,
    style: { numFmt: NUMBER_FORMATS[c.kind] },
  }));
  for (const row of rows) {
    sheet.addRow(Object.fromEntries(COLUMNS.map((c) => [c.key, typeof row[c.key] === 'string' ? safeText(row[c.key] as string) : row[c.key]])));
  }

  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };

  if (rows.length > 0) {
    const totals = sheet.addRow({ team: 'סה"כ' });
    totals.font = { bold: true };
    COLUMNS.forEach((c, i) => {
      if (c.kind === 'text' || c.key === 'hourlyRate') return;
      const letter = sheet.getColumn(i + 1).letter;
      totals.getCell(i + 1).value = { formula: `SUM(${letter}2:${letter}${rows.length + 1})` };
    });
  }

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export const CONTENT_TYPES: Record<ExportFormat, string> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv; charset=utf-8',
};

export async function renderPayroll(rows: PayrollRow[], format: ExportFormat, title: string): Promise<Buffer> {
  return format === 'csv' ? Buffer.from(toCsv(rows), 'utf8') : toXlsx(rows, title);
}
