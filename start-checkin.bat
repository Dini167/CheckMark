@echo off
chcp 65001 >nul
rem הפעלת כל חלקי CheckIn, כל אחד בחלון משלו (תוספת של Claude)
rem לפני ההפעלה: לסגור חלונות ישנים של השרת, הבוט והאתר
cd /d "%~dp0"
start "CheckIn - database" cmd /k "cd /d CheckIn-server && npm run db:local"
echo מחכה שמסד הנתונים יעלה...
timeout /t 10 /nobreak >nul
start "CheckIn - server" cmd /k "cd /d CheckIn-server && npm run dev"
start "CheckIn - bot" cmd /k "cd /d AI && call .venv\Scripts\activate.bat && uvicorn api.server:app --port 8001"
start "CheckIn - site" cmd /k "cd /d CheckIn && npm run dev"
timeout /t 12 /nobreak >nul
start "" http://localhost:5180
