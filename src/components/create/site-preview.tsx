"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  Monitor,
  Tablet,
  Smartphone,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";

const DEVICE_SIZES = [
  { key: "desktop", label: "Desktop", icon: Monitor, width: 1280 },
  { key: "tablet", label: "Tablet", icon: Tablet, width: 768 },
  { key: "mobile", label: "Mobile", icon: Smartphone, width: 375 },
] as const;

interface SitePreviewProps {
  siteId: string;
  onApproveAndDeploy: () => void;
}

export function SitePreview({ siteId, onApproveAndDeploy }: SitePreviewProps) {
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState("/");
  const [pages, setPages] = useState<string[]>([]);
  const [device, setDevice] = useState<"desktop" | "tablet" | "mobile">(
    "desktop"
  );
  const [feedback, setFeedback] = useState("");
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [isDeploying, setIsDeploying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Load preview
  useEffect(() => {
    loadPreview(currentPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteId]);

  async function loadPreview(page: string) {
    setIsLoading(true);
    try {
      const res = await fetch(
        `/api/sites/${siteId}/preview?page=${encodeURIComponent(page)}`
      );
      if (!res.ok) throw new Error("Failed to load preview");
      const data = await res.json();
      setPreviewHtml(data.html);
      if (data.pages) setPages(data.pages);
      setCurrentPage(page);
    } catch (err) {
      console.error("Preview load error:", err);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleAdjust() {
    if (!feedback.trim()) return;
    setIsAdjusting(true);

    try {
      const res = await fetch(`/api/sites/${siteId}/preview/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedback: feedback.trim() }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to adjust");
      }
      setFeedback("");
      // Reload preview
      await loadPreview(currentPage);
    } catch (error) {
      alert(
        error instanceof Error ? error.message : "Failed to adjust"
      );
    } finally {
      setIsAdjusting(false);
    }
  }

  function handleDeploy() {
    setIsDeploying(true);
    onApproveAndDeploy();
  }

  const currentDevice = DEVICE_SIZES.find((d) => d.key === device)!;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between border-b bg-white px-4 py-3 dark:bg-zinc-900">
        {/* Page navigation */}
        <div className="flex items-center gap-2">
          {pages.length > 1 &&
            pages.map((page) => (
              <Badge
                key={page}
                variant={page === currentPage ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => loadPreview(page)}
              >
                {page === "/" ? "Home" : page.replace(/^\//, "")}
              </Badge>
            ))}
        </div>

        {/* Device toggles */}
        <div className="flex items-center gap-1 rounded-lg border p-1">
          {DEVICE_SIZES.map((d) => {
            const Icon = d.icon;
            return (
              <Button
                key={d.key}
                variant="ghost"
                size="icon-xs"
                onClick={() => setDevice(d.key)}
                className={cn(
                  device === d.key && "bg-zinc-100 dark:bg-zinc-800"
                )}
              >
                <Icon className="h-4 w-4" />
              </Button>
            );
          })}
        </div>
      </div>

      {/* Preview iframe */}
      <div className="flex flex-1 items-start justify-center overflow-auto bg-zinc-100 p-4 dark:bg-zinc-950">
        {isLoading ? (
          <div className="flex items-center gap-2 py-20 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading preview...
          </div>
        ) : previewHtml ? (
          <div
            className="overflow-hidden rounded-lg border bg-white shadow-lg transition-all"
            style={{ width: currentDevice.width, maxWidth: "100%" }}
          >
            <iframe
              srcDoc={previewHtml}
              className="h-[80vh] w-full"
              title="Site Preview"
              sandbox="allow-scripts"
            />
          </div>
        ) : (
          <p className="py-20 text-muted-foreground">
            No preview available
          </p>
        )}
      </div>

      {/* Bottom panel: feedback + deploy */}
      <div className="border-t bg-white px-4 py-4 dark:bg-zinc-900">
        <div className="mx-auto flex max-w-4xl items-end gap-4">
          <div className="flex-1 space-y-2">
            <Textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Request changes... e.g., Make the hero section taller, change the CTA button to green"
              rows={2}
              disabled={isAdjusting}
            />
            <Button
              onClick={handleAdjust}
              variant="outline"
              size="sm"
              disabled={!feedback.trim() || isAdjusting}
            >
              {isAdjusting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              Request Changes
            </Button>
          </div>
          <Button
            onClick={handleDeploy}
            size="lg"
            disabled={isDeploying}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            {isDeploying ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <ArrowRight className="mr-2 h-4 w-4" />
            )}
            Approve &amp; Deploy
          </Button>
        </div>
      </div>
    </div>
  );
}
