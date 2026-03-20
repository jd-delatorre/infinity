"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Paintbrush, ArrowRight, SkipForward } from "lucide-react";
import { cn } from "@/lib/utils";

interface PageDesign {
  pageName: string;
  pagePath: string;
  screenId?: string;
  imageUrl: string;
}

interface DesignReviewProps {
  siteId: string;
  designs: PageDesign[] | null;
  stitchEnabled: boolean;
  onApproveDesigns: () => void;
  onSkipDesigns: () => void;
  onDesignsGenerated: (designs: PageDesign[]) => void;
}

export function DesignReview({
  siteId,
  designs,
  stitchEnabled,
  onApproveDesigns,
  onSkipDesigns,
  onDesignsGenerated,
}: DesignReviewProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPage, setSelectedPage] = useState(0);

  async function handleGenerateDesigns() {
    setIsGenerating(true);
    setError(null);

    try {
      const res = await fetch(`/api/sites/${siteId}/design`, {
        method: "POST",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || data.detail || "Failed to generate designs");
      }

      const data = await res.json();
      onDesignsGenerated(data.designs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate designs");
    } finally {
      setIsGenerating(false);
    }
  }

  function handleApprove() {
    setIsApproving(true);
    onApproveDesigns();
  }

  // No designs yet — show generate or skip option
  if (!designs || designs.length === 0) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-12">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-purple-100 dark:bg-purple-900/30">
            <Paintbrush className="h-8 w-8 text-purple-600 dark:text-purple-400" />
          </div>
          <h2 className="text-xl font-bold">AI Design Generation</h2>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Google Stitch can generate professional UI designs for each page before
            we build your site. This gives you a visual preview and helps produce
            a more polished result.
          </p>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700 dark:bg-red-950/30 dark:border-red-800 dark:text-red-400">
            {error}
          </div>
        )}

        <div className="flex flex-col items-center gap-3">
          {stitchEnabled ? (
            <>
              <Button
                onClick={handleGenerateDesigns}
                disabled={isGenerating}
                size="lg"
                className="bg-purple-600 hover:bg-purple-700"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating designs...
                  </>
                ) : (
                  <>
                    <Paintbrush className="mr-2 h-4 w-4" />
                    Generate Designs with Stitch
                  </>
                )}
              </Button>
              <p className="text-xs text-muted-foreground">
                Takes 30-60 seconds depending on the number of pages
              </p>
            </>
          ) : (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 text-sm text-amber-700 dark:bg-amber-950/30 dark:border-amber-800 dark:text-amber-400">
              Stitch API key not configured. Set <code className="font-mono">STITCH_API_KEY</code> in
              your environment to enable AI design generation.
            </div>
          )}

          <Button
            onClick={onSkipDesigns}
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
          >
            <SkipForward className="mr-2 h-4 w-4" />
            Skip — build without designs
          </Button>
        </div>
      </div>
    );
  }

  // Designs exist — show review UI
  const currentDesign = designs[selectedPage];

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="border-b px-4 py-3">
        <div className="text-center space-y-1">
          <h2 className="text-lg font-bold">Review AI Designs</h2>
          <p className="text-xs text-muted-foreground">
            These designs will guide the code generation. Approve to proceed or skip to build without them.
          </p>
        </div>
      </div>

      {/* Page tabs */}
      <div className="border-b px-4 py-2 flex items-center gap-2 overflow-x-auto">
        {designs.map((design, index) => (
          <button
            key={index}
            onClick={() => setSelectedPage(index)}
            className={cn(
              "flex-shrink-0 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              index === selectedPage
                ? "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300"
                : "text-muted-foreground hover:bg-zinc-100 dark:hover:bg-zinc-800"
            )}
          >
            {design.pageName}
            <span className="ml-1.5 text-xs text-muted-foreground">
              {design.pagePath}
            </span>
          </button>
        ))}
      </div>

      {/* Design preview */}
      <div className="flex-1 overflow-auto bg-zinc-50 dark:bg-zinc-950 p-4">
        {currentDesign?.imageUrl ? (
          <div className="mx-auto max-w-4xl">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{currentDesign.pageName}</CardTitle>
                  <Badge variant="outline" className="text-xs">
                    {currentDesign.pagePath}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg border overflow-hidden bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentDesign.imageUrl}
                    alt={`Design for ${currentDesign.pageName}`}
                    className="w-full h-auto"
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
            No preview available for this page
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="border-t px-4 py-3 flex items-center justify-between">
        <Button
          onClick={onSkipDesigns}
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
        >
          <SkipForward className="mr-2 h-4 w-4" />
          Skip designs
        </Button>

        <div className="flex items-center gap-2">
          <Button
            onClick={handleGenerateDesigns}
            variant="outline"
            size="sm"
            disabled={isGenerating}
          >
            {isGenerating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Paintbrush className="mr-2 h-4 w-4" />
            )}
            Regenerate
          </Button>
          <Button
            onClick={handleApprove}
            size="sm"
            disabled={isApproving}
            className="bg-purple-600 hover:bg-purple-700"
          >
            {isApproving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <ArrowRight className="mr-2 h-4 w-4" />
            )}
            Approve &amp; Build
          </Button>
        </div>
      </div>
    </div>
  );
}
