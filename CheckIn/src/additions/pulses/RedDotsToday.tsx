import { useQuery } from '@tanstack/react-query';
import { getTodayRedDots } from './pulsesApi';
import './pulses.css';

/** Team leader: employees who missed every availability check today. Answers are never shown. */
export default function RedDotsToday() {
    const { data: redDots, isError } = useQuery({
        queryKey: ['redDotsToday'],
        queryFn: getTodayRedDots,
        refetchInterval: 60_000,
        retry: false,
    });
    if (isError || !redDots) return null;

    return (
        <section className="red-dots" aria-label="נקודות אדומות היום">
            {redDots.length === 0 ? (
                <p className="red-dots-clear">אין נקודות אדומות היום. כל העובדים מהבית ענו לבדיקות הזמינות.</p>
            ) : (
                <>
                    <h2 className="section-title">נקודות אדומות היום</h2>
                    <p className="red-dots-note">עובדים מהבית שלא ענו על אף בדיקת זמינות היום.</p>
                    <ul className="red-dots-list">
                        {redDots.map((dot) => (
                            <li key={dot.user.id}>
                                <span className="red-dot" aria-hidden="true" />
                                {dot.user.name}
                                <span className="red-dots-count">{dot.missedCount} בדיקות שלא נענו</span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </section>
    );
}
