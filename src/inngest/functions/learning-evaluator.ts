import { inngest } from "../client";
import { db } from "@/lib/db";

export const learningEvaluator = inngest.createFunction(
  {
    id: "learning-evaluator",
    retries: 2,
    triggers: [{ cron: "0 8 * * 3" }], // Wednesday at 8 AM UTC
  },
  async ({ step }) => {
    // Step 1: Find deployed recommendations from 2+ weeks ago without learning outcomes
    const deployedRecs = await step.run("find-deployed-recs", async () => {
      const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

      return db.recommendation.findMany({
        where: {
          status: "DEPLOYED",
          deployedAt: { lte: twoWeeksAgo },
          learningOutcome: null,
        },
        include: {
          site: {
            include: {
              analyticsSnapshots: {
                orderBy: { periodEnd: "desc" },
                take: 4, // Last 4 weeks of data
              },
            },
          },
          snapshot: true, // The analytics snapshot that triggered this rec
        },
      });
    });

    let outcomesCreated = 0;
    let playbooksUpdated = 0;

    // Step 2: Evaluate each recommendation
    for (const rec of deployedRecs) {
      await step.run(`evaluate-${rec.id}`, async () => {
        if (!rec.snapshot || !rec.deployedAt) return;

        // Find the snapshot closest to before deployment
        const preDeploySnapshot = rec.snapshot;

        // Find the most recent snapshot (post-deployment)
        const postDeploySnapshot = rec.site.analyticsSnapshots[0];
        if (!postDeploySnapshot) return;

        // Determine which metric to compare based on category
        const { metricName, before, after } = getMetricForCategory(
          rec.category,
          preDeploySnapshot,
          postDeploySnapshot
        );

        if (before === null || after === null) return;

        const percentChange =
          before === 0 ? 0 : ((after - before) / before) * 100;

        // For bounce rate, negative change is positive
        const isPositive =
          metricName === "bounceRate" ? percentChange < 0 : percentChange > 0;

        // Create learning outcome
        await db.learningOutcome.create({
          data: {
            recommendationId: rec.id,
            metricName,
            metricBefore: before,
            metricAfter: after,
            percentChange,
            isPositive,
          },
        });
        outcomesCreated++;

        // Update agent playbook
        const playbook = await db.agentPlaybook.findUnique({
          where: {
            agentType_siteId: {
              agentType: rec.agentType,
              siteId: rec.siteId,
            },
          },
        });

        if (playbook) {
          const entry = `- ${rec.title}\n  Data: ${metricName} changed from ${before.toFixed(2)} to ${after.toFixed(2)} (${percentChange > 0 ? "+" : ""}${percentChange.toFixed(1)}%)`;

          const section = isPositive
            ? "### What Works for This Site"
            : "### What Doesn't Work for This Site";

          const updatedContent = playbook.content.replace(
            section,
            `${section}\n${entry}`
          );

          await db.agentPlaybook.update({
            where: { id: playbook.id },
            data: {
              content: updatedContent,
              version: { increment: 1 },
            },
          });

          await db.learningOutcome.update({
            where: { recommendationId: rec.id },
            data: { addedToPlaybook: true },
          });
          playbooksUpdated++;
        }
      });
    }

    // Step 3: Promote cross-site patterns
    await step.run("promote-cross-site-patterns", async () => {
      // Find patterns that appear as positive across 3+ sites
      const positiveOutcomes = await db.learningOutcome.findMany({
        where: { isPositive: true },
        include: {
          recommendation: {
            select: { category: true, agentType: true, title: true, siteId: true },
          },
        },
      });

      // Group by similar titles (simplified — could use embeddings for better matching)
      const patterns = new Map<
        string,
        { count: number; sites: Set<string>; title: string; agentType: string }
      >();

      for (const outcome of positiveOutcomes) {
        // Normalize title for grouping
        const key = outcome.recommendation.title.toLowerCase().slice(0, 50);
        const existing = patterns.get(key);
        if (existing) {
          existing.count++;
          existing.sites.add(outcome.recommendation.siteId);
        } else {
          patterns.set(key, {
            count: 1,
            sites: new Set([outcome.recommendation.siteId]),
            title: outcome.recommendation.title,
            agentType: outcome.recommendation.agentType,
          });
        }
      }

      // Promote patterns seen across 3+ sites to global playbook
      for (const [, pattern] of patterns) {
        if (pattern.sites.size >= 3) {
          const globalPlaybook = await db.agentPlaybook.findFirst({
            where: {
              agentType: pattern.agentType as never,
              siteId: null,
            },
          });

          if (globalPlaybook) {
            if (!globalPlaybook.content.includes(pattern.title)) {
              const entry = `- ${pattern.title} (seen across ${pattern.sites.size} sites)`;
              const updatedContent = globalPlaybook.content.replace(
                "### General Patterns",
                `### General Patterns\n${entry}`
              );

              await db.agentPlaybook.update({
                where: { id: globalPlaybook.id },
                data: {
                  content: updatedContent,
                  version: { increment: 1 },
                },
              });
            }
          }
        }
      }
    });

    return { evaluated: deployedRecs.length, outcomesCreated, playbooksUpdated };
  }
);

function getMetricForCategory(
  category: string,
  pre: { bounceRate: number; pageViews: number; avgSessionDuration: number; conversionRate: number | null; lcp: number | null; cls: number | null },
  post: { bounceRate: number; pageViews: number; avgSessionDuration: number; conversionRate: number | null; lcp: number | null; cls: number | null }
): { metricName: string; before: number | null; after: number | null } {
  switch (category) {
    case "CONTENT":
    case "DESIGN":
      return {
        metricName: "bounceRate",
        before: pre.bounceRate,
        after: post.bounceRate,
      };
    case "PERFORMANCE":
      return {
        metricName: "lcp",
        before: pre.lcp,
        after: post.lcp,
      };
    case "SEO":
      return {
        metricName: "pageViews",
        before: pre.pageViews,
        after: post.pageViews,
      };
    case "CONVERSION":
      return {
        metricName: "conversionRate",
        before: pre.conversionRate,
        after: post.conversionRate,
      };
    case "ACCESSIBILITY":
      return {
        metricName: "bounceRate",
        before: pre.bounceRate,
        after: post.bounceRate,
      };
    default:
      return {
        metricName: "bounceRate",
        before: pre.bounceRate,
        after: post.bounceRate,
      };
  }
}
