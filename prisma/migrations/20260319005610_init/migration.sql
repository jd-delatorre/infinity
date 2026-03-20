-- CreateEnum
CREATE TYPE "Plan" AS ENUM ('FREE', 'STARTER', 'PRO', 'ENTERPRISE');

-- CreateEnum
CREATE TYPE "SiteStatus" AS ENUM ('GENERATING', 'ACTIVE', 'PAUSED', 'ERROR');

-- CreateEnum
CREATE TYPE "RecommendationCategory" AS ENUM ('CONTENT', 'DESIGN', 'PERFORMANCE', 'SEO', 'CONVERSION', 'ACCESSIBILITY', 'DEPENDENCY', 'SECURITY');

-- CreateEnum
CREATE TYPE "RecommendationStatus" AS ENUM ('PENDING', 'APPROVED', 'IMPLEMENTING', 'PREVIEW_READY', 'TESTING', 'DEPLOYED', 'REJECTED', 'FAILED', 'ROLLED_BACK');

-- CreateEnum
CREATE TYPE "ABTestStatus" AS ENUM ('RUNNING', 'SIGNIFICANT', 'WINNER_VARIANT', 'WINNER_CONTROL', 'COMPLETED');

-- CreateEnum
CREATE TYPE "DeploymentType" AS ENUM ('INITIAL', 'PREVIEW', 'PRODUCTION', 'ROLLBACK');

-- CreateEnum
CREATE TYPE "DeploymentStatus" AS ENUM ('PENDING', 'BUILDING', 'READY', 'ERROR', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AgentType" AS ENUM ('ORCHESTRATOR', 'ANALYTICS', 'COPY', 'UX_DESIGN', 'PERFORMANCE', 'SEO', 'CONVERSION', 'TECH_DEVOPS');

-- CreateEnum
CREATE TYPE "ActorType" AS ENUM ('USER', 'AI_AGENT', 'SYSTEM');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "clerkUserId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "stripeCustomerId" TEXT,
    "stripeSubscriptionId" TEXT,
    "plan" "Plan" NOT NULL DEFAULT 'FREE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sites" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "domain" TEXT,
    "description" TEXT NOT NULL,
    "industry" TEXT,
    "goals" TEXT[],
    "githubRepoFullName" TEXT NOT NULL,
    "githubDefaultBranch" TEXT NOT NULL DEFAULT 'main',
    "vercelProjectId" TEXT,
    "vercelDeploymentUrl" TEXT,
    "autoApprove" BOOLEAN NOT NULL DEFAULT false,
    "analyticsTool" TEXT NOT NULL DEFAULT 'posthog',
    "posthogApiKey" TEXT,
    "status" "SiteStatus" NOT NULL DEFAULT 'GENERATING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recommendations" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "category" "RecommendationCategory" NOT NULL,
    "agentType" "AgentType" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "reasoning" TEXT NOT NULL,
    "priority" INTEGER NOT NULL,
    "branchName" TEXT,
    "previewUrl" TEXT,
    "diffSummary" TEXT,
    "filesChanged" TEXT[],
    "sastPassed" BOOLEAN,
    "sastReport" JSONB,
    "status" "RecommendationStatus" NOT NULL DEFAULT 'PENDING',
    "snapshotId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "approvedAt" TIMESTAMP(3),
    "deployedAt" TIMESTAMP(3),

    CONSTRAINT "recommendations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ab_tests" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "recommendationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hypothesis" TEXT NOT NULL,
    "controlBranch" TEXT NOT NULL,
    "variantBranch" TEXT NOT NULL,
    "trafficSplit" INTEGER NOT NULL DEFAULT 50,
    "primaryMetric" TEXT NOT NULL,
    "minimumSampleSize" INTEGER NOT NULL DEFAULT 100,
    "controlConversions" INTEGER NOT NULL DEFAULT 0,
    "controlVisitors" INTEGER NOT NULL DEFAULT 0,
    "variantConversions" INTEGER NOT NULL DEFAULT 0,
    "variantVisitors" INTEGER NOT NULL DEFAULT 0,
    "statisticalSignificance" DOUBLE PRECISION,
    "winner" TEXT,
    "status" "ABTestStatus" NOT NULL DEFAULT 'RUNNING',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ab_tests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analytics_snapshots" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "pageViews" INTEGER NOT NULL,
    "uniqueVisitors" INTEGER NOT NULL,
    "bounceRate" DOUBLE PRECISION NOT NULL,
    "avgSessionDuration" DOUBLE PRECISION NOT NULL,
    "lcp" DOUBLE PRECISION,
    "fid" DOUBLE PRECISION,
    "cls" DOUBLE PRECISION,
    "ttfb" DOUBLE PRECISION,
    "conversionRate" DOUBLE PRECISION,
    "topExitPages" JSONB,
    "topLandingPages" JSONB,
    "organicTraffic" INTEGER,
    "topKeywords" JSONB,
    "userFlowPaths" JSONB,
    "rawData" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deployments" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "recommendationId" TEXT,
    "vercelDeploymentId" TEXT,
    "vercelUrl" TEXT,
    "commitSha" TEXT,
    "branchName" TEXT,
    "type" "DeploymentType" NOT NULL,
    "status" "DeploymentStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "deployments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_playbooks" (
    "id" TEXT NOT NULL,
    "agentType" "AgentType" NOT NULL,
    "siteId" TEXT,
    "content" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "agent_playbooks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_runs" (
    "id" TEXT NOT NULL,
    "agentType" "AgentType" NOT NULL,
    "siteId" TEXT NOT NULL,
    "recommendationId" TEXT,
    "input" JSONB NOT NULL,
    "output" JSONB NOT NULL,
    "tokensUsed" INTEGER,
    "durationMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_outcomes" (
    "id" TEXT NOT NULL,
    "recommendationId" TEXT NOT NULL,
    "metricName" TEXT NOT NULL,
    "metricBefore" DOUBLE PRECISION NOT NULL,
    "metricAfter" DOUBLE PRECISION NOT NULL,
    "percentChange" DOUBLE PRECISION NOT NULL,
    "isPositive" BOOLEAN NOT NULL,
    "addedToPlaybook" BOOLEAN NOT NULL DEFAULT false,
    "evaluatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "learning_outcomes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "siteId" TEXT,
    "userId" TEXT,
    "actor" "ActorType" NOT NULL,
    "action" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_clerkUserId_key" ON "users"("clerkUserId");

-- CreateIndex
CREATE UNIQUE INDEX "users_stripeCustomerId_key" ON "users"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "sites_githubRepoFullName_key" ON "sites"("githubRepoFullName");

-- CreateIndex
CREATE UNIQUE INDEX "sites_vercelProjectId_key" ON "sites"("vercelProjectId");

-- CreateIndex
CREATE INDEX "sites_userId_idx" ON "sites"("userId");

-- CreateIndex
CREATE INDEX "recommendations_siteId_status_idx" ON "recommendations"("siteId", "status");

-- CreateIndex
CREATE INDEX "recommendations_siteId_createdAt_idx" ON "recommendations"("siteId", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "ab_tests_recommendationId_key" ON "ab_tests"("recommendationId");

-- CreateIndex
CREATE INDEX "ab_tests_siteId_status_idx" ON "ab_tests"("siteId", "status");

-- CreateIndex
CREATE INDEX "analytics_snapshots_siteId_periodEnd_idx" ON "analytics_snapshots"("siteId", "periodEnd" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "deployments_recommendationId_key" ON "deployments"("recommendationId");

-- CreateIndex
CREATE INDEX "deployments_siteId_createdAt_idx" ON "deployments"("siteId", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "agent_playbooks_agentType_siteId_key" ON "agent_playbooks"("agentType", "siteId");

-- CreateIndex
CREATE INDEX "agent_runs_siteId_agentType_idx" ON "agent_runs"("siteId", "agentType");

-- CreateIndex
CREATE UNIQUE INDEX "learning_outcomes_recommendationId_key" ON "learning_outcomes"("recommendationId");

-- CreateIndex
CREATE INDEX "audit_logs_siteId_createdAt_idx" ON "audit_logs"("siteId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "sites" ADD CONSTRAINT "sites_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "analytics_snapshots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ab_tests" ADD CONSTRAINT "ab_tests_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ab_tests" ADD CONSTRAINT "ab_tests_recommendationId_fkey" FOREIGN KEY ("recommendationId") REFERENCES "recommendations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analytics_snapshots" ADD CONSTRAINT "analytics_snapshots_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deployments" ADD CONSTRAINT "deployments_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deployments" ADD CONSTRAINT "deployments_recommendationId_fkey" FOREIGN KEY ("recommendationId") REFERENCES "recommendations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_playbooks" ADD CONSTRAINT "agent_playbooks_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_outcomes" ADD CONSTRAINT "learning_outcomes_recommendationId_fkey" FOREIGN KEY ("recommendationId") REFERENCES "recommendations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "sites"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
