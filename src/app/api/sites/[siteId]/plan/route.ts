import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { anthropic } from "@/lib/ai/client";
import {
  generateArchitecturePrompt,
  regenerateArchitecturePrompt,
} from "@/lib/ai/prompts/generate-architecture";

async function getConversationHistory(siteId: string): Promise<string> {
  const messages = await db.planningMessage.findMany({
    where: { siteId },
    orderBy: { createdAt: "asc" },
  });

  return messages
    .map((m) => `${m.role === "user" ? "USER" : "AI"}: ${m.content}`)
    .join("\n\n");
}

function parseArchitectureJson(text: string) {
  // Try to parse the response as JSON directly
  const cleaned = text.trim();

  // Try raw JSON first
  try {
    return JSON.parse(cleaned);
  } catch {
    // Try extracting from code block
    const jsonMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[1].trim());
    }
    // Try finding JSON object in text
    const objMatch = cleaned.match(/\{[\s\S]*\}/);
    if (objMatch) {
      return JSON.parse(objMatch[0]);
    }
    throw new Error("Could not parse architecture JSON from AI response");
  }
}

// POST: Generate initial architecture plan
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

  if (site.status !== "PLANNING") {
    return NextResponse.json(
      { error: "Site is not in planning phase" },
      { status: 400 }
    );
  }

  const conversationHistory = await getConversationHistory(siteId);
  if (!conversationHistory) {
    return NextResponse.json(
      { error: "No planning conversation found" },
      { status: 400 }
    );
  }

  const prompt = generateArchitecturePrompt(conversationHistory);

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: prompt.system,
    messages: [{ role: "user", content: prompt.user }],
  });

  const text =
    response.content[0].type === "text" ? response.content[0].text : "";
  const architecture = parseArchitectureJson(text);

  // Create or update site plan
  const sitePlan = await db.sitePlan.upsert({
    where: { siteId },
    create: {
      siteId,
      sitemap: architecture.pages || [],
      colorScheme: architecture.colorScheme || null,
      typography: architecture.typography || null,
      features: architecture.features || null,
      siteType: architecture.siteType || null,
      pageCount: architecture.pageCount || null,
      rawPlan: architecture.summary || text,
    },
    update: {
      sitemap: architecture.pages || [],
      colorScheme: architecture.colorScheme || null,
      typography: architecture.typography || null,
      features: architecture.features || null,
      siteType: architecture.siteType || null,
      pageCount: architecture.pageCount || null,
      rawPlan: architecture.summary || text,
      version: { increment: 1 },
    },
  });

  // Update site status to ARCHITECTURE
  await db.site.update({
    where: { id: siteId },
    data: { status: "ARCHITECTURE" },
  });

  return NextResponse.json(sitePlan);
}

// PATCH: Regenerate plan with feedback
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

  const site = await db.site.findUnique({
    where: { id: siteId },
    include: { sitePlan: true },
  });

  if (!site || site.userId !== user.id) {
    return NextResponse.json({ error: "Site not found" }, { status: 404 });
  }

  if (site.status !== "ARCHITECTURE") {
    return NextResponse.json(
      { error: "Site is not in architecture phase" },
      { status: 400 }
    );
  }

  if (!site.sitePlan) {
    return NextResponse.json(
      { error: "No existing plan to modify" },
      { status: 400 }
    );
  }

  const conversationHistory = await getConversationHistory(siteId);
  const currentPlanJson = JSON.stringify(
    {
      siteType: site.sitePlan.siteType,
      pageCount: site.sitePlan.pageCount,
      pages: site.sitePlan.sitemap,
      colorScheme: site.sitePlan.colorScheme,
      typography: site.sitePlan.typography,
      features: site.sitePlan.features,
      summary: site.sitePlan.rawPlan,
    },
    null,
    2
  );

  const prompt = regenerateArchitecturePrompt(
    conversationHistory,
    currentPlanJson,
    feedback
  );

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: prompt.system,
    messages: [{ role: "user", content: prompt.user }],
  });

  const text =
    response.content[0].type === "text" ? response.content[0].text : "";
  const architecture = parseArchitectureJson(text);

  const updatedPlan = await db.sitePlan.update({
    where: { siteId },
    data: {
      sitemap: architecture.pages || [],
      colorScheme: architecture.colorScheme || null,
      typography: architecture.typography || null,
      features: architecture.features || null,
      siteType: architecture.siteType || null,
      pageCount: architecture.pageCount || null,
      rawPlan: architecture.summary || text,
      version: { increment: 1 },
    },
  });

  return NextResponse.json(updatedPlan);
}
