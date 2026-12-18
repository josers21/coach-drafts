@echo off
title LoLApp - Draft Coach
set "APP_DIR=%~dp0"
if "%APP_DIR:~-1%"=="\" set "APP_DIR=%APP_DIR:~0,-1%"
cd /d "%APP_DIR%"

powershell -NoProfile -Command "$c = Get-NetTCPConnection -LocalPort 4747 -State Listen -ErrorAction SilentlyContinue; if (-not $c) { Start-Process -FilePath 'node' -ArgumentList 'server.js' -WorkingDirectory '%APP_DIR%' -WindowStyle Hidden }"

timeout /t 2 /nobreak >nul

set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

if exist "%EDGE%" (
  start "" "%EDGE%" --app=http://127.0.0.1:4747 --window-size=1360,840
) else (
  start "" "http://127.0.0.1:4747"
)
