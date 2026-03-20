import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { anthropic } from "@/lib/ai/client";
import { adjustSitePrompt } from "@/lib/ai/prompts/adjust-site";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ siteId: string }> }
) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { siteId } = await params;
  const body = await request.json();
  const { feedback } = body;

  if (!feedback || typeof feedback !== "string") {
    return NextResponse.json(
      { error: "Feedback is required" },
      { status: 400 }
    );
  }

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
      { error: "Site must be in preview phase to adjust" },
      { status: 400 }
    );
  }

  if (!site.generatedFiles) {
    return NextResponse.json(
      { error: "No generated files found" },
      { status: 400 }
    );
  }

  const currentFiles = site.generatedFiles as Record<string, string>;

  const prompt = adjustSitePrompt(currentFiles, feedback);

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 16000,
    system: prompt.system,
    messages: [{ role: "user", content: prompt.user }],
  });

  const textContent = response.content.find((c) => c.type === "text");
  if (!textContent || textContent.type !== "text") {
    return NextResponse.json(
      { error: "No response from AI" },
      { status: 500 }
    );
  }

  // Parse modified files
  const modifiedFiles = parseFiles(textContent.text);

  // Merge modified files into existing file map
  const updatedFiles = { ...currentFiles };
  for (const f of modifiedFiles) {
    updatedFiles[f.path] = f.content;
  }

  // Save updated files
  await db.site.update({
    where: { id: siteId },
    data: { generatedFiles: updatedFiles },
  });

  return NextResponse.json({
    modifiedCount: modifiedFiles.length,
    modifiedPaths: modifiedFiles.map((f) => f.path),
  });
}

function parseFiles(text: string): Array<{ path: string; content: string }> {
  const files: Array<{ path: string; content: string }> = [];
  const regex = /```(\S+)\n([\s\S]*?)```/g;
  let match;

  while ((match = regex.exec(text)) !== null) {
    const path = match[1];
    const content = match[2].trim();
    if (!path.includes("/") && !path.includes(".")) continue;
    files.push({ path, content });
  }

  return files;
}
