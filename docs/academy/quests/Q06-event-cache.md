# Q06 — Event toggle + cache

## Concept

Public event lists cached in Redis (TTL ~60s). Admin toggling `isOpen` must invalidate cache so ISR/API reflects change. Infinito event list cache.

## Try it

1. `GET /events` — note open events
2. As admin, close event (API or admin UI if exposed)
3. Re-fetch `/events` — `isOpen: false` within TTL window

## Break it

- Toggle event without cache invalidation (compare before/after in Redis)

## Inspect it

```bash
docker exec vault_redis redis-cli KEYS 'events:*'
docker exec vault_redis redis-cli TTL 'events:list:page:1'
```

Files: `apps/api/src/events/events.service.ts`

## Prove it

Manual + inspect Redis TTL; optional events e2e if present.

## Infinito

`EventsModule` + ISR revalidation webhook.
