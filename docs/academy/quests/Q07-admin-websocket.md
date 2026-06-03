# Q07 — Admin WebSocket stats

## Concept

Slow path off HTTP: `ticket.confirmed` and scan events push to admin namespace. Infinito admin live registration count.

## Try it

1. Tab A: `admin@vault.com` → `/dashboard`
2. Tab B: complete checkout as buyer
3. Dashboard metrics + live feed update within ~2s

## Break it

- Disconnect Wi-Fi on dashboard tab → reconnect → feed resumes (socket.io reconnect)

## Inspect it

Files: `apps/api/src/arena/arena.gateway.ts`, `apps/web/src/hooks/useArenaSocket.ts`

Browser DevTools → Network → WS frames

## Prove it

```bash
npx playwright test apps/web/e2e/vault.spec.ts -g "Live Gating Dashboard"
```

## Infinito

Admin portal real-time via WS + Redis Pub/Sub (Arena pattern).
