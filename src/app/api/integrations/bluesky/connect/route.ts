import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { channels, users } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { requireApiUser } from "@/lib/auth";
import { getAccountOwnerId } from "@/lib/team";
import { assertWithinLimit, PlanLimitError } from "@/lib/plans";
import { isPlatformConfigured } from "@/lib/social-auth";
import { createBlueskySession, getBlueskyProfile } from "@/lib/bluesky";

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;

  if (!isPlatformConfigured("bluesky")) {
    return NextResponse.json({ error: "Bluesky is not configured" }, { status: 400 });
  }

  try {
    const session = await createBlueskySession();
    const profile = await getBlueskyProfile(session);

    const name = profile?.displayName || session.handle;
    const handle = `@${session.handle}`;
    const followers = profile?.followersCount ?? 0;
    const ownerId = await getAccountOwnerId(auth.userId);

    const existing = await db
      .select()
      .from(channels)
      .where(
        and(
          eq(channels.userId, ownerId),
          eq(channels.platform, "bluesky"),
          eq(channels.platformUserId, session.did)
        )
      )
      .limit(1);

    const values = {
      accessToken: session.accessJwt,
      refreshToken: session.refreshJwt,
      tokenExpiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      connected: true,
      name,
      handle,
      followers,
    };

    if (existing.length) {
      await db.update(channels).set(values).where(eq(channels.id, existing[0].id));
    } else {
      const [owner] = await db.select({ plan: users.plan }).from(users).where(eq(users.id, ownerId)).limit(1);
      const current = await db.select({ id: channels.id }).from(channels).where(eq(channels.userId, ownerId));
      assertWithinLimit(owner?.plan || "starter", "channels", current.length, "connected channels");

      await db.insert(channels).values({
        userId: ownerId,
        platform: "bluesky",
        platformUserId: session.did,
        ...values,
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Bluesky connect error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to connect Bluesky" },
      { status: err instanceof PlanLimitError ? 402 : 400 }
    );
  }
}
