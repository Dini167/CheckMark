import type { Prisma } from '@prisma/client';
import type { AuthUser } from './auth';
import { prisma } from './prisma';

/**
 * תוספת של Claude: יומן שינויים — מי שינה מה ומתי.
 * לפי תיקון 24 לחוק הגנת השכר, כשאין רישום נוכחות מסודר חובת ההוכחה עוברת למעסיק,
 * ולכן כל שינוי בנוכחות ובשכר נרשם, ואי אפשר למחוק את היומן דרך המערכת.
 */
export interface AuditEntry {
  actor: Pick<AuthUser, 'id' | 'name' | 'teamId' | 'organizationId'> | null;
  action: string;
  entityType: string;
  entityId?: number;
  details?: Prisma.InputJsonValue;
  /** Defaults to the actor's team and organization. */
  teamId?: number | null;
  organizationId?: number | null;
}

export async function audit(entry: AuditEntry, db: Prisma.TransactionClient = prisma): Promise<void> {
  await db.auditLog.create({
    data: {
      organizationId: entry.organizationId !== undefined ? entry.organizationId : (entry.actor?.organizationId ?? null),
      teamId: entry.teamId !== undefined ? entry.teamId : (entry.actor?.teamId ?? null),
      actorId: entry.actor?.id ?? null,
      actorName: entry.actor?.name ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      ...(entry.details !== undefined ? { details: entry.details } : {}),
    },
  });
}

export const AUDIT_LABELS: Record<string, string> = {
  ORGANIZATION_CREATED: 'פתיחת הארגון',
  ORGANIZATION_UPDATED: 'שינוי הגדרות הארגון',
  INVITATION_CREATED: 'שליחת הזמנה',
  INVITATION_REVOKED: 'ביטול הזמנה',
  INVITATION_ACCEPTED: 'הצטרפות בהזמנה',
  CORRECTION_SELF_APPLIED: 'תיקון שעות עצמי',
  CORRECTION_REQUESTED: 'בקשת תיקון שעות',
  CORRECTION_APPROVED: 'אישור תיקון שעות',
  CORRECTION_REJECTED: 'דחיית תיקון שעות',
  SICK_NOTE_SUBMITTED: 'הגשת אישור מחלה',
  SICK_NOTE_APPROVED: 'אישור מחלה אושר',
  SICK_NOTE_REJECTED: 'אישור מחלה נדחה',
  HOURLY_RATE_CHANGED: 'שינוי שכר שעתי',
  LEAVE_REQUESTED: 'בקשת היעדרות',
  LEAVE_CANCELLED: 'ביטול בקשת היעדרות',
  LEAVE_APPROVED: 'אישור היעדרות',
  LEAVE_REJECTED: 'דחיית היעדרות',
  VACATION_ENTITLEMENT_CHANGED: 'שינוי מכסת חופשה',
  SSO_LINKED: 'חיבור חשבון Google/Microsoft',
  SSO_UNLINKED: 'ניתוק חשבון Google/Microsoft',
  MONTH_LOCKED: 'נעילת חודש שכר',
  PASSWORD_RESET: 'איפוס סיסמה',
  PASSWORD_CHANGED: 'החלפת סיסמה',
  TWO_FACTOR_ENABLED: 'הפעלת אימות דו־שלבי',
  TWO_FACTOR_DISABLED: 'כיבוי אימות דו־שלבי',
};

/** A page of log entries, newest first. `before` is the id of the last entry of the previous page. */
export async function listAudit(where: Prisma.AuditLogWhereInput, before?: number, limit = 50) {
  const rows = await prisma.auditLog.findMany({
    where: { ...where, ...(before ? { id: { lt: before } } : {}) },
    orderBy: { id: 'desc' },
    take: limit,
  });
  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    actionLabel: AUDIT_LABELS[r.action] ?? r.action,
    entityType: r.entityType,
    entityId: r.entityId,
    actor: r.actorId ? { id: r.actorId, name: r.actorName ?? '' } : null,
    details: r.details,
    createdAt: r.createdAt.toISOString(),
  }));
}
