import type {
  Site,
  Recommendation,
  ABTest,
  AnalyticsSnapshot,
  Deployment,
  AgentPlaybook,
  AgentRun,
  LearningOutcome,
  User,
  AuditLog,
} from "@/generated/prisma";

// Re-export Prisma types for convenience
export type {
  Site,
  Recommendation,
  ABTest,
  AnalyticsSnapshot,
  Deployment,
  AgentPlaybook,
  AgentRun,
  LearningOutcome,
  User,
  AuditLog,
};

// Re-export enums
export {
  Plan,
  SiteStatus,
  RecommendationCategory,
  RecommendationStatus,
  ABTestStatus,
  DeploymentType,
  DeploymentStatus,
  AgentType,
  ActorType,
} from "@/generated/prisma";

// Site Intelligence Brief produced by Analytics Agent
export interface SiteIntelligenceBrief {
  siteId: string;
  periodStart: string;
  periodEnd: string;

  // Traffic overview
  totalPageViews: number;
  uniqueVisitors: number;
  bounceRate: number;
  avgSessionDuration: number;

  // User behavior
  topPages: Array<{ path: string; views: number; bounceRate: number }>;
  exitPages: Array<{ path: string; exitRate: number }>;
  deadEndPages: Array<{ path: string; reason: string }>;
  userFlowSummary: string;

  // Goal analysis
  goals: Array<{
    goal: string;
    currentMetric: number;
    previousMetric: number;
    gap: string;
  }>;

  // Performance
  coreWebVitals: {
    lcp: number | null;
    fid: number | null;
    cls: number | null;
    ttfb: number | null;
  };

  // Week-over-week trends
  trends: Array<{
    metric: string;
    current: number;
    previous: number;
    percentChange: number;
    direction: "up" | "down" | "flat";
  }>;

  // AI summary
  summary: string;
  topProblems: string[];
}

// Agent recommendation proposal (before orchestrator synthesis)
export interface AgentProposal {
  agentType: string;
  category: string;
  title: string;
  description: string;
  reasoning: string;
  expectedImpact: string;
  confidence: number; // 1-10
  effort: number; // 1-10
  priorityScore: number; // computed: (impact * confidence) / effort
  filesAffected: string[];
}

// Site creation wizard input
export interface CreateSiteInput {
  name: string;
  description: string;
  industry?: string;
  goals: string[];
  templateId?: string;
}
