import { inngest } from "../client";
import { db } from "@/lib/db";
import { anthropic } from "@/lib/ai/client";
import {
  createBranch,
  readFile,
  writeFiles,
  listFiles,
} from "@/lib/github/operations";
import { GITHUB_ORG } from "@/lib/github/client";

export const implementRecommendation = inngest.createFunction(
  {
    id: "implement-recommendation",
    retries: 1,
    triggers: [{ event: "recommendation/approved" }],
  },
  async ({ event, step }) => {
    const { recommendationId } = event.data;

    // Step 1: Get recommendation and site details
    const rec = await step.run("get-recommendation", async () => {
      return db.recommendation.findUniqueOrThrow({
        where: { id: recommendationId },
        include: { site: true },
      });
    });

    if (!rec.site.githubRepoFullName) {
      throw new Error("Site has no GitHub repo — it may not have been deployed yet");
    }
    const repoName = rec.site.githubRepoFullName.split("/")[1];

    // Step 2: Update status to IMPLEMENTING
    await step.run("update-status", async () => {
      await db.recommendation.update({
        where: { id: recommendationId },
        data: { status: "IMPLEMENTING" },
      });
    });

    // Step 3: Create a branch for the changes
    const branchName = `rec/${rec.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 40)}-${Date.now()}`;

    await step.run("create-branch", async () => {
      await createBranch(repoName, branchName);
    });

    // Step 4: Read relevant source files
    const sourceFiles = await step.run("read-source", async () => {
      const fileList = await listFiles(repoName, "src");
      const files: Array<{ path: string; content: string }> = [];

      // Read all TypeScript/CSS files in src/
      async function readDir(dirPath: string) {
        const items = await listFiles(repoName, dirPath);
        for (const item of items) {
          if (item.type === "dir") {
            await readDir(item.path);
          } else if (
            item.path.endsWith(".tsx") ||
            item.path.endsWith(".ts") ||
            item.path.endsWith(".css")
          ) {
            const content = await readFile(repoName, item.path);
            if (content) {
              files.push({ path: item.path, content });
            }
          }
        }
      }

      await readDir("src");

      // Also read config files
      for (const configFile of [
        "package.json",
        "next.config.ts",
        "tsconfig.json",
      ]) {
        const content = await readFile(repoName, configFile);
        if (content) {
          files.push({ path: configFile, content });
        }
      }

      return files;
    });

    // Step 5: Generate code changes with Claude
    const modifiedFiles = await step.run("generate-changes", async () => {
      const response = await anthropic.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 16000,
        system: `You are Infinity AI's implementation agent. You modify website code to implement specific recommendations.

RULES:
1. Only modify files that need to change
2. Return COMPLETE file contents (not diffs)
3. Maintain the existing code style and patterns
4. Do NOT break existing functionality
5. Do NOT add unnecessary dependencies
6. Ensure changes are minimal and focused on the recommendation

OUTPUT FORMAT:
Return each modified file as a code block with the file path:

\`\`\`src/app/page.tsx
// complete file contents
\`\`\``,
        messages: [
          {
            role: "user",
            content: `Implement this recommendation:

TITLE: ${rec.title}
DESCRIPTION: ${rec.description}
CATEGORY: ${rec.category}
REASONING: ${rec.reasoning}

CURRENT SOURCE FILES:
${sourceFiles.map((f) => `--- ${f.path} ---\n${f.content}`).join("\n\n")}

Generate the modified files. Only include files that actually change.`,
          },
        ],
      });

      const textContent = response.content.find((c) => c.type === "text");
      if (!textContent || textContent.type !== "text") {
        throw new Error("No response from implementation agent");
      }

      return parseModifiedFiles(textContent.text);
    });

    // Step 6: Push changes to the branch
    await step.run("push-changes", async () => {
      if (modifiedFiles.length === 0) {
        throw new Error("No files were modified");
      }

      await writeFiles(
        repoName,
        modifiedFiles,
        `[Infinity AI] ${rec.title}\n\n${rec.description}`,
        branchName
      );
    });

    // Step 7: Update recommendation with branch and preview info
    await step.run("update-recommendation", async () => {
      const previewUrl = `https://${branchName.replace(
        /\//g,
        "-"
      )}-${repoName}.vercel.app`;

      await db.recommendation.update({
        where: { id: recommendationId },
        data: {
          branchName,
          previewUrl,
          status: "PREVIEW_READY",
          filesChanged: modifiedFiles.map((f) => f.path),
          diffSummary: `Modified ${modifiedFiles.length} file(s): ${modifiedFiles
            .map((f) => f.path)
            .join(", ")}`,
        },
      });

      // Create preview deployment record
      await db.deployment.create({
        data: {
          siteId: rec.siteId,
          recommendationId,
          type: "PREVIEW",
          status: "BUILDING",
          branchName,
          vercelUrl: previewUrl,
        },
      });

      // Audit log
      await db.auditLog.create({
        data: {
          siteId: rec.siteId,
          actor: "AI_AGENT",
          action: "recommendation.implemented",
          metadata: {
            recommendationId,
            branchName,
            filesChanged: modifiedFiles.map((f) => f.path),
          },
        },
      });
    });

    return {
      recommendationId,
      branchName,
      filesModified: modifiedFiles.length,
    };
  }
);

function parseModifiedFiles(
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
