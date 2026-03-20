"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  XCircle,
  ExternalLink,
  Loader2,
  FileText,
  Palette,
  Gauge,
  Search,
  TrendingUp,
  Shield,
  Package,
  Accessibility,
  Bot,
} from "lucide-react";

interface Recommendation {
  id: string;
  category: string;
  agentType: string;
  title: string;
  description: string;
  reasoning: string;
  priority: number;
  status: string;
  previewUrl: string | null;
  filesChanged: string[];
  diffSummary: string | null;
  createdAt: Date;
}

const categoryIcons: Record<string, React.ReactNode> = {
  CONTENT: <FileText className="h-4 w-4" />,
  DESIGN: <Palette className="h-4 w-4" />,
  PERFORMANCE: <Gauge className="h-4 w-4" />,
  SEO: <Search className="h-4 w-4" />,
  CONVERSION: <TrendingUp className="h-4 w-4" />,
  ACCESSIBILITY: <Accessibility className="h-4 w-4" />,
  DEPENDENCY: <Package className="h-4 w-4" />,
  SECURITY: <Shield className="h-4 w-4" />,
};

const statusConfig: Record<
  string,
  { variant: "default" | "secondary" | "destructive" | "outline"; label: string }
> = {
  PENDING: { variant: "outline", label: "Pending Review" },
  APPROVED: { variant: "secondary", label: "Approved" },
  IMPLEMENTING: { variant: "secondary", label: "Implementing..." },
  PREVIEW_READY: { variant: "default", label: "Preview Ready" },
  TESTING: { variant: "secondary", label: "A/B Testing" },
  DEPLOYED: { variant: "default", label: "Deployed" },
  REJECTED: { variant: "outline", label: "Rejected" },
  FAILED: { variant: "destructive", label: "Failed" },
  ROLLED_BACK: { variant: "destructive", label: "Rolled Back" },
};

export function RecommendationCard({
  recommendation: rec,
  siteId,
}: {
  recommendation: Recommendation;
  siteId: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<"approve" | "reject" | null>(null);

  async function handleAction(action: "approve" | "reject") {
    setLoading(action);
    try {
      const response = await fetch(
        `/api/sites/${siteId}/recommendations/${rec.id}/${action}`,
        { method: "POST" }
      );
      if (!response.ok) throw new Error("Failed");
      router.refresh();
    } catch {
      alert(`Failed to ${action} recommendation`);
    } finally {
      setLoading(null);
    }
  }

  const config = statusConfig[rec.status] ?? {
    variant: "secondary" as const,
    label: rec.status,
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            {categoryIcons[rec.category]}
            <CardTitle className="text-base">{rec.title}</CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">
              <Bot className="mr-1 h-3 w-3" />
              {rec.agentType.replace("_", " ").toLowerCase()}
            </Badge>
            <Badge variant={config.variant}>{config.label}</Badge>
          </div>
        </div>
        <CardDescription>{rec.description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {rec.reasoning && (
          <div className="rounded-md bg-muted p-3 text-sm">
            <p className="font-medium text-xs uppercase text-muted-foreground mb-1">
              Why this matters
            </p>
            <p>{rec.reasoning}</p>
          </div>
        )}

        {rec.diffSummary && (
          <p className="text-xs text-muted-foreground">{rec.diffSummary}</p>
        )}

        <div className="flex items-center gap-2">
          {rec.status === "PENDING" && (
            <>
              <Button
                size="sm"
                onClick={() => handleAction("approve")}
                disabled={loading !== null}
              >
                {loading === "approve" ? (
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="mr-2 h-3.5 w-3.5" />
                )}
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleAction("reject")}
                disabled={loading !== null}
              >
                {loading === "reject" ? (
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <XCircle className="mr-2 h-3.5 w-3.5" />
                )}
                Reject
              </Button>
            </>
          )}
          {rec.previewUrl && (
            <Button size="sm" variant="outline" asChild>
              <a
                href={rec.previewUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="mr-2 h-3.5 w-3.5" />
                Preview
              </a>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
