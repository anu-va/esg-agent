@echo off
rem Double-click to run the ESG agent on Windows. First run sets everything up.
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
    py -3 start.py
) else (
    where python >nul 2>nul
    if errorlevel 1 (
        echo Python is not installed.
        echo Install it from https://www.python.org/downloads/ and tick "Add python.exe to PATH", then run this again.
        pause
        exit /b 1
    )
    python start.py
)
if errorlevel 1 pause
