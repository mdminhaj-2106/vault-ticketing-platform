---
name: "🐛 Bug Report"
about: Report a bug to help improve the Vault reference platform
title: "[BUG] "
labels: bug
assignees: ""
---

**Describe the Bug**
A clear and concise description of what the bug is.

**Reproduction Steps**
Steps to reproduce the behavior:
1. Run local stack: `npm run dev`
2. Send request to endpoint `POST /...` with payload:
   ```json
   { "key": "val" }
   ```
3. Observe error/actual behavior.

**Expected Behavior**
A clear and concise description of what you expected to happen.

**Actual Behavior/Logs**
Paste any Pino JSON logs, terminal outputs, or Prisma errors here:
```json
// Paste logs here
```

**Environment Info**
- OS: (e.g. macOS, Windows)
- Node.js Version: (e.g. v22.22.0)
- Database Status: (e.g., PostgreSQL via Docker)
