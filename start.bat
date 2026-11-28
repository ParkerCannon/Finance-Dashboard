@echo off
node "%~dp0scripts\launcher.mjs" %*
if errorlevel 1 pause
exit /b %ERRORLEVEL%
