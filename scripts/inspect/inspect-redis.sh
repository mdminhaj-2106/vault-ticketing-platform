#!/usr/bin/env bash
# Sample Redis keys used by Vault capacity/cache layers
set -e
echo "=== KEYS event:* (first 20) ==="
docker exec vault_redis redis-cli KEYS 'event:*' | head -20
echo ""
echo "=== KEYS events:* (first 20) ==="
docker exec vault_redis redis-cli KEYS 'events:*' | head -20
echo ""
echo "=== INFO stats (cache hits) ==="
docker exec vault_redis redis-cli INFO stats | grep -E 'keyspace_hits|keyspace_misses'
