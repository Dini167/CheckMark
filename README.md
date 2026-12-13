# CheckIn: מערכת תיקוף נוכחות ושכר

| תיקייה | מה יש בה |
|---|---|
| `CheckIn/` | האתר (React + TypeScript + Vite). התוספות של Claude נמצאות ב־`src/additions/`. |
| `CheckIn-server/` | השרת (Express + TypeScript + Prisma + PostgreSQL) |
| `AI/` | בוט ה־RAG שעונה על שאלות על המערכת (Python + LlamaIndex + Gemini) |

## הרצה מקומית

הקובץ `start-checkin.bat` מפעיל את כל החלקים: מסד הנתונים, השרת, הבוט והאתר. אחר כך האתר נפתח בכתובת http://localhost:5180.

לפני ההרצה הראשונה:
- בכל אחת מהתיקיות `CheckIn` ו־`CheckIn-server` מריצים `npm install`.
- בתיקייה `AI` יוצרים סביבת Python ומתקינים את `requirements.txt`, ואחר כך בונים את המאגר עם `python -m ingestion.build_index`.
- יוצרים קובץ `.env` בכל תיקייה, לפי הקובץ `.env.example` שבה. קבצי `.env` לא עולים לגיטהאב.

## העלאה לרנדר

הקובץ `render.yaml` מגדיר לרנדר את שלושת החלקים: האתר, השרת והבוט. מסד הנתונים נמצא ב־Neon, שהוא חינמי ולא פג.
ברנדר בוחרים New ואז Blueprint, ובוחרים את המאגר הזה. רנדר יבקש שני ערכים בלבד: `DATABASE_URL` מ־Neon ו־`GOOGLE_API_KEY` של Gemini.
