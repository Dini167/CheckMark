import { useAuth } from '../hooks/useAuth';
import AssistantWidget from './assistant/AssistantWidget';
import PulseWatcher from './pulses/PulseWatcher';
import './theme/violet.css';
import './shared/additions.css';

/**
 * Everything Claude added on top of the original site, in one place:
 * the violet theme, the RAG assistant and the availability checks (employees only).
 */
export default function SiteAdditions() {
    const { user, token } = useAuth();
    const isEmployee = Boolean(token) && user?.role === 'EMPLOYEE';
    return (
        <>
            {isEmployee && <PulseWatcher />}
            {/* a new key per user resets the conversation on logout and login */}
            <AssistantWidget key={user?.id ?? 'guest'} />
        </>
    );
}
