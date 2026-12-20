#!/bin/sh
# Copa das Torcidas - abre o servidor (Mac e Linux). Uso: ./iniciar.sh   ou   ./iniciar.sh --rede
cd "$(dirname "$0")/servidor" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Falta instalar o Node.js: baixe em https://nodejs.org (versão LTS) e rode de novo."
  exit 1
fi
if [ ! -d node_modules ]; then
  echo "Preparando a copa pela primeira vez. Isso leva um minuto..."
  npm install --no-audit --no-fund || exit 1
fi
exec node servidor.js --abrir "$@"
