import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import bcrypt from "bcryptjs";
import { users, channels, posts, analyticsDaily, sessions } from "./schema";

async function seed() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || "postgresql://postgres:postgres@127.0.0.1:5432/app_db",
  });
  const db = drizzle(pool);

  // Clear existing data
  await db.delete(sessions);
  await db.delete(analyticsDaily);
  await db.delete(posts);
  await db.delete(channels);
  await db.delete(users);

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
    { userId, platform: "twitter", name: "Scheduliz HQ", handle: "@scheduliz", avatarUrl: null, connected: true, followers: 12450 },
    { userId, platform: "instagram", name: "Scheduliz", handle: "@scheduliz.app", avatarUrl: null, connected: true, followers: 8230 },
    { userId, platform: "linkedin", name: "Scheduliz Inc", handle: "scheduliz-inc", avatarUrl: null, connected: true, followers: 5670 },
    { userId, platform: "facebook", name: "Scheduliz", handle: "scheduliz", avatarUrl: null, connected: true, followers: 3890 },
    { userId, platform: "youtube", name: "Scheduliz", handle: "@scheduliz", avatarUrl: null, connected: false, followers: 1240 },
    { userId, platform: "tiktok", name: "Scheduliz", handle: "@scheduliz", avatarUrl: null, connected: true, followers: 15600 },
    { userId, platform: "reddit", name: "r/scheduliz", handle: "u/scheduliz", avatarUrl: null, connected: false, followers: 890 },
    { userId, platform: "pinterest", name: "Scheduliz", handle: "scheduliz", avatarUrl: null, connected: true, followers: 2100 },
  ]);

  // Seed posts
  const now = new Date();
  const postData = [
    {
      userId,
      content: "🚀 Exciting news! We just launched our new AI content assistant. Generate posts, images, and videos with a single prompt. Try it today! #AI #SocialMedia",
      status: "published",
      scheduledAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
      publishedAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
      platforms: ["twitter", "linkedin"],
      mediaUrls: [] as string[],
      likes: 234, comments: 45, shares: 89, impressions: 12500,
    },
    {
      userId,
      content: "5 tips to boost your social media engagement in 2025:\n\n1. Post consistently\n2. Use AI for content ideas\n3. Engage with your audience\n4. Analyze your metrics\n5. Cross-post strategically\n\nWhich tip resonates most with you?",
      status: "published",
      scheduledAt: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
      publishedAt: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
      platforms: ["twitter", "linkedin", "facebook"],
      mediaUrls: [] as string[],
      likes: 567, comments: 123, shares: 201, impressions: 28900,
    },
    {
      userId,
      content: "Behind the scenes of building Scheduliz 🛠️\n\nOur team has been working around the clock to bring you the best social media scheduling experience. Sneak peek of what's coming next!",
      status: "scheduled",
      scheduledAt: new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000),
      publishedAt: null,
      platforms: ["instagram", "tiktok"],
      mediaUrls: [] as string[],
      likes: 0, comments: 0, shares: 0, impressions: 0,
    },
    {
      userId,
      content: "How we grew from 0 to 50K users in 12 months — a thread 🧵\n\nIt all started with a simple idea: make social media management accessible to everyone...",
      status: "scheduled",
      scheduledAt: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000),
      publishedAt: null,
      platforms: ["twitter"],
      mediaUrls: [] as string[],
      likes: 0, comments: 0, shares: 0, impressions: 0,
    },
    {
      userId,
      content: "📊 Monthly analytics report is live! Check out your growth dashboard to see how your content performed across all channels.",
      status: "scheduled",
      scheduledAt: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
      publishedAt: null,
      platforms: ["twitter", "linkedin", "facebook"],
      mediaUrls: [] as string[],
      likes: 0, comments: 0, shares: 0, impressions: 0,
    },
    {
      userId,
      content: "New feature alert! 🎉 You can now schedule Instagram Reels and TikTok videos directly from Scheduliz. No more switching between apps!",
      status: "draft",
      scheduledAt: null,
      publishedAt: null,
      platforms: ["instagram", "tiktok"],
      mediaUrls: [] as string[],
      likes: 0, comments: 0, shares: 0, impressions: 0,
    },
    {
      userId,
      content: "The power of consistency in social media marketing cannot be overstated. Here's why showing up every day matters more than going viral once...",
      status: "draft",
      scheduledAt: null,
      publishedAt: null,
      platforms: ["linkedin"],
      mediaUrls: [] as string[],
      likes: 0, comments: 0, shares: 0, impressions: 0,
    },
    {
      userId,
      content: "🎯 Pro tip: Use our AI assistant to generate platform-specific versions of your content. What works on LinkedIn might not work on TikTok!",
      status: "published",
      scheduledAt: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
      publishedAt: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
      platforms: ["twitter", "instagram"],
      mediaUrls: [] as string[],
      likes: 189, comments: 34, shares: 67, impressions: 9800,
    },
    {
      userId,
      content: "Join our upcoming webinar: 'Mastering Social Media Automation' 📅 This Thursday at 2 PM EST. Register now at scheduliz.com/webinar",
      status: "scheduled",
      scheduledAt: new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000),
      publishedAt: null,
      platforms: ["twitter", "linkedin", "facebook", "instagram"],
      mediaUrls: [] as string[],
      likes: 0, comments: 0, shares: 0, impressions: 0,
    },
    {
      userId,
      content: "We're hiring! Looking for a Senior Frontend Engineer to join our growing team. If you're passionate about building beautiful UIs, we'd love to hear from you 💼",
      status: "published",
      scheduledAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
      publishedAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
      platforms: ["linkedin", "twitter"],
      mediaUrls: [] as string[],
      likes: 345, comments: 78, shares: 156, impressions: 18700,
    },
  ];

  await db.insert(posts).values(postData);

  // Seed analytics (last 30 days)
  const platformsList = ["twitter", "instagram", "linkedin", "facebook", "tiktok"];
  const analyticsData = [];
  for (let i = 29; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    date.setHours(0, 0, 0, 0);
    for (const platform of platformsList) {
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

  console.log("Seed completed successfully!");
  console.log("");
  console.log("Demo account credentials:");
  console.log("  Email:    demo@scheduliz.com");
  console.log("  Password: demo123");

  await pool.end();
}

seed().catch(console.error);
