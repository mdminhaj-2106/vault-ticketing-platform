#!/usr/bin/env bash
# Quick Postgres counts for Academy quest debugging
set -e
docker exec vault_postgres psql -U vault_user -d vault -c "
SELECT status, COUNT(*) AS n FROM \"Ticket\" GROUP BY status ORDER BY status;
SELECT status, COUNT(*) AS n FROM \"Transaction\" GROUP BY status ORDER BY status;
SELECT COUNT(*) AS webhook_events FROM \"WebhookEvent\";
SELECT COUNT(*) AS credentials FROM \"CredentialToken\";
"
