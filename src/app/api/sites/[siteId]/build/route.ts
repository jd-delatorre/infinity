import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { inngest } from "@/inngest/client";
import { deductCredits, CREDIT_COSTS } from "@/lib/credits";

export async function POST(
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

  const site = await db.site.findUnique({ where: { id: siteId } });
  if (!site || site.userId !== user.id) {
    return NextResponse.json({ error: "Site not found" }, { status: 404 });
  }

  if (site.status !== "ARCHITECTURE" && site.status !== "DESIGNING") {
    return NextResponse.json(
      { error: "Site must be in architecture or design phase to start build" },
      { status: 400 }
    );
  }

  // Check credits
  if (user.creditsBalance < CREDIT_COSTS.SITE_GENERATION) {
    return NextResponse.json(
      {
        error: "Insufficient credits",
        required: CREDIT_COSTS.SITE_GENERATION,
        balance: user.creditsBalance,
      },
      { status: 402 }
    );
  }

  // Deduct credits
  const { success } = await deductCredits(
    user.id,
    "SITE_GENERATION",
    `Site build: ${site.name}`,
    { siteId: site.id }
  );

  if (!success) {
    return NextResponse.json(
      { error: "Insufficient credits" },
      { status: 402 }
    );
  }

  // Update status and trigger build
  await db.site.update({
    where: { id: siteId },
    data: { status: "BUILDING" },
  });

  await inngest.send({
    name: "site/build",
    data: { siteId },
  });

  return NextResponse.json({ status: "BUILDING" });
}
