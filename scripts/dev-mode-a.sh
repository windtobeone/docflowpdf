#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="$ROOT_DIR/docker/compose/docker-compose.dev-fat.yml"
BACKEND_URL="${BACKEND_URL:-http://localhost:18082}"
FRONTEND_PORT="${FRONTEND_PORT:-5173}"
FRONTEND_MODE="${FRONTEND_MODE:-proprietary}"

echo "[1/3] Starting full backend container via $COMPOSE_FILE ..."
docker compose -f "$COMPOSE_FILE" up -d

echo "[2/3] Waiting for backend health at $BACKEND_URL/api/v1/info/status ..."
for i in $(seq 1 60); do
  if curl -fsS "$BACKEND_URL/api/v1/info/status" | grep -q '"UP"'; then
    echo "Backend is UP."
    break
  fi
  if [ "$i" -eq 60 ]; then
    echo "ERROR: Backend did not become healthy in time." >&2
    exit 1
  fi
  sleep 2
done

echo "[3/3] Starting Vite dev server on port $FRONTEND_PORT (mode=$FRONTEND_MODE, proxy=$BACKEND_URL) ..."
cd "$ROOT_DIR/frontend"
exec env BACKEND_URL="$BACKEND_URL" npx vite --mode "$FRONTEND_MODE" --port "$FRONTEND_PORT"
