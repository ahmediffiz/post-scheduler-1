import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { channels, users } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import { assertWithinLimit, PlanLimitError } from "@/lib/plans";
import { isPlatformConfigured } from "@/lib/social-auth";
import { getTelegramBotInfo, getTelegramChat } from "@/lib/telegram";

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  if (!isPlatformConfigured("telegram")) {
    return NextResponse.json({ error: "Telegram is not configured" }, { status: 400 });
  }

  const body = await req.json().catch(() => ({}));
  const chatId = typeof body.chatId === "string" ? body.chatId.trim() : "";
  if (!chatId) {
    return NextResponse.json({ error: "Chat ID is required" }, { status: 400 });
  }

  try {
    const bot = await getTelegramBotInfo();
    const chat = await getTelegramChat(chatId);

    // getChat succeeds when handed the bot's own ID — a bot is a valid chat —
    // so this used to connect cleanly and then fail at publish time with
    // "the bot can't send messages to the bot". Reject it at connect instead,
    // where we can explain what to paste.
    if (String(chat.id) === String(bot.id) || chat.type === "bot") {
      return NextResponse.json(
        {
          error:
            `That is the bot's own ID, not a destination. Add @${bot.username} to your ` +
            `channel or group (as an admin), then paste that chat's ID or @username here.`,
        },
        { status: 400 }
      );
    }

    const name = chat.title || chat.username || chat.first_name || "Telegram";
    const handle = chat.username ? `@${chat.username}` : `Chat ${chat.id}`;
    const platformUserId = String(chat.id);
    const ownerId = await getAccountOwnerId(auth.userId);

    const existing = await db
      .select()
      .from(channels)
      .where(
        and(
          eq(channels.userId, ownerId),
          eq(channels.platform, "telegram"),
          eq(channels.platformUserId, platformUserId)
        )
      )
      .limit(1);

    if (existing.length) {
      await db
        .update(channels)
        .set({ connected: true, name, handle })
        .where(eq(channels.id, existing[0].id));
    } else {
      const [owner] = await db.select({ plan: users.plan }).from(users).where(eq(users.id, ownerId)).limit(1);
      const current = await db.select({ id: channels.id }).from(channels).where(eq(channels.userId, ownerId));
      assertWithinLimit(owner?.plan || "starter", "channels", current.length, "connected channels");

      await db.insert(channels).values({
        userId: ownerId,
        platform: "telegram",
        name,
        handle,
        platformUserId,
        connected: true,
        followers: 0,
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Telegram connect error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to connect Telegram" },
      { status: err instanceof PlanLimitError ? 402 : 400 }
    );
  }
}
