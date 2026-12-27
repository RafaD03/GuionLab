@echo off
chcp 65001 > nul
cd /d "%~dp0"
echo ========================================================
echo             Subir cambios a GitHub - GuionLab
echo ========================================================
echo.

git status -s
echo.
set /p msg="Mensaje del cambio (pulsa Enter para fecha automatica): "
if "%msg%"=="" set msg=Actualizacion GuionLab %date% %time%

git add .
git commit -m "%msg%"
if errorlevel 1 (
  echo.
  echo No se creo ningun commit ^(sin cambios o error en git commit^).
  pause > nul
  exit /b 1
)
echo.
echo Subiendo cambios a GitHub...
git push origin main
if errorlevel 1 (
  echo.
  echo Error al subir cambios a GitHub.
  pause > nul
  exit /b 1
)

echo.
echo ========================================================
echo ¡Completado! Presiona cualquier tecla para salir...
pause > nul