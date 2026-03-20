"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  FileText,
  Palette,
  Type,
  Zap,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PagePlan {
  name: string;
  path: string;
  sections: string[];
  purpose: string;
}

interface SitePlan {
  id: string;
  sitemap: unknown;
  colorScheme: unknown;
  typography: unknown;
  features: unknown;
  siteType: string | null;
  pageCount: number | null;
  rawPlan: string;
  version: number;
}

interface ArchitectureViewProps {
  siteId: string;
  sitePlan: SitePlan | null;
  onApproveAndBuild: () => void;
  onPlanUpdated: (plan: SitePlan) => void;
}

export function ArchitectureView({
  siteId,
  sitePlan,
  onApproveAndBuild,
  onPlanUpdated,
}: ArchitectureViewProps) {
  const [feedback, setFeedback] = useState("");
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isBuilding, setIsBuilding] = useState(false);

  if (!sitePlan) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const pages = (sitePlan.sitemap as PagePlan[]) || [];
  const colors = (sitePlan.colorScheme as Record<string, string>) || {};
  const typography = (sitePlan.typography as Record<string, string>) || {};
  const features = (sitePlan.features as string[]) || [];

  async function handleRegenerate() {
    if (!feedback.trim()) return;
    setIsRegenerating(true);

    try {
      const res = await fetch(`/api/sites/${siteId}/plan`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedback: feedback.trim() }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update plan");
      }
      const updatedPlan = await res.json();
      onPlanUpdated(updatedPlan);
      setFeedback("");
    } catch (error) {
      alert(
        error instanceof Error ? error.message : "Failed to update plan"
      );
    } finally {
      setIsRegenerating(false);
    }
  }

  function handleApprove() {
    setIsBuilding(true);
    onApproveAndBuild();
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 overflow-y-auto px-4 py-6">
      {/* Header */}
      <div className="text-center">
        <h2 className="text-xl font-bold">Site Architecture</h2>
        <p className="text-sm text-muted-foreground">
          Review the proposed structure. You can provide feedback to adjust it
          before building.
        </p>
        {sitePlan.version > 1 && (
          <Badge variant="secondary" className="mt-2">
            Version {sitePlan.version}
          </Badge>
        )}
      </div>

      {/* Site type + page count */}
      <div className="flex items-center justify-center gap-4">
        {sitePlan.siteType && (
          <Badge variant="outline" className="text-sm">
            {sitePlan.siteType}
          </Badge>
        )}
        {sitePlan.pageCount && (
          <Badge variant="outline" className="text-sm">
            {sitePlan.pageCount} page{sitePlan.pageCount !== 1 ? "s" : ""}
          </Badge>
        )}
      </div>

      {/* Pages / Sitemap */}
      <div>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase text-muted-foreground">
          <FileText className="h-4 w-4" /> Pages
        </h3>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {pages.map((page, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{page.name}</CardTitle>
                <code className="text-xs text-muted-foreground">
                  {page.path}
                </code>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-xs text-muted-foreground">{page.purpose}</p>
                <div className="flex flex-wrap gap-1">
                  {page.sections.map((section, j) => (
                    <Badge key={j} variant="secondary" className="text-xs">
                      {section}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Color palette */}
      {Object.keys(colors).length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase text-muted-foreground">
            <Palette className="h-4 w-4" /> Color Palette
          </h3>
          <div className="flex gap-3">
            {Object.entries(colors).map(([name, color]) => (
              <div key={name} className="flex flex-col items-center gap-1">
                <div
                  className="h-12 w-12 rounded-lg border shadow-sm"
                  style={{ backgroundColor: color }}
                />
                <span className="text-xs text-muted-foreground capitalize">
                  {name}
                </span>
                <code className="text-[10px] text-muted-foreground">
                  {color}
                </code>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Typography */}
      {Object.keys(typography).length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase text-muted-foreground">
            <Type className="h-4 w-4" /> Typography
          </h3>
          <div className="flex gap-6">
            {Object.entries(typography).map(([key, font]) => (
              <div key={key} className="text-sm">
                <span className="text-muted-foreground capitalize">{key}:</span>{" "}
                <span className="font-medium">{font}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Features */}
      {features.length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase text-muted-foreground">
            <Zap className="h-4 w-4" /> Features
          </h3>
          <div className="flex flex-wrap gap-2">
            {features.map((feature, i) => (
              <Badge key={i} variant="outline">
                {typeof feature === "string"
                  ? feature
                  : (feature as { name: string }).name}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Feedback section */}
      <Card className="border-dashed">
        <CardContent className="space-y-3 pt-4">
          <p className="text-sm font-medium">Want to make changes?</p>
          <Textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="e.g., Add a blog page, change the color scheme to dark blue, remove the testimonials section..."
            rows={3}
            disabled={isRegenerating}
          />
          <Button
            onClick={handleRegenerate}
            variant="outline"
            disabled={!feedback.trim() || isRegenerating}
            size="sm"
          >
            {isRegenerating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 h-4 w-4" />
            )}
            Regenerate Plan
          </Button>
        </CardContent>
      </Card>

      {/* Approve button */}
      <div className="flex justify-center pb-8">
        <Button
          onClick={handleApprove}
          size="lg"
          disabled={isBuilding}
          className="bg-blue-600 hover:bg-blue-700"
        >
          {isBuilding ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <ArrowRight className="mr-2 h-4 w-4" />
          )}
          Approve &amp; Build
        </Button>
      </div>
    </div>
  );
}
