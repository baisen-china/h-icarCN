@echo off
REM ============================================================
REM  H5 publish (Windows entry): delegates to publish-h5.sh
REM  Rebuilt 2026-12-25: the old 180-line copy logic is retired
REM  (it pointed at the stale unpackage\dist\build\web and did
REM   delete-then-copy, which could roll back newer docs files).
REM  publish-h5.sh now owns: source dist\build\h5, non-destructive
REM  sync, PUBLISH_DST override for rehearsal.
REM
REM  Rehearsal (does not touch docs):
REM    set PUBLISH_DST=.tmp-rehearsal-docs
REM    publish-h5.bat
REM ============================================================
setlocal
cd /d "%~dp0"
set "BASH=C:\Program Files\Git\bin\bash.exe"
if not exist "%BASH%" (
  echo [ERROR] Git Bash not found: %BASH%
  echo Install Git for Windows, or run publish-h5.sh directly.
  exit /b 1
)
"%BASH%" -lc "bash ./publish-h5.sh"
exit /b %ERRORLEVEL%