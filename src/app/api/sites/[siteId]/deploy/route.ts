import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { inngest } from "@/inngest/client";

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

  if (site.status !== "PREVIEW") {
    return NextResponse.json(
      { error: "Site must be in preview phase to deploy" },
      { status: 400 }
    );
  }

  if (!site.generatedFiles) {
    return NextResponse.json(
      { error: "No generated files found" },
      { status: 400 }
    );
  }

  // Update status and trigger deploy
  await db.site.update({
    where: { id: siteId },
    data: { status: "DEPLOYING" },
  });

  await inngest.send({
    name: "site/deploy",
    data: { siteId },
  });

  return NextResponse.json({ status: "DEPLOYING" });
}
