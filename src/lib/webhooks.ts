import crypto from "crypto";
import { db } from "@/db";
import { webhooks, webhookLogs } from "@/db/schema";
import { eq, and } from "drizzle-orm";

/** Generate a webhook signing secret */
export function generateWebhookSecret(): string {
  return `whsec_${crypto.randomBytes(24).toString("hex")}`;
}

/** Sign a webhook payload with HMAC-SHA256 */
export function signPayload(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

/** Trigger all webhooks for a given event */
export async function triggerWebhooks(
  event: string,
  data: Record<string, unknown>,
  userId?: number
) {
  const filters = [eq(webhooks.enabled, true)];
  if (userId) filters.push(eq(webhooks.userId, userId));

  const hooks = await db
    .select()
    .from(webhooks)
    .where(and(...filters));

  for (const hook of hooks) {
    // Check if this hook subscribes to this event
    if (!hook.events.includes(event) && !hook.events.includes("*")) continue;

    const payload = JSON.stringify({
      event,
      data,
      timestamp: new Date().toISOString(),
      webhookId: hook.id,
    });

    const signature = signPayload(payload, hook.secret);

    let responseStatus = 0;
    let responseBody = "";
    let success = false;

    try {
      const res = await fetch(hook.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Webhook-Signature": signature,
          "X-Webhook-Event": event,
          "User-Agent": "Scheduliz-Webhooks/1.0",
        },
        body: payload,
        signal: AbortSignal.timeout(10000), // 10s timeout
      });

      responseStatus = res.status;
      responseBody = await res.text().catch(() => "");
      success = res.ok;
    } catch (err) {
      responseBody = err instanceof Error ? err.message : "Connection failed";
    }

    // Log the delivery
    await db.insert(webhookLogs).values({
      webhookId: hook.id,
      event,
      payload: { event, data },
      responseStatus,
      responseBody: responseBody.slice(0, 2000),
      success,
    });

    // Update webhook status
    await db.update(webhooks).set({
      lastTriggeredAt: new Date(),
      failCount: success ? 0 : hook.failCount + 1,
    }).where(eq(webhooks.id, hook.id));

    // Auto-disable after 10 consecutive failures
    if (!success && hook.failCount >= 9) {
      await db.update(webhooks).set({ enabled: false }).where(eq(webhooks.id, hook.id));
    }
  }
}
