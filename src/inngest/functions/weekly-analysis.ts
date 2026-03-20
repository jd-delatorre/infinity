import { inngest } from "../client";
import { db } from "@/lib/db";
import { anthropic } from "@/lib/ai/client";
import type { SiteIntelligenceBrief, AgentProposal } from "@/types";

export const weeklyAnalysis = inngest.createFunction(
  {
    id: "weekly-analysis",
    retries: 2,
    triggers: [{ cron: "0 9 * * 1" }], // Monday at 9 AM UTC
  },
  async ({ step }) => {
    // Step 1: Get all active sites
    const sites = await step.run("get-active-sites", async () => {
      return db.site.findMany({
        where: { status: "ACTIVE" },
        select: { id: true, name: true },
      });
    });

    const results: Array<{ siteId: string; recommendations: number }> = [];

    // Step 2: Analyze each site
    for (const site of sites) {
      const result = await step.run(
        `analyze-site-${site.id}`,
        async () => {
          return analyzeSite(site.id);
        }
      );
      results.push({ siteId: site.id, recommendations: result });
    }

    return {
      sitesAnalyzed: sites.length,
      totalRecommendations: results.reduce((sum, r) => sum + r.recommendations, 0),
    };
  }
);

async function analyzeSite(siteId: string): Promise<number> {
  const site = await db.site.findUniqueOrThrow({
    where: { id: siteId },
    include: {
      recommendations: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      analyticsSnapshots: {
        orderBy: { periodEnd: "desc" },
        take: 2,
      },
      agentPlaybooks: true,
    },
  });

  // TODO: Fetch real analytics from PostHog API
  // For now, create a placeholder snapshot
  const snapshot = await db.analyticsSnapshot.create({
    data: {
      siteId,
      periodStart: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      periodEnd: new Date(),
      pageViews: 0,
      uniqueVisitors: 0,
      bounceRate: 0,
      avgSessionDuration: 0,
    },
  });

  // Step 1: Run Analytics Agent to produce Intelligence Brief
  const brief = await runAnalyticsAgent(site, snapshot);

  // Step 2: Orchestrator identifies problems and dispatches specialists
  const proposals = await runOrchestratorAndSpecialists(site, brief);

  // Step 3: Store top recommendations
  const topProposals = proposals.slice(0, 3);

  for (const proposal of topProposals) {
    await db.recommendation.create({
      data: {
        siteId,
        category: mapCategory(proposal.category),
        agentType: mapAgentType(proposal.agentType),
        title: proposal.title,
        description: proposal.description,
        reasoning: proposal.reasoning,
        priority: Math.round(proposal.priorityScore * 10),
        status: site.autoApprove ? "APPROVED" : "PENDING",
        snapshotId: snapshot.id,
      },
    });
  }

  return topProposals.length;
}

async function runAnalyticsAgent(
  site: {
    id: string;
    name: string;
    goals: string[];
    analyticsSnapshots: Array<{
      pageViews: number;
      uniqueVisitors: number;
      bounceRate: number;
      avgSessionDuration: number;
      lcp: number | null;
      fid: number | null;
      cls: number | null;
      ttfb: number | null;
    }>;
    agentPlaybooks: Array<{ agentType: string; content: string }>;
  },
  _snapshot: { id: string }
): Promise<SiteIntelligenceBrief> {
  const playbook = site.agentPlaybooks.find(
    (p) => p.agentType === "ANALYTICS"
  );
  const currentSnapshot = site.analyticsSnapshots[0];
  const previousSnapshot = site.analyticsSnapshots[1];

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4000,
    system: `You are the Analytics Agent for Infinity AI. Your job is to analyze website analytics data and produce a Site Intelligence Brief.

${playbook?.content ?? "No playbook data yet."}

Produce a JSON response matching the SiteIntelligenceBrief schema. Focus on identifying WHERE users go vs WHERE the site owner wants them to go.`,
    messages: [
      {
        role: "user",
        content: `Analyze this site:
Site: ${site.name}
Goals: ${site.goals.join(", ")}

Current week metrics:
${JSON.stringify(currentSnapshot ?? "No data yet", null, 2)}

Previous week metrics:
${JSON.stringify(previousSnapshot ?? "No previous data", null, 2)}

Produce a Site Intelligence Brief as JSON.`,
      },
    ],
  });

  const textContent = response.content.find((c) => c.type === "text");
  if (!textContent || textContent.type !== "text") {
    throw new Error("No response from Analytics Agent");
  }

  // Parse JSON from response (may be wrapped in markdown code block)
  const jsonMatch = textContent.text.match(/```(?:json)?\n?([\s\S]*?)```/);
  const jsonStr = jsonMatch ? jsonMatch[1] : textContent.text;

  return JSON.parse(jsonStr) as SiteIntelligenceBrief;
}

async function runOrchestratorAndSpecialists(
  site: {
    id: string;
    name: string;
    goals: string[];
    recommendations: Array<{
      title: string;
      status: string;
      category: string;
    }>;
    agentPlaybooks: Array<{ agentType: string; content: string }>;
  },
  brief: SiteIntelligenceBrief
): Promise<AgentProposal[]> {
  // Get playbooks for all agents
  const playbooks = Object.fromEntries(
    site.agentPlaybooks.map((p) => [p.agentType, p.content])
  );

  const rejectedRecs = site.recommendations
    .filter((r) => r.status === "REJECTED")
    .map((r) => r.title);

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 8000,
    system: `You are the Orchestrator Agent for Infinity AI. You coordinate specialist agents to produce website improvement recommendations.

You have access to these specialist perspectives:
- COPY: ${playbooks.COPY ?? "No data yet"}
- UX_DESIGN: ${playbooks.UX_DESIGN ?? "No data yet"}
- PERFORMANCE: ${playbooks.PERFORMANCE ?? "No data yet"}
- SEO: ${playbooks.SEO ?? "No data yet"}
- CONVERSION: ${playbooks.CONVERSION ?? "No data yet"}
- TECH_DEVOPS: ${playbooks.TECH_DEVOPS ?? "No data yet"}

RULES:
1. Identify the top 3 problems from the intelligence brief
2. For each problem, think as the relevant specialist agent(s)
3. Propose 1-3 specific, actionable changes
4. Each recommendation must cite a specific data point
5. NEVER repeat these previously rejected recommendations: ${rejectedRecs.join(", ") || "none"}
6. Score each: impact (1-10), confidence (1-10), effort (1-10 inverted)
7. Priority = (impact * confidence) / effort

Return a JSON array of AgentProposal objects.`,
    messages: [
      {
        role: "user",
        content: `Site Intelligence Brief:
${JSON.stringify(brief, null, 2)}

Site goals: ${site.goals.join(", ")}

Generate recommendations as a JSON array of AgentProposal objects with fields:
agentType, category, title, description, reasoning, expectedImpact, confidence, effort, priorityScore, filesAffected`,
      },
    ],
  });

  const textContent = response.content.find((c) => c.type === "text");
  if (!textContent || textContent.type !== "text") {
    throw new Error("No response from Orchestrator");
  }

  const jsonMatch = textContent.text.match(/```(?:json)?\n?([\s\S]*?)```/);
  const jsonStr = jsonMatch ? jsonMatch[1] : textContent.text;

  const proposals = JSON.parse(jsonStr) as AgentProposal[];

  // Sort by priority score descending
  return proposals.sort((a, b) => b.priorityScore - a.priorityScore);
}

function mapCategory(
  category: string
): "CONTENT" | "DESIGN" | "PERFORMANCE" | "SEO" | "CONVERSION" | "ACCESSIBILITY" | "DEPENDENCY" | "SECURITY" {
  const map: Record<string, "CONTENT" | "DESIGN" | "PERFORMANCE" | "SEO" | "CONVERSION" | "ACCESSIBILITY" | "DEPENDENCY" | "SECURITY"> = {
    content: "CONTENT",
    design: "DESIGN",
    performance: "PERFORMANCE",
    seo: "SEO",
    conversion: "CONVERSION",
    accessibility: "ACCESSIBILITY",
    dependency: "DEPENDENCY",
    security: "SECURITY",
  };
  return map[category.toLowerCase()] ?? "CONTENT";
}

function mapAgentType(
  agentType: string
): "ORCHESTRATOR" | "ANALYTICS" | "COPY" | "UX_DESIGN" | "PERFORMANCE" | "SEO" | "CONVERSION" | "TECH_DEVOPS" {
  const map: Record<string, "ORCHESTRATOR" | "ANALYTICS" | "COPY" | "UX_DESIGN" | "PERFORMANCE" | "SEO" | "CONVERSION" | "TECH_DEVOPS"> = {
    orchestrator: "ORCHESTRATOR",
    analytics: "ANALYTICS",
    copy: "COPY",
    ux_design: "UX_DESIGN",
    performance: "PERFORMANCE",
    seo: "SEO",
    conversion: "CONVERSION",
    tech_devops: "TECH_DEVOPS",
  };
  return map[agentType.toLowerCase()] ?? "ORCHESTRATOR";
}
