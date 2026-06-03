# Q05 — QR scan (valid & tampered)

## Concept

QR payload is RS256-signed JWT—verified offline on scanner. Separate key from auth JWT (Architecture Contract Q3). Infinito volunteer scanner at venue.

## Try it

1. Complete Q02; obtain QR on dashboard/ticket view
2. Login `scanner@vault.com` → `/scanner`
3. Scan valid QR → participant details, GRANTED
4. **Offline:** airplane mode → scan → re-enable Wi-Fi → outbox syncs

## Break it

- Edit JWT payload in a text editor, re-encode → scan → **401 Invalid Signature**

## Inspect it

Tour: [offline-qr-verify](../code-tours/offline-qr-verify.md)

```sql
SELECT id, "scanCount", "lastScannedAt" FROM "CredentialToken" LIMIT 5;
```

## Prove it

```bash
npm run academy:quest-05
npx playwright test apps/web/e2e/offline-scanner.spec.ts
```

## Infinito

`IdentityModule` — `QR_SIGNING_SECRET` (Vault uses RSA keypair).
