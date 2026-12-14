@echo off
rem Copa das Torcidas - abre o servidor e o painel. De dois cliques neste arquivo.
title Copa das Torcidas
cd /d "%~dp0servidor"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Falta instalar o Node.js neste computador.
  echo  Baixe em https://nodejs.org  ^(versao LTS^), instale e abra este arquivo de novo.
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo  Preparando a copa pela primeira vez. Isso leva um minuto...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo  Nao consegui instalar. Confira a internet e tente de novo.
    pause
    exit /b 1
  )
)

start "" "http://localhost:3000/painel"
node servidor.js %*
pause
