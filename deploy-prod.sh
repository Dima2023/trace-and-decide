#!/bin/bash
# Trace & Decide: production-деплой для ссылки установки судьям Codegeist.
# Запуск: cd ~/Projects/trace-and-decide && bash deploy-prod.sh
set -e
cd "$(dirname "$0")"
npm test
forge deploy --non-interactive -e production
echo "ГОТОВО. Напишите Claude в чат «готово» — ссылку установки Claude включит в консоли разработчика."
