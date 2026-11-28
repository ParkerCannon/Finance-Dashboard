@echo off
pushd "%~dp0"
node "scripts\launcher.mjs" %*
set CODE=%ERRORLEVEL%
popd
if %CODE% neq 0 pause
exit /b %CODE%
