import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Globe, Plus, ArrowRight, Sparkles } from "lucide-react";

export default async function DashboardPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  let user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });

  if (!user) {
    // Create user on first visit
    user = await db.user.create({
      data: {
        clerkUserId: userId,
        email: "",
        plan: "FREE",
        creditsBalance: 50,
        creditsMonthly: 50,
      },
    });
  }

  const sites = await db.site.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      recommendations: {
        where: { status: "PENDING" },
        select: { id: true },
      },
      _count: {
        select: { recommendations: true, deployments: true },
      },
    },
  });

  const pendingRecsCount = sites.reduce(
    (sum, site) => sum + site.recommendations.length,
    0
  );

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">
            Manage your sites and review AI recommendations.
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/sites/new">
            <Plus className="mr-2 h-4 w-4" />
            New Site
          </Link>
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Credits</CardDescription>
            <CardTitle className="text-3xl">
              {user?.creditsBalance ?? 0}
              <span className="text-sm font-normal text-muted-foreground">
                /{user?.creditsMonthly ?? 50}
              </span>
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Sites</CardDescription>
            <CardTitle className="text-3xl">{sites.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending Recommendations</CardDescription>
            <CardTitle className="text-3xl">{pendingRecsCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Plan</CardDescription>
            <CardTitle className="text-3xl capitalize">
              {user?.plan?.toLowerCase() ?? "free"}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Sites list */}
      {sites.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-16">
          <Sparkles className="mb-4 h-12 w-12 text-muted-foreground" />
          <h3 className="text-lg font-semibold">No sites yet</h3>
          <p className="mb-6 text-sm text-muted-foreground">
            Create your first AI-powered website in minutes.
          </p>
          <Button asChild>
            <Link href="/dashboard/sites/new">
              <Plus className="mr-2 h-4 w-4" />
              Create Your First Site
            </Link>
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {sites.map((site) => (
            <Link
              key={site.id}
              href={
                site.status === "ACTIVE" || site.status === "PAUSED" || site.status === "ERROR"
                  ? `/dashboard/sites/${site.id}`
                  : `/dashboard/sites/${site.id}/create`
              }
            >
              <Card className="transition-shadow hover:shadow-md">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{site.name}</CardTitle>
                    <StatusBadge status={site.status} />
                  </div>
                  <CardDescription className="line-clamp-2">
                    {site.description}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Globe className="h-3.5 w-3.5" />
                      {site.vercelDeploymentUrl ? (
                        <span className="truncate max-w-[180px]">
                          {site.vercelDeploymentUrl.replace("https://", "")}
                        </span>
                      ) : (
                        <span>In progress...</span>
                      )}
                    </div>
                    {site.recommendations.length > 0 && (
                      <Badge variant="secondary">
                        {site.recommendations.length} pending
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    PLANNING: "secondary",
    ARCHITECTURE: "secondary",
    BUILDING: "secondary",
    PREVIEW: "secondary",
    DEPLOYING: "secondary",
    ACTIVE: "default",
    PAUSED: "outline",
    ERROR: "destructive",
  };
  return (
    <Badge variant={variants[status] ?? "secondary"}>
      {status.toLowerCase()}
    </Badge>
  );
}
