import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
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
import { Globe, Plus, Sparkles, ExternalLink } from "lucide-react";
import { DeleteSiteButton } from "@/components/dashboard/delete-site-button";

export default async function SitesPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });
  if (!user) redirect("/sign-in");

  const sites = await db.site.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      recommendations: {
        where: { status: "PENDING" },
        select: { id: true },
      },
      _count: {
        select: {
          recommendations: true,
          deployments: true,
        },
      },
    },
  });

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sites</h1>
          <p className="text-muted-foreground">
            All your AI-powered websites in one place.
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard/sites/new">
            <Plus className="mr-2 h-4 w-4" />
            New Site
          </Link>
        </Button>
      </div>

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
            <Card key={site.id} className="transition-shadow hover:shadow-md">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Link
                    href={
                      site.status === "ACTIVE" || site.status === "PAUSED" || site.status === "ERROR"
                        ? `/dashboard/sites/${site.id}`
                        : `/dashboard/sites/${site.id}/create`
                    }
                    className="truncate mr-2 hover:underline"
                  >
                    <CardTitle className="text-base">{site.name}</CardTitle>
                  </Link>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={site.status} />
                    <DeleteSiteButton siteId={site.id} siteName={site.name} />
                  </div>
                </div>
                <CardDescription className="line-clamp-2">
                  {site.description}
                </CardDescription>
              </CardHeader>
              <Link
                href={
                  site.status === "ACTIVE" || site.status === "PAUSED" || site.status === "ERROR"
                    ? `/dashboard/sites/${site.id}`
                    : `/dashboard/sites/${site.id}/create`
                }
              >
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
                    <div className="flex items-center gap-2">
                      {site.recommendations.length > 0 && (
                        <Badge variant="secondary">
                          {site.recommendations.length} pending
                        </Badge>
                      )}
                      <span className="text-xs">
                        {site._count.deployments} deploys
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const variants: Record<
    string,
    "default" | "secondary" | "destructive" | "outline"
  > = {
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
