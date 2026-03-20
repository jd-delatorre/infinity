import { auth } from "@clerk/nextjs/server";
import { redirect, notFound } from "next/navigation";
import { db } from "@/lib/db";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Globe,
  ExternalLink,
  GitBranch,
  BarChart3,
  Sparkles,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Eye,
} from "lucide-react";
import { RecommendationCard } from "@/components/dashboard/recommendation-card";
import { GenerationProgress } from "@/components/dashboard/generation-progress";

export default async function SiteDetailPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const { siteId } = await params;

  const user = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (!user) redirect("/sign-in");

  const site = await db.site.findFirst({
    where: { id: siteId, userId: user.id },
    include: {
      recommendations: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
      analyticsSnapshots: {
        orderBy: { periodEnd: "desc" },
        take: 1,
      },
      deployments: {
        orderBy: { createdAt: "desc" },
        take: 5,
      },
    },
  });

  if (!site) notFound();

  const latestSnapshot = site.analyticsSnapshots[0];
  const pendingRecs = site.recommendations.filter(
    (r) => r.status === "PENDING"
  );
  const activeRecs = site.recommendations.filter(
    (r) =>
      r.status === "IMPLEMENTING" ||
      r.status === "PREVIEW_READY" ||
      r.status === "TESTING"
  );

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{site.name}</h1>
            <StatusBadge status={site.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
            {site.description}
          </p>
        </div>
        {site.vercelDeploymentUrl && (
          <Button variant="outline" size="sm" asChild>
            <a
              href={site.vercelDeploymentUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink className="mr-2 h-3.5 w-3.5" />
              View Site
            </a>
          </Button>
        )}
      </div>

      {/* Status cards */}
      {site.status === "PLANNING" ||
      site.status === "ARCHITECTURE" ||
      site.status === "BUILDING" ||
      site.status === "PREVIEW" ||
      site.status === "DEPLOYING" ? (
        <div className="rounded-lg border bg-muted/50 p-8 text-center">
          <p className="text-muted-foreground">
            This site is still being created.{" "}
            <a
              href={`/dashboard/sites/${site.id}/create`}
              className="text-blue-600 hover:underline"
            >
              Continue setup
            </a>
          </p>
        </div>
      ) : site.status === "ERROR" ? (
        <GenerationProgress siteId={site.id} />
      ) : (
        <>
          {/* Analytics overview */}
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Page Views (7d)</CardDescription>
                <CardTitle className="text-2xl">
                  {latestSnapshot?.pageViews.toLocaleString() ?? "—"}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Bounce Rate</CardDescription>
                <CardTitle className="text-2xl">
                  {latestSnapshot
                    ? `${(latestSnapshot.bounceRate * 100).toFixed(1)}%`
                    : "—"}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Avg. Session</CardDescription>
                <CardTitle className="text-2xl">
                  {latestSnapshot
                    ? `${Math.round(latestSnapshot.avgSessionDuration)}s`
                    : "—"}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Conversion Rate</CardDescription>
                <CardTitle className="text-2xl">
                  {latestSnapshot?.conversionRate != null
                    ? `${(latestSnapshot.conversionRate * 100).toFixed(1)}%`
                    : "—"}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          {/* Site goals */}
          {site.goals.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Site Goals</CardTitle>
                <CardDescription>
                  The AI agents optimize toward these goals each week.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {site.goals.map((goal, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                      {goal}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Pending recommendations */}
          {pendingRecs.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">
                Pending Recommendations ({pendingRecs.length})
              </h2>
              <div className="space-y-3">
                {pendingRecs.map((rec) => (
                  <RecommendationCard
                    key={rec.id}
                    recommendation={rec}
                    siteId={site.id}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Active recommendations */}
          {activeRecs.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">
                In Progress ({activeRecs.length})
              </h2>
              <div className="space-y-3">
                {activeRecs.map((rec) => (
                  <RecommendationCard
                    key={rec.id}
                    recommendation={rec}
                    siteId={site.id}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Recent deployments */}
          {site.deployments.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recent Deployments</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {site.deployments.map((dep) => (
                    <div
                      key={dep.id}
                      className="flex items-center justify-between text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <DeploymentIcon status={dep.status} />
                        <span className="capitalize">
                          {dep.type.toLowerCase()}
                        </span>
                        {dep.branchName && (
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <GitBranch className="h-3 w-3" />
                            {dep.branchName}
                          </span>
                        )}
                      </div>
                      <span className="text-muted-foreground">
                        {new Date(dep.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const config: Record<
    string,
    { variant: "default" | "secondary" | "destructive" | "outline"; label: string }
  > = {
    PLANNING: { variant: "secondary", label: "Planning" },
    ARCHITECTURE: { variant: "secondary", label: "Architecture" },
    BUILDING: { variant: "secondary", label: "Building" },
    PREVIEW: { variant: "secondary", label: "Preview" },
    DEPLOYING: { variant: "secondary", label: "Deploying" },
    ACTIVE: { variant: "default", label: "Active" },
    PAUSED: { variant: "outline", label: "Paused" },
    ERROR: { variant: "destructive", label: "Error" },
  };
  const c = config[status] ?? { variant: "secondary" as const, label: status };
  return <Badge variant={c.variant}>{c.label}</Badge>;
}

function DeploymentIcon({ status }: { status: string }) {
  switch (status) {
    case "READY":
      return <CheckCircle2 className="h-4 w-4 text-green-500" />;
    case "BUILDING":
    case "PENDING":
      return <Clock className="h-4 w-4 text-yellow-500" />;
    case "ERROR":
      return <XCircle className="h-4 w-4 text-red-500" />;
    default:
      return <AlertCircle className="h-4 w-4 text-muted-foreground" />;
  }
}
