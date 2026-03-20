"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  Rocket,
  CheckCircle,
  XCircle,
  Terminal,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface GenerationLogEntry {
  t: string;
  s: string;
  m: string;
  d?: string;
}

interface DeployProgressProps {
  siteId: string;
  onDeployComplete: () => void;
}

export function DeployProgress({
  siteId,
  onDeployComplete,
}: DeployProgressProps) {
  const [status, setStatus] = useState("DEPLOYING");
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deploymentUrl, setDeploymentUrl] = useState<string | null>(null);
  const [logEntries, setLogEntries] = useState<GenerationLogEntry[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const logEndRef = useRef<HTMLDivElement>(null);

  // Poll for status
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/sites/${siteId}/status`);
        if (!res.ok) return;
        const data = await res.json();

        setStatus(data.status);
        setStep(data.generationStep);
        setError(data.generationError);
        setDeploymentUrl(data.vercelDeploymentUrl);

        const entries = (data.generationLog ?? []).filter(
          (e: unknown): e is GenerationLogEntry =>
            e != null && typeof e === "object" && "t" in e
        );
        setLogEntries(entries);

        if (data.status === "ACTIVE") {
          clearInterval(interval);
        } else if (data.status === "ERROR") {
          clearInterval(interval);
        }
      } catch (err) {
        console.error("Polling error:", err);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [siteId]);

  // Elapsed timer
  useEffect(() => {
    const timer = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto-scroll
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logEntries]);

  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;

  function stepColor(s: string): string {
    if (s === "error") return "bg-red-500";
    if (s === "complete") return "bg-emerald-500";
    return "bg-violet-500";
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      {/* Header */}
      <div className="text-center">
        {status === "ERROR" ? (
          <XCircle className="mx-auto h-12 w-12 text-red-500" />
        ) : status === "ACTIVE" ? (
          <CheckCircle className="mx-auto h-12 w-12 text-emerald-500" />
        ) : (
          <Rocket className="mx-auto h-12 w-12 animate-pulse text-violet-500" />
        )}
        <h2 className="mt-3 text-xl font-bold">
          {status === "ERROR"
            ? "Deployment Failed"
            : status === "ACTIVE"
              ? "Your Site is Live!"
              : "Deploying Your Website"}
        </h2>
        <p className="text-sm text-muted-foreground">
          Elapsed: {minutes.toString().padStart(2, "0")}:
          {seconds.toString().padStart(2, "0")}
        </p>
        {step && status === "DEPLOYING" && (
          <Badge variant="secondary" className="mt-2">
            {step}
          </Badge>
        )}
      </div>

      {/* Error display */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Activity log */}
      <div className="rounded-lg border bg-zinc-950 p-4">
        <div className="mb-2 flex items-center gap-2 text-xs text-zinc-400">
          <Terminal className="h-3.5 w-3.5" />
          Deploy Log
        </div>
        <div className="h-64 overflow-y-auto font-mono text-xs">
          {logEntries.length === 0 ? (
            <p className="text-zinc-500">Waiting for deployment to start...</p>
          ) : (
            logEntries.map((entry, i) => (
              <div key={i} className="flex gap-2 py-0.5">
                <span className="shrink-0 text-zinc-500">
                  {new Date(entry.t).toLocaleTimeString("en-US", {
                    hour12: false,
                  })}
                </span>
                <Badge
                  className={cn(
                    "h-4 shrink-0 px-1.5 text-[10px] text-white",
                    stepColor(entry.s)
                  )}
                >
                  {entry.s}
                </Badge>
                <span className="text-zinc-200">{entry.m}</span>
                {entry.d && (
                  <span className="text-zinc-500">{entry.d}</span>
                )}
              </div>
            ))
          )}
          <div ref={logEndRef} />
        </div>
      </div>

      {/* Success actions */}
      {status === "ACTIVE" && deploymentUrl && (
        <div className="flex flex-col items-center gap-4">
          <a
            href={
              deploymentUrl.startsWith("http")
                ? deploymentUrl
                : `https://${deploymentUrl}`
            }
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button size="lg" className="bg-emerald-600 hover:bg-emerald-700">
              <ExternalLink className="mr-2 h-4 w-4" />
              View Your Site
            </Button>
          </a>
          <Button variant="outline" onClick={onDeployComplete}>
            Go to Dashboard
          </Button>
        </div>
      )}

      {status === "DEPLOYING" && (
        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Deploying to Vercel...
        </div>
      )}
    </div>
  );
}
