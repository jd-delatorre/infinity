import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { inngest } from "@/inngest/client";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ siteId: string; recId: string }> }
) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { siteId, recId } = await params;

  const user = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Verify ownership
  const site = await db.site.findFirst({
    where: { id: siteId, userId: user.id },
  });
  if (!site) {
    return NextResponse.json({ error: "Site not found" }, { status: 404 });
  }

  const rec = await db.recommendation.findFirst({
    where: { id: recId, siteId, status: "PENDING" },
  });
  if (!rec) {
    return NextResponse.json(
      { error: "Recommendation not found or not pending" },
      { status: 404 }
    );
  }

  // Update status
  await db.recommendation.update({
    where: { id: recId },
    data: { status: "APPROVED", approvedAt: new Date() },
  });

  // Trigger implementation via Inngest
  await inngest.send({
    name: "recommendation/approved",
    data: { recommendationId: recId },
  });

  // Audit log
  await db.auditLog.create({
    data: {
      siteId,
      userId: user.id,
      actor: "USER",
      action: "recommendation.approved",
      metadata: { recommendationId: recId, title: rec.title },
    },
  });

  return NextResponse.json({ success: true });
}
