@echo off
setlocal
cd /d "%~dp0"

set "PORT=8765"
set "URL=http://127.0.0.1:%PORT%/"

powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-WebRequest -Uri '%URL%' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if %ERRORLEVEL% equ 0 (
  echo El servidor ya esta corriendo. Abriendo %URL%
  start "" "%URL%"
  exit /b 0
)

set "PYTHON="
where python >nul 2>&1
if not errorlevel 1 set "PYTHON=python"
if not defined PYTHON (
  where py >nul 2>&1
  if not errorlevel 1 set "PYTHON=py -3"
)
if not defined PYTHON (
  echo No encontre Python instalado.
  echo Sin servidor local los modulos ES pueden no cargar.
  pause
  exit /b 1
)

echo Arrancando servidor en %URL%
echo Cierra esta ventana para liberar el puerto %PORT%.
echo.
%PYTHON% "servidor.py"
pause
endlocal
exit /b 0
