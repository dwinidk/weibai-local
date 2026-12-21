@echo off
setlocal
pushd "%~dp0"
cls
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\deploy-local.ps1" -Launch %*
if errorlevel 1 pause
popd
endlocal
