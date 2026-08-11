import { db } from "@/db";
import { users, channels, posts, analyticsDaily, sessions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";

export async function POST(req: NextRequest) {
  // Guard: never allow seeding in production, and require a matching
  // SEED_SECRET so this endpoint can't be triggered by anyone who finds it.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Seeding is disabled in production" }, { status: 403 });
  }
  const seedSecret = process.env.SEED_SECRET;
  if (seedSecret) {
    const provided =
      req.headers.get("x-seed-secret") || req.nextUrl.searchParams.get("secret");
    if (provided !== seedSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    // Check if demo user already exists
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, "demo@scheduliz.com"))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json({ message: "Demo data already exists", seeded: false });
    }

    // Create demo user
    const passwordHash = await bcrypt.hash("demo123", 12);
    const [demoUser] = await db.insert(users).values({
      firstName: "John",
      lastName: "Doe",
      email: "demo@scheduliz.com",
      passwordHash,
      company: "Acme Inc",
      plan: "pro",
    }).returning();

    const userId = demoUser.id;

    // Seed channels
    await db.insert(channels).values([
      { userId, platform: "twitter", name: "Scheduliz HQ", handle: "@scheduliz", connected: true, followers: 12450 },
      { userId, platform: "instagram", name: "Scheduliz", handle: "@scheduliz.app", connected: true, followers: 8230 },
      { userId, platform: "linkedin", name: "Scheduliz Inc", handle: "scheduliz-inc", connected: true, followers: 5670 },
      { userId, platform: "facebook", name: "Scheduliz", handle: "scheduliz", connected: true, followers: 3890 },
      { userId, platform: "youtube", name: "Scheduliz", handle: "@scheduliz", connected: false, followers: 1240 },
      { userId, platform: "tiktok", name: "Scheduliz", handle: "@scheduliz", connected: true, followers: 15600 },
      { userId, platform: "reddit", name: "r/scheduliz", handle: "u/scheduliz", connected: false, followers: 890 },
      { userId, platform: "pinterest", name: "Scheduliz", handle: "scheduliz", connected: true, followers: 2100 },
    ]);

    const now = new Date();
    await db.insert(posts).values([
      { userId, content: "🚀 Exciting news! We just launched our new AI content assistant. #AI #SocialMedia", status: "published", scheduledAt: new Date(now.getTime() - 2*86400000), publishedAt: new Date(now.getTime() - 2*86400000), platforms: ["twitter", "linkedin"], mediaUrls: [], likes: 234, comments: 45, shares: 89, impressions: 12500 },
      { userId, content: "5 tips to boost your social media engagement:\n1. Post consistently\n2. Use AI\n3. Engage\n4. Analyze\n5. Cross-post", status: "published", scheduledAt: new Date(now.getTime() - 86400000), publishedAt: new Date(now.getTime() - 86400000), platforms: ["twitter", "linkedin", "facebook"], mediaUrls: [], likes: 567, comments: 123, shares: 201, impressions: 28900 },
      { userId, content: "Behind the scenes of building Scheduliz 🛠️", status: "scheduled", scheduledAt: new Date(now.getTime() + 86400000), platforms: ["instagram", "tiktok"], mediaUrls: [], likes: 0, comments: 0, shares: 0, impressions: 0 },
      { userId, content: "How we grew from 0 to 50K users — a thread 🧵", status: "scheduled", scheduledAt: new Date(now.getTime() + 2*86400000), platforms: ["twitter"], mediaUrls: [], likes: 0, comments: 0, shares: 0, impressions: 0 },
      { userId, content: "📊 Monthly analytics report is live!", status: "scheduled", scheduledAt: new Date(now.getTime() + 3*86400000), platforms: ["twitter", "linkedin", "facebook"], mediaUrls: [], likes: 0, comments: 0, shares: 0, impressions: 0 },
      { userId, content: "New feature alert! 🎉 Schedule Instagram Reels directly!", status: "draft", platforms: ["instagram", "tiktok"], mediaUrls: [], likes: 0, comments: 0, shares: 0, impressions: 0 },
      { userId, content: "🎯 Pro tip: Use AI for platform-specific content versions!", status: "published", scheduledAt: new Date(now.getTime() - 3*86400000), publishedAt: new Date(now.getTime() - 3*86400000), platforms: ["twitter", "instagram"], mediaUrls: [], likes: 189, comments: 34, shares: 67, impressions: 9800 },
      { userId, content: "We're hiring! Senior Frontend Engineer 💼", status: "published", scheduledAt: new Date(now.getTime() - 5*86400000), publishedAt: new Date(now.getTime() - 5*86400000), platforms: ["linkedin", "twitter"], mediaUrls: [], likes: 345, comments: 78, shares: 156, impressions: 18700 },
    ]);

    // Seed analytics
    const platforms = ["twitter", "instagram", "linkedin", "facebook", "tiktok"];
    const analyticsData = [];
    for (let i = 29; i >= 0; i--) {
      const date = new Date(now.getTime() - i * 86400000);
      date.setHours(0, 0, 0, 0);
      for (const platform of platforms) {
        analyticsData.push({
          userId,
          date,
          platform,
          followers: Math.floor(Math.random() * 200) + 50,
          impressions: Math.floor(Math.random() * 5000) + 1000,
          engagement: Math.floor(Math.random() * 500) + 100,
          clicks: Math.floor(Math.random() * 300) + 50,
        });
      }
    }
    await db.insert(analyticsDaily).values(analyticsData);

    return NextResponse.json({ message: "Demo data seeded successfully", seeded: true });
  } catch (error) {
    console.error("Seed error:", error);
    return NextResponse.json({ error: "Seed failed" }, { status: 500 });
  }
}
