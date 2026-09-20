import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq, and, ne } from "drizzle-orm";
import { requireApiUser } from "@/lib/auth";
import { isValidTimeZone } from "@/lib/timezone";

async function updateProfile(req: NextRequest): Promise<NextResponse> {
  const auth = await requireApiUser(req);
  if (auth instanceof NextResponse) return auth;
  const { userId } = auth;

  const body = await req.json();
  const firstName = typeof body.firstName === "string" ? body.firstName.trim() : undefined;
  const lastName = typeof body.lastName === "string" ? body.lastName.trim() : undefined;
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : undefined;
  const company = typeof body.company === "string" ? body.company.trim() : undefined;

  const timezone = typeof body.timezone === "string" ? body.timezone.trim() : undefined;
  if (timezone !== undefined && !isValidTimeZone(timezone)) {
    return NextResponse.json({ error: "Invalid timezone" }, { status: 400 });
  }

  if (firstName === "" || lastName === "" || email === "") {
    return NextResponse.json(
      { error: "First name, last name, and email are required" },
      { status: 400 }
    );
  }

  if (email !== undefined) {
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, email), ne(users.id, userId)))
      .limit(1);
    if (existing.length > 0) {
      return NextResponse.json({ error: "Email is already in use" }, { status: 409 });
    }
  }

  const [updated] = await db
    .update(users)
    .set({
      ...(firstName !== undefined && { firstName }),
      ...(lastName !== undefined && { lastName }),
      ...(email !== undefined && { email }),
      ...(company !== undefined && { company: company || null }),
      ...(timezone !== undefined && { timezone }),
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning({
      id: users.id,
      firstName: users.firstName,
      lastName: users.lastName,
      email: users.email,
      company: users.company,
      timezone: users.timezone,
    });

  if (!updated) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ user: updated });
}

function isMissingColumn(err: unknown): boolean {
  for (let e: unknown = err, i = 0; e && i < 4; i++, e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: string }).code === "42703") return true; // Postgres undefined_column
  }
  return false;
}

/** Always answers with JSON — an uncaught throw would otherwise be an empty 500. */
export async function PATCH(req: NextRequest) {
  try {
    return await updateProfile(req);
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    console.error("Profile update failed:", err);
    if (isMissingColumn(err)) {
      return NextResponse.json(
        { error: "Database is missing the users.timezone column — run the timezone migration (drizzle/0005_add_user_timezone.sql)." },
        { status: 500 }
      );
    }
    return NextResponse.json({ error: "Could not save profile. Please try again." }, { status: 500 });
  }
}
