import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { z } from "zod/v4";

const createSiteSchema = z.object({
  name: z.string().min(1).max(100),
});

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = createSiteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.issues },
      { status: 400 }
    );
  }

  // Get internal user
  const user = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Create the site record in PLANNING status — no credits deducted yet
  const site = await db.site.create({
    data: {
      userId: user.id,
      name: parsed.data.name,
      status: "PLANNING",
    },
  });

  return NextResponse.json(site, { status: 201 });
}

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const sites = await db.site.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      recommendations: {
        where: { status: "PENDING" },
        select: { id: true },
      },
      _count: {
        select: { recommendations: true, deployments: true },
      },
    },
  });

  return NextResponse.json(sites);
}
