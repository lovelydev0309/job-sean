@echo off
rem Starts the Job Contacts site for everyone on the network (port 3000)
rem and writes its output to logs\server.log.  Close this window to stop it.
title Job Contacts server
cd /d "%~dp0.."
if not exist logs mkdir logs
echo.
echo   Job Contacts server is running on port 3000.
echo   Log file: %cd%\logs\server.log
echo   Close this window to stop the site.
echo.
echo ===== started %date% %time% ===== >> logs\server.log
call npm run start:lan >> logs\server.log 2>&1
echo ===== stopped %date% %time% (exit code %errorlevel%) ===== >> logs\server.log
