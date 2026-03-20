import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { anthropic } from "@/lib/ai/client";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ siteId: string }> }
) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { siteId } = await params;
  const { searchParams } = new URL(request.url);
  const page = searchParams.get("page") || "/";

  const user = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const site = await db.site.findUnique({ where: { id: siteId } });
  if (!site || site.userId !== user.id) {
    return NextResponse.json({ error: "Site not found" }, { status: 404 });
  }

  console.log(`[preview] Site ${siteId} status: ${site.status}, hasFiles: ${!!site.generatedFiles}`);

  if (!site.generatedFiles) {
    return NextResponse.json(
      { error: "No generated files found", status: site.status },
      { status: 400 }
    );
  }

  const fileMap = site.generatedFiles as Record<string, string>;
  const allKeys = Object.keys(fileMap);
  console.log(`[preview] Total files: ${allKeys.length}, keys: ${allKeys.join(", ")}`);

  // Find all preview pages
  const previewPages = Object.keys(fileMap)
    .filter((path) => path.startsWith("_preview/") && path.endsWith(".html"))
    .map((path) => {
      const pagePath = path
        .replace("_preview/", "/")
        .replace("/index.html", "/")
        .replace(".html", "");
      return pagePath === "/" ? "/" : pagePath;
    });

  console.log(`[preview] Preview pages found: ${previewPages.length}`);

  // Find the requested preview file
  let previewPath: string;
  if (page === "/") {
    previewPath = "_preview/index.html";
  } else {
    previewPath = `_preview${page}.html`;
  }

  let html = fileMap[previewPath];

  if (!html) {
    // Fallback: try to find any preview file
    const firstPreview = allKeys.find(
      (path) => path.startsWith("_preview/") && path.endsWith(".html")
    );
    if (firstPreview) {
      console.log(`[preview] Exact match not found for "${previewPath}", falling back to "${firstPreview}"`);
      return NextResponse.json({
        html: fileMap[firstPreview],
        pages: previewPages.length > 0 ? previewPages : ["/"],
        currentPage: page,
      });
    }

    // No preview files at all — generate preview HTML on-demand using AI
    console.log(`[preview] No _preview/ files found. Generating preview HTML from source files via AI...`);

    try {
      const previewHtml = await generatePreviewFromSource(fileMap);

      // Save the generated preview back to DB so we don't regenerate next time
      const updatedFiles = { ...fileMap, "_preview/index.html": previewHtml };
      await db.site.update({
        where: { id: siteId },
        data: { generatedFiles: updatedFiles },
      });

      return NextResponse.json({
        html: previewHtml,
        pages: ["/"],
        currentPage: "/",
      });
    } catch (err) {
      console.error("[preview] Failed to generate preview:", err);
      return NextResponse.json(
        {
          error: "Failed to generate preview HTML",
          availableFiles: allKeys,
        },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    html,
    pages: previewPages.length > 0 ? previewPages : ["/"],
    currentPage: page,
  });
}

/**
 * Generate a self-contained HTML preview from Next.js source files using AI.
 * This is used when the build step didn't produce _preview/*.html files.
 */
async function generatePreviewFromSource(
  fileMap: Record<string, string>
): Promise<string> {
  // Collect relevant source files (pages, components, CSS)
  const relevantFiles = Object.entries(fileMap)
    .filter(
      ([path]) =>
        path.startsWith("src/") &&
        (path.endsWith(".tsx") ||
          path.endsWith(".jsx") ||
          path.endsWith(".css"))
    )
    .map(([path, content]) => `--- ${path} ---\n${content}`)
    .join("\n\n");

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 8000,
    system: `You convert Next.js React source files into a single self-contained HTML preview file.

RULES:
- Output ONLY the HTML — no markdown, no explanation, no code fences
- Use <script src="https://cdn.tailwindcss.com"></script> for styling
- Convert all JSX to plain HTML (className → class, etc.)
- Inline all content — the page must work in an iframe with no external dependencies except the Tailwind CDN
- Keep all text content, colors, layout, and styling as close to the original as possible
- Replace next/image with regular <img> tags
- Replace Next.js Link with regular <a> tags
- Remove any React hooks, state, or interactivity that can't work in static HTML
- The output must be a complete, valid HTML document`,
    messages: [
      {
        role: "user",
        content: `Convert these Next.js source files into a single self-contained HTML preview:\n\n${relevantFiles}`,
      },
    ],
  });

  const text =
    response.content[0].type === "text" ? response.content[0].text : "";

  // Clean up — remove any accidental code fences
  return text
    .replace(/^```html?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .trim();
}
