import { useEffect, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../../api/ApiError';
import type { CurrentPulse } from '../../types/pulse';
import { getCurrentPulse, respondToPulse } from './pulsesApi';
import './pulses.css';

const POLL_MS = 30_000;
const REMIND_MS = 45_000;
const QUERY_KEY = ['currentPulse'];
const ALERT_TITLE = 'בדיקת זמינות';

/** Asks the server every 30 seconds whether an availability check is open, and shows it. */
export default function PulseWatcher() {
    const queryClient = useQueryClient();
    useAskNotificationPermission();
    const { data: pulse } = useQuery({
        queryKey: QUERY_KEY,
        queryFn: getCurrentPulse,
        refetchInterval: POLL_MS,
        refetchIntervalInBackground: true,
        retry: false,
    });
    if (!pulse) return null;
    return <PulseDialog key={pulse.id} pulse={pulse} onClose={() => queryClient.invalidateQueries({ queryKey: QUERY_KEY })} />;
}

function PulseDialog({ pulse, onClose }: { pulse: CurrentPulse; onClose: () => void }) {
    const [deadline] = useState(() => Date.now() + pulse.secondsLeft * 1000);
    const totalSeconds = (Date.parse(pulse.expiresAt) - Date.parse(pulse.openedAt)) / 1000;
    const [secondsLeft, setSecondsLeft] = useState(pulse.secondsLeft);
    const [answer, setAnswer] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isSending, setIsSending] = useState(false);

    useEffect(() => {
        const timer = setInterval(() => setSecondsLeft(Math.max(0, Math.round((deadline - Date.now()) / 1000))), 1000);
        return () => clearInterval(timer);
    }, [deadline]);

    const isExpired = secondsLeft === 0;

    useEffect(() => {
        if (isExpired) return;
        return alertEmployee(pulse.question);
    }, [isExpired, pulse.question]);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setIsSending(true);
        setError(null);
        try {
            await respondToPulse(pulse.id, answer.trim());
            onClose();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : 'שגיאה בשליחת התשובה, נסו שוב');
            setIsSending(false);
        }
    };

    return (
        <div className="pulse-backdrop">
            <form className="pulse-dialog" role="alertdialog" aria-modal="true" aria-labelledby="pulse-question" onSubmit={handleSubmit}>
                <div className="pulse-timer" style={{ '--progress': secondsLeft / totalSeconds } as CSSProperties} role="timer" aria-label={`נשארו ${secondsLeft} שניות`}>
                    {formatSeconds(secondsLeft)}
                </div>
                <p className="pulse-kicker">בדיקת זמינות</p>
                <h2 id="pulse-question" className="pulse-question">{pulse.question}</h2>
                {isExpired ? (
                    <>
                        <p className="alert alert-warning py-2">עברו 3 דקות, והבדיקה נסגרה.</p>
                        <button type="button" className="btn btn-primary w-100" onClick={onClose}>סגירה</button>
                    </>
                ) : (
                    <>
                        <label htmlFor="pulse-answer" className="visually-hidden">התשובה שלך</label>
                        <input
                            id="pulse-answer"
                            className="form-control"
                            value={answer}
                            onChange={(e) => setAnswer(e.target.value)}
                            placeholder="למשל: עובד/ת על דוח הנוכחות"
                            maxLength={150}
                            autoFocus
                        />
                        {error && <p className="alert alert-danger py-2 mt-2">{error}</p>}
                        <button type="submit" className="btn btn-primary w-100 mt-3" disabled={isSending || !answer.trim()}>
                            {isSending ? 'שולח...' : 'שליחה'}
                        </button>
                        <p className="pulse-privacy">התשובה גלויה רק לך. ראש הצוות לא רואה אותה.</p>
                    </>
                )}
            </form>
        </div>
    );
}

function formatSeconds(totalSeconds: number) {
    return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

/** Asks once, on the employee's first click, to allow desktop notifications. */
function useAskNotificationPermission() {
    useEffect(() => {
        if (!('Notification' in window) || Notification.permission !== 'default') return;
        const ask = () => void Notification.requestPermission();
        window.addEventListener('click', ask, { once: true });
        return () => window.removeEventListener('click', ask);
    }, []);
}

/**
 * Makes sure the check is noticed when the employee works in another program:
 * a chime that repeats until answered, a desktop notification and a marked tab title.
 * Returns the cleanup that stops all three.
 */
function alertEmployee(question: string) {
    playChime();
    const reminder = setInterval(playChime, REMIND_MS);
    const notification = showNotification(question);
    const originalTitle = document.title;
    document.title = `(!) ${ALERT_TITLE}`;
    return () => {
        clearInterval(reminder);
        notification?.close();
        document.title = originalTitle;
    };
}

function showNotification(question: string) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return null;
    try {
        const notification = new Notification(ALERT_TITLE, { body: question, tag: 'pulse', requireInteraction: true });
        notification.onclick = () => {
            window.focus();
            notification.close();
        };
        return notification;
    } catch {
        return null;
    }
}

/** Two clear notes. Sound is optional: if the browser blocks it, the window and notification still appear. */
function playChime() {
    try {
        const audio = new AudioContext();
        [880, 1175].forEach((frequency, i) => {
            const start = audio.currentTime + i * 0.25;
            const tone = audio.createOscillator();
            const volume = audio.createGain();
            tone.frequency.value = frequency;
            volume.gain.setValueAtTime(0.3, start);
            volume.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
            tone.connect(volume).connect(audio.destination);
            tone.start(start);
            tone.stop(start + 0.5);
        });
        setTimeout(() => void audio.close(), 1000);
    } catch {
        // the browser blocked sound
    }
}
