// תוספת של Claude: בדיקות לסוכן אישורי המחלה — בלי רשת ובלי מסד נתונים
import { describe, expect, it } from 'vitest';
import {
  buildCheck,
  namesMatch,
  parseModelAnswer,
  type ExtractedFields,
} from '../../src/modules/sick-notes/sick-notes.checker';

const fields = (over: Partial<ExtractedFields> = {}): ExtractedFields => ({
  readable: true,
  isSickNote: true,
  nameOnDocument: 'יוסי לוי',
  fromDate: '2030-01-07',
  toDate: '2030-01-08',
  issueDate: '2030-01-07',
  issuerName: 'כללית',
  hasSignatureOrStamp: true,
  ...over,
});
const request = { employeeName: 'יוסי לוי', fromDate: '2030-01-07', toDate: '2030-01-08' };
const at = new Date('2030-01-08T10:00:00Z');

describe('sick note check', () => {
  it('drops every field that is not on the allowed list — a diagnosis never gets through', () => {
    const parsed = parseModelAnswer(
      JSON.stringify({ ...fields(), diagnosis: 'שפעת', medications: ['אקמול'], notes: 'חום גבוה' }),
    );
    expect(Object.keys(parsed).sort()).toEqual([
      'fromDate',
      'hasSignatureOrStamp',
      'isSickNote',
      'issueDate',
      'issuerName',
      'nameOnDocument',
      'readable',
      'toDate',
    ]);
    expect(JSON.stringify(parsed)).not.toContain('שפעת');
  });

  it('treats malformed dates and over-long text as missing', () => {
    const parsed = parseModelAnswer(JSON.stringify({ ...fields(), fromDate: '7.1.2030', issuerName: 'א'.repeat(300) }));
    expect(parsed.fromDate).toBeNull();
    expect(parsed.issuerName).toBeNull();
  });

  it('has no findings when everything matches', () => {
    expect(buildCheck(fields(), request, at)).toMatchObject({
      status: 'DONE',
      nameMatches: true,
      coversRequestedDates: true,
      findings: [],
    });
  });

  it('flags dates that do not cover the request, another name, no signature and a late issue date', () => {
    const check = buildCheck(
      fields({ toDate: '2030-01-07', nameOnDocument: 'דני כהן', hasSignatureOrStamp: false, issueDate: '2030-01-09' }),
      request,
      at,
    );
    expect(check.status === 'DONE' && check.findings).toEqual([
      'התאריכים במסמך (07/01/2030–07/01/2030) לא מכסים את כל הימים שהעובד ביקש (07/01/2030–08/01/2030)',
      'השם במסמך ("דני כהן") שונה משם העובד',
      'לא נמצאה חתימה או חותמת',
      'האישור הונפק ב־09/01/2030, אחרי תחילת ההיעדרות',
    ]);
  });

  it('says only "unreadable" for a document it cannot read', () => {
    const check = buildCheck(fields({ readable: false, isSickNote: false, fromDate: null, toDate: null }), request, at);
    expect(check.status === 'DONE' && check.findings).toEqual(['המסמך לא קריא — יש לעיין בו ידנית']);
  });

  it('compares names regardless of order, spaces and niqqud, and not across alphabets', () => {
    expect(namesMatch('יוסי לוי', 'לוי, יוסי')).toBe(true);
    expect(namesMatch('יוסי לוי', 'יוֹסִי  לֵוִי')).toBe(true);
    expect(namesMatch('יוסי לוי', 'יוסי כהן')).toBe(false);
    expect(namesMatch('יוסי לוי', 'Yossi Levi')).toBeNull();
    expect(namesMatch('יוסי לוי', null)).toBeNull();
  });
});
