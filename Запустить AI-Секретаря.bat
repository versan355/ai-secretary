@echo off
cd /d "%~dp0"
echo ============================================
echo   AI-Sekretar - starting on localhost:3300
echo   Browser will open in a few seconds.
echo   Keep this window open while using the app.
echo   To stop: close this window.
echo ============================================
start "AI-Sekretar-browser" cmd /c "timeout /t 5 /nobreak >nul && start http://localhost:3300"
npm start
