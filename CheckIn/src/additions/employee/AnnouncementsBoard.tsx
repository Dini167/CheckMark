// תוספת של Claude: הודעות ראש הצוות, בדף הבית
import { useQuery } from '@tanstack/react-query';
import { getAnnouncements } from '../api/teamToolsApi';
import { dateLabel } from '../shared/format';

export default function AnnouncementsBoard() {
    const { data } = useQuery({ queryKey: ['announcements'], queryFn: () => getAnnouncements() });
    if (!data || data.length === 0) return null;
    return (
        <section aria-labelledby="announcements-title" className="mb-4">
            <h2 className="section-title" id="announcements-title">הודעות לצוות</h2>
            {data.map((announcement) => (
                <article className="announcement" key={announcement.id}>
                    <h3>{announcement.title}</h3>
                    <p>{announcement.content}</p>
                    <small>{announcement.author.name} · {dateLabel(announcement.createdAt)}</small>
                </article>
            ))}
        </section>
    );
}
