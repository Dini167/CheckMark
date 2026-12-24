export type Asker = 'GUEST' | 'EMPLOYEE' | 'TEAM_LEADER' | 'ORG_ADMIN';

export interface PageLink {
    label: string;
    path: string;
}

interface Page extends PageLink {
    /** Words that show the answer (or the question) is about this page. */
    keywords: string[];
    /** Who can open the page. */
    for: Asker[];
}

const PAGES: Page[] = [
    { label: 'להרשמה', path: '/register', keywords: ['הרשמה', 'להירשם', 'להרשם', 'נרשמים', 'נרשם', 'הירשם', 'רישום', 'אני רשום', 'אני רשומ', 'אנחנו רשומ', 'נרשמתי', 'חשבון חדש', 'לפתוח חשבון'], for: ['GUEST'] },
    { label: 'להתחברות', path: '/login', keywords: ['התחברות', 'להתחבר', 'מתחברים', 'מתחבר', 'נכנסים לאתר', 'כניסה לאתר', 'להיכנס לאתר', 'להכנס לאתר', 'משתמשי דמו'], for: ['GUEST'] },
    { label: 'לדף הבית', path: '/employee', keywords: ['דף הבית', 'כניסה מהמשרד', 'כניסה מהבית', 'הפסקה', 'סיום יום'], for: ['EMPLOYEE'] },
    { label: 'לדף הבית', path: '/team-leader', keywords: ['דף הבית', 'כניסה מהמשרד', 'כניסה מהבית', 'הפסקה', 'סיום יום'], for: ['TEAM_LEADER'] },
    { label: 'להנוכחות שלי', path: '/employee/attendance', keywords: ['הנוכחות שלי', 'תיקון', 'יציאה חסרה', 'אישור מחלה', 'הבקשות שלי'], for: ['EMPLOYEE', 'TEAM_LEADER'] },
    { label: 'להשכר שלי', path: '/employee/salary', keywords: ['השכר שלי', 'שכר', 'שעות נוספות'], for: ['EMPLOYEE', 'TEAM_LEADER'] },
    { label: 'לניהול עובדים', path: '/team-leader/members', keywords: ['ניהול עובדים', 'קוד הצטרפות', 'שכר שעתי', 'עובדי הצוות'], for: ['TEAM_LEADER'] },
    { label: 'למי במשמרת', path: '/team-leader/attendance', keywords: ['מי במשמרת', 'נקודה אדומה', 'נקודות אדומות'], for: ['TEAM_LEADER'] },
    { label: 'לדוח נוכחות', path: '/team-leader/report', keywords: ['דוח נוכחות', 'דוח הנוכחות'], for: ['TEAM_LEADER'] },
    { label: 'לבקשות לתיקון שעות', path: '/team-leader/correction-requests', keywords: ['בקשות לתיקון', 'בקשת תיקון', 'אישור בקשות'], for: ['TEAM_LEADER'] },
    { label: 'לאישורי מחלה', path: '/team-leader/sick-notes', keywords: ['אישורי מחלה', 'אישור מחלה'], for: ['TEAM_LEADER'] },
    { label: 'לשכחתי סיסמה', path: '/forgot-password', keywords: ['שכחתי סיסמה', 'שכחתי את הסיסמה', 'איפוס סיסמה'], for: ['GUEST'] },
    { label: 'לדף הבית', path: '/organization', keywords: ['דף הבית', 'לוח הארגון'], for: ['ORG_ADMIN'] },
    { label: 'להיעדרויות שלי', path: '/employee/leave', keywords: ['חופשה', 'מילואים', 'היעדרות', 'יתרת חופשה', 'ימי חופשה', 'חל"ת'], for: ['EMPLOYEE', 'TEAM_LEADER'] },
    { label: 'למשימות שלי', path: '/employee/tasks', keywords: ['משימות', 'משימה'], for: ['EMPLOYEE', 'TEAM_LEADER'] },
    { label: 'לחשבון שלי', path: '/account', keywords: ['החלפת סיסמה', 'להחליף סיסמה', 'אימות דו', 'התראות', 'Google', 'Microsoft', 'גוגל'], for: ['EMPLOYEE', 'TEAM_LEADER', 'ORG_ADMIN'] },
    { label: 'ללוח הצוות', path: '/team-leader/dashboard', keywords: ['לוח הצוות', 'אחוז נוכחות', 'עלות שכר'], for: ['TEAM_LEADER'] },
    { label: 'לבקשות היעדרות', path: '/team-leader/leave-requests', keywords: ['בקשות היעדרות', 'אישור חופשה', 'מכסת חופשה'], for: ['TEAM_LEADER'] },
    { label: 'לשכר הצוות', path: '/team-leader/payroll', keywords: ['נעילת חודש', 'לנעול', 'ייצוא', 'אקסל', 'תוכנת שכר'], for: ['TEAM_LEADER'] },
    { label: 'להודעות לצוות', path: '/team-leader/announcements', keywords: ['הודעה לצוות', 'הודעות לצוות'], for: ['TEAM_LEADER'] },
    { label: 'לחגים וימים לא עובדים', path: '/team-leader/non-working-days', keywords: ['חג', 'חגים', 'יום עיון', 'חופשה מרוכזת'], for: ['TEAM_LEADER'] },
    { label: 'ליומן השינויים', path: '/team-leader/audit', keywords: ['יומן שינויים', 'מי שינה'], for: ['TEAM_LEADER'] },
    { label: 'לצוותים והזמנות', path: '/organization/teams', keywords: ['להזמין', 'הזמנה', 'ראש צוות חדש', 'צוות חדש'], for: ['ORG_ADMIN'] },
    { label: 'לשכר הארגון', path: '/organization/payroll', keywords: ['נעילת חודש', 'ייצוא', 'אקסל', 'תוכנת שכר', 'שכר'], for: ['ORG_ADMIN'] },
    { label: 'להגדרות הארגון', path: '/organization/settings', keywords: ['הגדרות', 'שבוע עבודה', 'יום מקוצר', 'מגזר'], for: ['ORG_ADMIN'] },
    { label: 'ליומן השינויים', path: '/organization/audit', keywords: ['יומן שינויים', 'מי שינה'], for: ['ORG_ADMIN'] },
];

const MAX_LINKS = 3;

/** The pages the answer talks about, in the order they appear, limited to those the asker can open. */
export function findPageLinks(question: string, answer: string, asker: Asker): PageLink[] {
    const text = `${answer}\n${question}`;
    return PAGES.filter((page) => page.for.includes(asker))
        .map((page) => ({ page, position: Math.min(...page.keywords.map((k) => indexOrEnd(text, k))) }))
        .filter(({ position }) => position < text.length)
        .sort((a, b) => a.position - b.position)
        .slice(0, MAX_LINKS)
        .map(({ page }) => ({ label: page.label, path: page.path }));
}

const ROLE_NAMES: Record<Exclude<Asker, 'GUEST'>, string> = { EMPLOYEE: 'עובד', TEAM_LEADER: 'ראש צוות', ORG_ADMIN: 'מנהל ארגון' };
/** Questions about the account's state ("am I registered?"), answered with a plain yes. */
const ACCOUNT_STATUS_WORDS = ['אני רשום', 'אני רשומ', 'אנחנו רשומ', 'נרשמתי', 'אני מחובר'];

/**
 * A signed-in user who asks how to sign up or log in is told first that they already have an account,
 * and asked whether to explain anyway; one who asks whether they are registered just gets a yes. `followUp` is the clear question sent to the bot if they say yes.
 * Returns null when the question is about something else.
 */
export function signedInReply(question: string, asker: Asker): { text: string; followUp?: string } | null {
    if (asker === 'GUEST') return null;
    if (ACCOUNT_STATUS_WORDS.some((word) => question.includes(word))) {
        return { text: `כן, יש לכם חשבון באתר, ואתם מחוברים עכשיו בתור ${ROLE_NAMES[asker]}.` };
    }
    const asks = (path: string) => PAGES.find((page) => page.path === path)!.keywords.some((k) => question.includes(k));
    const action = asks('/register') ? 'נרשמים' : asks('/login') ? 'מתחברים' : null;
    if (!action) return null;
    return {
        text: `כבר יש לכם חשבון, ואתם מחוברים עכשיו בתור ${ROLE_NAMES[asker]}. רוצים בכל זאת לדעת איך ${action}?`,
        followUp: `איך ${action} לאתר?`,
    };
}

function indexOrEnd(text: string, word: string) {
    const index = text.indexOf(word);
    return index === -1 ? text.length : index;
}

/** The name of each page, as the knowledge base calls it. Only the name is sent to the bot, never the page's content. */
export const PAGE_NAMES: Record<string, string> = {
    '/login': 'התחברות',
    '/register': 'הרשמה',
    '/employee': 'דף הבית',
    '/team-leader': 'דף הבית של ראש הצוות',
    '/employee/attendance': 'הנוכחות שלי',
    '/employee/salary': 'השכר שלי',
    '/team-leader/members': 'ניהול עובדים',
    '/team-leader/attendance': 'מי במשמרת',
    '/team-leader/report': 'דוח נוכחות',
    '/team-leader/correction-requests': 'בקשות לתיקון שעות',
    '/team-leader/sick-notes': 'אישורי מחלה',
    '/forgot-password': 'שכחתי סיסמה',
    '/account': 'החשבון שלי',
    '/employee/leave': 'ההיעדרויות שלי',
    '/employee/tasks': 'המשימות שלי',
    '/team-leader/dashboard': 'לוח הצוות',
    '/team-leader/leave-requests': 'בקשות היעדרות',
    '/team-leader/payroll': 'שכר הצוות',
    '/team-leader/announcements': 'הודעות לצוות',
    '/team-leader/non-working-days': 'חגים וימים שאינם ימי עבודה',
    '/team-leader/audit': 'יומן שינויים',
    '/organization': 'לוח הארגון',
    '/organization/teams': 'צוותים והזמנות',
    '/organization/payroll': 'שכר הארגון',
    '/organization/settings': 'הגדרות הארגון',
    '/organization/audit': 'יומן שינויים',
};
