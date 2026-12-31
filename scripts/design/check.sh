#!/usr/bin/env bash
# Swarm check runner for the ATTS portal.
# Unit tests and the Vite build expect VITE_SUPABASE_* to exist; the repo has no
# .env (it is gitignored), so provide placeholders unless the caller set them.
set -euo pipefail
cd "$(dirname "$0")/../.."

export VITE_SUPABASE_URL="${VITE_SUPABASE_URL:-https://placeholder.supabase.co}"
export VITE_SUPABASE_ANON_KEY="${VITE_SUPABASE_ANON_KEY:-placeholder-anon-key}"

case "${1:-}" in
  typecheck) exec npm run typecheck ;;
  lint) exec npm run lint ;;
  unit) exec npm run test:unit ;;
  build) exec npm run build ;;
  *)
    echo "usage: $0 typecheck|lint|unit|build" >&2
    exit 2
    ;;
esac
