/**
 * תוספת של Claude: סוכן שבודק אישורי מחלה ומחזיר לראש הצוות רק את מה שרלוונטי לו.
 *
 * Gemini קורא את המסמך ומחזיר רשימה סגורה של שדות: האם זה אישור מחלה, השם שעליו, התאריכים,
 * מי הנפיק אותו והאם יש חתימה או חותמת. אין בתשובה שדה לאבחנה או לפרט רפואי, והשרת מקבל רק את
 * השדות האלה (zod מסנן כל דבר אחר) — כך שגם אם המודל "יתבלבל", מידע רפואי לא נשמר ולא מוצג.
 * את ההשוואה לבקשת העובד (תאריכים, שם) עושה השרת עצמו, בקוד, ולא המודל.
 */
import { dbToKey } from '../../common/dates';
import { prisma } from '../../common/prisma';
import { z } from '../../common/zod';
import { env } from '../../config/env';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const shortText = z.string().trim().max(80).nullable().catch(null);
const dateOrNull = z.string().regex(DATE).nullable().catch(null);

/** Exactly the fields the leader may see. Anything else the model returns is dropped here. */
const extractedSchema = z.object({
  readable: z.boolean(),
  isSickNote: z.boolean(),
  nameOnDocument: shortText,
  fromDate: dateOrNull,
  toDate: dateOrNull,
  issueDate: dateOrNull,
  issuerName: shortText,
  hasSignatureOrStamp: z.boolean(),
});

export type ExtractedFields = z.infer<typeof extractedSchema>;

export type AiCheck =
  | { status: 'PENDING' }
  | { status: 'FAILED' }
  | (Omit<ExtractedFields, 'readable'> & {
      status: 'DONE';
      readable: boolean;
      nameMatches: boolean | null;
      coversRequestedDates: boolean | null;
      findings: string[];
      checkedAt: string;
    });

type Extractor = (file: { data: Buffer; mimeType: string }) => Promise<ExtractedFields>;

const INSTRUCTIONS = `You check a document that an employee uploaded as a sick note (אישור מחלה), for their team leader.
Return ONLY the requested JSON fields. Never write a diagnosis, symptoms, medications, test results, medical codes or any other
medical detail — not in any field. The team leader is not allowed to know them.
- readable: false if the image or PDF cannot be read.
- isSickNote: true only for a medical certificate of absence from work issued by a doctor, clinic or hospital.
- nameOnDocument: the patient's full name as written, or null.
- fromDate / toDate: the absence period the document approves, as YYYY-MM-DD, or null.
- issueDate: the date the document was issued, as YYYY-MM-DD, or null.
- issuerName: only the name of the clinic, hospital or health fund (for example "כללית", "מכבי"), not the doctor's notes. Or null.
- hasSignatureOrStamp: true if a signature, doctor stamp or digital signature appears.`;

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    readable: { type: 'BOOLEAN' },
    isSickNote: { type: 'BOOLEAN' },
    nameOnDocument: { type: 'STRING', nullable: true },
    fromDate: { type: 'STRING', nullable: true },
    toDate: { type: 'STRING', nullable: true },
    issueDate: { type: 'STRING', nullable: true },
    issuerName: { type: 'STRING', nullable: true },
    hasSignatureOrStamp: { type: 'BOOLEAN' },
  },
  required: [
    'readable',
    'isSickNote',
    'nameOnDocument',
    'fromDate',
    'toDate',
    'issueDate',
    'issuerName',
    'hasSignatureOrStamp',
  ],
};

const geminiExtractor: Extractor = async ({ data, mimeType }) => {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${env.SICK_NOTE_MODEL}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GOOGLE_API_KEY! },
      signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: INSTRUCTIONS }] },
        contents: [
          {
            role: 'user',
            parts: [{ inlineData: { mimeType, data: data.toString('base64') } }, { text: 'Extract the fields.' }],
          },
        ],
        generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA },
      }),
    },
  );
  if (!response.ok) throw new Error(`Gemini answered ${response.status}`);
  const body = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  return parseModelAnswer(text);
};

/** The model's JSON, reduced to the allowed fields. Exported for tests. */
export function parseModelAnswer(text: string): ExtractedFields {
  return extractedSchema.parse(JSON.parse(text));
}

let extractor: Extractor | null = env.GOOGLE_API_KEY ? geminiExtractor : null;

/** Tests check the flow without calling Gemini. */
export function useTestExtractor(fake: Extractor | null) {
  extractor = fake;
}

export function sickNoteCheckEnabled(): boolean {
  return extractor !== null;
}

/** Letters only, no niqqud or punctuation, so "יוסי  לוי" and "לוי, יוסי" compare equal. */
function nameWords(name: string): string[] {
  return name
    .normalize('NFKD')
    .replace(/[\u0591-\u05C7]/g, '')
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter((w) => w.length > 1);
}

/** null when the names are written in different alphabets and cannot be compared. */
export function namesMatch(employeeName: string, nameOnDocument: string | null): boolean | null {
  if (!nameOnDocument) return null;
  const hebrew = (s: string) => /[\u05D0-\u05EA]/.test(s);
  if (hebrew(employeeName) !== hebrew(nameOnDocument)) return null;
  const onDocument = new Set(nameWords(nameOnDocument));
  const words = nameWords(employeeName);
  return words.length > 0 && words.every((w) => onDocument.has(w));
}

const label = (key: string) => key.split('-').reverse().join('/');

/** The leader-facing result: the extracted fields plus checks computed here, in code. */
export function buildCheck(
  fields: ExtractedFields,
  request: { employeeName: string; fromDate: string; toDate: string },
  at: Date,
): AiCheck {
  const nameMatches = namesMatch(request.employeeName, fields.nameOnDocument);
  const hasDates = Boolean(fields.fromDate && fields.toDate);
  const coversRequestedDates = hasDates
    ? fields.fromDate! <= request.fromDate && fields.toDate! >= request.toDate
    : null;

  const findings: string[] = [];
  if (!fields.readable) findings.push('המסמך לא קריא — יש לעיין בו ידנית');
  else {
    if (!fields.isSickNote) findings.push('המסמך לא נראה כמו אישור מחלה');
    if (!hasDates) findings.push('לא נמצאו במסמך תאריכי היעדרות');
    if (coversRequestedDates === false) {
      findings.push(
        `התאריכים במסמך (${label(fields.fromDate!)}–${label(fields.toDate!)}) לא מכסים את כל הימים שהעובד ביקש (${label(request.fromDate)}–${label(request.toDate)})`,
      );
    }
    if (nameMatches === false) findings.push(`השם במסמך ("${fields.nameOnDocument}") שונה משם העובד`);
    if (!fields.hasSignatureOrStamp) findings.push('לא נמצאה חתימה או חותמת');
    if (fields.issueDate && fields.fromDate && fields.issueDate > fields.fromDate) {
      findings.push(`האישור הונפק ב־${label(fields.issueDate)}, אחרי תחילת ההיעדרות`);
    }
  }
  return { status: 'DONE', ...fields, nameMatches, coversRequestedDates, findings, checkedAt: at.toISOString() };
}

/** Runs the check for one sick note and saves the result. Never throws: a failed check only means "check it yourself". */
export async function checkSickNote(id: number): Promise<void> {
  if (!extractor) return;
  const note = await prisma.sickNote.findUnique({
    where: { id },
    select: { fileData: true, mimeType: true, fromDate: true, toDate: true, user: { select: { name: true } } },
  });
  if (!note) return;
  let result: AiCheck;
  try {
    const fields = await extractor({ data: Buffer.from(note.fileData), mimeType: note.mimeType });
    result = buildCheck(
      fields,
      { employeeName: note.user.name, fromDate: dbToKey(note.fromDate), toDate: dbToKey(note.toDate) },
      new Date(),
    );
  } catch (err) {
    console.error(`Sick note ${id} check failed:`, (err as Error).message);
    result = { status: 'FAILED' };
  }
  await prisma.sickNote.updateMany({ where: { id }, data: { aiCheck: result } });
}
