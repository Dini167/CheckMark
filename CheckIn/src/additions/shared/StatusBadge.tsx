// תוספת של Claude
import type { ReviewStatus } from '../api/types';
import { REVIEW_STATUS_LABELS } from './labels';

export default function StatusBadge({ status }: { status: ReviewStatus }) {
    const variant = status === 'PENDING' ? ' is-pending' : status === 'REJECTED' ? ' is-rejected' : '';
    return <span className={`badge-soft${variant}`}>{REVIEW_STATUS_LABELS[status]}</span>;
}
