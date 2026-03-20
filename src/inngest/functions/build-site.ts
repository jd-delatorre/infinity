import { inngest } from "../client";
import { db } from "@/lib/db";
import { anthropic } from "@/lib/ai/client";
import { generateSitePrompt } from "@/lib/ai/prompts/generate-site";

export const buildSite = inngest.createFunction(
  {
    id: "build-site",
    retries: 1,
    triggers: [{ event: "site/build" }],
  },
  async ({ event, step }) => {
    const { siteId } = event.data;

    const startTime = Date.now();
    const elapsed = () => `${((Date.now() - startTime) / 1000).toFixed(1)}s`;

    async function appendLog(s: string, m: string, d?: string) {
      const entry = JSON.stringify([
        { t: new Date().toISOString(), s, m, ...(d ? { d } : {}) },
      ]);
      await db.$executeRaw`
        UPDATE "sites"
        SET "generationLog" = COALESCE("generationLog", '[]'::jsonb) || ${entry}::jsonb
        WHERE "id" = ${siteId}
      `;
    }

    async function setStep(generationStep: string, detail?: string) {
      console.log(`[build-site] [${elapsed()}] > ${generationStep}: ${detail ?? ""}`);
      await db.site.update({
        where: { id: siteId },
        data: { generationStep },
      });
      await appendLog(generationStep, detail ?? generationStep);
    }

    console.log(`\n${"=".repeat(60)}`);
    console.log(`[build-site] Starting code generation for site ${siteId}`);
    console.log(`${"=".repeat(60)}`);

    try {
      // Initialize log
      await db.site.update({
        where: { id: siteId },
        data: { generationLog: [] },
      });
      await appendLog("init", "Build started — generating website code");

      // Step 1: Load site + plan + conversation
      const { site, conversationHistory, sitePlan, designScreens } = await step.run(
        "load-context",
        async () => {
          await setStep("loading-details", "Loading site plan and conversation history");

          const s = await db.site.findUniqueOrThrow({
            where: { id: siteId },
            include: { user: true, sitePlan: true },
          });

          const messages = await db.planningMessage.findMany({
            where: { siteId },
            orderBy: { createdAt: "asc" },
          });

          const history = messages
            .map((m) => `${m.role === "user" ? "USER" : "AI"}: ${m.content}`)
            .join("\n\n");

          await appendLog(
            "loading-details",
            `Site: "${s.name}" | ${messages.length} planning messages | Plan v${s.sitePlan?.version ?? 0}`
          );

          // Extract Stitch design HTML if available
          const designScreens = s.sitePlan?.designScreens as Array<{
            pageName: string;
            pagePath: string;
            html: string;
            imageUrl: string;
          }> | null;

          if (designScreens?.length) {
            await appendLog(
              "loading-details",
              `Found ${designScreens.length} Stitch design reference(s) — will use as visual guide`
            );
          }

          return {
            site: {
              id: s.id,
              name: s.name,
              description: s.description,
              industry: s.industry,
              goals: s.goals,
              userId: s.userId,
              posthogApiKey: s.posthogApiKey,
            },
            conversationHistory: history,
            sitePlan: s.sitePlan
              ? {
                  siteType: s.sitePlan.siteType,
                  pages: s.sitePlan.sitemap as Array<{
                    name: string;
                    path: string;
                    sections: string[];
                    purpose: string;
                  }>,
                  colorScheme: s.sitePlan.colorScheme as Record<string, string> | null,
                  typography: s.sitePlan.typography as Record<string, string> | null,
                  features: s.sitePlan.features as string[] | null,
                }
              : undefined,
            designScreens: designScreens ?? undefined,
          };
        }
      );

      // Step 2: Generate code with Claude
      const files = await step.run("generate-code", async () => {
        await setStep(
          "generating-code",
          "Sending prompt to Claude with your full site plan"
        );
        await appendLog(
          "generating-code",
          "AI is writing your website code (this takes 30-90s)..."
        );

        const prompt = generateSitePrompt({
          name: site.name,
          description: site.description,
          industry: site.industry ?? undefined,
          goals: site.goals,
          conversationHistory,
          sitePlan,
          designScreens,
        });

        const response = await anthropic.messages.create({
          model: "claude-sonnet-4-20250514",
          max_tokens: 16000,
          system: prompt.system,
          messages: [{ role: "user", content: prompt.user }],
        });

        await appendLog(
          "generating-code",
          `AI responded — ${response.usage.input_tokens} input / ${response.usage.output_tokens} output tokens`
        );

        const textContent = response.content.find((c) => c.type === "text");
        if (!textContent || textContent.type !== "text") {
          throw new Error("No text response from Claude");
        }

        const parsed = parseGeneratedFiles(textContent.text);
        await appendLog(
          "generating-code",
          `Parsed ${parsed.length} files from AI response`,
          parsed.map((f) => f.path).join(", ")
        );

        console.log(
          `[build-site] [${elapsed()}] Parsed ${parsed.length} files`
        );
        return parsed;
      });

      // Step 3: Store files in database
      await step.run("store-files", async () => {
        await setStep("storing-files", "Saving generated files");

        // Convert array to object map for storage
        const fileMap: Record<string, string> = {};
        for (const f of files) {
          fileMap[f.path] = f.content;
        }

        await db.site.update({
          where: { id: siteId },
          data: {
            generatedFiles: fileMap,
            status: "PREVIEW",
            generationStep: "complete",
          },
        });

        await appendLog(
          "complete",
          `Build complete in ${elapsed()} — ${files.length} files ready for preview`
        );
        console.log(`[build-site] [${elapsed()}] Build complete`);
      });

      return { siteId, fileCount: files.length };
    } catch (error) {
      const errorMsg =
        error instanceof Error ? error.message : "An unexpected error occurred";
      console.error(`[build-site] FAILED: ${errorMsg}`);

      try {
        await appendLog("error", `Build failed: ${errorMsg}`);
      } catch {
        // Best-effort
      }

      await db.site.update({
        where: { id: siteId },
        data: { status: "ERROR", generationError: errorMsg },
      });
      throw error;
    }
  }
);

function parseGeneratedFiles(
  text: string
): Array<{ path: string; content: string }> {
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
