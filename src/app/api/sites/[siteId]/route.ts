import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ siteId: string }> }
) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { siteId } = await params;

  const user = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const site = await db.site.findFirst({
    where: { id: siteId, userId: user.id },
    include: {
      recommendations: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
      analyticsSnapshots: {
        orderBy: { periodEnd: "desc" },
        take: 8,
      },
      deployments: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      _count: {
        select: {
          recommendations: true,
          abTests: true,
          deployments: true,
        },
      },
    },
  });

  if (!site) {
    return NextResponse.json({ error: "Site not found" }, { status: 404 });
  }

  return NextResponse.json(site);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ siteId: string }> }
) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { siteId } = await params;

  const user = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const site = await db.site.findFirst({
    where: { id: siteId, userId: user.id },
  });

  if (!site) {
    return NextResponse.json({ error: "Site not found" }, { status: 404 });
  }

  // Cascade delete is handled by Prisma schema (onDelete: Cascade on relations)
  await db.site.delete({ where: { id: siteId } });

  return NextResponse.json({ success: true });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ siteId: string }> }
) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { siteId } = await params;
  const body = await request.json();

  const user = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const site = await db.site.findFirst({
    where: { id: siteId, userId: user.id },
  });

  if (!site) {
    return NextResponse.json({ error: "Site not found" }, { status: 404 });
  }

  const updated = await db.site.update({
    where: { id: siteId },
    data: {
      name: body.name,
      autoApprove: body.autoApprove,
      status: body.status,
      domain: body.domain,
    },
  });

  return NextResponse.json(updated);
}
