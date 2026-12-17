#!/usr/bin/env sh
set -eu

BACKEND_CONTAINER="${1:-api}"
AI_CONTAINER="${2:-ai-service}"

BACKEND_HASH="$(docker compose exec -T "$BACKEND_CONTAINER" node -e "const c=require('crypto'); const v=process.env.AI_SERVICE_TOKEN||''; process.stdout.write(v ? c.createHash('sha256').update(v).digest('hex') : 'EMPTY');")"
AI_HASH="$(docker compose exec -T "$AI_CONTAINER" python -c "import hashlib, os; v=os.environ.get('INTERNAL_API_KEY',''); print(hashlib.sha256(v.encode()).hexdigest() if v else 'EMPTY', end='')")"

if [ "$BACKEND_HASH" != "EMPTY" ] && [ "$BACKEND_HASH" = "$AI_HASH" ]; then
  echo "SAMA"
else
  echo "BEDA"
  exit 1
fi
