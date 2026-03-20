import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { generateSite } from "@/inngest/functions/generate-site";
import { buildSite } from "@/inngest/functions/build-site";
import { deploySite } from "@/inngest/functions/deploy-site";
import { weeklyAnalysis } from "@/inngest/functions/weekly-analysis";
import { implementRecommendation } from "@/inngest/functions/implement-recommendation";
import { learningEvaluator } from "@/inngest/functions/learning-evaluator";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    generateSite, // Legacy — will be removed after migration
    buildSite, // Phase 3: Code generation
    deploySite, // Phase 5: GitHub + Vercel deployment
    weeklyAnalysis,
    implementRecommendation,
    learningEvaluator,
  ],
});
