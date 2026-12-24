# תוספות של Claude

כל מה שנוסף לאתר נמצא בתיקייה הזו, `src/additions/`. שאר הקוד של האתר נכתב ביד.
בקבצים המקוריים, כל שורה שנוספה או שונתה מסומנת בהערה "תוספת של Claude".

## הקבצים המקוריים שהשתנו

| קובץ | מה השתנה |
|---|---|
| `index.html` | שפה עברית וכיוון מימין לשמאל (`lang="he" dir="rtl"`), תיאור לגוגל, ומניפסט (להתקנה בטלפון ולהתראות באייפון) |
| `src/App.tsx` | `<SiteAdditions />`: מפעיל את כל התוספות |
| `src/routes/AppRoutes.tsx` | הנתיבים של העמודים החדשים (`additionRoutes`). הנתיב `*` עבר לסוף, כדי שלא יבלע אותם |
| `src/routes/ProtectedRoute.tsx` | התפקידים נלקחים מהטיפוס `Role`, כולל מנהל ארגון |
| `src/components/layout/NavBar.tsx` | התפריטים "ניהול" ו"עוד" לעמודים החדשים; למנהל ארגון אין "הנוכחות שלי" ו"השכר שלי" |
| `src/utils/getHomePath.ts` | דף הבית של מנהל ארגון: `/organization` |
| `src/types/user.ts` | התפקיד מנהל ארגון, הארגון, והאם הופעל אימות דו־שלבי |
| `src/types/register.ts`, `src/api/authApi.ts`, `src/components/auth/RegisterForm.tsx` | בהרשמה: "עובד" או "פתיחת ארגון חדש". ראש צוות מצטרף רק בהזמנה. לשדה התפקיד נוספה תווית (נגישות), והכפתור ננעל בזמן השליחה |
| `src/components/auth/TeamLeaderFields.tsx` | **נמחק**: ראש צוות כבר לא נרשם לבד, אלא מקבל הזמנה ממנהל הארגון |
| `src/types/login.ts`, `src/components/auth/LoginForm.tsx` | שדה לקוד אימות דו־שלבי, שמופיע רק כשהשרת מבקש |
| `src/pages/auth/LoginPage.tsx` | קישור "שכחתי סיסמה" וכפתורי Google / Microsoft (רק אם הוגדרו בשרת) |
| `src/pages/employee/MySalaryPage.tsx` | פירוט השכר לפי החוק ומעבר בין חודשים (`SalaryBreakdown`). תוקן באג: ההודעה "נתוני השכר עדיין לא זמינים" לא הופיעה אף פעם, כי היה `??` על ערך בוליאני |
| `src/pages/employee/EmployeeHomePage.tsx` | הודעות ראש הצוות |
| `src/pages/teamLeader/TeamLeaderHomePage.tsx` | כמה בקשות מחכות לאישור, עם קישורים |
| `src/pages/teamLeader/TeamMembersPage.tsx` | `user?.team?.joinCode`: למנהל ארגון אין צוות |
| `src/pages/teamLeader/TeamAttendancePage.tsx` | `<RedDotsToday />`: הנקודות האדומות במסך "מי במשמרת" |
| `src/components/attendance/MyAttendanceTable.tsx` | הסטטוס "בהיעדרות מאושרת"; היום בשבוע נלקח מהשרת (כדי שאזור זמן אחר לא יזיז אותו); `<RejectedRequestNote />` |
| `src/components/attendance/SickNoteItem.tsx` | הבדיקה האוטומטית של המסמך, וטווח התאריכים המלא |
| `src/components/attendance/SickNoteForm.tsx`, `CorrectionForm.tsx` | הכפתור ננעל בזמן השליחה, כדי שלא יישלחו שתי בקשות |
| `src/types/attendance.ts`, `src/types/sickNote.ts` | השדות החדשים מהשרת (`leave`, `aiCheck`) |
| `public/` | `sw.js` (מציג התראות דחיפה), `msal-redirect.html` (חלון הכניסה של Microsoft), `manifest.webmanifest` |

## מה יש בתיקייה

- **`SiteAdditions.tsx`**: נקודת הכניסה. טוען את העיצוב, את העוזר, ואת בדיקות הזמינות (לעובד בלבד).
- **`routes/`**: הנתיבים (`additionRoutes.tsx`), התפריטים (`AdditionNavLinks.tsx`), וטעינה עצלה של כל עמוד (`lazyPages.ts`): עמוד נטען רק כשנכנסים אליו.
- **`api/`**: הקריאות לשרת, לפי נושא, וכל הטיפוסים ב־`types.ts`.
- **`shared/`**: רכיבים משותפים (מעבר חודשים, כרטיס נתון, גרף עלות השכר, יומן שינויים, נעילה וייצוא), עזרי תצוגה (`format.ts`, `labels.ts`), התראות דחיפה, כניסה עם Google / Microsoft, ו־`additions.css`.
- **`employee/`**: ההיעדרויות שלי (יתרה, בקשה, ביטול), המשימות שלי (כולל תכנון היום והעברה למחר), הודעות לצוות בדף הבית, ופירוט השכר.
- **`leader/`**: לוח הצוות, בקשות היעדרות (אישור ומכסת חופשה), שכר הצוות (נעילה וייצוא לאקסל או CSV), הודעות לצוות, חגים וימים לא עובדים, יומן שינויים, וסיכום הבקשות בדף הבית.
- **`organization/`**: לוח הארגון, צוותים והזמנות, שכר כל הצוותים, הגדרות (שבוע עבודה, יום מקוצר, ימי חופשה) ויומן שינויים.
- **`account/`**: החשבון שלי: החלפת סיסמה, אימות דו־שלבי (למנהלים, עם קוד QR), חיבור חשבון Google / Microsoft, והפעלת התראות.
- **`auth/`**: שכחתי סיסמה, סיסמה חדשה מהקישור, הצטרפות בהזמנה, פתיחת ארגון בהרשמה, וכניסה עם Google / Microsoft.
- **`assistant/`**: העוזר (בוט ה־RAG). `pageLinks.ts` מכיר גם את כל העמודים החדשים.
- **`pulses/`**: בדיקות הזמינות בעבודה מהבית (`PulseWatcher.tsx`) והנקודות האדומות לראש הצוות (`RedDotsToday.tsx`).
- **`attendance/RejectedRequestNote.tsx`**: הודעה על בקשה שנדחתה, בשורת היום.
- **`theme/violet.css`**: העיצוב "שחור וסגול זוהר".

## ספריות שנוספו

- `recharts`: הגרף של עלות השכר.
- `qrcode`: קוד ה־QR של האימות הדו־שלבי.
- `@azure/msal-browser`: הכניסה עם Microsoft (הספרייה הרשמית). נטענת רק בלחיצה על הכפתור.

## הרצה

1. שרת האתר (`CheckIn-server`): `npm run dev`
2. הבוט (`AI`): `uvicorn api.server:app --port 8001`.
3. האתר: `npm run dev`. כתובת הבוט נקבעת ב־`VITE_ASSISTANT_URL`, וברירת המחדל היא `http://localhost:8001`.
