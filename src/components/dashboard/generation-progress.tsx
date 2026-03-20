"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Circle,
  Loader2,
  XCircle,
  Database,
  GitBranch,
  Sparkles,
  Upload,
  Rocket,
  Settings,
  Terminal,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const GENERATION_STEPS = [
  {
    key: "loading-details",
    label: "Loading site details",
    icon: Database,
  },
  {
    key: "creating-repo",
    label: "Creating GitHub repository",
    icon: GitBranch,
  },
  {
    key: "generating-code",
    label: "AI is writing your website code",
    icon: Sparkles,
  },
  {
    key: "pushing-code",
    label: "Pushing code to GitHub",
    icon: Upload,
  },
  {
    key: "deploying",
    label: "Deploying to Vercel",
    icon: Rocket,
  },
  {
    key: "finalizing",
    label: "Finalizing & initializing AI agents",
    icon: Settings,
  },
] as const;

type StepKey = (typeof GENERATION_STEPS)[number]["key"];

interface GenerationLogEntry {
  t: string; // ISO timestamp
  s: string; // step key
  m: string; // message
  d?: string; // optional detail
}

interface SiteStatus {
  status: string;
  generationStep: string | null;
  generationError: string | null;
  vercelDeploymentUrl: string | null;
  generationLog: GenerationLogEntry[] | null;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

const STEP_COLORS: Record<string, string> = {
  init: "bg-zinc-700/50 text-zinc-400",
  "loading-details": "bg-blue-500/20 text-blue-400",
  "creating-repo": "bg-purple-500/20 text-purple-400",
  "generating-code": "bg-amber-500/20 text-amber-400",
  "pushing-code": "bg-cyan-500/20 text-cyan-400",
  deploying: "bg-green-500/20 text-green-400",
  finalizing: "bg-indigo-500/20 text-indigo-400",
  "init-playbooks": "bg-indigo-500/20 text-indigo-400",
  complete: "bg-green-500/20 text-green-400",
  error: "bg-red-500/20 text-red-400",
};

export function GenerationProgress({ siteId }: { siteId: string }) {
  const router = useRouter();
  const feedRef = useRef<HTMLDivElement>(null);
  const [siteStatus, setSiteStatus] = useState<SiteStatus>({
    status: "BUILDING",
    generationStep: null,
    generationError: null,
    vercelDeploymentUrl: null,
    generationLog: null,
  });
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Poll for status updates
  useEffect(() => {
    let cancelled = false;

    async function poll() {
      try {
        const res = await fetch(`/api/sites/${siteId}/status`);
        if (!res.ok) return;
        const data: SiteStatus = await res.json();
        if (cancelled) return;
        setSiteStatus(data);

        // If generation is complete, refresh the page to show the full dashboard
        if (data.status === "ACTIVE") {
          setTimeout(() => router.refresh(), 1500);
          return;
        }

        // If error, stop polling
        if (data.status === "ERROR") return;
      } catch {
        // Ignore fetch errors, try again next poll
      }

      if (!cancelled) {
        setTimeout(poll, 2000);
      }
    }

    poll();

    return () => {
      cancelled = true;
    };
  }, [siteId, router]);

  // Elapsed time counter
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Auto-scroll activity feed to bottom on new entries
  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [siteStatus.generationLog]);

  const currentStepKey = siteStatus.generationStep;
  const currentStepIndex = GENERATION_STEPS.findIndex(
    (s) => s.key === currentStepKey
  );
  const isComplete = siteStatus.status === "ACTIVE";
  const isError = siteStatus.status === "ERROR";

  function getStepState(index: number): "complete" | "active" | "pending" | "error" {
    if (isComplete) return "complete";
    if (isError && index === currentStepIndex) return "error";
    if (currentStepIndex === -1) return index === 0 ? "active" : "pending";
    if (index < currentStepIndex) return "complete";
    if (index === currentStepIndex) return "active";
    return "pending";
  }

  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = elapsedSeconds % 60;
  const logEntries = (siteStatus.generationLog ?? []).filter(
    (e): e is GenerationLogEntry => e != null && typeof e === "object" && "t" in e
  );

  return (
    <Card>
      <CardContent className="py-8 px-6">
        <div className="flex flex-col items-center mb-8">
          <div className="mb-4 h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center">
            {isComplete ? (
              <CheckCircle2 className="h-7 w-7 text-green-500" />
            ) : isError ? (
              <XCircle className="h-7 w-7 text-red-500" />
            ) : (
              <Sparkles className="h-7 w-7 text-primary animate-pulse" />
            )}
          </div>
          <h3 className="text-lg font-semibold">
            {isComplete
              ? "Your site is live!"
              : isError
                ? "Generation failed"
                : "Building your website"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {isComplete
              ? "Your site has been deployed and AI agents are ready."
              : isError
                ? siteStatus.generationError ?? "An unexpected error occurred."
                : `Elapsed: ${minutes}:${seconds.toString().padStart(2, "0")}`}
          </p>
        </div>

        {/* Activity Feed — always visible during generation */}
        <div className="mb-8 max-w-xl mx-auto">
          <div className="flex items-center gap-2 mb-2">
            <Terminal className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Activity Log
            </span>
            {logEntries.length > 0 && (
              <span className="text-[11px] text-muted-foreground/50">
                ({logEntries.length} events)
              </span>
            )}
          </div>
          <div
            ref={feedRef}
            className="h-52 overflow-y-auto rounded-lg bg-zinc-950 border border-zinc-800 p-3 font-mono text-[11px] leading-relaxed space-y-1"
          >
            {logEntries.map((entry, i) => (
              <div key={i} className="flex gap-2 items-start">
                <span className="text-zinc-600 shrink-0 tabular-nums">
                  {formatTime(entry.t)}
                </span>
                <span
                  className={cn(
                    "shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase leading-none",
                    STEP_COLORS[entry.s] ?? "bg-zinc-700/50 text-zinc-400"
                  )}
                >
                  {entry.s}
                </span>
                <span className="text-zinc-300 break-words min-w-0">
                  {entry.m}
                  {entry.d && (
                    <span
                      className="text-zinc-500 ml-1"
                      title={entry.d}
                    >
                      — {entry.d}
                    </span>
                  )}
                </span>
              </div>
            ))}
            {/* Fallback: show current step if no log entries yet */}
            {logEntries.length === 0 && currentStepKey && (
              <div className="flex gap-2 items-start">
                <span className="text-zinc-600 shrink-0 tabular-nums">
                  {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </span>
                <span
                  className={cn(
                    "shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase leading-none",
                    STEP_COLORS[currentStepKey] ?? "bg-zinc-700/50 text-zinc-400"
                  )}
                >
                  {currentStepKey}
                </span>
                <span className="text-zinc-300">
                  {GENERATION_STEPS.find((s) => s.key === currentStepKey)?.label ?? currentStepKey}
                </span>
              </div>
            )}
            {!isComplete && !isError && (
              <div className="flex gap-2 items-center text-zinc-600">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>Waiting for next update...</span>
              </div>
            )}
          </div>
        </div>

        {/* Step progress */}
        <div className="max-w-md mx-auto space-y-0">
          {GENERATION_STEPS.map((step, index) => {
            const state = getStepState(index);
            const Icon = step.icon;

            return (
              <div key={step.key} className="flex items-start gap-3">
                {/* Vertical connector line + icon */}
                <div className="flex flex-col items-center">
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-500",
                      state === "complete" &&
                        "border-green-500 bg-green-500/10 text-green-500",
                      state === "active" &&
                        "border-primary bg-primary/10 text-primary",
                      state === "pending" &&
                        "border-muted-foreground/30 bg-muted text-muted-foreground/50",
                      state === "error" &&
                        "border-red-500 bg-red-500/10 text-red-500"
                    )}
                  >
                    {state === "complete" ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : state === "active" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : state === "error" ? (
                      <XCircle className="h-4 w-4" />
                    ) : (
                      <Circle className="h-4 w-4" />
                    )}
                  </div>
                  {/* Connector line (skip last) */}
                  {index < GENERATION_STEPS.length - 1 && (
                    <div
                      className={cn(
                        "w-0.5 h-6 transition-colors duration-500",
                        state === "complete"
                          ? "bg-green-500/40"
                          : "bg-muted-foreground/20"
                      )}
                    />
                  )}
                </div>

                {/* Label */}
                <div className="flex items-center gap-2 pt-1.5">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      state === "complete" && "text-green-500",
                      state === "active" && "text-primary",
                      state === "pending" && "text-muted-foreground/50",
                      state === "error" && "text-red-500"
                    )}
                  />
                  <span
                    className={cn(
                      "text-sm transition-colors duration-300",
                      state === "complete" && "text-foreground",
                      state === "active" && "text-foreground font-medium",
                      state === "pending" && "text-muted-foreground/60",
                      state === "error" && "text-red-500 font-medium"
                    )}
                  >
                    {step.label}
                    {state === "active" && (
                      <span className="text-muted-foreground ml-1">…</span>
                    )}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
