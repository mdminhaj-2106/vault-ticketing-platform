# Q03 — Double purchase (409)

## Concept

`@@unique` constraints + Redis capacity + DB transaction prevent selling the same group slot twice. Infinito: `@@unique([eventId, teamId])` on registrations.

## Try it

1. Complete Q02 for a group ticket flow
2. Attempt second purchase for same group/event
3. Expect **409 Conflict**

## Break it

- Two tabs checkout simultaneously — only one should win (concurrency shield)

## Inspect it

Tour: [concurrency-shield](../code-tours/concurrency-shield.md)

```bash
docker exec vault_redis redis-cli KEYS '*capacity*'
```

## Prove it

```bash
npm run academy:quest-03
```

## Infinito

Registration engine under load—Sprint 07 k6 gate.
