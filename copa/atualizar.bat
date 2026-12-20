@echo off
rem Copa das Torcidas - baixa a versao mais recente, instala e liga. Rode sempre que quiser atualizar.
title Copa das Torcidas
set "BASE=%USERPROFILE%\Copa-das-Torcidas"
set "URL=https://github.com/jgg190310-ops/CLAUDE.md/archive/refs/heads/claude/optimistic-maxwell-jse05f.zip"
set "PASTA=CLAUDE.md-claude-optimistic-maxwell-jse05f"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Falta instalar o Node.js. Baixe em https://nodejs.org  versao LTS, instale e rode de novo.
  echo.
  pause
  exit /b 1
)

if not exist "%BASE%" mkdir "%BASE%"

rem guarda uma copia deste arquivo e cria o atalho na area de trabalho
copy /y "%~f0" "%BASE%\atualizar.bat" >nul 2>nul
powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\Copa das Torcidas.lnk'); $s.TargetPath='%BASE%\atualizar.bat'; $s.WorkingDirectory='%BASE%'; $s.Save()" >nul 2>nul

echo.
echo  Baixando a versao mais recente da copa. Leva um minuto...
if exist "%BASE%\novo" rmdir /s /q "%BASE%\novo"
mkdir "%BASE%\novo"
curl -L --fail -s -o "%BASE%\copa.zip" "%URL%"
if errorlevel 1 goto semrede
tar -xf "%BASE%\copa.zip" -C "%BASE%\novo"
if errorlevel 1 goto semrede
if not exist "%BASE%\novo\%PASTA%\copa\servidor\servidor.js" goto semrede

rem mantem o andamento da copa e os escudos que voce colocou
if exist "%BASE%\app\copa\servidor\dados" xcopy /e /i /y /q "%BASE%\app\copa\servidor\dados" "%BASE%\novo\%PASTA%\copa\servidor\dados" >nul
if exist "%BASE%\app\copa\logos" xcopy /e /i /y /q "%BASE%\app\copa\logos" "%BASE%\novo\%PASTA%\copa\logos" >nul

if exist "%BASE%\app" rmdir /s /q "%BASE%\app" 2>nul
if exist "%BASE%\app" goto aberta
move "%BASE%\novo\%PASTA%" "%BASE%\app" >nul
goto ligar

:aberta
echo.
echo  A copa parece estar aberta em outra janela. Feche a janela preta da copa e rode de novo.
echo.
pause
exit /b 1

:semrede
echo.
echo  Nao consegui baixar a versao nova. Vou ligar a que ja esta instalada, se houver.

:ligar
if not exist "%BASE%\app\copa\servidor\servidor.js" (
  echo.
  echo  Ainda nao ha copa instalada. Confira a internet e rode de novo.
  echo.
  pause
  exit /b 1
)
cd /d "%BASE%\app\copa\servidor"
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo.
  echo  Nao consegui instalar. Confira a internet e rode de novo.
  echo.
  pause
  exit /b 1
)
node servidor.js --abrir
pause
