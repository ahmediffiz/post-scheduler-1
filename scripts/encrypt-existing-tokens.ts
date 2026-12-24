/**
 * One-off backfill: wraps already-stored plaintext tokens in the v1 envelope.
 *
 * New and refreshed tokens are encrypted automatically, so this is only needed
 * to cover rows written before ENCRYPTION_KEY existed. Safe to run more than
 * once — values already in v1 format are skipped, not double-wrapped.
 *
 *   DATABASE_URL=... ENCRYPTION_KEY=... npx tsx scripts/encrypt-existing-tokens.ts
 *
 * Take a database snapshot first. If the key is ever lost, every token wrapped
 * with it is unrecoverable and users must reconnect their accounts.
 */

import "dotenv/config";
import { db } from "../src/db";
import { channels } from "../src/db/schema";
import { eq } from "drizzle-orm";
import { encryptSecret, isEncrypted, isEncryptionConfigured } from "../src/lib/crypto";

async function main() {
  if (!isEncryptionConfigured()) {
    console.error("ENCRYPTION_KEY is not set (or is not 32 bytes). Nothing to do.");
    process.exit(1);
  }

  const rows = await db.select().from(channels);
  console.log(`Scanning ${rows.length} channels...`);

  let updated = 0;
  let alreadyDone = 0;

  for (const row of rows) {
    const metadata = row.metadata ?? {};
    const pageToken = metadata.pageAccessToken;

    const needsAccess = row.accessToken && !isEncrypted(row.accessToken);
    const needsRefresh = row.refreshToken && !isEncrypted(row.refreshToken);
    const needsPage = pageToken && !isEncrypted(pageToken);

    if (!needsAccess && !needsRefresh && !needsPage) {
      if (row.accessToken || pageToken) alreadyDone++;
      continue;
    }

    await db
      .update(channels)
      .set({
        ...(needsAccess && { accessToken: encryptSecret(row.accessToken) }),
        ...(needsRefresh && { refreshToken: encryptSecret(row.refreshToken) }),
        ...(needsPage && {
          metadata: { ...metadata, pageAccessToken: encryptSecret(pageToken) },
        }),
      })
      .where(eq(channels.id, row.id));

    updated++;
    console.log(`  encrypted channel ${row.id} (${row.platform})`);
  }

  console.log(`\nDone. ${updated} encrypted, ${alreadyDone} already encrypted.`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Backfill failed:", err);
  process.exit(1);
});
