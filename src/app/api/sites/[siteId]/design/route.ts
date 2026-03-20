import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { generateDesigns, isStitchEnabled } from "@/lib/ai/stitch";

/**
 * POST /api/sites/[siteId]/design
 *
 * Triggers Stitch design generation for all pages in the site plan.
 * Requires site to be in ARCHITECTURE status with a valid site plan.
 * Sets status to DESIGNING during generation, then back to ARCHITECTURE when done.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ siteId: string }> }
) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { siteId } = await params;

  if (!isStitchEnabled()) {
    return NextResponse.json(
      { error: "Stitch integration is not configured. Set STITCH_API_KEY in your environment." },
      { status: 503 }
    );
  }

  const user = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const site = await db.site.findUnique({
    where: { id: siteId },
    include: { sitePlan: true },
  });

  if (!site || site.userId !== user.id) {
    return NextResponse.json({ error: "Site not found" }, { status: 404 });
  }

  if (site.status !== "ARCHITECTURE") {
    return NextResponse.json(
      { error: "Site must be in architecture phase to generate designs" },
      { status: 400 }
    );
  }

  if (!site.sitePlan) {
    return NextResponse.json(
      { error: "No site plan found — generate architecture first" },
      { status: 400 }
    );
  }

  const pages = site.sitePlan.sitemap as Array<{
    name: string;
    path: string;
    sections: string[];
    purpose: string;
  }>;

  if (!pages || pages.length === 0) {
    return NextResponse.json(
      { error: "Site plan has no pages" },
      { status: 400 }
    );
  }

  // Set status to DESIGNING
  await db.site.update({
    where: { id: siteId },
    data: { status: "DESIGNING" },
  });

  try {
    const result = await generateDesigns({
      businessName: site.name,
      description: site.description,
      siteType: site.sitePlan.siteType,
      colorScheme: site.sitePlan.colorScheme as Record<string, string> | null,
      typography: site.sitePlan.typography as Record<string, string> | null,
      pages,
    });

    // Store designs in site plan
    await db.sitePlan.update({
      where: { siteId },
      data: {
        stitchProjectId: result.stitchProjectId,
        designScreens: JSON.parse(JSON.stringify(result.designs)),
      },
    });

    // Return to ARCHITECTURE so user can review designs + approve
    await db.site.update({
      where: { id: siteId },
      data: { status: "ARCHITECTURE" },
    });

    return NextResponse.json({
      stitchProjectId: result.stitchProjectId,
      designs: result.designs.map((d) => ({
        pageName: d.pageName,
        pagePath: d.pagePath,
        imageUrl: d.imageUrl,
      })),
    });
  } catch (error) {
    console.error("[design] Stitch generation failed:", error);

    // Revert status back to ARCHITECTURE so user can retry or skip
    await db.site.update({
      where: { id: siteId },
      data: { status: "ARCHITECTURE" },
    });

    return NextResponse.json(
      {
        error: "Design generation failed",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/sites/[siteId]/design
 *
 * Returns the current design screens for a site (if any).
 */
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

  const site = await db.site.findUnique({
    where: { id: siteId },
    include: { sitePlan: true },
  });

  if (!site || site.userId !== user.id) {
    return NextResponse.json({ error: "Site not found" }, { status: 404 });
  }

  if (!site.sitePlan?.designScreens) {
    return NextResponse.json({ designs: null, stitchEnabled: isStitchEnabled() });
  }

  return NextResponse.json({
    stitchProjectId: site.sitePlan.stitchProjectId,
    designs: site.sitePlan.designScreens,
    stitchEnabled: isStitchEnabled(),
  });
}
