// תוספת של Claude: קישורי התפריט לעמודים החדשים, לפי תפקיד.
// לעובד ולראש צוות הם בתפריטים נפתחים ("עוד", "ניהול"), כדי שהסרגל העליון יישאר בשורה אחת.
import { useRef } from 'react';
import { NavLink, useLocation } from 'react-router';
import type { Role } from '../../types/user';

interface Link {
    to: string;
    label: string;
}

const PERSONAL: Link[] = [
    { to: '/employee/leave', label: 'ההיעדרויות שלי' },
    { to: '/employee/tasks', label: 'המשימות שלי' },
    { to: '/account', label: 'החשבון שלי' },
];

const TEAM_MANAGEMENT: Link[] = [
    { to: '/team-leader/dashboard', label: 'לוח הצוות' },
    { to: '/team-leader/leave-requests', label: 'בקשות היעדרות' },
    { to: '/team-leader/payroll', label: 'שכר הצוות וייצוא' },
    { to: '/team-leader/announcements', label: 'הודעות לצוות' },
    { to: '/team-leader/non-working-days', label: 'חגים וימים לא עובדים' },
    { to: '/team-leader/audit', label: 'יומן שינויים' },
];

const ORGANIZATION: Link[] = [
    { to: '/organization/teams', label: 'צוותים והזמנות' },
    { to: '/organization/payroll', label: 'שכר וייצוא' },
    { to: '/organization/settings', label: 'הגדרות הארגון' },
    { to: '/organization/audit', label: 'יומן שינויים' },
    { to: '/account', label: 'החשבון שלי' },
];

function Menu({ label, links }: { label: string; links: Link[] }) {
    const menu = useRef<HTMLDetailsElement>(null);
    const { pathname } = useLocation();
    const isCurrent = links.some((link) => link.to === pathname);
    const close = () => menu.current?.removeAttribute('open');
    return (
        <details className={`nav-menu${isCurrent ? ' is-current' : ''}`} ref={menu}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) close(); }}
            onKeyDown={(e) => { if (e.key === 'Escape') close(); }}>
            <summary className="sidebar-link">{label}</summary>
            <div className="nav-menu-list">
                {links.map((link) => (
                    <NavLink key={link.to} className="sidebar-link" to={link.to} end onClick={close}>{link.label}</NavLink>
                ))}
            </div>
        </details>
    );
}

export default function AdditionNavLinks({ role }: { role: Role }) {
    if (role === 'ORG_ADMIN') {
        return <>{ORGANIZATION.map((link) => <NavLink key={link.to} className="sidebar-link" to={link.to} end>{link.label}</NavLink>)}</>;
    }
    return (
        <>
            {role === 'TEAM_LEADER' && <Menu label="ניהול" links={TEAM_MANAGEMENT} />}
            <Menu label="עוד" links={PERSONAL} />
        </>
    );
}
