import type { Response } from 'express';

/**
 * תוספת של Claude: שליחת קובץ להורדה. שם הקובץ באנגלית, כי שם בעברית בכותרת דורש קידוד מיוחד
 * ולא כל דפדפן ותוכנה מציגים אותו נכון.
 */
export function sendDownload(res: Response, body: Buffer, filename: string, contentType: string): void {
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(body);
}
