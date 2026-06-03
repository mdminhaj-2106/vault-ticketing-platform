#!/usr/bin/env bash
# Poll Vault API /health (dev ops endpoint)
set -e
API_URL="${API_URL:-https://localhost:3000}"
CURL_OPTS=()
if [[ -f certs/localhost.pem ]]; then
  CURL_OPTS+=(--cacert certs/localhost.pem)
fi
echo "GET ${API_URL}/health"
curl -s "${CURL_OPTS[@]}" "${API_URL}/health" | python3 -m json.tool 2>/dev/null || curl -s "${CURL_OPTS[@]}" "${API_URL}/health"
