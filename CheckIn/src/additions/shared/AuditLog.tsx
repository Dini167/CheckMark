// תוספת של Claude: יומן השינויים — מי שינה מה ומתי. נטען בדפים של 50.
import { useInfiniteQuery } from '@tanstack/react-query';
import type { AuditEntry } from '../api/types';
import { dateTimeLabel } from './format';

const PAGE_SIZE = 50;

function describe(details: unknown): string {
    if (!details || typeof details !== 'object') return '';
    return Object.entries(details as Record<string, unknown>)
        .filter(([, value]) => value !== null && value !== undefined && typeof value !== 'object')
        .map(([key, value]) => `${key}: ${String(value)}`)
        .join(' · ');
}

export default function AuditLog({ queryKey, fetchPage }: { queryKey: string; fetchPage: (before?: number) => Promise<AuditEntry[]> }) {
    const { data, isLoading, error, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
        queryKey: [queryKey],
        queryFn: ({ pageParam }) => fetchPage(pageParam),
        initialPageParam: undefined as number | undefined,
        getNextPageParam: (lastPage) => (lastPage.length === PAGE_SIZE ? lastPage[lastPage.length - 1].id : undefined),
    });
    const entries = data?.pages.flat() ?? [];

    return (
        <>
            <p className="text-muted">כל שינוי בשעות, בשכר ובאישורים נשמר כאן לשבע שנים, כפי שהחוק מחייב לשמור רישומי נוכחות.</p>
            {isLoading && <p className="loading">טוען...</p>}
            {error && <p className="alert alert-danger py-2">שגיאה בטעינת היומן</p>}
            {!isLoading && entries.length === 0 && <p className="empty-state">עדיין אין רשומות</p>}
            {entries.length > 0 && (
                <table className="table align-middle data-table">
                    <thead><tr><th>מתי</th><th>מי</th><th>מה</th><th>פרטים</th></tr></thead>
                    <tbody>
                        {entries.map((entry) => (
                            <tr key={entry.id}>
                                <td className="text-nowrap">{dateTimeLabel(entry.createdAt)}</td>
                                <td>{entry.actor?.name ?? 'המערכת'}</td>
                                <td>{entry.actionLabel}</td>
                                <td className="small text-muted">{describe(entry.details)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
            {hasNextPage && (
                <button className="btn btn-outline-primary" type="button" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
                    {isFetchingNextPage ? 'טוען...' : 'לרשומות קודמות'}
                </button>
            )}
        </>
    );
}
