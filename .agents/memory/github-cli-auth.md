---
name: GitHub CLI authentication
description: Environment-specific behavior of GitHub OAuth integration versus local Git HTTPS authentication.
---

The Replit-managed GitHub OAuth connection and the repository's local HTTPS Git credential are separate authentication paths. Reauthorizing the integration and resetting `origin` to a clean HTTPS URL do not refresh the local Git credential; connector API operations can still work while `git push` fails with an invalid-token error.

**Why:** The local Git process uses its own credential/askpass path, while the Replit connector injects OAuth credentials only for connector API requests.

**How to apply:** Do not repeatedly retry `git push` or ask for a token when the connector is healthy. Use the authenticated GitHub connector for repository synchronization or diagnose the local Git credential path separately.