#!/bin/bash
# Trace & Decide — развёртывание на jinn-dev.atlassian.net
# Запускать в Терминале Mac:  cd ~/Projects/trace-and-decide && bash deploy.sh
# API-токен Atlassian вводите сами в запросе forge login; скрипт его не сохраняет.
set -e
SITE="jinn-dev.atlassian.net"
cd "$(dirname "$0")"

echo "== 1/6 Node.js"
if ! command -v node >/dev/null; then
  echo "Node.js не найден. Установите LTS с https://nodejs.org и запустите скрипт снова."; exit 1
fi
node -v

echo "== 2/6 Forge CLI"
command -v forge >/dev/null || npm install -g @forge/cli
forge --version

echo "== 3/6 Вход в Forge (email founder@jinn-app.com + API-токен)"
forge whoami >/dev/null 2>&1 || forge login

echo "== 4/6 Регистрация приложения (если ещё не зарегистрировано)"
if grep -q "REPLACE-WITH" manifest.yml; then
  forge register "Trace & Decide"
fi

echo "== 5/6 Зависимости и деплой"
npm install
npm test
forge deploy --non-interactive -e development

echo "== 6/6 Установка в Jira и Confluence на $SITE"
forge install --non-interactive --site "$SITE" --product jira -e development || true
forge install --non-interactive --site "$SITE" --product confluence -e development || true
forge install list
echo "ГОТОВО. Напишите Claude в чат «готово»."
